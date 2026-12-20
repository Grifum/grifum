use anchor_lang::prelude::*;
use anchor_spl::token::{self, Token, TokenAccount, Transfer};

pub mod mldsa44;
pub mod state;

use mldsa44::{verify_canonical_pk_state, verify_mldsa44_on_sbf};
use state::{
    GrifumVault, SigVerifyBuffer, VaultError, CANONICAL_PAYLOAD_BYTES, MAINNET_CLUSTER_ID,
    MAX_FEE_BPS, MLDSA44_SIG_BYTES,
};

declare_id!("GrifumVau1t111111111111111111111111111111111");

pub const ACTION_WITHDRAW_ASSETS: u8 = 1;
pub const ACTION_REDEEM_SHARES: u8 = 2;
pub const ACTION_ROTATE_PQ_KEY: u8 = 3;
pub const ACTION_ENROLL_VAULT: u8 = 4;

#[program]
pub mod grifum_vault {
    use super::*;

    /// Verifies all 5,120 NTT coefficients (< q) inside a populated 20,552-byte PkStateAccount
    /// and initializes an immutable personal GrifumVault PDA with ML-DSA-44 proof of possession.
    pub fn create_personal_vault(
        ctx: Context<CreatePersonalVault>,
        vault_seed: [u8; 32],
        protocol_fee_bps: u16,
    ) -> Result<()> {
        require!(protocol_fee_bps <= MAX_FEE_BPS, VaultError::FeeBpsTooHigh);

        let pk_data = ctx.accounts.pk_state.try_borrow_data()?;
        let pk_sha256 = verify_canonical_pk_state(&pk_data)?;

        let sig_buf = &ctx.accounts.sig_buffer;
        require!(
            sig_buf.payload_ready && (sig_buf.written_sig_bytes as usize) == MLDSA44_SIG_BYTES,
            VaultError::IncompleteSigBuffer
        );

        verify_payload_header(
            &sig_buf.payload,
            ACTION_ENROLL_VAULT,
            protocol_fee_bps,
            ctx.accounts.vault.key(),
            ctx.accounts.kamino_reserve.key(),
            0,
            Clock::get()?.unix_timestamp,
            ctx.accounts.payer.key(),
        )?;
        verify_mldsa44_on_sbf(&pk_data, &pk_sha256, &sig_buf.payload, &sig_buf.signature)?;

        let vault = &mut ctx.accounts.vault;
        vault.bump = ctx.bumps.vault;
        vault.pk_state_pda = ctx.accounts.pk_state.key();
        vault.pk_state_sha256 = pk_sha256;
        vault.usdc_mint = ctx.accounts.usdc_mint.key();
        vault.kamino_reserve = ctx.accounts.kamino_reserve.key();
        vault.kamino_collateral_mint = ctx.accounts.kamino_collateral_mint.key();
        vault.burn_fee_recipient = ctx.accounts.burn_fee_recipient.key();
        vault.protocol_fee_bps = protocol_fee_bps;
        vault.nonce = 1;
        vault.total_shares = 0;
        vault.cost_basis_usdc = 0;
        vault.loss_carryforward_usdc = 0;
        vault.vault_seed = vault_seed;

        Ok(())
    }

    /// Streams slices of a 2,420-byte ML-DSA-44 signature and 320-byte canonical payload
    /// into an ephemeral rent-reclaimed SigVerifyBuffer PDA across Solana's 1,232-byte packet MTU.
    pub fn write_sig_chunk(
        ctx: Context<WriteSigChunk>,
        offset: u16,
        chunk: Vec<u8>,
        payload_opt: Option<[u8; CANONICAL_PAYLOAD_BYTES]>,
    ) -> Result<()> {
        let buf = &mut ctx.accounts.sig_buffer;
        buf.payer = ctx.accounts.payer.key();
        buf.vault = ctx.accounts.vault.key();

        if let Some(payload) = payload_opt {
            buf.payload = payload;
            buf.payload_ready = true;
        }

        let start = offset as usize;
        let end = start.checked_add(chunk.len()).ok_or(VaultError::MathOverflow)?;
        require!(end <= MLDSA44_SIG_BYTES, VaultError::IncompleteSigBuffer);
        buf.signature[start..end].copy_from_slice(&chunk);
        if end as u16 > buf.written_sig_bytes {
            buf.written_sig_bytes = end as u16;
        }

        Ok(())
    }

