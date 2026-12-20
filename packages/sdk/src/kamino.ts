import { sha256 } from "@noble/hashes/sha2.js";
import {
  formatUnits,
  SOLANA_MAINNET_CLUSTER,
  SOLANA_MAINNET_EXTERNAL,
  type SolanaPubkey,
} from "@grifum/config";
import {
  deriveAssociatedTokenAddress,
  SolanaRpcClient,
  type SolanaInstructionSpec,
} from "./solana.js";

export interface LiveKaminoMarketTelemetry {
  clusterId: 101;
  clusterName: string;
  slot: number;
  reserveAddress: SolanaPubkey;
  supplyVaultAddress: SolanaPubkey;
  collateralMint: SolanaPubkey;
  vaultSymbol: string;
  totalAssetsRaw: bigint;
  totalAssetsFormatted: string;
  instantLiquidityRaw: bigint;
  instantLiquidityFormatted: string;
  vaultAvailableLiquidityUsdc: number;
  totalMarketSupplyUsdc: number | null;
  totalMarketBorrowUsdc: number | null;
  collateralSupplyShares: number;
  utilizationPercent: number | null;
  shareExchangeRate: number;
  supplyApyPercent: number | null;
  netApyPercent: number | null;
  borrowApyPercent: number | null;
  fetchedAt: string;
}

function anchorInstructionDiscriminator(ixName: string): Uint8Array {
  return sha256(new TextEncoder().encode(`global:${ixName}`)).slice(0, 8);
}

function encodeU64Le(amount: bigint): Uint8Array {
  const out = new Uint8Array(8);
  let rem = amount;
  for (let i = 0; i < 8; i++) {
    out[i] = Number(rem & 0xffn);
    rem >>= 8n;
  }
  return out;
}

/**
 * Builds Associated Token Account create_idempotent + Kamino Lending refresh_reserve + deposit_reserve_liquidity
 * instructions for direct permissionless USDC yield supply on Solana Mainnet.
 */
export function buildKaminoSupplyUsdcInstructions(params: {
  owner: SolanaPubkey;
  usdcAmountRaw: bigint;
}): SolanaInstructionSpec[] {
  const ext = SOLANA_MAINNET_EXTERNAL;
  const userUsdcAta = deriveAssociatedTokenAddress(params.owner, ext.usdc.mint);
  const userCollateralAta = deriveAssociatedTokenAddress(
    params.owner,
    ext.kaminoUsdcReserve.collateralMint
  );

  // 1. ATA create_idempotent (instruction byte = 1) for user cUSDC collateral account
  const createCollateralAtaIx: SolanaInstructionSpec = {
    programId: ext.associatedTokenProgram,
    keys: [
      { pubkey: params.owner, isSigner: true, isWritable: true },
      { pubkey: userCollateralAta, isSigner: false, isWritable: true },
      { pubkey: params.owner, isSigner: false, isWritable: false },
      { pubkey: ext.kaminoUsdcReserve.collateralMint, isSigner: false, isWritable: false },
      { pubkey: ext.systemProgram, isSigner: false, isWritable: false },
      { pubkey: ext.splTokenProgram, isSigner: false, isWritable: false },
    ],
    data: new Uint8Array([1]),
  };

  // 2. KLend refresh_reserve (Kamino convention: unused oracle slots pass KLend program ID)
  const refreshIx: SolanaInstructionSpec = {
    programId: ext.kaminoProgram.programId,
    keys: [
      { pubkey: ext.kaminoUsdcReserve.address, isSigner: false, isWritable: true },
      { pubkey: ext.kaminoMainMarket.address, isSigner: false, isWritable: false },
      { pubkey: ext.kaminoProgram.programId, isSigner: false, isWritable: false },
      { pubkey: ext.kaminoProgram.programId, isSigner: false, isWritable: false },
      { pubkey: ext.kaminoProgram.programId, isSigner: false, isWritable: false },
      { pubkey: ext.kaminoUsdcReserve.scopeOracle, isSigner: false, isWritable: false },
    ],
    data: anchorInstructionDiscriminator("refresh_reserve"),
  };

  // 3. KLend deposit_reserve_liquidity
  const depositData = new Uint8Array(16);
  depositData.set(anchorInstructionDiscriminator("deposit_reserve_liquidity"), 0);
  depositData.set(encodeU64Le(params.usdcAmountRaw), 8);

  const depositIx: SolanaInstructionSpec = {
    programId: ext.kaminoProgram.programId,
    keys: [
      { pubkey: params.owner, isSigner: true, isWritable: true },
      { pubkey: ext.kaminoUsdcReserve.address, isSigner: false, isWritable: true },
      { pubkey: ext.kaminoMainMarket.address, isSigner: false, isWritable: false },
      { pubkey: ext.kaminoMainMarket.authority, isSigner: false, isWritable: false },
      { pubkey: ext.usdc.mint, isSigner: false, isWritable: false },
      { pubkey: ext.kaminoUsdcReserve.supplyVault, isSigner: false, isWritable: true },
      { pubkey: ext.kaminoUsdcReserve.collateralMint, isSigner: false, isWritable: true },
      { pubkey: userUsdcAta, isSigner: false, isWritable: true },
      { pubkey: userCollateralAta, isSigner: false, isWritable: true },
      { pubkey: ext.splTokenProgram, isSigner: false, isWritable: false },
      { pubkey: ext.splTokenProgram, isSigner: false, isWritable: false },
      { pubkey: ext.sysvarInstructions, isSigner: false, isWritable: false },
    ],
    data: depositData,
  };

  return [createCollateralAtaIx, refreshIx, depositIx];
}

