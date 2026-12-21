# Changelog

All notable changes to the Grifum open-source monorepo are documented in this file.

## [v0.2.2](https://github.com/Grifum/grifum/releases/tag/v0.2.2) · 2026-12-21

### Added
- `@grifum/sdk` & `/transparency`: Read-only Solana Mainnet wallet and position scanner (`SolanaRpcClient.inspectWalletPosition`) querying live `SOL`, `SPL USDC`, Kamino `cUSDC` shares, and `$GRIFU` balances for any Base58 address without requiring wallet connection.
- `@grifum/crypto` & `/lab`: Solana `1,232`-byte UDP MTU signature chunking (`chunkMlDsa44SignatureForSolanaMtu` and `reassembleMlDsa44SignatureFromChunks`), slicing live `2,420`-byte FIPS 204 `ML-DSA-44` signatures into `820 B + 820 B + 780 B` `SigVerifyBuffer` packets with SHA-256 verification.
- `@grifum/web`: Live Solana Mainnet `RedeemReserveCollateral` preflight simulation (`Simulate Redeem`) on `/app/withdraw`.

## [v0.2.1](https://github.com/Grifum/grifum/releases/tag/v0.2.1) · 2026-12-21

### Added
- `@grifum/sdk`: Live Solana Mainnet transaction preflight simulator (`SolanaRpcClient.simulateLegacyTransaction`) parsing validator compute units, Kamino Scope Oracle `USDC` price logs, and CPI instruction stages (`CreateIdempotent`, `RefreshReserve`, `DepositReserveLiquidity`, `RedeemReserveCollateral`).
- `@grifum/sdk`: Zero-dependency `LegacyWalletTransactionAdapter` (`createLegacyWalletTransactionAdapter`) providing `.serialize()` and `.serializeMessage()` compatibility across Solflare, Backpack, OKX, Coinbase, and Phantom wallets.
- `@grifum/web`: Interactive `Simulate on Mainnet` validator dry-run inspector on `/app/deposit` (usable both before and after wallet connection) plus automatic onchain Kamino `cUSDC` redemption upon `2,420`-byte `ML-DSA-44` exit verification.

## [v0.2.0](https://github.com/Grifum/grifum/releases/tag/v0.2.0) · 2026-12-20

### Added
- `programs/grifum-vault`: Anchor 0.31 Solana SBF personal vault architecture with `20,552`-byte zero-copy `PkStateAccount` PDAs (`5,120` little-endian `u32` NTT slots strictly bounded `< q = 8,380,417` and pinned by SHA-256 commitment).
- `programs/grifum-vault`: MTU-safe `SigVerifyBuffer` PDA streaming `2,420`-byte NIST FIPS 204 ML-DSA-44 signatures across three `820`-byte chunks within Solana's `1,232`-byte UDP transaction ceiling, with rent refund upon exit.
- `programs/grifum-vault`: Ceiling principal protection (`0 bps` principal fee), loss carryforward across withdrawals, and `300 bps` (`3.00%`) net positive realized-yield burn routed to `1nc1nerator11111111111111111111111111111111`.
- `@grifum/config`: Pure TypeScript Base58/hex primitives and verified Solana Mainnet registry (`USDC`, Kamino `KLend`, Main Market, USDC Reserve, `cUSDC` Mint, Scope Oracle, and Incinerator Burn Sink).
- `@grifum/crypto`: Pure FIPS 204 ML-DSA-44/65 key generation, `20,552`-byte `PkStateAccount` builder, canonical `320`-byte (`10 x 32 B`) Solana vault authorization encoder, Argon2id + AES-256-GCM encrypted backups (`grifum-pq-backup-v1`), and FIPS 203 ML-KEM-768 device-transfer envelopes.
- `@grifum/sdk`: Zero-dependency RFC 8032 Ed25519 off-curve `findProgramAddressSync`, unsigned Solana Legacy transaction serializer, Kamino Main Market USDC supply/withdraw instruction builders, live RPC + Kamino telemetry client, and standalone unhosted CLI (`keygen`, `verify-backup`, `status`, `sign-exit`).
- `@grifum/web` & `worker/`: Next.js 15 static-exportable web workspace supporting Phantom, Solflare, Backpack, and OKX Solana wallets, paired with read-only OpenAPI 3.1 edge telemetry (`/api/telemetry`, `/openapi.json`, `/feed.xml`).
