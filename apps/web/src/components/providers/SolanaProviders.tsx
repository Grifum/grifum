"use client";

import React from "react";
import { GrifumAppProvider } from "@/context/GrifumAppContext";
import { ConnectWalletModal } from "@/components/wallet/ConnectWalletModal";

export function SolanaProviders({ children }: { children: React.ReactNode }) {
  return (
    <GrifumAppProvider>
      {children}
      <ConnectWalletModal />
    </GrifumAppProvider>
  );
}