/**
 * Builds Kamino Lending refresh_reserve + redeem_reserve_collateral instructions to withdraw USDC.
 */
export function buildKaminoWithdrawUsdcInstructions(params: {
  owner: SolanaPubkey;
  recipient: SolanaPubkey;
  collateralSharesRaw: bigint;
}): SolanaInstructionSpec[] {
  const ext = SOLANA_MAINNET_EXTERNAL;
  const userCollateralAta = deriveAssociatedTokenAddress(
    params.owner,
    ext.kaminoUsdcReserve.collateralMint
  );
  const recipientUsdcAta = deriveAssociatedTokenAddress(params.recipient, ext.usdc.mint);

  const createRecipientUsdcAtaIx: SolanaInstructionSpec = {
    programId: ext.associatedTokenProgram,
    keys: [
      { pubkey: params.owner, isSigner: true, isWritable: true },
      { pubkey: recipientUsdcAta, isSigner: false, isWritable: true },
      { pubkey: params.recipient, isSigner: false, isWritable: false },
      { pubkey: ext.usdc.mint, isSigner: false, isWritable: false },
      { pubkey: ext.systemProgram, isSigner: false, isWritable: false },
      { pubkey: ext.splTokenProgram, isSigner: false, isWritable: false },
    ],
    data: new Uint8Array([1]),
  };

  const refreshIx: SolanaInstructionSpec = {
    programId: ext.kaminoProgram.programId,
    keys: [
      { pubkey: ext.kaminoUsdcReserve.address, isSigner: false, isWritable: true },
      { pubkey: ext.kaminoMainMarket.address, isSigner: false, isWritable: false },
      { pubkey: ext.kaminoProgram.programId, isSigner: false, isWritable: false },
      { pubkey: ext.kaminoProgram.programId, isSigner: false, isWritable: false },
      { pubkey: ext.kaminoProgram.programId, isSigner: false, isWritable: false },
      { pubkey: ext.kaminoUsdcReserve.scopeOracle, isSigner: false, isWritable: false },
    ],
    data: anchorInstructionDiscriminator("refresh_reserve"),
  };

  const redeemData = new Uint8Array(16);
  redeemData.set(anchorInstructionDiscriminator("redeem_reserve_collateral"), 0);
  redeemData.set(encodeU64Le(params.collateralSharesRaw), 8);

  const redeemIx: SolanaInstructionSpec = {
    programId: ext.kaminoProgram.programId,
    keys: [
      { pubkey: params.owner, isSigner: true, isWritable: true },
      { pubkey: ext.kaminoMainMarket.address, isSigner: false, isWritable: false },
      { pubkey: ext.kaminoUsdcReserve.address, isSigner: false, isWritable: true },
      { pubkey: ext.kaminoMainMarket.authority, isSigner: false, isWritable: false },
      { pubkey: ext.usdc.mint, isSigner: false, isWritable: false },
      { pubkey: ext.kaminoUsdcReserve.collateralMint, isSigner: false, isWritable: true },
      { pubkey: ext.kaminoUsdcReserve.supplyVault, isSigner: false, isWritable: true },
      { pubkey: userCollateralAta, isSigner: false, isWritable: true },
      { pubkey: recipientUsdcAta, isSigner: false, isWritable: true },
      { pubkey: ext.splTokenProgram, isSigner: false, isWritable: false },
      { pubkey: ext.splTokenProgram, isSigner: false, isWritable: false },
      { pubkey: ext.sysvarInstructions, isSigner: false, isWritable: false },
    ],
    data: redeemData,
  };

  return [createRecipientUsdcAtaIx, refreshIx, redeemIx];
}

