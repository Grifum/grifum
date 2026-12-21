// GRIFUM_TOKEN_CONFIG_START
export const TOKEN_TICKER = "$GRIFU";
export const TOKEN_NAME = "Grifum";
export const TOKEN_CLUSTER_ID = 101;
export const TOKEN_CA: string = process.env.NEXT_PUBLIC_GRIFUM_TOKEN_CA || "6ggiPAwj6ZEMtforUXebFMmdjUeZPYk5X1CDbuxdpump";
export const BUY_LABEL: string = process.env.NEXT_PUBLIC_GRIFUM_BUY_LABEL || "Buy on Pump.fun";
export const BUY_URL_OVERRIDE: string = process.env.NEXT_PUBLIC_GRIFUM_BUY_URL || "https://pump.fun/coin/6ggiPAwj6ZEMtforUXebFMmdjUeZPYk5X1CDbuxdpump";
export const EXPLORER_URL_OVERRIDE: string = process.env.NEXT_PUBLIC_GRIFUM_EXPLORER_URL || "https://solscan.io/token/6ggiPAwj6ZEMtforUXebFMmdjUeZPYk5X1CDbuxdpump";
export const LAUNCHPAD_PREFIX = "https://pump.fun/coin/";
export const SOLSCAN_TOKEN_PREFIX = "https://solscan.io/token/";
// GRIFUM_TOKEN_CONFIG_END

export interface ActiveTokenInfo {
  ca: string;
  ticker: string;
  buyUrl: string;
  buyLabel: string;
  explorerUrl: string;
}

declare global {
  interface Window {
    __GRIFUM_STAGE1__?: ActiveTokenInfo;
  }
}

export function getStaticTokenInfo(): ActiveTokenInfo | null {
  const ca = TOKEN_CA.trim();
  if (!ca) return null;
  const buyUrl = BUY_URL_OVERRIDE.trim() || `${LAUNCHPAD_PREFIX}${ca}`;
  const explorerUrl = EXPLORER_URL_OVERRIDE.trim() || `${SOLSCAN_TOKEN_PREFIX}${ca}`;
  return {
    ca,
    ticker: TOKEN_TICKER,
    buyUrl,
    buyLabel: BUY_LABEL,
    explorerUrl,
  };
}