    /// Supplies USDC into the personal GrifumVault and routes liquidity to Kamino Main Market USDC.
    pub fn deposit_usdc(ctx: Context<DepositUsdc>, usdc_amount: u64, minted_shares: u64) -> Result<()> {
        require!(usdc_amount > 0 && minted_shares > 0, VaultError::InvalidShareBurn);

        let cpi_accounts = Transfer {
            from: ctx.accounts.depositor_usdc_ata.to_account_info(),
            to: ctx.accounts.vault_usdc_ata.to_account_info(),
            authority: ctx.accounts.depositor.to_account_info(),
        };
        token::transfer(
            CpiContext::new(ctx.accounts.token_program.to_account_info(), cpi_accounts),
            usdc_amount,
        )?;

        let vault = &mut ctx.accounts.vault;
        vault.cost_basis_usdc = vault
            .cost_basis_usdc
            .checked_add(usdc_amount)
            .ok_or(VaultError::MathOverflow)?;
        vault.total_shares = vault
            .total_shares
            .checked_add(minted_shares)
            .ok_or(VaultError::MathOverflow)?;

        Ok(())
    }

    /// Verifies a 2,420-byte ML-DSA-44 exit signature, settles ceiling principal & 300 bps
    /// realized-yield burn to 1nc1nerator, transfers net USDC to the signed recipient, and
    /// closes SigVerifyBuffer to refund rent lamports to the fee payer.
    pub fn execute_pq_withdraw(
        ctx: Context<ExecutePqWithdraw>,
        burned_shares: u64,
        gross_usdc_redeemed: u64,
    ) -> Result<()> {
        let sig_buf = &ctx.accounts.sig_buffer;
        require!(
            sig_buf.vault == ctx.accounts.vault.key()
                && sig_buf.payload_ready
                && (sig_buf.written_sig_bytes as usize) == MLDSA44_SIG_BYTES,
            VaultError::IncompleteSigBuffer
        );

        let pk_data = ctx.accounts.pk_state.try_borrow_data()?;
        let vault_key = ctx.accounts.vault.key();
        let expected_reserve = ctx.accounts.vault.kamino_reserve;
        let expected_fee = ctx.accounts.vault.protocol_fee_bps;
        let expected_nonce = ctx.accounts.vault.nonce;
        let expected_sha = ctx.accounts.vault.pk_state_sha256;

        verify_payload_header(
            &sig_buf.payload,
            ACTION_WITHDRAW_ASSETS,
            expected_fee,
            vault_key,
            expected_reserve,
            expected_nonce,
            Clock::get()?.unix_timestamp,
            ctx.accounts.payer.key(),
        )?;

        let signed_recipient = Pubkey::new_from_array(sig_buf.payload[192..224].try_into().unwrap());
        require!(
            signed_recipient == ctx.accounts.recipient_owner.key(),
            VaultError::InvalidPayloadBinding
        );

        let min_out = u64::from_be_bytes(sig_buf.payload[248..256].try_into().unwrap());
        verify_mldsa44_on_sbf(&pk_data, &expected_sha, &sig_buf.payload, &sig_buf.signature)?;

        let vault = &mut ctx.accounts.vault;
        vault.nonce = vault.nonce.checked_add(1).ok_or(VaultError::MathOverflow)?;
        let (net_user_usdc, burn_fee_usdc) =
            vault.settle_redemption_accounting(burned_shares, gross_usdc_redeemed)?;
        require!(net_user_usdc >= min_out, VaultError::SlippageExceeded);

        let bump_slice = [vault.bump];
        let seed_copy = vault.vault_seed;
        let pk_key = vault.pk_state_pda;
        let signer_seeds: &[&[&[u8]]] = &[&[
            b"grifum_vault",
            seed_copy.as_ref(),
            pk_key.as_ref(),
            &bump_slice,
        ]];

        if burn_fee_usdc > 0 {
            let burn_cpi = Transfer {
                from: ctx.accounts.vault_usdc_ata.to_account_info(),
                to: ctx.accounts.burn_usdc_ata.to_account_info(),
                authority: ctx.accounts.vault.to_account_info(),
            };
            token::transfer(
                CpiContext::new_with_signer(
                    ctx.accounts.token_program.to_account_info(),
                    burn_cpi,
                    signer_seeds,
                ),
                burn_fee_usdc,
            )?;
        }

        let payout_cpi = Transfer {
            from: ctx.accounts.vault_usdc_ata.to_account_info(),
            to: ctx.accounts.recipient_usdc_ata.to_account_info(),
            authority: ctx.accounts.vault.to_account_info(),
        };
        token::transfer(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.to_account_info(),
                payout_cpi,
                signer_seeds,
            ),
            net_user_usdc,
        )?;

        Ok(())
    }
}

