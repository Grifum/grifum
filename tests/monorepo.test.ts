import { describe, expect, it } from "vitest";
import {
  GRIFUM_FEE_POLICY,
  GRIFUM_SOCIALS,
  SOLANA_MAINNET_EXTERNAL,
  isValidSolanaPubkey,
} from "@grifum/config";

describe("Grifum monorepo canonical invariants", () => {
  it("pins verified Solana Mainnet addresses and GitHub repository metadata", () => {
    expect(GRIFUM_SOCIALS.website).toBe("https://grifum.xyz");
    expect(GRIFUM_SOCIALS.githubOrgUrl).toBe("https://github.com/Grifum");
    expect(GRIFUM_SOCIALS.githubRepoUrl).toBe("https://github.com/Grifum/grifum");
    expect(isValidSolanaPubkey(SOLANA_MAINNET_EXTERNAL.usdc.mint)).toBe(true);
    expect(isValidSolanaPubkey(SOLANA_MAINNET_EXTERNAL.kaminoMainMarket.market)).toBe(true);
    expect(isValidSolanaPubkey(SOLANA_MAINNET_EXTERNAL.kaminoUsdcReserve.address)).toBe(true);
    expect(GRIFUM_FEE_POLICY.principalFeeBps).toBe(0);
    expect(GRIFUM_FEE_POLICY.mainnetVaultFeeBps).toBe(300);
  });
});
