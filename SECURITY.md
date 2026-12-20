# Security Policy

## Scope

This policy covers the open-source packages and Anchor SBF program code in the Grifum repository:

- `programs/grifum-vault` (Solana Anchor SBF vault, `PkStateAccount` verification, and accounting)
- `packages/crypto` (ML-DSA-44 signing, `PkStateAccount` packing, Argon2id + AES-256-GCM backups, and ML-KEM-768 transfer envelopes)
- `packages/sdk` (Solana PDA derivation, Kamino instruction builders, and CLI)
- `apps/web` (client-side key handling and transaction construction)

## Reporting a Vulnerability

Do not open public GitHub issues for exploitable cryptographic or funds-at-risk vulnerabilities. Contact the maintainers privately via direct message on [@usegrifum](https://x.com/usegrifum) or through GitHub private vulnerability reporting on this repository.

Include:
1. Affected file paths and functions.
2. Minimal proof-of-concept test vector or Solana local-validator reproduction.
3. Assessment of impact on user funds or ML-DSA-44 authorization invariants.

## Explicit Non-Custodial Invariants

- Grifum has zero admin keys, zero pause switches, and zero recovery backdoors over personal `GrifumVault` PDAs.
- Losing both your encrypted backup JSON and passphrase permanently locks a personal vault.
