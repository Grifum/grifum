interface Env {
  ASSETS: {
    fetch(request: Request): Promise<Response>;
  };
  SOLANA_RPC_URL?: string;
  TOKEN_CA?: string;
  TOKEN_TICKER?: string;
  TOKEN_BUY_URL?: string;
  TOKEN_BUY_LABEL?: string;
}

const DEFAULT_SOLANA_RPC = "https://solana-rpc.publicnode.com";
const FALLBACK_SOLANA_RPC = "https://api.mainnet-beta.solana.com";

const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const KAMINO_PROGRAM_ID = "KLend2g3cP87fffoy8q1mQqGKjrxjC8boSyAYavgmjD";
const KAMINO_MAIN_MARKET = "7u3HeHxYDLhnCoErrtycNokbQYbWGzLs6JSDqGAv5PfF";
const KAMINO_USDC_RESERVE = "D6q6wuQSrifJKZYpR1M8R4YawnLDtDsMmWM1NbBmgJ59";
const KAMINO_USDC_SUPPLY_VAULT = "Bgq7trRgVMeq33yt235zM2onQ4bRDBsY5EWiTetF4qw6";
const KAMINO_CUSDC_MINT = "B8V6WVjPxW1UGwVDfxH2d2r8SyT4cqn7dQRK6XneVa7D";
const INCINERATOR_SINK = "1nc1nerator11111111111111111111111111111111";

const SECURITY_HEADERS: Record<string, string> = {
  "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
};

function withSecurityHeaders(response: Response, extra?: Record<string, string>): Response {
  const headers = new Headers(response.headers);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) {
    headers.set(k, v);
  }
  if (extra) {
    for (const [k, v] of Object.entries(extra)) {
      headers.set(k, v);
    }
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function jsonResponse(
  body: unknown,
  status = 200,
  cacheControl = "public, max-age=30, s-maxage=30"
): Response {
  return withSecurityHeaders(
    new Response(JSON.stringify(body, null, 2), {
      status,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": cacheControl,
        "Access-Control-Allow-Origin": "*",
      },
    })
  );
}

