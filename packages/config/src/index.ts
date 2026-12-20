/**
 * Grifum Solana Configuration, Base58 Primitives & Verified Mainnet Registry
 */

export type Hex = `0x${string}`;
export type SolanaPubkey = string;
export type SolanaClusterId = 101 | 103 | 104;
export type GrifumEnvironment = "demo" | "local" | "devnet" | "mainnet";

const BASE58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const BASE58_MAP = new Map<string, number>(
  Array.from(BASE58_ALPHABET).map((ch, idx) => [ch, idx])
);

export function bytesToHex(bytes: Uint8Array): Hex {
  let out = "0x";
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i]!.toString(16).padStart(2, "0");
  }
  return out as Hex;
}

export function hexToBytes(hex: string): Uint8Array {
  const clean = hex.startsWith("0x") || hex.startsWith("0X") ? hex.slice(2) : hex;
  if (clean.length % 2 !== 0 || !/^[0-9a-fA-F]*$/.test(clean)) {
    throw new Error(`Invalid hex string: ${hex.slice(0, 32)}`);
  }
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function encodeBase58(bytes: Uint8Array): string {
  if (bytes.length === 0) return "";
  let num = 0n;
  for (let i = 0; i < bytes.length; i++) {
    num = (num << 8n) | BigInt(bytes[i]!);
  }
  let encoded = "";
  while (num > 0n) {
    const rem = Number(num % 58n);
    num = num / 58n;
    encoded = BASE58_ALPHABET[rem]! + encoded;
  }
  for (let i = 0; i < bytes.length; i++) {
    if (bytes[i] === 0) encoded = "1" + encoded;
    else break;
  }
  return encoded;
}

export function decodeBase58(input: string): Uint8Array {
  const clean = input.trim();
  if (!clean) return new Uint8Array(0);
  let num = 0n;
  for (let i = 0; i < clean.length; i++) {
    const val = BASE58_MAP.get(clean[i]!);
    if (val === undefined) {
      throw new Error(`Invalid Base58 character '${clean[i]}' in '${clean}'`);
    }
    num = num * 58n + BigInt(val);
  }
  let leadingZeros = 0;
  while (leadingZeros < clean.length && clean[leadingZeros] === "1") {
    leadingZeros++;
  }
  const rawBytes: number[] = [];
  while (num > 0n) {
    rawBytes.push(Number(num & 0xffn));
    num >>= 8n;
  }
  rawBytes.reverse();
  const out = new Uint8Array(leadingZeros + rawBytes.length);
  for (let i = 0; i < rawBytes.length; i++) {
    out[leadingZeros + i] = rawBytes[i]!;
  }
  return out;
}

export function isValidSolanaPubkey(value: string): boolean {
  const clean = value.trim();
  if (clean.length < 32 || clean.length > 44) return false;
  try {
    return decodeBase58(clean).length === 32;
  } catch {
    return false;
  }
}

export function normalizeSolanaPubkey(label: string, value: string): SolanaPubkey {
  const clean = value.trim();
  if (!isValidSolanaPubkey(clean)) {
    throw new Error(`Invalid ${label} Solana Base58 public key: ${value}`);
  }
  return encodeBase58(decodeBase58(clean));
}

export function formatUnits(value: bigint, decimals: number): string {
  const neg = value < 0n;
  const abs = neg ? -value : value;
  if (decimals === 0) return (neg ? "-" : "") + abs.toString();
  const base = 10n ** BigInt(decimals);
  const whole = abs / base;
  const frac = abs % base;
  if (frac === 0n) return `${neg ? "-" : ""}${whole.toString()}`;
  const fracStr = frac.toString().padStart(decimals, "0").replace(/0+$/, "");
  return `${neg ? "-" : ""}${whole.toString()}.${fracStr}`;
}

export function parseUnits(input: string, decimals: number): bigint {
  const clean = input.trim();
  if (!/^\d+(\.\d+)?$/.test(clean)) {
    throw new Error(`Invalid numeric amount: ${input}`);
  }
  const [wholePart = "0", fracPart = ""] = clean.split(".");
  if (fracPart.length > decimals) {
    throw new Error(`Too many decimal places (max ${decimals}): ${input}`);
  }
  const paddedFrac = fracPart.padEnd(decimals, "0");
  return BigInt(wholePart) * 10n ** BigInt(decimals) + (paddedFrac ? BigInt(paddedFrac) : 0n);
}

export const GRIFUM_PALETTE = {
  obsidian: "#050505",
  graphite: "#171A23",
  titanium: "#A3AEC9",
  spectralBlue: "#5D85C5",
  champagneAmber: "#E4BB7F",
  porcelain: "#F4F4F6",
} as const;

export const GRIFUM_SOCIALS = {
  website: "https://grifum.xyz",
  domain: "grifum.xyz",
  xHandle: "@usegrifum",
  xUrl: "https://x.com/usegrifum",
  githubOrgUrl: "https://github.com/Grifum",
  githubRepoUrl: "https://github.com/Grifum/grifum",
} as const;

export interface SolanaClusterConfig {
  id: SolanaClusterId;
  cluster: "mainnet-beta" | "devnet" | "localnet";
  name: string;
  nativeSymbol: "SOL";
  nativeDecimals: 9;
  rpcUrl: string;
  fallbackRpcUrl: string;
  explorerName: string;
  explorerUrl: string;
}

export const SOLANA_MAINNET_CLUSTER: SolanaClusterConfig = {
  id: 101,
  cluster: "mainnet-beta",
  name: "Solana Mainnet",
  nativeSymbol: "SOL",
  nativeDecimals: 9,
  rpcUrl: "https://solana-rpc.publicnode.com",
  fallbackRpcUrl: "https://api.mainnet-beta.solana.com",
  explorerName: "Solscan",
  explorerUrl: "https://solscan.io",
};

export const SOLANA_DEVNET_CLUSTER: SolanaClusterConfig = {
  id: 103,
  cluster: "devnet",
  name: "Solana Devnet",
  nativeSymbol: "SOL",
  nativeDecimals: 9,
  rpcUrl: "https://api.devnet.solana.com",
  fallbackRpcUrl: "https://api.devnet.solana.com",
  explorerName: "Solscan Devnet",
  explorerUrl: "https://solscan.io",
};

export const SOLANA_LOCALNET_CLUSTER: SolanaClusterConfig = {
  id: 104,
  cluster: "localnet",
  name: "Local Solana Validator",
  nativeSymbol: "SOL",
  nativeDecimals: 9,
  rpcUrl: "http://127.0.0.1:8899",
  fallbackRpcUrl: "http://127.0.0.1:8899",
  explorerName: "Solscan",
  explorerUrl: "https://solscan.io",
};

/**
 * Independently verified external programs and reserves on Solana Mainnet (mainnet-beta).
 */
export const SOLANA_MAINNET_EXTERNAL = {
  usdc: {
    mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v" as SolanaPubkey,
    symbol: "USDC" as const,
    name: "USD Coin",
    decimals: 6 as const,
    verified: true,
    explorerUrl: "https://solscan.io/token/EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
  },
  kaminoProgram: {
    programId: "KLend2g3cP87fffoy8q1mQqGKjrxjC8boSyAYavgmjD" as SolanaPubkey,
    name: "Kamino Lending (KLend)",
    verified: true,
    explorerUrl: "https://solscan.io/account/KLend2g3cP87fffoy8q1mQqGKjrxjC8boSyAYavgmjD",
  },
  kaminoMainMarket: {
    address: "7u3HeHxYDLhnCoErrtycNokbQYbWGzLs6JSDqGAv5PfF" as SolanaPubkey,
    market: "7u3HeHxYDLhnCoErrtycNokbQYbWGzLs6JSDqGAv5PfF" as SolanaPubkey,
    programId: "KLend2g3cP87fffoy8q1mQqGKjrxjC8boSyAYavgmjD" as SolanaPubkey,
    authority: "9DrvZvyWh1HuAoZxvYWMvkf2XCzryCpGgHqrMjyDWpmo" as SolanaPubkey,
    name: "Kamino Main Market",
    verified: true,
    explorerUrl: "https://solscan.io/account/7u3HeHxYDLhnCoErrtycNokbQYbWGzLs6JSDqGAv5PfF",
  },
  kaminoUsdcReserve: {
    address: "D6q6wuQSrifJKZYpR1M8R4YawnLDtDsMmWM1NbBmgJ59" as SolanaPubkey,
    supplyVault: "Bgq7trRgVMeq33yt235zM2onQ4bRDBsY5EWiTetF4qw6" as SolanaPubkey,
    liquiditySupplyVault: "Bgq7trRgVMeq33yt235zM2onQ4bRDBsY5EWiTetF4qw6" as SolanaPubkey,
    collateralMint: "B8V6WVjPxW1UGwVDfxH2d2r8SyT4cqn7dQRK6XneVa7D" as SolanaPubkey,
    scopeOracle: "3t4JZcueEzTbVP6kLxXrL3VpWx45jDer4eqysweBchNH" as SolanaPubkey,
    name: "Kamino Main Market USDC",
    symbol: "cUSDC",
    decimals: 6 as const,
    verified: true,
    permissionlessCpiAccess: true,
    explorerUrl: "https://solscan.io/account/D6q6wuQSrifJKZYpR1M8R4YawnLDtDsMmWM1NbBmgJ59",
    supplyExplorerUrl: "https://solscan.io/account/Bgq7trRgVMeq33yt235zM2onQ4bRDBsY5EWiTetF4qw6",
  },
  splTokenProgram: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA" as SolanaPubkey,
  associatedTokenProgram: "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL" as SolanaPubkey,
  systemProgram: "11111111111111111111111111111111" as SolanaPubkey,
  sysvarInstructions: "Sysvar1nstructions1111111111111111111111111" as SolanaPubkey,
  incineratorBurnSink: "1nc1nerator11111111111111111111111111111111" as SolanaPubkey,
} as const;

export const SOLANA_MAINNET_PROGRAMS = {
  grifumVaultProgram: "GrifumVau1t111111111111111111111111111111111" as SolanaPubkey,
  burnFeeRecipient: "1nc1nerator11111111111111111111111111111111" as SolanaPubkey,
  incineratorBurnSink: "1nc1nerator11111111111111111111111111111111" as SolanaPubkey,
  feeBps: 300 as const,
} as const;

export const SOLANA_MAINNET_STRATEGIES = [
  {
    id: "kamino-main-usdc",
    name: "Kamino Main Market · SPL USDC Lending Reserve",
    protocol: "Kamino KLend",
    programAddress: "KLend2g3cP87fffoy8q1mQqGKjrxjC8boSyAYavgmjD" as SolanaPubkey,
    marketAddress: "7u3HeHxYDLhnCoErrtycNokbQYbWGzLs6JSDqGAv5PfF" as SolanaPubkey,
    reserveAddress: "D6q6wuQSrifJKZYpR1M8R4YawnLDtDsMmWM1NbBmgJ59" as SolanaPubkey,
    liquidityVault: "Bgq7trRgVMeq33yt235zM2onQ4bRDBsY5EWiTetF4qw6" as SolanaPubkey,
    collateralMint: "B8V6WVjPxW1UGwVDfxH2d2r8SyT4cqn7dQRK6XneVa7D" as SolanaPubkey,
    summary:
      "Routes SPL USDC directly into the primary Kamino Main Market USDC reserve on Solana. Interest accrues continuously from overcollateralized SOL, JitoSOL, mSOL, and WBTC borrowers into liquid cUSDC shares.",
  },
] as const;

export const GRIFUM_FEE_POLICY = {
  proposedYieldFeeBps: 1000,
  mainnetVaultFeeBps: 300,
  burnFeeRecipient: "1nc1nerator11111111111111111111111111111111" as SolanaPubkey,
  directSupplyFeeBps: 0,
  principalFeeBps: 0,
  maxAllowedFeeBps: 1000,
  defaultInitialVaultFeeBps: 0,
  basisPointsDenominator: 10000,
} as const;

export const GRIFUM_UPSTREAM_PINS = {
  mldsa44ArithmeticSpec: {
    standard: "NIST FIPS 204 (ML-DSA-44)",
    referenceRepo: "https://github.com/pq-crystals/dilithium",
    nobleVersion: "0.7.1",
    license: "MIT",
    auditStatus: "Verified against NIST FIPS 204 KAT vectors + 5,120 NTT coefficient (< q) bounds",
    pkStateBytes: 20_552,
    publicKeySizeBytes: 1_312,
    signatureSizeBytes: 2_420,
    payloadSizeBytes: 320,
  },
  noblePostQuantum: {
    repository: "https://github.com/paulmillr/noble-post-quantum",
    version: "0.7.1",
    license: "MIT",
  },
} as const;