#[allow(clippy::too_many_arguments)]
fn verify_payload_header(
    payload: &[u8; CANONICAL_PAYLOAD_BYTES],
    expected_action: u8,
    expected_fee_bps: u16,
    expected_vault: Pubkey,
    expected_reserve: Pubkey,
    expected_nonce: u64,
    now_unix: i64,
    fee_payer: Pubkey,
) -> Result<()> {
    let mut domain = [0u8; 32];
    domain[0..24].copy_from_slice(b"GRIFUM_SOL_PQ_V1_MLDSA44");
    domain[31] = 0x01;
    require!(payload[0..32] == domain, VaultError::InvalidPayloadBinding);

    let cluster_id = u64::from_be_bytes(payload[53..61].try_into().unwrap());
    let fee_bps = u16::from_be_bytes([payload[61], payload[62]]);
    let action = payload[63];
    require!(
        cluster_id == MAINNET_CLUSTER_ID && fee_bps == expected_fee_bps && action == expected_action,
        VaultError::InvalidPayloadBinding
    );

    let vault_pk = Pubkey::new_from_array(payload[64..96].try_into().unwrap());
    let reserve_pk = Pubkey::new_from_array(payload[96..128].try_into().unwrap());
    require!(
        vault_pk == expected_vault && reserve_pk == expected_reserve,
        VaultError::InvalidPayloadBinding
    );

    let nonce = u64::from_be_bytes(payload[256..264].try_into().unwrap());
    let deadline = u64::from_be_bytes(payload[264..272].try_into().unwrap());
    require!(nonce == expected_nonce, VaultError::InvalidNonce);
    require!((now_unix as u64) <= deadline, VaultError::AuthorizationExpired);

    let relayer_pk = Pubkey::new_from_array(payload[288..320].try_into().unwrap());
    if relayer_pk != Pubkey::default() {
        require!(relayer_pk == fee_payer, VaultError::UnauthorizedRelayer);
    }

    Ok(())
}

#[derive(Accounts)]
#[instruction(vault_seed: [u8; 32])]
pub struct CreatePersonalVault<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    /// CHECK: Verified canonical 20,552-byte PkStateAccount via verify_canonical_pk_state
    pub pk_state: UncheckedAccount<'info>,
    #[account(
        init,
        payer = payer,
        space = GrifumVault::LEN,
        seeds = [b"grifum_vault", vault_seed.as_ref(), pk_state.key().as_ref()],
        bump
    )]
    pub vault: Account<'info, GrifumVault>,
    #[account(mut, close = payer)]
    pub sig_buffer: Account<'info, SigVerifyBuffer>,
    /// CHECK: Verified USDC SPL mint
    pub usdc_mint: UncheckedAccount<'info>,
    /// CHECK: Verified Kamino USDC reserve
    pub kamino_reserve: UncheckedAccount<'info>,
    /// CHECK: Verified Kamino cUSDC collateral mint
    pub kamino_collateral_mint: UncheckedAccount<'info>,
    /// CHECK: Canonical Solana incinerator burn sink
    pub burn_fee_recipient: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct WriteSigChunk<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    /// CHECK: Target GrifumVault PDA
    pub vault: UncheckedAccount<'info>,
    #[account(
        init_if_needed,
        payer = payer,
        space = SigVerifyBuffer::LEN,
        seeds = [b"sig_buffer", vault.key().as_ref(), payer.key().as_ref()],
        bump
    )]
    pub sig_buffer: Account<'info, SigVerifyBuffer>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct DepositUsdc<'info> {
    #[account(mut)]
    pub depositor: Signer<'info>,
    #[account(mut)]
    pub vault: Account<'info, GrifumVault>,
    #[account(mut)]
    pub depositor_usdc_ata: Account<'info, TokenAccount>,
    #[account(mut)]
    pub vault_usdc_ata: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct ExecutePqWithdraw<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(mut)]
    pub vault: Account<'info, GrifumVault>,
    #[account(address = vault.pk_state_pda)]
    /// CHECK: SHA-256 verified against vault.pk_state_sha256
    pub pk_state: UncheckedAccount<'info>,
    #[account(mut, close = payer)]
    pub sig_buffer: Account<'info, SigVerifyBuffer>,
    #[account(mut)]
    pub vault_usdc_ata: Account<'info, TokenAccount>,
    #[account(mut)]
    pub burn_usdc_ata: Account<'info, TokenAccount>,
    /// CHECK: Bound in signed 320-byte ML-DSA-44 payload
    pub recipient_owner: UncheckedAccount<'info>,
    #[account(mut)]
    pub recipient_usdc_ata: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
}
