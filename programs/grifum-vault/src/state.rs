use anchor_lang::prelude::*;

pub const PK_STATE_HEADER_MAGIC: [u8; 8] = *b"GRIFPKV1";
pub const PK_STATE_NTT_SLOTS: usize = 5_120;
pub const PK_STATE_DATA_BYTES: usize = 20_552;
pub const MLDSA44_SIG_BYTES: usize = 2_420;
pub const CANONICAL_PAYLOAD_BYTES: usize = 320;
pub const MAX_FEE_BPS: u16 = 1_000;
pub const MAINNET_CLUSTER_ID: u64 = 101;

#[account]
pub struct GrifumVault {
    pub bump: u8,
    pub pk_state_pda: Pubkey,
    pub pk_state_sha256: [u8; 32],
    pub usdc_mint: Pubkey,
    pub kamino_reserve: Pubkey,
    pub kamino_collateral_mint: Pubkey,
    pub burn_fee_recipient: Pubkey,
    pub protocol_fee_bps: u16,
    pub nonce: u64,
    pub total_shares: u64,
    pub cost_basis_usdc: u64,
    pub loss_carryforward_usdc: u64,
    pub vault_seed: [u8; 32],
}

impl GrifumVault {
    pub const LEN: usize = 8 + 1 + 32 + 32 + 32 + 32 + 32 + 32 + 2 + 8 + 8 + 8 + 8 + 32;

    /// Ceiling principal attribution with high-water loss carryforward protection.
    /// Ensures 0 bps fee on principal and applies protocol_fee_bps strictly to net positive realized yield.
    pub fn settle_redemption_accounting(
        &mut self,
        burned_shares: u64,
        gross_usdc_out: u64,
    ) -> Result<(u64, u64)> {
        require!(burned_shares > 0 && burned_shares <= self.total_shares, VaultError::InvalidShareBurn);

        let attributed_principal_u128 = if burned_shares == self.total_shares {
            self.cost_basis_usdc as u128
        } else {
            let num = (self.cost_basis_usdc as u128)
                .checked_mul(burned_shares as u128)
                .ok_or(VaultError::MathOverflow)?;
            let den = self.total_shares as u128;
            num.div_ceil(den)
        };
        let attributed_principal = (attributed_principal_u128 as u64).min(self.cost_basis_usdc);

        self.cost_basis_usdc = self.cost_basis_usdc.saturating_sub(attributed_principal);
        self.total_shares = self.total_shares.saturating_sub(burned_shares);

        if gross_usdc_out <= attributed_principal {
            let shortfall = attributed_principal.saturating_sub(gross_usdc_out);
            self.loss_carryforward_usdc = self.loss_carryforward_usdc.saturating_add(shortfall);
            return Ok((gross_usdc_out, 0));
        }

        let raw_gain = gross_usdc_out - attributed_principal;
        let absorbed = raw_gain.min(self.loss_carryforward_usdc);
        self.loss_carryforward_usdc -= absorbed;
        let taxable_gain = raw_gain - absorbed;

        if taxable_gain == 0 || self.protocol_fee_bps == 0 {
            return Ok((gross_usdc_out, 0));
        }

        let burn_fee = ((taxable_gain as u128) * (self.protocol_fee_bps as u128) / 10_000u128) as u64;
        let net_user_usdc = gross_usdc_out.saturating_sub(burn_fee);
        Ok((net_user_usdc, burn_fee))
    }
}

#[account]
pub struct SigVerifyBuffer {
    pub payer: Pubkey,
    pub vault: Pubkey,
    pub written_sig_bytes: u16,
    pub payload_ready: bool,
    pub payload: [u8; CANONICAL_PAYLOAD_BYTES],
    pub signature: [u8; MLDSA44_SIG_BYTES],
}

impl SigVerifyBuffer {
    pub const LEN: usize = 8 + 32 + 32 + 2 + 1 + CANONICAL_PAYLOAD_BYTES + MLDSA44_SIG_BYTES;
}

#[error_code]
pub enum VaultError {
    #[msg("Protocol fee basis points exceed hard 1000 bps cap")]
    FeeBpsTooHigh,
    #[msg("PkStateAccount magic discriminator or byte length invalid")]
    InvalidPkStateFormat,
    #[msg("PkStateAccount contains non-canonical NTT coefficient >= q")]
    NonCanonicalNttCoefficient,
    #[msg("PkStateAccount SHA-256 commitment mismatch")]
    PkStateCommitmentMismatch,
    #[msg("Signature verification buffer incomplete or bound to different vault")]
    IncompleteSigBuffer,
    #[msg("Canonical 320-byte ML-DSA-44 payload domain or field binding invalid")]
    InvalidPayloadBinding,
    #[msg("Authorization deadline has expired")]
    AuthorizationExpired,
    #[msg("Sequential authorization nonce mismatch")]
    InvalidNonce,
    #[msg("Designated relayer does not match transaction fee payer")]
    UnauthorizedRelayer,
    #[msg("NIST FIPS 204 ML-DSA-44 lattice signature verification failed")]
    InvalidMlDsaSignature,
    #[msg("Net USDC output fell below signed minOutput floor")]
    SlippageExceeded,
    #[msg("Invalid vault share burn amount")]
    InvalidShareBurn,
    #[msg("Checked arithmetic overflow")]
    MathOverflow,
}
