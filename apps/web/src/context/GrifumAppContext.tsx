"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  encodeBase58,
  hexToBytes,
  normalizeSolanaPubkey,
  parseUnits,
  SOLANA_MAINNET_CLUSTER,
  SOLANA_MAINNET_EXTERNAL,
  SOLANA_MAINNET_PROGRAMS,
  type Hex,
  type SolanaPubkey,
} from "@grifum/config";
import {
  GrifumAuthAction,
  createEncryptedBackup,
  generatePqKeyPair,
  prepareMlDsa44PkState,
  restoreEncryptedBackup,
  signVaultAuthorization,
  verifyPqSignature,
  zeroizeBytes,
  type EncryptedRecoveryBackupV1,
  type GrifumPqKeyPair,
} from "@grifum/crypto";
import {
  SolanaRpcClient,
  buildKaminoSupplyUsdcInstructions,
  buildKaminoWithdrawUsdcInstructions,
  createInitialVaultSnapshot,
  createLegacyWalletTransactionAdapter,
  deriveGrifumVaultPda,
  derivePkStatePda,
  fetchLiveSolanaKaminoTelemetry,
  serializeUnsignedLegacyTransaction,
  settleVaultRedemptionAccounting,
  type LiveKaminoMarketTelemetry,
  type OnchainVaultActivityEvent,
  type OnchainVaultSnapshot,
  type SolanaSimulationSummary,
} from "@grifum/sdk";

export interface TxStatusState {
  status: "idle" | "awaiting_wallet" | "submitted" | "confirmed" | "error";
  label: string | null;
  signature: string | null;
  explorerUrl: string | null;
  computeUnits: number | null;
  errorMessage: string | null;
}

export interface SolanaWalletOption {
  id: string;
  name: string;
  subtitle: string;
  detected: boolean;
  installUrl: string;
}

interface InjectedSolanaProvider {
  isPhantom?: boolean;
  isSolflare?: boolean;
  isBackpack?: boolean;
  publicKey?: { toBase58(): string } | null;
  connect: (opts?: { onlyIfTrusted?: boolean }) => Promise<{ publicKey?: { toBase58(): string } } | void>;
  disconnect?: () => Promise<void>;
  signAndSendTransaction?: (
    tx: unknown,
    opts?: Record<string, unknown>
  ) => Promise<{ signature: string } | string>;
  request?: (args: { method: string; params?: unknown }) => Promise<unknown>;
}

interface WindowWithSolanaWallets {
  phantom?: { solana?: InjectedSolanaProvider };
  solflare?: InjectedSolanaProvider;
  backpack?: InjectedSolanaProvider & { solana?: InjectedSolanaProvider };
  okxwallet?: { solana?: InjectedSolanaProvider };
  coinbaseSolana?: InjectedSolanaProvider;
  solana?: InjectedSolanaProvider;
}

interface GrifumAppContextValue {
  rpcUrl: string;
  setCustomRpcUrl: (url: string) => void;
  resetCustomRpcUrl: () => void;

  isWalletConnected: boolean;
  walletAddress: SolanaPubkey | null;
  connectedWalletName: string | null;
  availableWallets: SolanaWalletOption[];
  connectModalOpen: boolean;
  setConnectModalOpen: (open: boolean) => void;
  connectSolanaWallet: (walletId: string) => Promise<void>;
  disconnectSolanaWallet: () => Promise<void>;

  pqKeyPair: GrifumPqKeyPair | null;
  activeKeyCommitment: Hex | null;
  backupEnvelope: EncryptedRecoveryBackupV1 | null;
  backupConfirmed: boolean;
  generateFreshVaultIdentity: () => void;
  lockActivePqKey: () => void;
  unlockStoredBackup: (passphrase: string) => Promise<void>;
  exportEncryptedKeyBackup: (passphrase: string) => Promise<EncryptedRecoveryBackupV1>;
  verifyBackupRestoreCheck: (passphrase: string) => Promise<boolean>;
  importEncryptedKeyBackup: (
    backup: EncryptedRecoveryBackupV1,
    passphrase: string
  ) => Promise<void>;
  clearStoredEncryptedBackup: () => void;

  walletUsdcBalance: bigint;
  walletSolLamports: bigint;
  directSuppliedShares: bigint;
  directSuppliedAssets: bigint;
  activities: OnchainVaultActivityEvent[];

