import { sha256 } from "@noble/hashes/sha2.js";
import { shake256 } from "@noble/hashes/sha3.js";
import { ml_dsa44, ml_dsa65 } from "@noble/post-quantum/ml-dsa.js";
import { bytesToHex, hexToBytes, type Hex } from "@grifum/config";
import { ML_DSA_SPECS, type PqAlgorithm } from "./constants.js";
import {
  encodeCanonicalAuthorization,
  type CanonicalAuthorizationInput,
} from "./encoding.js";
import { validateMlDsa44PublicKey } from "./pkstate.js";

export interface GrifumPqKeyPair {
  algorithm: PqAlgorithm;
  seed: Uint8Array;
  publicKey: Uint8Array;
  secretKey: Uint8Array;
  publicKeyHex: Hex;
  fingerprint: Hex;
  trHex: Hex;
}

function getPlatformRandomBytes(length: number): Uint8Array {
  if (
    typeof globalThis.crypto === "undefined" ||
    typeof globalThis.crypto.getRandomValues !== "function"
  ) {
    throw new Error("Platform CSPRNG (crypto.getRandomValues) is unavailable");
  }
  const buf = new Uint8Array(length);
  globalThis.crypto.getRandomValues(buf);
  return buf;
}

export function zeroizeBytes(buf: Uint8Array): void {
  buf.fill(0);
}

export function generatePqKeyPair(
  algorithm: PqAlgorithm = "ML-DSA-44",
  deterministicSeed?: Uint8Array
): GrifumPqKeyPair {
  const spec = ML_DSA_SPECS[algorithm];
  if (!spec) {
    throw new Error(`Unsupported post-quantum signature algorithm: ${String(algorithm)}`);
  }

  const seed = deterministicSeed
    ? new Uint8Array(deterministicSeed)
    : getPlatformRandomBytes(spec.seedBytes);

  if (seed.length !== spec.seedBytes) {
    throw new Error(
      `${algorithm} seed must be exactly ${spec.seedBytes} bytes, got ${seed.length}`
    );
  }

  const impl = algorithm === "ML-DSA-44" ? ml_dsa44 : ml_dsa65;
  const { publicKey, secretKey } = impl.keygen(seed);

  if (algorithm === "ML-DSA-44") {
    const check = validateMlDsa44PublicKey(publicKey, seed);
    if (!check.valid) {
      throw new Error(check.reason ?? "Generated ML-DSA-44 key failed integrity check");
    }
  }

  const tr = shake256(publicKey, { dkLen: 64 });

  return {
    algorithm,
    seed,
    publicKey,
    secretKey,
    publicKeyHex: bytesToHex(publicKey),
    fingerprint: bytesToHex(sha256(publicKey)),
    trHex: bytesToHex(tr),
  };
}

export function signPqMessage(
  message: Uint8Array,
  secretKey: Uint8Array,
  algorithm: PqAlgorithm = "ML-DSA-44"
): Uint8Array {
  const spec = ML_DSA_SPECS[algorithm];
  if (!spec) {
    throw new Error(`Unsupported post-quantum signature algorithm: ${String(algorithm)}`);
  }
  if (secretKey.length !== spec.secretKeyBytes) {
    throw new Error(
      `${algorithm} secret key must be ${spec.secretKeyBytes} bytes, got ${secretKey.length}`
    );
  }

  const impl = algorithm === "ML-DSA-44" ? ml_dsa44 : ml_dsa65;
  const signature = impl.sign(message, secretKey);
  if (signature.length !== spec.signatureBytes) {
    throw new Error(`Unexpected ${algorithm} signature length: ${signature.length}`);
  }
  return signature;
}

export function verifyPqSignature(
  signature: Uint8Array | Hex,
  message: Uint8Array | Hex,
  publicKey: Uint8Array | Hex,
  algorithm: PqAlgorithm = "ML-DSA-44"
): boolean {
  const spec = ML_DSA_SPECS[algorithm];
  if (!spec) return false;

  try {
    const sigBytes = typeof signature === "string" ? hexToBytes(signature) : signature;
    const msgBytes = typeof message === "string" ? hexToBytes(message) : message;
    const pkBytes = typeof publicKey === "string" ? hexToBytes(publicKey) : publicKey;

    if (
      sigBytes.length !== spec.signatureBytes ||
      pkBytes.length !== spec.publicKeyBytes
    ) {
      return false;
    }

    if (algorithm === "ML-DSA-44") {
      const check = validateMlDsa44PublicKey(pkBytes);
      if (!check.valid) return false;
    }

    const impl = algorithm === "ML-DSA-44" ? ml_dsa44 : ml_dsa65;
    return impl.verify(sigBytes, msgBytes, pkBytes);
  } catch {
    return false;
  }
}

export interface SignedVaultAuthorization {
  message: Uint8Array;
  messageHex: Hex;
  signature: Uint8Array;
  signatureHex: Hex;
  digest: Hex;
}

export function signVaultAuthorization(
  input: CanonicalAuthorizationInput,
  secretKey: Uint8Array,
  algorithm: PqAlgorithm = "ML-DSA-44"
): SignedVaultAuthorization {
  const message = encodeCanonicalAuthorization(input);
  const signature = signPqMessage(message, secretKey, algorithm);
  return {
    message,
    messageHex: bytesToHex(message),
    signature,
    signatureHex: bytesToHex(signature),
    digest: bytesToHex(sha256(message)),
  };
}
