import { bytesToHex, type Hex } from "@grifum/config";

export type PqAlgorithm = "ML-DSA-44" | "ML-DSA-65";

export const ML_DSA_SPECS = {
  "ML-DSA-44": {
    seedBytes: 32,
    publicKeyBytes: 1_312,
    secretKeyBytes: 2_560,
    signatureBytes: 2_420,
    nistCategory: 2,
  },
  "ML-DSA-65": {
    seedBytes: 32,
    publicKeyBytes: 1_952,
    secretKeyBytes: 4_032,
    signatureBytes: 3_309,
    nistCategory: 3,
  },
} as const;

export const ML_KEM_768_SPECS = {
  seedBytes: 64,
  publicKeyBytes: 1_184,
  secretKeyBytes: 2_400,
  cipherTextBytes: 1_088,
  sharedSecretBytes: 32,
} as const;

/**
 * Anchor 8-byte discriminator ("GRIFPKV1") + 64B tr + 4,096B t1Hat + 16,384B AHat = 20,552 bytes.
 */
export const PK_STATE_DISCRIMINATOR = new Uint8Array([
  0x47, 0x52, 0x49, 0x46, 0x50, 0x4b, 0x56, 0x31,
]);

export const MLDSA44_LATTICE = {
  Q: 8_380_417,
  N: 256,
  D: 13,
  K: 4,
  L: 4,
  GAMMA2: 95_232,
  ZETA: 1_753,
  PK_STATE_BYTES: 20_552,
  MIN_NON_DEGENERATE_LARGE_COEFFS: 128,
} as const;

export const CANONICAL_AUTH_MESSAGE_BYTES = 320;

const DOMAIN_BYTES = new Uint8Array(32);
DOMAIN_BYTES.set(new TextEncoder().encode("GRIFUM_SOL_PQ_V1_MLDSA44"), 0);
DOMAIN_BYTES[31] = 0x01;
export const GRIFUM_AUTH_DOMAIN_V1: Hex = bytesToHex(DOMAIN_BYTES);

export enum GrifumAuthAction {
  WITHDRAW_ASSETS = 1,
  REDEEM_SHARES = 2,
  ROTATE_PQ_KEY = 3,
  ENROLL_VAULT = 4,
}
