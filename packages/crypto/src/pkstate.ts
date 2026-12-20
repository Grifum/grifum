import { sha256 } from "@noble/hashes/sha2.js";
import { shake128, shake256 } from "@noble/hashes/sha3.js";
import { ml_dsa44 } from "@noble/post-quantum/ml-dsa.js";
import { bytesToHex, hexToBytes, type Hex } from "@grifum/config";
import { MLDSA44_LATTICE, ML_DSA_SPECS, PK_STATE_DISCRIMINATOR } from "./constants.js";

const { Q, N, D, K, L, GAMMA2, ZETA, PK_STATE_BYTES, MIN_NON_DEGENERATE_LARGE_COEFFS } =
  MLDSA44_LATTICE;

function modPow(base: bigint, exp: bigint, mod: bigint): number {
  let result = 1n;
  let b = ((base % mod) + mod) % mod;
  let e = exp;
  while (e > 0n) {
    if ((e & 1n) === 1n) result = (result * b) % mod;
    e >>= 1n;
    b = (b * b) % mod;
  }
  return Number(result);
}

function bitReverse8(x: number): number {
  let out = 0;
  for (let i = 0; i < 8; i++) {
    out = (out << 1) | ((x >> i) & 1);
  }
  return out;
}

const ZETAS: readonly number[] = Array.from({ length: 256 }, (_, i) =>
  modPow(BigInt(ZETA), BigInt(bitReverse8(i)), BigInt(Q))
);

export function nttForward(poly: readonly number[]): number[] {
  if (poly.length !== N) {
    throw new Error(`NTT expects ${N} coefficients, got ${poly.length}`);
  }
  const w = Array.from(poly);
  let m = 0;
  let length = 128;
  const qBig = BigInt(Q);

  while (length >= 1) {
    let start = 0;
    while (start < N) {
      m += 1;
      const z = BigInt(ZETAS[m]!);
      for (let j = start; j < start + length; j++) {
        const t = Number((z * BigInt(w[j + length]!)) % qBig);
        let diff = w[j]! - t;
        if (diff < 0) diff += Q;
        let sum = w[j]! + t;
        if (sum >= Q) sum -= Q;
        w[j + length] = diff;
        w[j] = sum;
      }
      start += 2 * length;
    }
    length = Math.floor(length / 2);
  }
  return w;
}

function rejNttPoly(seed34: Uint8Array): number[] {
  let want = 3 * N + 96;
  while (true) {
    const buf = shake128(seed34, { dkLen: want });
    const out: number[] = [];
    let i = 0;
    while (i + 3 <= buf.length && out.length < N) {
      const v = buf[i]! | (buf[i + 1]! << 8) | ((buf[i + 2]! & 0x7f) << 16);
      i += 3;
      if (v < Q) out.push(v);
    }
    if (out.length === N) return out;
    want *= 2;
  }
}

export function expandMatrixA(rho: Uint8Array): number[][][] {
  if (rho.length !== 32) {
    throw new Error(`rho must be 32 bytes, got ${rho.length}`);
  }
  const matrix: number[][][] = [];
  for (let i = 0; i < K; i++) {
    const row: number[][] = [];
    for (let j = 0; j < L; j++) {
      const seed = new Uint8Array(34);
      seed.set(rho, 0);
      seed[32] = j;
      seed[33] = i;
      row.push(rejNttPoly(seed));
    }
    matrix.push(row);
  }
  return matrix;
}

