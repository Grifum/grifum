// GRIFUM_TOKEN_CONFIG_START
export const TOKEN_TICKER = "$GRIF";
export const TOKEN_NAME = "Grifum";
export const TOKEN_CLUSTER_ID = 101;
export const TOKEN_CA: string = "";
export const BUY_LABEL = "Buy on Pump.fun";
export const BUY_URL_OVERRIDE: string = "";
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
  return {
    ca,
    ticker: TOKEN_TICKER,
    buyUrl,
    buyLabel: BUY_LABEL,
    explorerUrl: `${SOLSCAN_TOKEN_PREFIX}${ca}`,
  };
}
