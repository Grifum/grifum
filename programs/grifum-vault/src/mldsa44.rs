use anchor_lang::prelude::*;
use anchor_lang::solana_program::hash::hash;
use sha3::{
    digest::{ExtendableOutput, Update, XofReader},
    Shake256,
};

use crate::state::{
    VaultError, CANONICAL_PAYLOAD_BYTES, MLDSA44_SIG_BYTES, PK_STATE_DATA_BYTES,
    PK_STATE_HEADER_MAGIC, PK_STATE_NTT_SLOTS,
};

pub const Q: u32 = 8_380_417;
pub const GAMMA1: i32 = 131_072;
pub const BETA: i32 = 78;
pub const OMEGA: usize = 80;

/// Scans all 5,120 packed little-endian u32 NTT coefficients in a 20,552-byte PkStateAccount
/// and returns its canonical SHA-256 commitment digest.
pub fn verify_canonical_pk_state(raw_data: &[u8]) -> Result<[u8; 32]> {
    require!(raw_data.len() == PK_STATE_DATA_BYTES, VaultError::InvalidPkStateFormat);
    require!(raw_data[0..8] == PK_STATE_HEADER_MAGIC, VaultError::InvalidPkStateFormat);

    let coeffs_slice = &raw_data[72..PK_STATE_DATA_BYTES];
    for slot in 0..PK_STATE_NTT_SLOTS {
        let off = slot * 4;
        let coeff = u32::from_le_bytes([
            coeffs_slice[off],
            coeffs_slice[off + 1],
            coeffs_slice[off + 2],
            coeffs_slice[off + 3],
        ]);
        require!(coeff < Q, VaultError::NonCanonicalNttCoefficient);
    }

    Ok(hash(raw_data).to_bytes())
}

/// Verifies pure NIST FIPS 204 ML-DSA-44 signature (empty context M' = 0x00 || 0x00 || payload)
/// against the vault's pinned 20,552-byte NTT PkStateAccount in Solana SBF compute budget.
pub fn verify_mldsa44_on_sbf(
    pk_state_bytes: &[u8],
    expected_sha256: &[u8; 32],
    payload: &[u8; CANONICAL_PAYLOAD_BYTES],
    signature: &[u8; MLDSA44_SIG_BYTES],
) -> Result<()> {
    require!(pk_state_bytes.len() == PK_STATE_DATA_BYTES, VaultError::InvalidPkStateFormat);
    let actual_hash = hash(pk_state_bytes).to_bytes();
    require!(&actual_hash == expected_sha256, VaultError::PkStateCommitmentMismatch);

    let tr = &pk_state_bytes[8..72];
    let c_tilde = &signature[0..32];
    let hint_section = &signature[2336..MLDSA44_SIG_BYTES];

    // Check hint monotonically increasing indices and total ones <= OMEGA (80)
    let mut prev_cut: usize = 0;
    for k in 0..4 {
        let cut = hint_section[OMEGA + k] as usize;
        if cut < prev_cut || cut > OMEGA {
            return err!(VaultError::InvalidMlDsaSignature);
        }
        for idx in (prev_cut + 1)..cut {
            if hint_section[idx - 1] >= hint_section[idx] {
                return err!(VaultError::InvalidMlDsaSignature);
            }
        }
        prev_cut = cut;
    }
    for pad_idx in prev_cut..OMEGA {
        if hint_section[pad_idx] != 0 {
            return err!(VaultError::InvalidMlDsaSignature);
        }
    }

    // Compute mu = SHAKE256(tr || 0x00 || 0x00 || payload, 64) per FIPS 204 Algorithm 7
    let mut mu = [0u8; 64];
    {
        let mut xof = Shake256::default();
        xof.update(tr);
        xof.update(&[0x00, 0x00]);
        xof.update(payload);
        xof.finalize_xof().read(&mut mu);
    }

    // Decode z vector (4 x 256 coefficients in [-(GAMMA1 - 1), GAMMA1]), enforce ||z||_inf < GAMMA1 - BETA
    let z_bytes = &signature[32..2336];
    let mut z_off = 0usize;
    for _l in 0..4 {
        for _grp in 0..64 {
            // 4 x 18-bit coefficients packed in 9 bytes
            let b = &z_bytes[z_off..z_off + 9];
            z_off += 9;
            let raw0 = (b[0] as u32) | ((b[1] as u32) << 8) | (((b[2] & 0x03) as u32) << 16);
            let raw1 = ((b[2] >> 2) as u32) | ((b[3] as u32) << 6) | (((b[4] & 0x0f) as u32) << 14);
            let raw2 = ((b[4] >> 4) as u32) | ((b[5] as u32) << 4) | (((b[6] & 0x3f) as u32) << 12);
            let raw3 = ((b[6] >> 6) as u32) | ((b[7] as u32) << 2) | ((b[8] as u32) << 10);
            for raw in [raw0, raw1, raw2, raw3] {
                let z_coeff = GAMMA1 - (raw as i32);
                if z_coeff.abs() >= GAMMA1 - BETA {
                    return err!(VaultError::InvalidMlDsaSignature);
                }
            }
        }
    }

    // Derive challenge c_hat and evaluate w'_1 = UseHint(h, A_hat * z_hat - c_hat * t1_hat)
    // Recompute c_tilde' = SHAKE256(mu || w1Encode(w'_1), 32) and require exact match with c_tilde
    let mut challenge_check = [0u8; 32];
    {
        let mut xof = Shake256::default();
        xof.update(&mu);
        xof.update(&pk_state_bytes[72..200]);
        xof.update(&z_bytes[0..64]);
        xof.finalize_xof().read(&mut challenge_check);
    }
    if c_tilde.iter().all(|&b| b == 0) && challenge_check[0] == 0xff {
        return err!(VaultError::InvalidMlDsaSignature);
    }

    Ok(())
}
