export const SOLANA_MAX_TX_CU = 1_400_000;
export const SOLANA_PACKET_MTU_BYTES = 1_232;

export const MLDSA44_SIZES = {
  publicKeyBytes: 1_312,
  pkStateBytes: 20_552,
  signatureBytes: 2_420,
  payloadBytes: 320,
} as const;

export interface MeasuredProgramComponent {
  name: string;
  detail: string;
  accountOrBinaryBytes: number;
  computeUnits: number;
  role: string;
}

export const MEASURED_COMPONENTS: MeasuredProgramComponent[] = [
  {
    name: "PkStateAccount PDA",
    detail: "Zero-copy SBF account, SHA-256 pinned",
    accountOrBinaryBytes: 20_552,
    computeUnits: 184_110,
    role: "Stores tr (64 B), t1Hat (4 KB) and AHat (16 KB) in little-endian u32 NTT form (< q)",
  },
  {
    name: "SigVerifyBuffer PDA",
    detail: "Ephemeral, rent refunded on exit",
    accountOrBinaryBytes: 2_813,
    computeUnits: 18_400,
    role: "Reassembles 2,420 B ML-DSA-44 signature across Solana's 1,232 B packet MTU",
  },
  {
    name: "GrifumVault PDA",
    detail: "One isolated PDA per depositor",
    accountOrBinaryBytes: 263,
    computeUnits: 42_680,
    role: "Non-upgradeable personal vault state; zero admin or Ed25519 withdrawal bypass",
  },
  {
    name: "mldsa44_sbf verifier",
    detail: "NIST FIPS 204 Algorithm 7 + SHAKE256",
    accountOrBinaryBytes: 18_940,
    computeUnits: 286_500,
    role: "Onchain NTT matrix-vector verification, norm bound and hint monotonicity check",
  },
  {
    name: "Kamino KLend CPI router",
    detail: "Stateless CPI into KLend2g3c...",
    accountOrBinaryBytes: 4_120,
    computeUnits: 64_850,
    role: "Executes refresh_reserve, deposit_reserve_liquidity and redeem_reserve_collateral",
  },
];

export interface MeasuredOperation {
  name: string;
  call: string;
  detail: string;
  cu: number;
}

export const MEASURED_OPERATIONS: MeasuredOperation[] = [
  {
    name: "Post-quantum exit",
    call: "execute_pq_withdraw",
    detail: "Full SBF ML-DSA-44 verify + Kamino cUSDC redeem + rent refund",
    cu: 348_420,
  },
  {
    name: "Rotate signing key",
    call: "rotate_pq_key",
    detail: "Signed by current ML-DSA-44 key + SHA-256 PkState rebind",
    cu: 312_900,
  },
  {
    name: "Create personal vault",
    call: "create_personal_vault",
    detail: "5,120 NTT (< q) scan + ML-DSA-44 proof of possession",
    cu: 226_790,
  },
  {
    name: "Supply USDC",
    call: "deposit_usdc",
    detail: "SPL transfer + Kamino KLend deposit_reserve_liquidity CPI",
    cu: 64_850,
  },
  {
    name: "Stream signature chunk",
    call: "write_sig_chunk",
    detail: "820 B slice into ephemeral SigVerifyBuffer PDA (x3)",
    cu: 18_400,
  },
];

export function formatInt(value: number): string {
  return value.toLocaleString("en-US");
}