async function solanaRpcSingle(rpcUrl: string, method: string, params: unknown[]): Promise<unknown> {
  const res = await fetch(rpcUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  if (!res.ok) throw new Error(`Solana RPC HTTP ${res.status}`);
  const j = (await res.json()) as { result?: unknown; error?: { message?: string } };
  if (j.error) throw new Error(j.error.message ?? "Solana RPC error");
  return j.result;
}

async function solanaRpcWithFallback(
  primaryUrl: string,
  method: string,
  params: unknown[]
): Promise<unknown> {
  try {
    return await solanaRpcSingle(primaryUrl, method, params);
  } catch {
    return await solanaRpcSingle(FALLBACK_SOLANA_RPC, method, params);
  }
}

async function fetchEdgeSolanaTelemetry(rpcUrl: string) {
  const [slotRes, vaultBalRes, cUsdcRes] = await Promise.all([
    solanaRpcWithFallback(rpcUrl, "getSlot", [{ commitment: "confirmed" }]).catch(() => 0),
    solanaRpcWithFallback(rpcUrl, "getTokenAccountBalance", [
      KAMINO_USDC_SUPPLY_VAULT,
      { commitment: "confirmed" },
    ]).catch(() => null),
    solanaRpcWithFallback(rpcUrl, "getTokenSupply", [
      KAMINO_CUSDC_MINT,
      { commitment: "confirmed" },
    ]).catch(() => null),
  ]);

  const slot = Number(slotRes ?? 0);
  const vaultBalObj = vaultBalRes as { value?: { amount?: string; uiAmount?: number } } | null;
  const cUsdcObj = cUsdcRes as { value?: { amount?: string; uiAmount?: number } } | null;

  let vaultAvailableRaw = vaultBalObj?.value?.amount ?? "0";
  let vaultAvailableLiquidityUsdc = Number(vaultAvailableRaw) / 1e6;
  let collateralSupplyRaw = cUsdcObj?.value?.amount ?? "0";
  let collateralSupplyShares = Number(collateralSupplyRaw) / 1e6;

  let supplyApyPercent: number | null = null;
  let borrowApyPercent: number | null = null;
  let totalMarketSupplyUsdc: number | null = null;
  let totalMarketBorrowUsdc: number | null = null;

  try {
    const kRes = await fetch(
      `https://api.kamino.finance/kamino-market/${KAMINO_MAIN_MARKET}/reserves/metrics?env=mainnet-beta`
    );
    if (kRes.ok) {
      const list = (await kRes.json()) as Array<{
        reserve?: string;
        liquidityToken?: string;
        liquidityTokenMint?: string;
        supplyApy?: string | number;
        borrowApy?: string | number;
        totalSupply?: string | number;
        totalSupplyUsd?: string | number;
        totalBorrow?: string | number;
        totalBorrowUsd?: string | number;
      }>;
      const exactEntry = list.find((r) => r.reserve === KAMINO_USDC_RESERVE);
      const largestUsdcEntry = list
        .filter((r) => r.liquidityToken === "USDC" || r.liquidityTokenMint === USDC_MINT)
        .sort(
          (a, b) =>
            Number(b.totalSupplyUsd ?? b.totalSupply ?? 0) -
            Number(a.totalSupplyUsd ?? a.totalSupply ?? 0)
        )[0];
      const usdcEntry = exactEntry ?? largestUsdcEntry;

      if (usdcEntry) {
        const sApy = Number(usdcEntry.supplyApy);
        const bApy = Number(usdcEntry.borrowApy);
        if (Number.isFinite(sApy)) supplyApyPercent = sApy <= 1.5 ? sApy * 100 : sApy;
        if (Number.isFinite(bApy)) borrowApyPercent = bApy <= 1.5 ? bApy * 100 : bApy;
        const tSup = Number(usdcEntry.totalSupplyUsd ?? usdcEntry.totalSupply);
        const tBor = Number(usdcEntry.totalBorrowUsd ?? usdcEntry.totalBorrow);
        if (Number.isFinite(tSup) && tSup > 0) totalMarketSupplyUsdc = tSup;
        if (Number.isFinite(tBor) && tBor >= 0) totalMarketBorrowUsdc = tBor;
      }
    }
  } catch {
    // RPC liquidity remains authoritative even if Kamino metrics API is unreachable
  }

  if (
    vaultAvailableLiquidityUsdc <= 0 &&
    totalMarketSupplyUsdc !== null &&
    totalMarketBorrowUsdc !== null &&
    totalMarketSupplyUsdc >= totalMarketBorrowUsdc
  ) {
    vaultAvailableLiquidityUsdc = totalMarketSupplyUsdc - totalMarketBorrowUsdc;
    vaultAvailableRaw = String(Math.round(vaultAvailableLiquidityUsdc * 1e6));
  }

  if (collateralSupplyShares <= 0 && totalMarketSupplyUsdc !== null && totalMarketSupplyUsdc > 0) {
    collateralSupplyShares = totalMarketSupplyUsdc;
    collateralSupplyRaw = String(Math.round(collateralSupplyShares * 1e6));
  }

  const utilizationPercent =
    totalMarketSupplyUsdc && totalMarketBorrowUsdc !== null && totalMarketSupplyUsdc > 0
      ? (totalMarketBorrowUsdc / totalMarketSupplyUsdc) * 100
      : null;

  const shareExchangeRate =
    totalMarketSupplyUsdc && collateralSupplyShares > 0
      ? totalMarketSupplyUsdc / collateralSupplyShares
      : 1.0;

  return {
    cluster: "mainnet-beta",
    slot,
    fetchedAt: new Date().toISOString(),
    usdcMint: USDC_MINT,
    kaminoProgramId: KAMINO_PROGRAM_ID,
    kaminoMarket: KAMINO_MAIN_MARKET,
    kaminoUsdcReserve: KAMINO_USDC_RESERVE,
    kaminoUsdcSupplyVault: KAMINO_USDC_SUPPLY_VAULT,
    collateralMint: KAMINO_CUSDC_MINT,
    incineratorBurnSink: INCINERATOR_SINK,
    vaultAvailableLiquidityUsdc,
    vaultAvailableRaw,
    collateralSupplyShares,
    collateralSupplyRaw,
    totalMarketSupplyUsdc,
    totalMarketBorrowUsdc,
    utilizationPercent,
    supplyApyPercent,
    borrowApyPercent,
    shareExchangeRate,
  };
}

interface Stage1TokenConfig {
  ca: string;
  ticker: string;
  buyUrl: string;
  buyLabel: string;
  explorerUrl: string;
}

function getStage1Token(env: Env): Stage1TokenConfig | null {
  const raw = (env.TOKEN_CA ?? "").trim();
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(raw)) return null;
  const ticker = (env.TOKEN_TICKER ?? "$GRIFU").trim() || "$GRIFU";
  const buyUrl = (env.TOKEN_BUY_URL ?? "").trim() || `https://pump.fun/coin/${raw}`;
  const buyLabel = (env.TOKEN_BUY_LABEL ?? "").trim() || "Buy on Pump.fun";
  return {
    ca: raw,
    ticker,
    buyUrl,
    buyLabel,
    explorerUrl: `https://solscan.io/token/${raw}`,
  };
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildStage1CardHtml(slot: string, token: Stage1TokenConfig): string {
  const ca = escapeHtml(token.ca);
  const ticker = escapeHtml(token.ticker);
  const buyUrl = escapeHtml(token.buyUrl);
  const buyLabel = escapeHtml(token.buyLabel);
  const explorerUrl = escapeHtml(token.explorerUrl);

  if (slot === "header-cta") {
    return `<a href="${buyUrl}" target="_blank" rel="noopener" class="qp-btn-secondary inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-[13px] font-medium">${buyLabel} &#8599;</a>`;
  }

  if (slot === "hero") {
    return `<div class="inline-flex max-w-full flex-wrap items-center gap-2.5 rounded-xl border border-[#2c3543] bg-[#0c1016]/90 px-3.5 py-2.5 backdrop-blur-md"><span class="font-mono text-[11.5px] font-medium text-champagne">${ticker}</span><code class="font-mono text-[12px] text-porcelain break-all">${ca}</code><a href="${buyUrl}" target="_blank" rel="noopener" class="inline-flex items-center gap-1 rounded-md bg-porcelain px-2.5 py-1 text-[11.5px] font-medium text-ink hover:bg-white">${buyLabel} &#8599;</a></div>`;
  }

  return `<div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div class="min-w-0 space-y-1.5"><div class="qp-eyebrow">${ticker} &middot; Official Solana SPL Token Mint</div><div class="font-mono text-[13.5px] font-medium text-fg break-all">${ca}</div></div><div class="flex flex-wrap items-center gap-2.5 shrink-0"><a href="${buyUrl}" target="_blank" rel="noopener" class="qp-btn-primary inline-flex h-10 items-center gap-1.5 rounded-lg px-4 text-[13px] font-medium">${buyLabel} &#8599;</a><a href="${explorerUrl}" target="_blank" rel="noopener" class="qp-btn-secondary inline-flex h-10 items-center gap-1.5 rounded-lg px-3.5 text-[13px] font-medium">Solscan &#8599;</a></div></div>`;
}

function applyStage1HtmlRewriter(response: Response, token: Stage1TokenConfig): Response {
  const jsonInline = JSON.stringify(token).replace(/</g, "\\u003c");
  return new HTMLRewriter()
    .on("head", {
      element(el) {
        el.prepend(`<script>window.__GRIFUM_STAGE1__=${jsonInline};</script>`, { html: true });
      },
    })
    .on("[data-stage1]", {
      element(el) {
        const slot = el.getAttribute("data-stage1") ?? "token";
        el.setInnerContent(buildStage1CardHtml(slot, token), { html: true });
      },
    })
    .transform(response);
}

const OPENAPI_DOCUMENT = {
  openapi: "3.1.0",
  info: {
    title: "Grifum Solana Telemetry & Health API",
    version: "0.2.2",
    description:
      "Public read-only edge telemetry for Grifum on Solana Mainnet (Kamino Main Market USDC reserve liquidity, cUSDC supply, and slot health). Source code: https://github.com/Grifum/grifum",
    contact: {
      name: "Grifum",
      url: "https://github.com/Grifum/grifum",
    },
    license: {
      name: "MIT",
      url: "https://github.com/Grifum/grifum/blob/main/LICENSE",
    },
  },
  externalDocs: {
    description: "Grifum Open-Source Monorepo on GitHub",
    url: "https://github.com/Grifum/grifum",
  },
  servers: [{ url: "https://grifum.xyz" }],
  paths: {
    "/api/health": {
      get: {
        summary: "Edge service status",
        responses: { "200": { description: "Healthy" } },
      },
    },
    "/api/telemetry": {
      get: {
        summary: "Live Solana Mainnet Kamino USDC reserve telemetry",
        responses: { "200": { description: "Telemetry snapshot" } },
      },
    },
  },
};

const ATOM_FEED_XML = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>Grifum Releases</title>
  <subtitle>Post-Quantum USDC Yield Vaults on Solana Mainnet</subtitle>
  <id>https://grifum.xyz/feed.xml</id>
  <updated>2026-12-21T21:30:00Z</updated>
  <link href="https://grifum.xyz/feed.xml" rel="self" type="application/atom+xml" />
  <link href="https://grifum.xyz/changelog/" rel="alternate" type="text/html" />
  <link href="https://github.com/Grifum/grifum" rel="related" type="text/html" />
  <author>
    <name>Grifum</name>
    <uri>https://github.com/Grifum/grifum</uri>
  </author>
  <entry>
    <title>Grifum v0.2.2 · Read-Only Solana Position Scanner, 1,232-Byte MTU Signature Streamer &amp; Redeem Preflight</title>
    <id>https://github.com/Grifum/grifum/releases/tag/v0.2.2</id>
    <link href="https://github.com/Grifum/grifum/releases/tag/v0.2.2" rel="alternate" type="text/html" />
    <updated>2026-12-21T21:30:00Z</updated>
    <published>2026-12-21T21:30:00Z</published>
    <summary>Shipped read-only Solana Mainnet wallet and position scanner on /transparency (SOL, USDC, Kamino cUSDC, and $GRIFU), interactive 1,232-byte UDP MTU ML-DSA-44 signature streamer on /lab, and RedeemReserveCollateral validator simulation on /app/withdraw.</summary>
  </entry>
  <entry>
    <title>Grifum v0.2.1 · Mainnet KLend Preflight Simulator, Universal Wallet Adapter &amp; Direct Vault Redemption</title>
    <id>https://github.com/Grifum/grifum/releases/tag/v0.2.1</id>
    <link href="https://github.com/Grifum/grifum/releases/tag/v0.2.1" rel="alternate" type="text/html" />
    <updated>2026-12-21T17:45:00Z</updated>
    <published>2026-12-21T17:45:00Z</published>
    <summary>Shipped live Solana Mainnet transaction preflight simulation on /app/deposit and in @grifum/sdk, universal Solflare/Backpack/OKX/Phantom LegacyWalletTransactionAdapter, and direct Kamino cUSDC redemption after 2,420-byte ML-DSA-44 exit verification.</summary>
  </entry>
  <entry>
    <title>Grifum v0.2.0 · Solana SBF ML-DSA-44 Vaults, Kamino Main Market Routing &amp; Public Open-Source Release</title>
    <id>https://github.com/Grifum/grifum/releases/tag/v0.2.0</id>
    <link href="https://github.com/Grifum/grifum/releases/tag/v0.2.0" rel="alternate" type="text/html" />
    <updated>2026-12-20T00:00:00Z</updated>
    <published>2026-12-20T00:00:00Z</published>
    <summary>Open-source release of Grifum at github.com/Grifum/grifum: Anchor 0.31 SBF personal vault program with 20,552-byte PkStateAccount PDAs, MTU-safe 2,420-byte ML-DSA-44 signature streaming, Kamino KLend USDC yield routing, pure FIPS 204 TypeScript SDK, and unhosted recovery CLI.</summary>
  </entry>
</feed>`;

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    if (url.hostname === "www.grifum.xyz") {
      url.hostname = "grifum.xyz";
      return Response.redirect(url.toString(), 308);
    }

    if (request.method === "OPTIONS" && url.pathname.startsWith("/api/")) {
      return withSecurityHeaders(
        new Response(null, {
          status: 204,
          headers: {
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
          },
        })
      );
    }

    if (url.pathname === "/api/health" || url.pathname === "/api/health/") {
      return jsonResponse(
        {
          ok: true,
          service: "grifum-xyz",
          cluster: "solana-mainnet-beta",
          timestamp: new Date().toISOString(),
        },
        200,
        "no-store"
      );
    }

    if (url.pathname === "/openapi.json") {
      return jsonResponse(OPENAPI_DOCUMENT, 200, "public, max-age=3600");
    }

    if (url.pathname === "/feed.xml") {
      return withSecurityHeaders(
        new Response(ATOM_FEED_XML, {
          status: 200,
          headers: {
            "Content-Type": "application/atom+xml; charset=utf-8",
            "Cache-Control": "public, max-age=1800",
          },
        })
      );
    }

    if (url.pathname === "/api/telemetry" || url.pathname === "/api/telemetry/") {
      const cacheKey = new Request("https://grifum.xyz/__edge_cache/solana-telemetry-v2", {
        method: "GET",
      });
      const cache = caches.default;
      const hit = await cache.match(cacheKey);
      if (hit) {
        return withSecurityHeaders(hit, { "X-Grifum-Telemetry-Cache": "HIT" });
      }

      try {
        const rpcUrl = env.SOLANA_RPC_URL || DEFAULT_SOLANA_RPC;
        const data = await fetchEdgeSolanaTelemetry(rpcUrl);
        const fresh = jsonResponse(data, 200, "public, max-age=25, s-maxage=30");
        ctx.waitUntil(cache.put(cacheKey, fresh.clone()));
        return withSecurityHeaders(fresh, { "X-Grifum-Telemetry-Cache": "MISS" });
      } catch (err) {
        return jsonResponse(
          {
            ok: false,
            error: err instanceof Error ? err.message : "Solana telemetry unavailable",
          },
          502,
          "no-store"
        );
      }
    }

    const assetResponse = await env.ASSETS.fetch(request);
    const contentType = assetResponse.headers.get("Content-Type") || "";
    const stage1Token = getStage1Token(env);

    if (contentType.includes("text/html") && stage1Token) {
      const rewritten = applyStage1HtmlRewriter(assetResponse, stage1Token);
      return withSecurityHeaders(rewritten, {
        "Cache-Control": "public, max-age=0, must-revalidate",
      });
    }

    return withSecurityHeaders(assetResponse);
  },
};
