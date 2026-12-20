"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  Download,
  KeyRound,
  Lock,
  ShieldCheck,
  Smartphone,
  Unlock,
} from "lucide-react";
import {
  createDeviceTransferEnvelope,
  generateDeviceTransferKemKeyPair,
  openDeviceTransferEnvelope,
  type EncryptedRecoveryBackupV1,
} from "@grifum/crypto";
import { GlassBadge, GlassButton, GlassCard, HexDataPill } from "@grifum/ui";
import { AppSubNav } from "@/components/layout/AppSubNav";
import { useGrifumApp } from "@/context/GrifumAppContext";

export default function PqKeysSecurityPage() {
  const {
    pqKeyPair,
    activeKeyCommitment,
    backupEnvelope,
    backupConfirmed,
    lockActivePqKey,
    exportEncryptedKeyBackup,
    verifyBackupRestoreCheck,
    unlockStoredBackup,
    importEncryptedKeyBackup,
    generateFreshVaultIdentity,
  } = useGrifumApp();

  const [passphrase, setPassphrase] = useState("");
  const [verifyPassphrase, setVerifyPassphrase] = useState("");
  const [unlockPassphrase, setUnlockPassphrase] = useState("");
  const [restoreJson, setRestoreJson] = useState("");
  const [restorePassphrase, setRestorePassphrase] = useState("");
  const [busy, setBusy] = useState(false);
  const [transferStatus, setTransferStatus] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleExport = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    setBusy(true);
    try {
      const env = await exportEncryptedKeyBackup(passphrase);
      const blob = new Blob([JSON.stringify(env, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `grifum-mldsa44-backup-${env.fingerprint.slice(2, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMsg(
        "Sealed with Argon2id + AES-256-GCM and downloaded locally. Run the passphrase restore check below to unlock personal vault activation."
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to seal backup");
    } finally {
      setBusy(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    setBusy(true);
    try {
      await verifyBackupRestoreCheck(verifyPassphrase);
      setVerifyPassphrase("");
      setStatusMsg("Passphrase restore check succeeded. Personal GrifumVault activation unlocked.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Restore check failed");
    } finally {
      setBusy(false);
    }
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    setBusy(true);
    try {
      await unlockStoredBackup(unlockPassphrase);
      setUnlockPassphrase("");
      setStatusMsg("Unlocked ML-DSA-44 keypair into memory.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Incorrect passphrase");
    } finally {
      setBusy(false);
    }
  };

  const handleRestore = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    setBusy(true);
    try {
      const parsed = JSON.parse(restoreJson) as EncryptedRecoveryBackupV1;
      await importEncryptedKeyBackup(parsed, restorePassphrase);
      setRestorePassphrase("");
      setStatusMsg("Restored ML-DSA-44 keypair from encrypted JSON backup.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Invalid backup JSON or passphrase");
    } finally {
      setBusy(false);
    }
  };

  const handleKemTransferTest = () => {
    if (!pqKeyPair) return;
    const receiver = generateDeviceTransferKemKeyPair();
    const env = createDeviceTransferEnvelope(pqKeyPair, receiver.publicKey);
    const opened = openDeviceTransferEnvelope(env, receiver);
    setTransferStatus(
      `ML-KEM-768 transfer verified · Fingerprint ${opened.fingerprint.slice(0, 14)}...`
    );
  };

  return (
    <div className="qp-container py-10 lg:py-14">
      <AppSubNav />

      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="qp-eyebrow">NIST FIPS 204 · Argon2id + AES-256-GCM</div>
          <h1 className="mt-1 text-3xl font-medium tracking-tight text-fg">
            Post-Quantum Keys &amp; Encrypted Backup
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {!pqKeyPair ? (
            <GlassButton variant="primary" onClick={generateFreshVaultIdentity}>
              <KeyRound className="w-4 h-4" />
              Generate ML-DSA-44 Keypair
            </GlassButton>
          ) : (
            <GlassButton variant="secondary" onClick={lockActivePqKey}>
              <Lock className="w-4 h-4" />
              Zeroize &amp; Lock Key
            </GlassButton>
          )}
        </div>
      </div>

      {statusMsg ? (
        <div className="mb-6 rounded-xl border border-ok/40 bg-ok-soft p-4 text-xs text-ok flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {statusMsg}
        </div>
      ) : null}

      {errorMsg ? (
        <div className="mb-6 rounded-xl border border-bad/40 bg-bad-soft p-4 text-xs text-bad">
          {errorMsg}
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <GlassCard variant="elevated" className="lg:col-span-6 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-medium text-fg">1. Active ML-DSA-44 Vault Identity</h2>
            <GlassBadge tone={pqKeyPair ? "mainnet" : "neutral"}>
              {pqKeyPair ? "Unlocked in RAM" : "Locked"}
            </GlassBadge>
          </div>

          {pqKeyPair ? (
            <div className="space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-fg-3">SHA-256 Public Key Fingerprint</span>
                <HexDataPill value={pqKeyPair.fingerprint} headChars={10} tailChars={8} />
              </div>
              {activeKeyCommitment ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-fg-3">20,552 B PkState Commitment</span>
                  <HexDataPill value={activeKeyCommitment} headChars={10} tailChars={8} />
                </div>
              ) : null}
              <div className="pt-2">
                <GlassButton size="sm" variant="secondary" onClick={handleKemTransferTest}>
                  <Smartphone className="w-3.5 h-3.5" />
                  Test ML-KEM-768 Device Envelope
                </GlassButton>
                {transferStatus ? (
                  <p className="mt-2 font-mono text-[11.5px] text-ok">{transferStatus}</p>
                ) : null}
              </div>
            </div>
          ) : backupEnvelope ? (
            <form onSubmit={(e) => void handleUnlock(e)} className="space-y-3">
              <p className="text-xs text-fg-2">
                Encrypted backup <code className="qp-code">{backupEnvelope.fingerprint.slice(0, 12)}...</code>{" "}
                is stored locally. Enter your passphrase to unlock in memory.
              </p>
              <input
                type="password"
                value={unlockPassphrase}
                onChange={(e) => setUnlockPassphrase(e.target.value)}
                placeholder="Backup passphrase (min 10 chars)"
                className="qp-input text-sm"
              />
              <GlassButton type="submit" variant="primary" disabled={busy}>
                <Unlock className="w-4 h-4" />
                Unlock Stored Backup
              </GlassButton>
            </form>
          ) : (
            <p className="text-sm text-fg-2">
              Click <strong>Generate ML-DSA-44 Keypair</strong> above to derive a fresh FIPS 204
              lattice identity via WebCrypto CSPRNG.
            </p>
          )}

          <form onSubmit={(e) => void handleExport(e)} className="border-t border-line pt-5 space-y-3">
            <h3 className="text-sm font-medium text-fg">
              2. Seal &amp; Download Argon2id + AES-256-GCM Backup
            </h3>
            <input
              type="password"
              value={passphrase}
              onChange={(e) => setPassphrase(e.target.value)}
              placeholder="Choose strong passphrase (10+ characters)"
              className="qp-input text-sm"
            />
            <GlassButton type="submit" variant="primary" disabled={busy}>
              <Download className="w-4 h-4" />
              Encrypt &amp; Download JSON Backup
            </GlassButton>
          </form>
        </GlassCard>

        <GlassCard className="lg:col-span-6 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-medium text-fg">
              3. Mandatory Passphrase Restore Verification
            </h2>
            <GlassBadge tone={backupConfirmed ? "mainnet" : "amber"}>
              {backupConfirmed ? "Verified" : "Pending Check"}
            </GlassBadge>
          </div>

          <form onSubmit={(e) => void handleVerify(e)} className="space-y-3">
            <p className="text-xs text-fg-2">
              Confirm you can decrypt your Argon2id backup before binding any funds to a personal
              Solana vault PDA.
            </p>
            <input
              type="password"
              value={verifyPassphrase}
              onChange={(e) => setVerifyPassphrase(e.target.value)}
              placeholder="Re-enter backup passphrase to verify decryption"
              className="qp-input text-sm"
            />
            <GlassButton type="submit" variant="secondary" disabled={busy || !backupEnvelope}>
              <ShieldCheck className="w-4 h-4" />
              Run Restore Check
            </GlassButton>
          </form>

          <form onSubmit={(e) => void handleRestore(e)} className="border-t border-line pt-5 space-y-3">
            <h3 className="text-sm font-medium text-fg">
              Import Existing Backup JSON (grifum-pq-backup-v1)
            </h3>
            <input
              type="file"
              accept=".json,application/json"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (file) setRestoreJson(await file.text());
              }}
              className="block w-full text-xs text-fg-3 file:mr-3 file:rounded-md file:border file:border-line file:bg-sunken file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-fg"
            />
            <textarea
              rows={3}
              value={restoreJson}
              onChange={(e) => setRestoreJson(e.target.value)}
              placeholder='{"format":"grifum-pq-backup-v1", ...}'
              className="qp-input font-mono text-xs"
            />
            <input
              type="password"
              value={restorePassphrase}
              onChange={(e) => setRestorePassphrase(e.target.value)}
              placeholder="Backup passphrase"
              className="qp-input text-sm"
            />
            <GlassButton type="submit" variant="secondary" disabled={busy || !restoreJson.trim()}>
              Import &amp; Verify Backup
            </GlassButton>
          </form>
        </GlassCard>
      </div>
    </div>
  );
}