export async function fetchLiveSolanaKaminoTelemetry(
  rpcUrl: string = SOLANA_MAINNET_CLUSTER.rpcUrl
): Promise<LiveKaminoMarketTelemetry> {
  // In browser contexts on grifum.xyz, prefer the fast 30s edge-cached /api/telemetry endpoint first
  if (typeof window !== "undefined") {
    try {
      const edgeRes = await fetch("/api/telemetry", { cache: "no-store" });
      if (edgeRes.ok) {
        const j = (await edgeRes.json()) as {
          slot?: number;
          vaultAvailableLiquidityUsdc?: number;
          totalMarketSupplyUsdc?: number | null;
          totalMarketBorrowUsdc?: number | null;
          collateralSupplyShares?: number;
          utilizationPercent?: number | null;
          shareExchangeRate?: number;
          supplyApyPercent?: number | null;
          borrowApyPercent?: number | null;
          fetchedAt?: string;
        };
        if (typeof j.vaultAvailableLiquidityUsdc === "number") {
          const totalSup = j.totalMarketSupplyUsdc ?? j.vaultAvailableLiquidityUsdc;
          const totalRaw = BigInt(Math.round(totalSup * 1e6));
          const liqRaw = BigInt(Math.round(j.vaultAvailableLiquidityUsdc * 1e6));
          return {
            clusterId: 101,
            clusterName: "Solana Mainnet",
            slot: j.slot ?? 0,
            reserveAddress: SOLANA_MAINNET_EXTERNAL.kaminoUsdcReserve.address,
            supplyVaultAddress: SOLANA_MAINNET_EXTERNAL.kaminoUsdcReserve.supplyVault,
            collateralMint: SOLANA_MAINNET_EXTERNAL.kaminoUsdcReserve.collateralMint,
            vaultSymbol: "Kamino USDC (cUSDC)",
            totalAssetsRaw: totalRaw,
            totalAssetsFormatted: formatUnits(totalRaw, 6),
            instantLiquidityRaw: liqRaw,
            instantLiquidityFormatted: formatUnits(liqRaw, 6),
            vaultAvailableLiquidityUsdc: j.vaultAvailableLiquidityUsdc,
            totalMarketSupplyUsdc: j.totalMarketSupplyUsdc ?? null,
            totalMarketBorrowUsdc: j.totalMarketBorrowUsdc ?? null,
            collateralSupplyShares: j.collateralSupplyShares ?? 0,
            utilizationPercent: j.utilizationPercent ?? null,
            shareExchangeRate: j.shareExchangeRate ?? 1.0,
            supplyApyPercent: j.supplyApyPercent ?? null,
            netApyPercent: j.supplyApyPercent ?? null,
            borrowApyPercent: j.borrowApyPercent ?? null,
            fetchedAt: j.fetchedAt ?? new Date().toISOString(),
          };
        }
      }
    } catch {
      // Fall back to direct Solana RPC + Kamino API
    }
  }

  const rpc = new SolanaRpcClient(rpcUrl, SOLANA_MAINNET_CLUSTER.fallbackRpcUrl);
  const ext = SOLANA_MAINNET_EXTERNAL;

  const [slot, supplyVaultRes, cUsdcSupplyRes, kaminoMetrics] = await Promise.all([
    rpc.getSlot().catch(() => 0),
    rpc
      .call<{ value?: { amount?: string } }>("getTokenAccountBalance", [
        ext.kaminoUsdcReserve.supplyVault,
        { commitment: "confirmed" },
      ])
      .catch(() => null),
    rpc
      .call<{ value?: { amount?: string } }>("getTokenSupply", [
        ext.kaminoUsdcReserve.collateralMint,
        { commitment: "confirmed" },
      ])
      .catch(() => null),
    fetch(
      `https://api.kamino.finance/kamino-market/${ext.kaminoMainMarket.address}/reserves/metrics`
    )
      .then(async (r) => (r.ok ? ((await r.json()) as Array<Record<string, unknown>>) : null))
      .catch(() => null),
  ]);

  const liqRaw = BigInt(supplyVaultRes?.value?.amount ?? "0");
  const cUsdcRaw = BigInt(cUsdcSupplyRes?.value?.amount ?? "0");

  let totalRaw = liqRaw;
  let supplyApy: number | null = null;
  let borrowApy: number | null = null;

  let borrowUsdcFromApi: number | null = null;
  if (Array.isArray(kaminoMetrics)) {
    const exactEntry = kaminoMetrics.find((m) => m.reserve === ext.kaminoUsdcReserve.address);
    const largestUsdcEntry = kaminoMetrics
      .filter(
        (m) => m.liquidityToken === "USDC" || m.liquidityTokenMint === ext.usdc.mint
      )
      .sort(
        (a, b) =>
          Number(b.totalSupplyUsd ?? b.totalSupply ?? 0) -
          Number(a.totalSupplyUsd ?? a.totalSupply ?? 0)
      )[0];
    const usdcEntry = exactEntry ?? largestUsdcEntry;
    if (usdcEntry) {
      const parsedTotalUsd = Number(usdcEntry.totalSupplyUsd ?? usdcEntry.totalSupply ?? "");
      if (Number.isFinite(parsedTotalUsd) && parsedTotalUsd > 0) {
        totalRaw =
          parsedTotalUsd > 1e12
            ? BigInt(Math.round(parsedTotalUsd))
            : BigInt(Math.round(parsedTotalUsd * 1e6));
      }
      const parsedBorrowUsd = Number(usdcEntry.totalBorrowUsd ?? usdcEntry.totalBorrow ?? "");
      if (Number.isFinite(parsedBorrowUsd) && parsedBorrowUsd >= 0) {
        borrowUsdcFromApi = parsedBorrowUsd > 1e12 ? parsedBorrowUsd / 1e6 : parsedBorrowUsd;
      }
      const rawSupplyApy = Number(usdcEntry.supplyApy);
      if (Number.isFinite(rawSupplyApy)) {
        supplyApy = Number((rawSupplyApy <= 1.5 ? rawSupplyApy * 100 : rawSupplyApy).toFixed(2));
      }
      const rawBorrowApy = Number(usdcEntry.borrowApy);
      if (Number.isFinite(rawBorrowApy)) {
        borrowApy = Number((rawBorrowApy <= 1.5 ? rawBorrowApy * 100 : rawBorrowApy).toFixed(2));
      }
    }
  }

  const exchangeRate =
    cUsdcRaw > 0n && totalRaw > 0n
      ? Number((Number(totalRaw) / Number(cUsdcRaw)).toFixed(6))
      : 1.0;

  const totalUsdc = Number(totalRaw) / 1e6;
  const borrowUsdc =
    borrowUsdcFromApi !== null
      ? borrowUsdcFromApi
      : totalUsdc > Number(liqRaw) / 1e6
        ? totalUsdc - Number(liqRaw) / 1e6
        : 0;
  const liqUsdc =
    liqRaw > 0n ? Number(liqRaw) / 1e6 : Math.max(0, totalUsdc - borrowUsdc);
  const utilPct = totalUsdc > 0 ? (borrowUsdc / totalUsdc) * 100 : null;
  const effectiveCollateralShares = cUsdcRaw > 0n ? Number(cUsdcRaw) / 1e6 : totalUsdc;

  return {
    clusterId: 101,
    clusterName: "Solana Mainnet",
    slot,
    reserveAddress: ext.kaminoUsdcReserve.address,
    supplyVaultAddress: ext.kaminoUsdcReserve.supplyVault,
    collateralMint: ext.kaminoUsdcReserve.collateralMint,
    vaultSymbol: "Kamino USDC (cUSDC)",
    totalAssetsRaw: totalRaw,
    totalAssetsFormatted: formatUnits(totalRaw, 6),
    instantLiquidityRaw: liqRaw,
    instantLiquidityFormatted: formatUnits(liqRaw, 6),
    vaultAvailableLiquidityUsdc: liqUsdc,
    totalMarketSupplyUsdc: totalUsdc > 0 ? totalUsdc : null,
    totalMarketBorrowUsdc: totalUsdc > 0 ? borrowUsdc : null,
    collateralSupplyShares: effectiveCollateralShares,
    utilizationPercent: utilPct,
    shareExchangeRate: exchangeRate,
    supplyApyPercent: supplyApy,
    netApyPercent: supplyApy,
    borrowApyPercent: borrowApy,
    fetchedAt: new Date().toISOString(),
  };
}