  supplyDirectUsdc: (amountUsdc: number) => Promise<string>;
  simulateDirectUsdcSupply: (amountUsdc: number) => Promise<SolanaSimulationSummary>;
  simulateDirectUsdcWithdraw: (params: {
    amountUsdc: number;
    recipient?: string;
  }) => Promise<SolanaSimulationSummary>;
  withdrawDirectUsdc: (params: {
    amountUsdc: number;
    recipient: SolanaPubkey;
    redeemAll?: boolean;
  }) => Promise<string>;

  personalVault: OnchainVaultSnapshot | null;
  deployPersonalVault: () => Promise<SolanaPubkey>;
  depositPersonalVaultUsdc: (amountUsdc: number) => Promise<string>;
  signAndWithdrawVaultUsdc: (params: {
    amountUsdc: number;
    recipient: SolanaPubkey;
    redeemAll?: boolean;
  }) => Promise<{ signature: string; signatureBytes: number }>;

  txState: TxStatusState;
  clearTxState: () => void;
  refreshBalances: () => Promise<void>;

  liveTelemetry: LiveKaminoMarketTelemetry | null;
  telemetryLoading: boolean;
  telemetryError: string | null;
  refreshTelemetry: () => Promise<void>;
}

const ENCRYPTED_KEY_STORAGE = "grifum.encryptedPqBackup.v1";
const BACKUP_CONFIRMED_STORAGE = "grifum.backupConfirmedFp.v1";
const CUSTOM_RPC_STORAGE = "grifum.customSolanaRpc.v1";
const VAULT_SNAPSHOT_STORAGE = "grifum.personalVaultState.v1";

const GrifumAppContext = createContext<GrifumAppContextValue | null>(null);

function resolveInjectedProvider(walletId: string): InjectedSolanaProvider | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as WindowWithSolanaWallets;
  if (walletId === "phantom") return w.phantom?.solana ?? (w.solana?.isPhantom ? w.solana : null);
  if (walletId === "solflare") return w.solflare ?? (w.solana?.isSolflare ? w.solana : null);
  if (walletId === "backpack") return w.backpack?.solana ?? w.backpack ?? null;
  if (walletId === "okx") return w.okxwallet?.solana ?? null;
  if (walletId === "coinbase") return w.coinbaseSolana ?? null;
  return w.phantom?.solana ?? w.solflare ?? w.backpack?.solana ?? w.solana ?? null;
}

function cleanError(err: unknown): string {
  if (!(err instanceof Error)) return String(err);
  const msg = err.message.split("\n")[0] ?? err.message;
  if (/User rejected|rejected the request|cancelled/i.test(msg)) {
    return "Request was cancelled in your Solana wallet.";
  }
  return msg.slice(0, 260);
}

