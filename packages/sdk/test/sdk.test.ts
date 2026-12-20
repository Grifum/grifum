import { describe, expect, it } from "vitest";
import { SOLANA_MAINNET_EXTERNAL, SOLANA_MAINNET_PROGRAMS } from "@grifum/config";
import { generatePqKeyPair } from "@grifum/crypto";
import {
  buildKaminoSupplyUsdcInstructions,
  buildKaminoWithdrawUsdcInstructions,
  deriveAssociatedTokenAddress,
  deriveGrifumVaultPda,
  derivePkStatePda,
  serializeUnsignedLegacyTransaction,
  settleVaultRedemptionAccounting,
  splitMlDsaSignatureIntoMtuChunks,
} from "../src/index.js";

describe("@grifum/sdk Solana PDA, Kamino CPI, and vault accounting suite", () => {
  it("derives deterministic off-curve Solana PDAs and Associated Token Accounts", () => {
    const owner = SOLANA_MAINNET_EXTERNAL.kaminoMainMarket.authority;
    const usdcAta = deriveAssociatedTokenAddress(owner, SOLANA_MAINNET_EXTERNAL.usdc.mint);
    expect(usdcAta.length).toBeGreaterThanOrEqual(32);

    const seed = new Uint8Array(32).fill(0x09);
    const pkPda = derivePkStatePda(owner, seed);
    const vaultPda = deriveGrifumVaultPda(seed, pkPda.address);
    expect(vaultPda.address).not.toBe(pkPda.address);
  });

  it("enforces 0% principal fee, loss carryforward, and 300 bps realized-yield burn", () => {
    // 10,000 USDC cost basis, 10,100 USDC redeemed -> 100 USDC gain -> 3.00 USDC burned to 1nc1nerator
    const res = settleVaultRedemptionAccounting({
      costBasisAssets: 10_000_000_000n,
      totalShares: 10_000_000_000n,
      lossCarryforwardAssets: 0n,
      protocolFeeBps: 300,
      burnedShares: 10_000_000_000n,
      grossAssetsRedeemed: 10_100_000_000n,
    });
    expect(res.protocolFeeBurned).toBe(3_000_000n);
    expect(res.netUserAssets).toBe(10_097_000_000n);
    expect(res.nextCostBasis).toBe(0n);

    // Drawdown redemption: 0% fee and records loss carryforward
    const lossRes = settleVaultRedemptionAccounting({
      costBasisAssets: 10_000_000_000n,
      totalShares: 10_000_000_000n,
      lossCarryforwardAssets: 0n,
      protocolFeeBps: 300,
      burnedShares: 5_000_000_000n,
      grossAssetsRedeemed: 4_900_000_000n,
    });
    expect(lossRes.protocolFeeBurned).toBe(0n);
    expect(lossRes.nextLossCarryforward).toBe(100_000_000n);
  });

  it("builds valid unsigned Solana Legacy transactions for Kamino USDC supply and withdraw", () => {
    const owner = SOLANA_MAINNET_EXTERNAL.kaminoMainMarket.authority;
    const supplyIxs = buildKaminoSupplyUsdcInstructions({
      owner,
      usdcAmountRaw: 250_000_000n,
    });
    expect(supplyIxs.length).toBe(3);

    const txBytes = serializeUnsignedLegacyTransaction({
      feePayer: owner,
      recentBlockhash: SOLANA_MAINNET_PROGRAMS.grifumVaultProgram,
      instructions: supplyIxs,
    });
    expect(txBytes.length).toBeLessThan(1232);

    const withdrawIxs = buildKaminoWithdrawUsdcInstructions({
      owner,
      recipient: owner,
      collateralSharesRaw: 250_000_000n,
    });
    expect(withdrawIxs.length).toBe(3);

    const kp = generatePqKeyPair("ML-DSA-44", new Uint8Array(32).fill(0x55));
    const chunks = splitMlDsaSignatureIntoMtuChunks(new Uint8Array(2420));
    expect(chunks.length).toBe(3);
    expect(chunks.reduce((acc, c) => acc + c.chunk.length, 0)).toBe(2420);
    expect(kp.publicKey.length).toBe(1312);
  });
});