export function decodeMlDsa44PublicKey(publicKey: Uint8Array): {
  rho: Uint8Array;
  t1: number[][];
} {
  if (publicKey.length !== ML_DSA_SPECS["ML-DSA-44"].publicKeyBytes) {
    throw new Error(`ML-DSA-44 public key must be exactly 1312 bytes, got ${publicKey.length}`);
  }
  const rho = publicKey.slice(0, 32);
  const t1: number[][] = [];
  let off = 32;

  for (let r = 0; r < K; r++) {
    const row: number[] = [];
    for (let group = 0; group < 64; group++) {
      const b0 = publicKey[off]!;
      const b1 = publicKey[off + 1]!;
      const b2 = publicKey[off + 2]!;
      const b3 = publicKey[off + 3]!;
      const b4 = publicKey[off + 4]!;
      off += 5;

      row.push(b0 | ((b1 & 0x03) << 8));
      row.push((b1 >> 2) | ((b2 & 0x0f) << 6));
      row.push((b2 >> 4) | ((b3 & 0x3f) << 4));
      row.push((b3 >> 6) | (b4 << 2));
    }
    t1.push(row);
  }
  return { rho, t1 };
}

export function centredLiftT1(v: number): number {
  if (!Number.isInteger(v) || v < 0 || v >= 1024) {
    throw new Error(`t1 coefficient out of 10-bit range: ${v}`);
  }
  const t = (v * (1 << D)) % Q;
  return t > Math.floor(Q / 2) ? t - Q : t;
}

export interface PublicKeyValidationResult {
  valid: boolean;
  seedVerified: boolean;
  largeLiftCoefficients: number;
  trHex: Hex;
  fingerprint: Hex;
  reason?: string;
}

function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i]! ^ b[i]!;
  }
  return diff === 0;
}

export function validateMlDsa44PublicKey(
  publicKey: Uint8Array,
  seedXi?: Uint8Array
): PublicKeyValidationResult {
  if (publicKey.length !== ML_DSA_SPECS["ML-DSA-44"].publicKeyBytes) {
    return {
      valid: false,
      seedVerified: false,
      largeLiftCoefficients: 0,
      trHex: "0x",
      fingerprint: "0x",
      reason: `Invalid ML-DSA-44 public key length: expected 1312 bytes, got ${publicKey.length}`,
    };
  }

  const { t1 } = decodeMlDsa44PublicKey(publicKey);
  let largeCount = 0;
  for (const row of t1) {
    for (const coeff of row) {
      if (Math.abs(centredLiftT1(coeff)) > GAMMA2) {
        largeCount += 1;
      }
    }
  }

  const tr = shake256(publicKey, { dkLen: 64 });
  const trHex = bytesToHex(tr);
  const fingerprint = bytesToHex(sha256(publicKey));

  if (largeCount < MIN_NON_DEGENERATE_LARGE_COEFFS) {
    return {
      valid: false,
      seedVerified: false,
      largeLiftCoefficients: largeCount,
      trHex,
      fingerprint,
      reason: `Degenerate ML-DSA-44 public key rejected by centred-lift criterion: only ${largeCount}/1024 coefficients exceed GAMMA2 (${GAMMA2})`,
    };
  }

  let seedVerified = false;
  if (seedXi !== undefined) {
    if (seedXi.length !== 32) {
      return {
        valid: false,
        seedVerified: false,
        largeLiftCoefficients: largeCount,
        trHex,
        fingerprint,
        reason: `KeyGen seed xi must be exactly 32 bytes, got ${seedXi.length}`,
      };
    }
    const derived = ml_dsa44.keygen(seedXi);
    if (!bytesEqual(derived.publicKey, publicKey)) {
      return {
        valid: false,
        seedVerified: false,
        largeLiftCoefficients: largeCount,
        trHex,
        fingerprint,
        reason: "Public key does not match deterministic FIPS 204 KeyGen(xi) output",
      };
    }
    seedVerified = true;
  }

  return {
    valid: true,
    seedVerified,
    largeLiftCoefficients: largeCount,
    trHex,
    fingerprint,
  };
}

/**
 * Packs 256 canonical field coefficients (< q) as 256 little-endian u32 integers (1,024 bytes),
 * matching zero-copy SBF memory alignment inside Solana PkStateAccount PDAs.
 */
