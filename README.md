# Grifum

**Post-Quantum USDC Yield Vaults on Solana Mainnet (`grifum.xyz`)**

Grifum is open-source non-custodial infrastructure on Solana that routes SPL USDC into the Kamino Main Market lending reserve while binding personal vault exit authorization to onchain **NIST FIPS 204 ML-DSA-44** lattice signatures.

- **Website & Earn App:** [https://grifum.xyz](https://grifum.xyz)
- **Protocol Specification:** [https://grifum.xyz/protocol/](https://grifum.xyz/protocol/)
- **Live Solana Telemetry:** [https://grifum.xyz/transparency/](https://grifum.xyz/transparency/)
- **Documentation & CLI:** [https://grifum.xyz/docs/](https://grifum.xyz/docs/)
- **Changelog:** [https://grifum.xyz/changelog/](https://grifum.xyz/changelog/)
- **OpenAPI 3.1 Telemetry Spec:** [https://grifum.xyz/openapi.json](https://grifum.xyz/openapi.json)
- **GitHub Repository:** [https://github.com/Grifum/grifum](https://github.com/Grifum/grifum)
- **X:** [https://x.com/usegrifum](https://x.com/usegrifum)

## Architecture Overview

Every standard Solana wallet exposes all 32 bytes of its Ed25519 public key directly inside its Base58 address. Grifum separates everyday Solana fee payment (`Ed25519`) from vault withdrawal authority (`ML-DSA-44`):

1. **`programs/grifum-vault` (Anchor 0.31 SBF):**
   - `PkStateAccount` PDA (`20,552` bytes): zero-copy public-key state storing `tr` (`64 B`), `t1Hat` (`4 KB`), and `AHat` (`16 KB`) in little-endian `u32` NTT form strictly checked `< q = 8,380,417` and pinned by SHA-256 commitment.
   - `SigVerifyBuffer` PDA (`2,813` bytes): ephemeral reassembly buffer that streams `2,420`-byte ML-DSA-44 signatures across three MTU-safe `820`-byte chunks (`<= 1,232 B` Solana UDP packet limit) and refunds rent upon exit.
   - `GrifumVault` PDA (`263` bytes): isolated per-user vault state with zero admin upgrade or pause keys, ceiling principal protection (`0 bps` principal fee), loss carryforward, and `300 bps` (`3.00%`) net realized-yield burn routed to `1nc1nerator11111111111111111111111111111111`.
2. **`packages/crypto` (`@grifum/crypto`):**
   - Pure TypeScript FIPS 204 ML-DSA-44/65 key generation, `20,552`-byte `PkStateAccount` builder, canonical `320`-byte (`10 x 32 B`) Solana vault authorization encoder, Argon2id + AES-256-GCM encrypted backups (`grifum-pq-backup-v1`), and FIPS 203 ML-KEM-768 device-transfer envelopes.
3. **`packages/sdk` (`@grifum/sdk`):**
   - Zero-dependency RFC 8032 Ed25519 off-curve PDA derivation (`findProgramAddressSync`), unsigned Solana Legacy transaction serializer, Kamino Main Market USDC supply/withdraw instruction builders, live RPC + Kamino reserve telemetry client, and standalone unhosted recovery CLI.
4. **`apps/web` (`@grifum/web`) & `worker/`:**
   - Next.js 15 static-exportable web interface supporting Phantom, Solflare, Backpack, and OKX Solana wallets, paired with a stateless Cloudflare Worker serving read-only Solana RPC and Kamino Main Market telemetry.

## Verified Solana Mainnet Addresses

| Role | Address |
| :- | :- |
| SPL USDC Mint (`6` decimals) | `EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v` |
| Kamino Lending Program (`KLend`) | `KLend2g3cP87fffoy8q1mQqGKjrxjC8boSyAYavgmjD` |
| Kamino Main Market | `7u3HeHxYDLhnCoErrtycNokbQYbWGzLs6JSDqGAv5PfF` |
| Kamino USDC Reserve | `D6q6wuQSrifJKZYpR1M8R4YawnLDtDsMmWM1NbBmgJ59` |
| Kamino USDC Liquidity Vault | `Bgq7trRgVMeq33yt235zM2onQ4bRDBsY5EWiTetF4qw6` |
| Kamino Collateral Mint (`cUSDC`) | `B8V6WVjPxW1UGwVDfxH2d2r8SyT4cqn7dQRK6XneVa7D` |
| Solana Canonical Burn Sink | `1nc1nerator11111111111111111111111111111111` |
| `$GRIFU` SPL Token Mint | [`6ggiPAwj6ZEMtforUXebFMmdjUeZPYk5X1CDbuxdpump`](https://solscan.io/token/6ggiPAwj6ZEMtforUXebFMmdjUeZPYk5X1CDbuxdpump) · [Buy on Pump.fun](https://pump.fun/coin/6ggiPAwj6ZEMtforUXebFMmdjUeZPYk5X1CDbuxdpump) |

## Local Development & Verification

```bash
pnpm install
pnpm test
pnpm typecheck
pnpm build:web
```

## Standalone Unhosted Recovery CLI

```bash
pnpm cli keygen out=./vault-backup.json passphrase=your-strong-passphrase
pnpm cli verify-backup file=./vault-backup.json passphrase=your-strong-passphrase
pnpm cli status rpc=https://api.mainnet-beta.solana.com
```

## License

MIT License. See [LICENSE](./LICENSE).