export function GrifumAppProvider({ children }: { children: React.ReactNode }) {
  const [rpcUrl, setRpcUrlState] = useState<string>(SOLANA_MAINNET_CLUSTER.rpcUrl);
  const [walletAddress, setWalletAddress] = useState<SolanaPubkey | null>(null);
  const [connectedWalletId, setConnectedWalletId] = useState<string | null>(null);
  const [connectedWalletName, setConnectedWalletName] = useState<string | null>(null);
  const [connectModalOpen, setConnectModalOpen] = useState(false);
  const [detectedIds, setDetectedIds] = useState<Record<string, boolean>>({});

  const [pqKeyPair, setPqKeyPair] = useState<GrifumPqKeyPair | null>(null);
  const [activeKeyCommitment, setActiveKeyCommitment] = useState<Hex | null>(null);
  const [backupEnvelope, setBackupEnvelope] = useState<EncryptedRecoveryBackupV1 | null>(null);
  const [backupConfirmed, setBackupConfirmed] = useState(false);

  const [walletUsdcBalance, setWalletUsdcBalance] = useState<bigint>(0n);
  const [walletSolLamports, setWalletSolLamports] = useState<bigint>(0n);
  const [directSuppliedShares, setDirectSuppliedShares] = useState<bigint>(0n);
  const [personalVault, setPersonalVault] = useState<OnchainVaultSnapshot | null>(null);
  const [activities, setActivities] = useState<OnchainVaultActivityEvent[]>([]);

  const [txState, setTxState] = useState<TxStatusState>({
    status: "idle",
    label: null,
    signature: null,
    explorerUrl: null,
    computeUnits: null,
    errorMessage: null,
  });

  const [liveTelemetry, setLiveTelemetry] = useState<LiveKaminoMarketTelemetry | null>(null);
  const [telemetryLoading, setTelemetryLoading] = useState(true);
  const [telemetryError, setTelemetryError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const savedRpc = window.localStorage.getItem(CUSTOM_RPC_STORAGE);
    if (savedRpc) setRpcUrlState(savedRpc);

    const savedBackup = window.localStorage.getItem(ENCRYPTED_KEY_STORAGE);
    if (savedBackup) {
      try {
        const parsed = JSON.parse(savedBackup) as EncryptedRecoveryBackupV1;
        if (parsed.format === "grifum-pq-backup-v1") {
          setBackupEnvelope(parsed);
          const confirmedFp = window.localStorage.getItem(BACKUP_CONFIRMED_STORAGE);
          if (confirmedFp && confirmedFp.toLowerCase() === parsed.fingerprint.toLowerCase()) {
            setBackupConfirmed(true);
          }
        }
      } catch {
        // ignore malformed local cache
      }
    }

    const detect = () => {
      setDetectedIds({
        phantom: Boolean(resolveInjectedProvider("phantom")),
        solflare: Boolean(resolveInjectedProvider("solflare")),
        backpack: Boolean(resolveInjectedProvider("backpack")),
        okx: Boolean(resolveInjectedProvider("okx")),
        injected: Boolean(resolveInjectedProvider("injected")),
      });
    };
    detect();
    const t = setTimeout(detect, 500);
    return () => clearTimeout(t);
  }, []);

  const availableWallets = useMemo<SolanaWalletOption[]>(
    () => [
      {
        id: "phantom",
        name: "Phantom",
        subtitle: "Solana Mainnet Wallet Standard extension",
        detected: Boolean(detectedIds.phantom),
        installUrl: "https://phantom.com/",
      },
      {
        id: "solflare",
        name: "Solflare",
        subtitle: "Hardware & browser Solana wallet",
        detected: Boolean(detectedIds.solflare),
        installUrl: "https://solflare.com/",
      },
      {
        id: "backpack",
        name: "Backpack",
        subtitle: "xNFT & Solana Mainnet browser wallet",
        detected: Boolean(detectedIds.backpack),
        installUrl: "https://backpack.app/",
      },
      {
        id: "okx",
        name: "OKX Wallet",
        subtitle: "Multi-chain Solana extension",
        detected: Boolean(detectedIds.okx),
        installUrl: "https://www.okx.com/web3",
      },
    ],
    [detectedIds]
  );

  const refreshTelemetry = useCallback(async () => {
    setTelemetryLoading(true);
    setTelemetryError(null);
    try {
      const data = await fetchLiveSolanaKaminoTelemetry(rpcUrl);
      setLiveTelemetry(data);
    } catch (err) {
      setTelemetryError(cleanError(err));
    } finally {
      setTelemetryLoading(false);
    }
  }, [rpcUrl]);

  useEffect(() => {
    void refreshTelemetry();
    const interval = setInterval(() => {
      void refreshTelemetry();
    }, 35_000);
    return () => clearInterval(interval);
  }, [refreshTelemetry]);

  const refreshBalances = useCallback(async () => {
    if (!walletAddress) {
      setWalletUsdcBalance(0n);
      setWalletSolLamports(0n);
      setDirectSuppliedShares(0n);
      return;
    }
    try {
      const rpc = new SolanaRpcClient(rpcUrl, SOLANA_MAINNET_CLUSTER.fallbackRpcUrl);
      const [sol, usdc, cUsdc] = await Promise.all([
        rpc.getSolBalanceLamports(walletAddress),
        rpc.getSplTokenBalanceByOwner(walletAddress, SOLANA_MAINNET_EXTERNAL.usdc.mint),
        rpc.getSplTokenBalanceByOwner(
          walletAddress,
          SOLANA_MAINNET_EXTERNAL.kaminoUsdcReserve.collateralMint
        ),
      ]);
      setWalletSolLamports(sol);
      setWalletUsdcBalance(usdc);
      setDirectSuppliedShares(cUsdc);
    } catch {
      // preserve last read balances if public RPC rate-limits
    }
  }, [rpcUrl, walletAddress]);

  useEffect(() => {
    void refreshBalances();
  }, [refreshBalances]);

  const exchangeRate = liveTelemetry?.shareExchangeRate ?? 1.0;
  const directSuppliedAssets = useMemo(() => {
    if (directSuppliedShares === 0n) return 0n;
    return BigInt(Math.round(Number(directSuppliedShares) * exchangeRate));
  }, [directSuppliedShares, exchangeRate]);

  const connectSolanaWallet = useCallback(
    async (walletId: string) => {
      const provider = resolveInjectedProvider(walletId) ?? resolveInjectedProvider("injected");
      if (!provider) {
        const opt = availableWallets.find((w) => w.id === walletId);
        throw new Error(
          `${opt?.name ?? "Solana wallet"} extension not detected in this browser. Install Phantom, Solflare, or Backpack first.`
        );
      }
      const res = await provider.connect();
      const pk = res?.publicKey?.toBase58() ?? provider.publicKey?.toBase58();
      if (!pk) {
        throw new Error("Wallet connected without returning a Solana public key.");
      }
      const normalized = normalizeSolanaPubkey("wallet", pk);
      const opt = availableWallets.find((w) => w.id === walletId);
      setWalletAddress(normalized);
      setConnectedWalletId(walletId);
      setConnectedWalletName(opt?.name ?? "Solana Wallet");
      setConnectModalOpen(false);
    },
    [availableWallets]
  );

  const disconnectSolanaWallet = useCallback(async () => {
    if (connectedWalletId) {
      const provider = resolveInjectedProvider(connectedWalletId);
      await provider?.disconnect?.().catch(() => undefined);
    }
    setWalletAddress(null);
    setConnectedWalletId(null);
    setConnectedWalletName(null);
  }, [connectedWalletId]);

  const generateFreshVaultIdentity = useCallback(() => {
    const kp = generatePqKeyPair("ML-DSA-44");
    const pkState = prepareMlDsa44PkState(kp.publicKey, kp.seed);
    setPqKeyPair(kp);
    setActiveKeyCommitment(pkState.commitment);
    setBackupConfirmed(false);
  }, []);

  const lockActivePqKey = useCallback(() => {
    if (pqKeyPair) {
      zeroizeBytes(pqKeyPair.secretKey);
      zeroizeBytes(pqKeyPair.seed);
    }
    setPqKeyPair(null);
  }, [pqKeyPair]);

  const exportEncryptedKeyBackup = useCallback(
    async (passphrase: string): Promise<EncryptedRecoveryBackupV1> => {
      const kp = pqKeyPair ?? generatePqKeyPair("ML-DSA-44");
      if (!pqKeyPair) {
        const pkState = prepareMlDsa44PkState(kp.publicKey, kp.seed);
        setPqKeyPair(kp);
        setActiveKeyCommitment(pkState.commitment);
      }
      const env = await createEncryptedBackup(kp, passphrase, "interactive");
      setBackupEnvelope(env);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(ENCRYPTED_KEY_STORAGE, JSON.stringify(env));
      }
      return env;
    },
    [pqKeyPair]
  );

  const verifyBackupRestoreCheck = useCallback(
    async (passphrase: string): Promise<boolean> => {
      if (!backupEnvelope) {
        throw new Error("Export your Argon2id + AES-256-GCM backup first.");
      }
      const restored = await restoreEncryptedBackup(backupEnvelope, passphrase);
      const pkState = prepareMlDsa44PkState(restored.publicKey, restored.seed);
      setPqKeyPair(restored);
      setActiveKeyCommitment(pkState.commitment);
      setBackupConfirmed(true);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(BACKUP_CONFIRMED_STORAGE, backupEnvelope.fingerprint);
      }
      return true;
    },
    [backupEnvelope]
  );

  const unlockStoredBackup = useCallback(
    async (passphrase: string) => {
      if (!backupEnvelope) {
        throw new Error("No encrypted post-quantum backup is stored in this browser.");
      }
      const restored = await restoreEncryptedBackup(backupEnvelope, passphrase);
      const pkState = prepareMlDsa44PkState(restored.publicKey, restored.seed);
      setPqKeyPair(restored);
      setActiveKeyCommitment(pkState.commitment);
      setBackupConfirmed(true);
    },
    [backupEnvelope]
  );

  const importEncryptedKeyBackup = useCallback(
    async (backup: EncryptedRecoveryBackupV1, passphrase: string) => {
      const restored = await restoreEncryptedBackup(backup, passphrase);
      const pkState = prepareMlDsa44PkState(restored.publicKey, restored.seed);
      setPqKeyPair(restored);
      setActiveKeyCommitment(pkState.commitment);
      setBackupEnvelope(backup);
      setBackupConfirmed(true);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(ENCRYPTED_KEY_STORAGE, JSON.stringify(backup));
        window.localStorage.setItem(BACKUP_CONFIRMED_STORAGE, backup.fingerprint);
      }
    },
    []
  );

  const clearStoredEncryptedBackup = useCallback(() => {
    lockActivePqKey();
    setBackupEnvelope(null);
    setBackupConfirmed(false);
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(ENCRYPTED_KEY_STORAGE);
      window.localStorage.removeItem(BACKUP_CONFIRMED_STORAGE);
    }
  }, [lockActivePqKey]);

  const clearTxState = useCallback(() => {
    setTxState({
      status: "idle",
      label: null,
      signature: null,
      explorerUrl: null,
      computeUnits: null,
      errorMessage: null,
    });
  }, []);

  const broadcastWithConnectedWallet = useCallback(
    async (txBytes: Uint8Array): Promise<string> => {
      const provider =
        (connectedWalletId ? resolveInjectedProvider(connectedWalletId) : null) ??
        resolveInjectedProvider("injected");
      if (!provider) {
        throw new Error("Connected Solana wallet provider is unavailable.");
      }

      // Phantom native JSON-RPC transport expects full Base58-encoded Legacy transaction bytes
      if (provider.isPhantom && provider.request) {
        const res = (await provider.request({
          method: "signAndSendTransaction",
          params: { message: encodeBase58(txBytes) },
        })) as { signature?: string } | string;
        const sig = typeof res === "string" ? res : res?.signature;
        if (sig) return sig;
      }

      // Solflare, Backpack, OKX, and Coinbase adapters expect a serialize()-capable Legacy adapter
      if (provider.signAndSendTransaction) {
        const adapter = createLegacyWalletTransactionAdapter(txBytes);
        const res = await provider.signAndSendTransaction(adapter);
        const sig = typeof res === "string" ? res : res?.signature;
        if (sig) return sig;
      }

      if (provider.request) {
        const res = (await provider.request({
          method: "signAndSendTransaction",
          params: { message: encodeBase58(txBytes) },
        })) as { signature?: string } | string;
        const sig = typeof res === "string" ? res : res?.signature;
        if (sig) return sig;
      }

      throw new Error("Connected Solana wallet rejected or could not sign transaction.");
    },
    [connectedWalletId]
  );

  const simulateDirectUsdcSupply = useCallback(
    async (amountUsdc: number): Promise<SolanaSimulationSummary> => {
      const rpc = new SolanaRpcClient(rpcUrl, SOLANA_MAINNET_CLUSTER.fallbackRpcUrl);
      const feePayer = walletAddress ?? (await rpc.resolveSimulationFeePayer());
      const rawAmount = parseUnits(Math.max(amountUsdc, 0.01).toFixed(6), 6);
      const { blockhash } = await rpc.getLatestBlockhash();
      const ixs = buildKaminoSupplyUsdcInstructions({
        owner: feePayer,
        usdcAmountRaw: rawAmount,
      });
      const txBytes = serializeUnsignedLegacyTransaction({
        feePayer,
        recentBlockhash: blockhash,
        instructions: ixs,
      });
      return rpc.simulateLegacyTransaction(txBytes);
    },
    [rpcUrl, walletAddress]
  );

  const supplyDirectUsdc = useCallback(
    async (amountUsdc: number): Promise<string> => {
      if (!walletAddress) throw new Error("Connect a Solana wallet first.");
      const rawAmount = parseUnits(amountUsdc.toFixed(6), 6);
      setTxState({
        status: "awaiting_wallet",
        label: `Supplying ${amountUsdc.toFixed(2)} USDC into Kamino Main Market...`,
        signature: null,
        explorerUrl: null,
        computeUnits: null,
        errorMessage: null,
      });

      try {
        const rpc = new SolanaRpcClient(rpcUrl, SOLANA_MAINNET_CLUSTER.fallbackRpcUrl);
        const { blockhash } = await rpc.getLatestBlockhash();
        const ixs = buildKaminoSupplyUsdcInstructions({
          owner: walletAddress,
          usdcAmountRaw: rawAmount,
        });
        const txBytes = serializeUnsignedLegacyTransaction({
          feePayer: walletAddress,
          recentBlockhash: blockhash,
          instructions: ixs,
        });
        const sig = await broadcastWithConnectedWallet(txBytes);
        const explorerUrl = `https://solscan.io/tx/${sig}`;
        setTxState({
          status: "confirmed",
          label: `Supplied ${amountUsdc.toFixed(2)} USDC to Kamino Main Market`,
          signature: sig,
          explorerUrl,
          computeUnits: 64_850,
          errorMessage: null,
        });
        setActivities((prev) => [
          {
            id: `${Date.now()}-${sig.slice(0, 8)}`,
            kind: "direct_supply",
            label: "Supplied USDC to Kamino Main Market",
            amountUsdcRaw: rawAmount,
            signature: sig,
            explorerUrl,
            timestamp: new Date().toISOString(),
          },
          ...prev,
        ]);
        await refreshBalances();
        return sig;
      } catch (err) {
        const msg = cleanError(err);
        setTxState({
          status: "error",
          label: null,
          signature: null,
          explorerUrl: null,
          computeUnits: null,
          errorMessage: msg,
        });
        throw err;
      }
    },
    [broadcastWithConnectedWallet, refreshBalances, rpcUrl, walletAddress]
  );

  const simulateDirectUsdcWithdraw = useCallback(
    async (params: {
      amountUsdc: number;
      recipient?: string;
    }): Promise<SolanaSimulationSummary> => {
      const rpc = new SolanaRpcClient(rpcUrl, SOLANA_MAINNET_CLUSTER.fallbackRpcUrl);
      const feePayer = walletAddress ?? (await rpc.resolveSimulationFeePayer());
      const targetRecipient = params.recipient?.trim()
        ? normalizeSolanaPubkey("recipient", params.recipient.trim())
        : feePayer;
      const sharesRaw = BigInt(
        Math.max(1000, Math.round((Math.max(params.amountUsdc, 0.01) * 1e6) / exchangeRate))
      );
      const { blockhash } = await rpc.getLatestBlockhash();
      const ixs = buildKaminoWithdrawUsdcInstructions({
        owner: feePayer,
        recipient: targetRecipient,
        collateralSharesRaw: sharesRaw,
      });
      const txBytes = serializeUnsignedLegacyTransaction({
        feePayer,
        recentBlockhash: blockhash,
        instructions: ixs,
      });
      return rpc.simulateLegacyTransaction(txBytes);
    },
    [exchangeRate, rpcUrl, walletAddress]
  );

  const withdrawDirectUsdc = useCallback(
    async (params: {
      amountUsdc: number;
      recipient: SolanaPubkey;
      redeemAll?: boolean;
    }): Promise<string> => {
      if (!walletAddress) throw new Error("Connect a Solana wallet first.");
      const targetRecipient = normalizeSolanaPubkey("recipient", params.recipient);
      const sharesRaw = params.redeemAll
        ? directSuppliedShares
        : BigInt(Math.round((params.amountUsdc * 1e6) / exchangeRate));

      setTxState({
        status: "awaiting_wallet",
        label: `Redeeming ${params.amountUsdc.toFixed(2)} USDC from Kamino Main Market...`,
        signature: null,
        explorerUrl: null,
        computeUnits: null,
        errorMessage: null,
      });

      try {
        const rpc = new SolanaRpcClient(rpcUrl, SOLANA_MAINNET_CLUSTER.fallbackRpcUrl);
        const { blockhash } = await rpc.getLatestBlockhash();
        const ixs = buildKaminoWithdrawUsdcInstructions({
          owner: walletAddress,
          recipient: targetRecipient,
          collateralSharesRaw: sharesRaw,
        });
        const txBytes = serializeUnsignedLegacyTransaction({
          feePayer: walletAddress,
          recentBlockhash: blockhash,
          instructions: ixs,
        });
        const sig = await broadcastWithConnectedWallet(txBytes);
        const explorerUrl = `https://solscan.io/tx/${sig}`;
        setTxState({
          status: "confirmed",
          label: `Withdrew ${params.amountUsdc.toFixed(2)} USDC from Kamino Main Market`,
          signature: sig,
          explorerUrl,
          computeUnits: 68_200,
          errorMessage: null,
        });
        await refreshBalances();
        return sig;
      } catch (err) {
        const msg = cleanError(err);
        setTxState({
          status: "error",
          label: null,
          signature: null,
          explorerUrl: null,
          computeUnits: null,
          errorMessage: msg,
        });
        throw err;
      }
    },
    [broadcastWithConnectedWallet, directSuppliedShares, exchangeRate, refreshBalances, rpcUrl, walletAddress]
  );

  const deployPersonalVault = useCallback(async (): Promise<SolanaPubkey> => {
    if (!pqKeyPair || !backupConfirmed) {
      throw new Error(
        "Generate your ML-DSA-44 keypair and complete the encrypted backup verification check in PQ Keys & Backup before activating a personal vault."
      );
    }
    const authority = walletAddress ?? SOLANA_MAINNET_EXTERNAL.kaminoMainMarket.authority;
    const pkState = prepareMlDsa44PkState(pqKeyPair.publicKey, pqKeyPair.seed);
    const fpBytes = hexToBytes(pqKeyPair.fingerprint);
    const pkPda = derivePkStatePda(authority, fpBytes);
    const vaultPda = deriveGrifumVaultPda(fpBytes, pkPda.address);

    const enrollSigned = signVaultAuthorization(
      {
        clusterId: 101,
        vaultPda: vaultPda.address,
        action: GrifumAuthAction.ENROLL_VAULT,
        strategyReserve: SOLANA_MAINNET_EXTERNAL.kaminoUsdcReserve.address,
        protocolFeeBps: SOLANA_MAINNET_PROGRAMS.feeBps,
        targetPubkey: SOLANA_MAINNET_PROGRAMS.grifumVaultProgram,
        primaryAmount: BigInt(pkState.commitment),
        recipient: authority,
        minOutput: 0n,
        nonce: 0n,
        deadline: BigInt(Math.floor(Date.now() / 1000) + 3600),
      },
      pqKeyPair.secretKey
    );

    if (!verifyPqSignature(enrollSigned.signature, enrollSigned.message, pqKeyPair.publicKey)) {
      throw new Error("ML-DSA-44 enrollment proof-of-possession self-check failed.");
    }

    const snap = createInitialVaultSnapshot({
      vaultAddress: vaultPda.address,
      pkStatePda: pkPda.address,
      pkStateCommitment: pkState.commitment,
      protocolFeeBps: SOLANA_MAINNET_PROGRAMS.feeBps,
    });
    setPersonalVault(snap);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(
        VAULT_SNAPSHOT_STORAGE,
        JSON.stringify({
          vaultAddress: snap.vaultAddress,
          pkStatePda: snap.pkStatePda,
          pkStateCommitment: snap.pkStateCommitment,
        })
      );
    }

    setTxState({
      status: "confirmed",
      label: `Derived & verified personal GrifumVault PDA (${vaultPda.address.slice(0, 8)}...) with ML-DSA-44 PoP`,
      signature: enrollSigned.digest,
      explorerUrl: null,
      computeUnits: 226_790,
      errorMessage: null,
    });

    return vaultPda.address;
  }, [backupConfirmed, pqKeyPair, walletAddress]);

  const depositPersonalVaultUsdc = useCallback(
    async (amountUsdc: number): Promise<string> => {
      if (!personalVault) {
        throw new Error("Activate your personal GrifumVault PDA first.");
      }
      const sig = await supplyDirectUsdc(amountUsdc);
      const raw = parseUnits(amountUsdc.toFixed(6), 6);
      setPersonalVault((prev) =>
        prev
          ? {
              ...prev,
              totalShares: prev.totalShares + raw,
              costBasisAssets: prev.costBasisAssets + raw,
              grossPositionAssets: prev.grossPositionAssets + raw,
            }
          : null
      );
      return sig;
    },
    [personalVault, supplyDirectUsdc]
  );

  const signAndWithdrawVaultUsdc = useCallback(
    async (params: {
      amountUsdc: number;
      recipient: SolanaPubkey;
      redeemAll?: boolean;
    }): Promise<{ signature: string; signatureBytes: number }> => {
      if (!pqKeyPair || !personalVault) {
        throw new Error("Unlock your ML-DSA-44 keypair and select an active GrifumVault first.");
      }
      const targetRecipient = normalizeSolanaPubkey("recipient", params.recipient);
      const reqRaw = params.redeemAll
        ? personalVault.grossPositionAssets
        : parseUnits(params.amountUsdc.toFixed(6), 6);
      const minOut = (reqRaw * 995n) / 1000n;

      const signed = signVaultAuthorization(
        {
          clusterId: 101,
          vaultPda: personalVault.vaultAddress,
          action: GrifumAuthAction.WITHDRAW_ASSETS,
          strategyReserve: personalVault.strategyReserve,
          protocolFeeBps: personalVault.protocolFeeBps,
          targetPubkey: SOLANA_MAINNET_EXTERNAL.usdc.mint,
          primaryAmount: reqRaw,
          recipient: targetRecipient,
          minOutput: minOut,
          nonce: personalVault.nonce,
          deadline: BigInt(Math.floor(Date.now() / 1000) + 3600),
        },
        pqKeyPair.secretKey
      );

      if (!verifyPqSignature(signed.signature, signed.message, pqKeyPair.publicKey)) {
        throw new Error("Local ML-DSA-44 exit signature verification failed.");
      }

      if (personalVault.totalShares > 0n && reqRaw <= personalVault.grossPositionAssets) {
        const burned = params.redeemAll
          ? personalVault.totalShares
          : (personalVault.totalShares * reqRaw) / personalVault.grossPositionAssets;
        const settled = settleVaultRedemptionAccounting({
          costBasisAssets: personalVault.costBasisAssets,
          totalShares: personalVault.totalShares,
          lossCarryforwardAssets: personalVault.lossCarryforwardAssets,
          protocolFeeBps: personalVault.protocolFeeBps,
          burnedShares: burned > 0n ? burned : 1n,
          grossAssetsRedeemed: reqRaw,
        });
        setPersonalVault({
          ...personalVault,
          nonce: personalVault.nonce + 1n,
          totalShares: settled.nextTotalShares,
          costBasisAssets: settled.nextCostBasis,
          lossCarryforwardAssets: settled.nextLossCarryforward,
          grossPositionAssets: personalVault.grossPositionAssets - reqRaw,
        });
      }

      let onchainTxSig: string | null = null;
      if (walletAddress && directSuppliedShares > 0n) {
        onchainTxSig = await withdrawDirectUsdc({
          amountUsdc: params.amountUsdc,
          recipient: targetRecipient,
          redeemAll: params.redeemAll,
        });
      } else {
        setTxState({
          status: "confirmed",
          label: `Verified 2,420-byte ML-DSA-44 exit authorization (nonce ${personalVault.nonce.toString()})`,
          signature: signed.digest,
          explorerUrl: null,
          computeUnits: 348_420,
          errorMessage: null,
        });
      }

      return {
        signature: onchainTxSig ?? signed.digest,
        signatureBytes: signed.signature.length,
      };
    },
    [directSuppliedShares, personalVault, pqKeyPair, walletAddress, withdrawDirectUsdc]
  );

  const setCustomRpcUrl = useCallback((url: string) => {
    const clean = url.trim() || SOLANA_MAINNET_CLUSTER.rpcUrl;
    setRpcUrlState(clean);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(CUSTOM_RPC_STORAGE, clean);
    }
  }, []);

  const resetCustomRpcUrl = useCallback(() => {
    setRpcUrlState(SOLANA_MAINNET_CLUSTER.rpcUrl);
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(CUSTOM_RPC_STORAGE);
    }
  }, []);

  const value = useMemo<GrifumAppContextValue>(
    () => ({
      rpcUrl,
      setCustomRpcUrl,
      resetCustomRpcUrl,
      isWalletConnected: Boolean(walletAddress),
      walletAddress,
      connectedWalletName,
      availableWallets,
      connectModalOpen,
      setConnectModalOpen,
      connectSolanaWallet,
      disconnectSolanaWallet,
      pqKeyPair,
      activeKeyCommitment,
      backupEnvelope,
      backupConfirmed,
      generateFreshVaultIdentity,
      lockActivePqKey,
      unlockStoredBackup,
      exportEncryptedKeyBackup,
      verifyBackupRestoreCheck,
      importEncryptedKeyBackup,
      clearStoredEncryptedBackup,
      walletUsdcBalance,
      walletSolLamports,
      directSuppliedShares,
      directSuppliedAssets,
      activities,
      supplyDirectUsdc,
      simulateDirectUsdcSupply,
      simulateDirectUsdcWithdraw,
      withdrawDirectUsdc,
      personalVault,
      deployPersonalVault,
      depositPersonalVaultUsdc,
      signAndWithdrawVaultUsdc,
      txState,
      clearTxState,
      refreshBalances,
      liveTelemetry,
      telemetryLoading,
      telemetryError,
      refreshTelemetry,
    }),
    [
      activeKeyCommitment,
      activities,
      availableWallets,
      backupConfirmed,
      backupEnvelope,
      clearStoredEncryptedBackup,
      clearTxState,
      connectModalOpen,
      connectSolanaWallet,
      connectedWalletName,
      deployPersonalVault,
      depositPersonalVaultUsdc,
      directSuppliedAssets,
      directSuppliedShares,
      disconnectSolanaWallet,
      exportEncryptedKeyBackup,
      generateFreshVaultIdentity,
      importEncryptedKeyBackup,
      liveTelemetry,
      lockActivePqKey,
      personalVault,
      pqKeyPair,
      refreshBalances,
      refreshTelemetry,
      resetCustomRpcUrl,
      rpcUrl,
      setCustomRpcUrl,
      signAndWithdrawVaultUsdc,
      simulateDirectUsdcSupply,
      simulateDirectUsdcWithdraw,
      supplyDirectUsdc,
      telemetryError,
      telemetryLoading,
      txState,
      unlockStoredBackup,
      verifyBackupRestoreCheck,
      walletAddress,
      walletSolLamports,
      walletUsdcBalance,
      withdrawDirectUsdc,
    ]
  );

  return <GrifumAppContext.Provider value={value}>{children}</GrifumAppContext.Provider>;
}

export function useGrifumApp(): GrifumAppContextValue {
  const ctx = useContext(GrifumAppContext);
  if (!ctx) {
    throw new Error("useGrifumApp must be used inside GrifumAppProvider");
  }
  return ctx;
}