function packPolyU32Le(coeffs: readonly number[]): Uint8Array {
  const out = new Uint8Array(1024);
  const view = new DataView(out.buffer);
  for (let i = 0; i < 256; i++) {
    const c = coeffs[i]!;
    if (c < 0 || c >= Q) {
      throw new Error(`Non-canonical NTT coefficient ${c} outside [0, ${Q})`);
    }
    view.setUint32(i * 4, c, true);
  }
  return out;
}

export interface PreparedPkState {
  bytes: Uint8Array;
  hex: Hex;
  commitment: Hex;
  trHex: Hex;
  publicKeyFingerprint: Hex;
  seedVerified: boolean;
}

/**
 * Builds the deterministic 20,552-byte Solana PkStateAccount buffer and its SHA-256 commitment.
 * Layout:
 *   [0..8)        "GRIFPKV1" discriminator
 *   [8..72)       tr = SHAKE256(pk, 64)
 *   [72..4168)    t1Hat = NTT(2^13 * t1 mod q), 4 polynomials x 1,024 bytes (u32 LE)
 *   [4168..20552) AHat = ExpandA(rho) in NTT domain, 16 polynomials row-major x 1,024 bytes (u32 LE)
 */
export function prepareMlDsa44PkState(
  publicKey: Uint8Array,
  seedXi?: Uint8Array
): PreparedPkState {
  const check = validateMlDsa44PublicKey(publicKey, seedXi);
  if (!check.valid) {
    throw new Error(check.reason ?? "Invalid ML-DSA-44 public key");
  }

  const { rho, t1 } = decodeMlDsa44PublicKey(publicKey);
  const aHat = expandMatrixA(rho);
  const t1Hat = t1.map((row) => nttForward(row.map((c) => (c * (1 << D)) % Q)));
  const tr = shake256(publicKey, { dkLen: 64 });

  const bytes = new Uint8Array(PK_STATE_BYTES);
  bytes.set(PK_STATE_DISCRIMINATOR, 0);
  bytes.set(tr, 8);

  let offset = 72;
  for (let i = 0; i < K; i++) {
    bytes.set(packPolyU32Le(t1Hat[i]!), offset);
    offset += 1024;
  }
  for (let i = 0; i < K; i++) {
    for (let j = 0; j < L; j++) {
      bytes.set(packPolyU32Le(aHat[i]![j]!), offset);
      offset += 1024;
    }
  }

  return {
    bytes,
    hex: bytesToHex(bytes),
    commitment: bytesToHex(sha256(bytes)),
    trHex: check.trHex,
    publicKeyFingerprint: check.fingerprint,
    seedVerified: check.seedVerified,
  };
}

export function verifyPkStateMatchesPublicKey(
  publicKey: Uint8Array,
  candidateState: Uint8Array | Hex,
  seedXi?: Uint8Array
): { valid: boolean; expectedCommitment?: Hex; reason?: string } {
  const stateBytes =
    typeof candidateState === "string" ? hexToBytes(candidateState) : candidateState;

  if (stateBytes.length !== PK_STATE_BYTES) {
    return {
      valid: false,
      reason: `PkStateAccount must be ${PK_STATE_BYTES} bytes, got ${stateBytes.length}`,
    };
  }

  for (let i = 0; i < 8; i++) {
    if (stateBytes[i] !== PK_STATE_DISCRIMINATOR[i]) {
      return {
        valid: false,
        reason: "PkStateAccount discriminator mismatch (expected GRIFPKV1)",
      };
    }
  }

  let expected: PreparedPkState;
  try {
    expected = prepareMlDsa44PkState(publicKey, seedXi);
  } catch (err) {
    return {
      valid: false,
      reason: err instanceof Error ? err.message : "Public key validation failed",
    };
  }

  if (!bytesEqual(expected.bytes, stateBytes)) {
    return {
      valid: false,
      reason: "Candidate PkStateAccount bytes do not match deterministic prepare(pk) output",
    };
  }

  return {
    valid: true,
    expectedCommitment: expected.commitment,
  };
}
