import {
  SOLANA_MAINNET_EXTERNAL,
  SOLANA_MAINNET_PROGRAMS,
  type Hex,
  type SolanaPubkey,
} from "@grifum/config";

export interface OnchainVaultSnapshot {
  vaultAddress: SolanaPubkey;
  pkStatePda: SolanaPubkey;
  pkStateCommitment: Hex;
  strategyReserve: SolanaPubkey;
  burnFeeRecipient: SolanaPubkey;
  protocolFeeBps: number;
  nonce: bigint;
  totalShares: bigint;
  costBasisAssets: bigint;
  lossCarryforwardAssets: bigint;
  grossPositionAssets: bigint;
  unrealizedYieldAssets: bigint;
}

export interface OnchainVaultActivityEvent {
  id: string;
  kind: "direct_supply" | "direct_withdraw" | "vault_deploy" | "vault_deposit" | "vault_withdraw";
  label: string;
  amountUsdcRaw: bigint;
  signature: string;
  explorerUrl: string;
  timestamp: string;
}

export interface RedemptionSettlement {
  attributedPrincipal: bigint;
  netUserAssets: bigint;
  protocolFeeBurned: bigint;
  nextCostBasis: bigint;
  nextTotalShares: bigint;
  nextLossCarryforward: bigint;
}

/**
 * Mirrors GrifumVault::settle_redemption_accounting in programs/grifum-vault/src/state.rs:
 *   - Ceiling rounding on attributed principal (0% fee on principal)
 *   - Dollar-for-dollar loss carryforward absorption before any yield fee applies
 *   - protocolFeeBps (300 bps on mainnet) applied strictly to net positive realized yield
 */
export function settleVaultRedemptionAccounting(params: {
  costBasisAssets: bigint;
  totalShares: bigint;
  lossCarryforwardAssets: bigint;
  protocolFeeBps: number;
  burnedShares: bigint;
  grossAssetsRedeemed: bigint;
}): RedemptionSettlement {
  const {
    costBasisAssets,
    totalShares,
    lossCarryforwardAssets,
    protocolFeeBps,
    burnedShares,
    grossAssetsRedeemed,
  } = params;

  if (burnedShares <= 0n || burnedShares > totalShares) {
    throw new Error("Invalid burnedShares relative to totalShares");
  }

  const rawPrincipal =
    burnedShares === totalShares
      ? costBasisAssets
      : (costBasisAssets * burnedShares + totalShares - 1n) / totalShares;
  const attributedPrincipal = rawPrincipal < costBasisAssets ? rawPrincipal : costBasisAssets;

  const nextCostBasis = costBasisAssets - attributedPrincipal;
  const nextTotalShares = totalShares - burnedShares;

  if (grossAssetsRedeemed <= attributedPrincipal) {
    const shortfall = attributedPrincipal - grossAssetsRedeemed;
    return {
      attributedPrincipal,
      netUserAssets: grossAssetsRedeemed,
      protocolFeeBurned: 0n,
      nextCostBasis,
      nextTotalShares,
      nextLossCarryforward: lossCarryforwardAssets + shortfall,
    };
  }

  const rawGain = grossAssetsRedeemed - attributedPrincipal;
  const absorbed = rawGain < lossCarryforwardAssets ? rawGain : lossCarryforwardAssets;
  const nextLossCarryforward = lossCarryforwardAssets - absorbed;
  const taxableGain = rawGain - absorbed;

  if (taxableGain === 0n || protocolFeeBps <= 0) {
    return {
      attributedPrincipal,
      netUserAssets: grossAssetsRedeemed,
      protocolFeeBurned: 0n,
      nextCostBasis,
      nextTotalShares,
      nextLossCarryforward,
    };
  }

  const protocolFeeBurned = (taxableGain * BigInt(protocolFeeBps)) / 10_000n;
  const netUserAssets = grossAssetsRedeemed - protocolFeeBurned;

  return {
    attributedPrincipal,
    netUserAssets,
    protocolFeeBurned,
    nextCostBasis,
    nextTotalShares,
    nextLossCarryforward,
  };
}

/**
 * Splits a 2,420-byte ML-DSA-44 signature into 3 MTU-safe chunks (<= 820 bytes each)
 * for Solana's 1,232-byte raw UDP transaction packet budget.
 */
export function splitMlDsaSignatureIntoMtuChunks(
  signature: Uint8Array,
  maxChunkBytes = 820
): Array<{ offset: number; chunk: Uint8Array }> {
  const chunks: Array<{ offset: number; chunk: Uint8Array }> = [];
  for (let offset = 0; offset < signature.length; offset += maxChunkBytes) {
    chunks.push({
      offset,
      chunk: signature.slice(offset, Math.min(signature.length, offset + maxChunkBytes)),
    });
  }
  return chunks;
}

export function calculateYieldFeeBreakdown(params: {
  totalVaultShares: bigint;
  sharesToBurn: bigint;
  grossAssetsOut: bigint;
  costBasisAssets: bigint;
  lossCarryforwardAssets: bigint;
  feeBps: number;
  burnSinkConfigured: boolean;
}) {
  const s = settleVaultRedemptionAccounting({
    costBasisAssets: params.costBasisAssets,
    totalShares: params.totalVaultShares,
    lossCarryforwardAssets: params.lossCarryforwardAssets,
    protocolFeeBps: params.burnSinkConfigured ? params.feeBps : 0,
    burnedShares: params.sharesToBurn,
    grossAssetsRedeemed: params.grossAssetsOut,
  });
  return {
    proRataBasis: s.attributedPrincipal,
    feeAssets: s.protocolFeeBurned,
    netUserAssets: s.netUserAssets,
  };
}

export function createInitialVaultSnapshot(params: {
  vaultAddress: SolanaPubkey;
  pkStatePda: SolanaPubkey;
  pkStateCommitment: Hex;
  protocolFeeBps?: number;
}): OnchainVaultSnapshot {
  return {
    vaultAddress: params.vaultAddress,
    pkStatePda: params.pkStatePda,
    pkStateCommitment: params.pkStateCommitment,
    strategyReserve: SOLANA_MAINNET_EXTERNAL.kaminoUsdcReserve.address,
    burnFeeRecipient: SOLANA_MAINNET_PROGRAMS.burnFeeRecipient,
    protocolFeeBps: params.protocolFeeBps ?? SOLANA_MAINNET_PROGRAMS.feeBps,
    nonce: 1n,
    totalShares: 0n,
    costBasisAssets: 0n,
    lossCarryforwardAssets: 0n,
    grossPositionAssets: 0n,
    unrealizedYieldAssets: 0n,
  };
}
