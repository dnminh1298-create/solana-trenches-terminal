/* eslint-disable @typescript-eslint/no-explicit-any */
import "server-only";
import { cgGet } from "./cg";
import { n } from "./pools";
import type { Archetype, CategoryOutcome, Finding, IntelMetrics, Period, TokenOutcome, WalletIntel } from "./intel-types";

const DAY = 86_400;
const WINDOW_DAYS = 29; // CoinGecko allows windows of up to 30 days
const WINDOW_CHUNKS = 4; // fetched in parallel
const MAX_PAGES_PER_CHUNK = 4; // 300 trades per page
const MIN_TRADE_USD = 1; // ignore dust and spam

// SOL, wrapped SOL and the main stablecoins are the "money" side of a swap, not a position.
const QUOTES = new Set([
  "11111111111111111111111111111111",
  "So11111111111111111111111111111111111111112",
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", // USDC
  "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", // USDT
  "2u1tszSeqZ3qBWF3uNGPFc8TzMk2tdiwknnRMWGWjGWH", // USDG
  "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo", // PYUSD
]);

type Trade = { t: number; kind: "buy" | "sell"; token: string; usd: number; amt: number; dex: string };
type Realization = { t: number; token: string; realized: number; holdSec: number; w: number };

// ---------- small helpers
const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const weightedMedian = (xs: { v: number; w: number }[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a.v - b.v);
  const total = s.reduce((t, x) => t + x.w, 0);
  let acc = 0;
  for (const x of s) {
    acc += x.w;
    if (acc >= total / 2) return x.v;
  }
  return s[s.length - 1].v;
};
const sum = <T,>(xs: T[], f: (x: T) => number) => xs.reduce((s, x) => s + f(x), 0);

async function pool<T, R>(items: T[], size: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += size) out.push(...(await Promise.all(items.slice(i, i + size).map(fn))));
  return out;
}

// ---------- data
async function fetchChunk(wallet: string, from: number, to: number) {
  const rows: any[] = [];
  let cursor: string | null = null;
  let pages = 0;
  while (pages < MAX_PAGES_PER_CHUNK) {
    const res: any = await cgGet(`/onchain/networks/solana/wallets/${wallet}/trades`, {
      per_page: "300",
      from: String(from),
      to: String(to),
      ...(cursor ? { cursor } : {}),
    });
    rows.push(...(res.data ?? []));
    pages++;
    cursor = res.meta?.next_cursor ?? null;
    if (!cursor || !(res.data ?? []).length) break;
  }
  return { rows, truncated: !!cursor };
}

function parseTrades(rows: any[]) {
  const seen = new Set<string>();
  const trades: Trade[] = [];
  for (const r of rows) {
    if (seen.has(r.id)) continue;
    seen.add(r.id);
    const a = r.attributes ?? {};
    if (a.kind !== "buy" && a.kind !== "sell") continue;
    const token: string = a.kind === "buy" ? a.to_token_address : a.from_token_address;
    const amt = n(a.kind === "buy" ? a.to_token_amount : a.from_token_amount);
    const usd = n(a.volume_in_usd);
    if (!token || QUOTES.has(token) || usd < MIN_TRADE_USD || amt <= 0) continue;
    trades.push({ t: Math.floor(new Date(a.block_timestamp).getTime() / 1000), kind: a.kind, token, usd, amt, dex: a.pool_dex ?? "?" });
  }
  trades.sort((x, y) => x.t - y.t);
  return trades;
}

/** FIFO matching per token: realized PnL and holding times from buys and sells seen in the window. */
function matchLots(trades: Trade[]) {
  const lots = new Map<string, { t: number; amt: number; usd: number }[]>();
  const tokens = new Map<string, { buyUsd: number; sellUsd: number; realized: number; trades: number; bought: number; open: number }>();
  const events: Realization[] = [];
  let unmatchedSells = 0;

  for (const tr of trades) {
    const rec = tokens.get(tr.token) ?? { buyUsd: 0, sellUsd: 0, realized: 0, trades: 0, bought: 0, open: 0 };
    rec.trades++;
    if (tr.kind === "buy") {
      rec.buyUsd += tr.usd;
      rec.bought += tr.amt;
      rec.open += tr.amt;
      (lots.get(tr.token) ?? lots.set(tr.token, []).get(tr.token)!).push({ t: tr.t, amt: tr.amt, usd: tr.usd });
    } else {
      rec.sellUsd += tr.usd;
      let remaining = tr.amt;
      const q = lots.get(tr.token) ?? [];
      while (remaining > 1e-12 && q.length) {
        const lot = q[0];
        const take = Math.min(lot.amt, remaining);
        const cost = lot.usd * (take / lot.amt);
        const proceeds = tr.usd * (take / tr.amt);
        rec.realized += proceeds - cost;
        events.push({ t: tr.t, token: tr.token, realized: proceeds - cost, holdSec: tr.t - lot.t, w: proceeds });
        lot.usd -= cost;
        lot.amt -= take;
        remaining -= take;
        rec.open -= take;
        if (lot.amt <= 1e-12) q.shift();
      }
      if (remaining > 1e-12) unmatchedSells++;
    }
    tokens.set(tr.token, rec);
  }
  return { tokens, events, unmatchedSells };
}

// ---------- token info (symbol, name, category), cached
const infoCache = new Map<string, { at: number; v: { symbol: string; name: string; category: string | null } }>();
async function tokenInfo(addr: string) {
  const hit = infoCache.get(addr);
  if (hit && Date.now() - hit.at < 3_600_000) return hit.v;
  let v = { symbol: addr.slice(0, 4) + "…", name: "Unknown token", category: null as string | null };
  try {
    const res = await cgGet(`/onchain/networks/solana/tokens/${addr}/info`);
    const a = res?.data?.attributes ?? {};
    v = { symbol: a.symbol ?? v.symbol, name: a.name ?? v.name, category: Array.isArray(a.categories) && a.categories.length ? String(a.categories[0]) : null };
  } catch {
    /* keep placeholder: the report shows the token as unclassified */
  }
  infoCache.set(addr, { at: Date.now(), v });
  return v;
}

// ---------- classification
function botSignals(m: { tradesPerDay: number; medianHoldSec: number | null; matched: number; distinctTokens: number; winRate: number | null; soldTokens: number; hoursActive: number; days: number }) {
  let score = 0;
  const reasons: string[] = [];
  if (m.tradesPerDay >= 200) { score += 40; reasons.push(`${Math.round(m.tradesPerDay)} trades per day`); }
  else if (m.tradesPerDay >= 80) { score += 25; reasons.push(`${Math.round(m.tradesPerDay)} trades per day`); }
  else if (m.tradesPerDay >= 40) { score += 10; reasons.push(`${Math.round(m.tradesPerDay)} trades per day`); }
  if (m.medianHoldSec != null && m.matched >= 20) {
    if (m.medianHoldSec < 60) { score += 30; reasons.push("median holding time under 1 minute"); }
    else if (m.medianHoldSec < 600) { score += 10; reasons.push("median holding time under 10 minutes"); }
  }
  if (m.distinctTokens >= 200) { score += 20; reasons.push(`${m.distinctTokens} different tokens traded`); }
  else if (m.distinctTokens >= 80) { score += 8; reasons.push(`${m.distinctTokens} different tokens traded`); }
  if (m.winRate != null && m.soldTokens >= 30 && m.winRate >= 0.97) { score += 25; reasons.push("almost every sold token closed in profit"); }
  if (m.days >= 5 && m.hoursActive >= 22) { score += 10; reasons.push("active in nearly every hour of the day"); }
  return { score: Math.min(100, score), reasons };
}

function archetypeOf(bot: number, medianHold: number | null, matched: number, trades: number): Archetype {
  if (bot >= 50) return "Bot-like";
  if (trades < 10 || matched < 5 || medianHold == null) return "Insufficient data";
  if (medianHold < 3600) return "Scalper";
  if (medianHold < DAY) return "Day trader";
  if (medianHold < 7 * DAY) return "Swing trader";
  return "Position holder";
}

// ---------- formatting for findings
const fmtDur = (sec: number | null) => {
  if (sec == null) return "n/a";
  if (sec < 90) return `${Math.round(sec)} sec`;
  if (sec < 5400) return `${Math.round(sec / 60)} min`;
  if (sec < 2 * DAY) return `${(sec / 3600).toFixed(1)} h`;
  return `${(sec / DAY).toFixed(1)} d`;
};
const usdFmt = (x: number) => {
  const a = Math.abs(x);
  const s = a >= 1e6 ? `${(a / 1e6).toFixed(2)}M` : a >= 1e3 ? `${(a / 1e3).toFixed(1)}K` : a.toFixed(0);
  return `${x < 0 ? "-" : ""}$${s}`;
};
const pctFmt = (x: number) => `${Math.round(x * 100)}%`;

function period(label: string, trades: Trade[], events: Realization[], days: number, catOf: (t: string) => string | null): Period {
  const holds = events.map((e) => ({ v: e.holdSec, w: e.w }));
  const byCat = new Map<string, number>();
  for (const e of events) {
    const c = catOf(e.token);
    if (c) byCat.set(c, (byCat.get(c) ?? 0) + e.realized);
  }
  const top = [...byCat].sort((a, b) => b[1] - a[1])[0];
  return {
    label,
    trades: trades.length,
    tradesPerDay: trades.length / Math.max(1, days),
    medianHoldSec: weightedMedian(holds),
    medianEntryUsd: median(trades.filter((t) => t.kind === "buy").map((t) => t.usd)),
    realizedUsd: sum(events, (e) => e.realized),
    topCategory: top && top[1] > 0 ? top[0] : null,
  };
}

// ---------- main
export async function analyzeWallet(wallet: string): Promise<WalletIntel> {
  const upstream = [
    `/onchain/networks/solana/wallets/{addr}/trades x${WINDOW_CHUNKS} windows`,
    "/onchain/wallets/{addr}/pnl",
    "/onchain/networks/solana/tokens/{addr}/info (top tokens)",
  ];
  const end = Math.floor(Date.now() / 1000) - 300; // CoinGecko rejects an end time in the future
  const span = (WINDOW_DAYS * DAY) / WINDOW_CHUNKS;
  const chunks = Array.from({ length: WINDOW_CHUNKS }, (_, i) => ({ from: Math.floor(end - span * (i + 1)), to: Math.floor(end - span * i) }));

  const [fetched, pnlRes] = await Promise.all([
    Promise.all(chunks.map((c) => fetchChunk(wallet, c.from, c.to))),
    cgGet(`/onchain/wallets/${wallet}/pnl`, { networks: "solana", per_page: "1" }).catch(() => null),
  ]);
  const truncated = fetched.some((f) => f.truncated);
  const trades = parseTrades(fetched.flatMap((f) => f.rows));
  const { tokens, events, unmatchedSells } = matchLots(trades);

  const firstT = trades[0]?.t ?? null;
  const lastT = trades[trades.length - 1]?.t ?? null;
  const observedDays = firstT && lastT ? Math.max(1, (lastT - firstT) / DAY) : 1;
  const days = new Set(trades.map((t) => new Date(t.t * 1000).toISOString().slice(0, 10)));
  const hours = new Set(trades.map((t) => new Date(t.t * 1000).getUTCHours()));

  // token table: pick who to look up (largest buys, biggest winners and losers)
  const rec = [...tokens].map(([address, r]) => ({ address, ...r }));
  const byBuy = [...rec].sort((a, b) => b.buyUsd - a.buyUsd);
  const byPnl = [...rec].filter((r) => r.sellUsd > 0).sort((a, b) => b.realized - a.realized);
  const want = [...new Set([...byBuy.slice(0, 20), ...byPnl.slice(0, 6), ...byPnl.slice(-6)].map((r) => r.address))];
  const infos = new Map<string, Awaited<ReturnType<typeof tokenInfo>>>();
  await pool(want, 6, async (a) => infos.set(a, await tokenInfo(a)));
  const catOf = (a: string) => infos.get(a)?.category ?? null;

  const outcome = (r: (typeof rec)[number]): TokenOutcome => {
    const i = infos.get(r.address);
    return {
      address: r.address,
      symbol: i?.symbol ?? r.address.slice(0, 4) + "…",
      name: i?.name ?? "",
      category: i?.category ?? null,
      buyUsd: r.buyUsd,
      sellUsd: r.sellUsd,
      realizedUsd: r.realized,
      trades: r.trades,
      closed: r.bought > 0 && r.open / r.bought < 0.1,
    };
  };

  // metrics
  const holds = events.map((e) => ({ v: e.holdSec, w: e.w }));
  const medianHold = weightedMedian(holds);
  const totalSoldW = sum(events, (e) => e.w) || 1;
  const bucket = (lo: number, hi: number) => sum(events.filter((e) => e.holdSec >= lo && e.holdSec < hi), (e) => e.w) / totalSoldW;
  const holdBuckets = events.length
    ? [
        { label: "< 1 min", pct: bucket(0, 60) },
        { label: "1–60 min", pct: bucket(60, 3600) },
        { label: "1–24 h", pct: bucket(3600, DAY) },
        { label: "1–7 d", pct: bucket(DAY, 7 * DAY) },
        { label: "> 7 d", pct: bucket(7 * DAY, Infinity) },
      ]
    : [];
  const totalBuy = sum(rec, (r) => r.buyUsd);
  const sold = rec.filter((r) => r.sellUsd > 0);
  const gains = sold.filter((r) => r.realized > 0);
  const losses = sold.filter((r) => r.realized < 0);
  const grossGain = sum(gains, (r) => r.realized);
  const grossLoss = Math.abs(sum(losses, (r) => r.realized));
  const dexCount = new Map<string, number>();
  for (const t of trades) dexCount.set(t.dex, (dexCount.get(t.dex) ?? 0) + 1);

  const metrics: IntelMetrics = {
    trades: trades.length,
    activeDays: days.size,
    tradesPerDay: trades.length / observedDays,
    distinctTokens: tokens.size,
    medianHoldSec: medianHold,
    holdBuckets,
    medianEntryUsd: median(trades.filter((t) => t.kind === "buy").map((t) => t.usd)),
    totalBuyUsd: totalBuy,
    totalSellUsd: sum(rec, (r) => r.sellUsd),
    realizedUsd: sum(rec, (r) => r.realized),
    winRate: sold.length ? gains.length / sold.length : null,
    profitFactor: grossLoss > 0 ? grossGain / grossLoss : null,
    top1BuyShare: totalBuy > 0 ? Math.max(...rec.map((r) => r.buyUsd)) / totalBuy : null,
    top3ProfitShare: grossGain > 0 ? sum([...gains].sort((a, b) => b.realized - a.realized).slice(0, 3), (r) => r.realized) / grossGain : null,
    topDex: [...dexCount].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null,
    unmatchedSells,
  };

  // classification
  const bot = botSignals({
    tradesPerDay: metrics.tradesPerDay, medianHoldSec: medianHold, matched: events.length, distinctTokens: metrics.distinctTokens,
    winRate: metrics.winRate, soldTokens: sold.length, hoursActive: hours.size, days: days.size,
  });
  const archetype = archetypeOf(bot.score, medianHold, events.length, trades.length);

  // categories (primary category = first one CoinGecko lists for the token)
  const catMap = new Map<string, CategoryOutcome>();
  let unclassBuy = 0;
  for (const r of rec) {
    if (!infos.has(r.address)) continue; // only tokens we looked up are classified
    const c = catOf(r.address);
    if (!c) { unclassBuy += r.buyUsd; continue; }
    const cur = catMap.get(c) ?? { name: c, realizedUsd: 0, buyUsd: 0, tokens: 0 };
    cur.realizedUsd += r.realized; cur.buyUsd += r.buyUsd; cur.tokens++;
    catMap.set(c, cur);
  }
  const lookedUpBuy = sum(rec.filter((r) => infos.has(r.address)), (r) => r.buyUsd);
  const categories = [...catMap.values()].sort((a, b) => b.realizedUsd - a.realizedUsd).slice(0, 6);

  // recent behaviour: last 7 days vs the earlier part of the window
  const cut = end - 7 * DAY;
  const lastTrades = trades.filter((t) => t.t >= cut);
  const priorTrades = trades.filter((t) => t.t < cut);
  const last7 = period("Last 7 days", lastTrades, events.filter((e) => e.t >= cut), 7, catOf);
  const priorDays = Math.max(1, (cut - (firstT ?? cut)) / DAY);
  const prior = period("Before that", priorTrades, events.filter((e) => e.t < cut), priorDays, catOf);
  const shifts: string[] = [];
  const priorActiveDays = new Set(priorTrades.map((t) => new Date(t.t * 1000).toISOString().slice(0, 10))).size;
  // Only compare when the earlier period has enough activity to be a fair baseline.
  if (priorTrades.length >= 40 && priorActiveDays >= 3 && lastTrades.length >= 20) {
    const r = last7.tradesPerDay / Math.max(0.01, prior.tradesPerDay);
    if (r >= 10) shifts.push("Trading 10x+ more often than before");
    else if (r >= 1.5) shifts.push(`Trading ${r.toFixed(1)}x more often than before`);
    else if (r <= 0.1) shifts.push("Trading under a tenth as often as before");
    else if (r <= 0.67) shifts.push(`Trading ${(1 / r).toFixed(1)}x less often than before`);
    if (last7.medianHoldSec && prior.medianHoldSec) {
      const h = last7.medianHoldSec / prior.medianHoldSec;
      if (h >= 2) shifts.push(`Holding longer: ${fmtDur(last7.medianHoldSec)} vs ${fmtDur(prior.medianHoldSec)} before`);
      else if (h <= 0.5) shifts.push(`Holding shorter: ${fmtDur(last7.medianHoldSec)} vs ${fmtDur(prior.medianHoldSec)} before`);
    }
    if (last7.medianEntryUsd && prior.medianEntryUsd) {
      const e = last7.medianEntryUsd / prior.medianEntryUsd;
      if (e >= 2) shifts.push(`Entries bigger: ${usdFmt(last7.medianEntryUsd)} vs ${usdFmt(prior.medianEntryUsd)} before`);
      else if (e <= 0.5) shifts.push(`Entries smaller: ${usdFmt(last7.medianEntryUsd)} vs ${usdFmt(prior.medianEntryUsd)} before`);
    }
    if (last7.topCategory && prior.topCategory && last7.topCategory !== prior.topCategory)
      shifts.push(`Best category shifted: ${prior.topCategory} → ${last7.topCategory}`);
  }

  const winners = byPnl.filter((r) => r.realized > 0).slice(0, 5).map(outcome);
  const losers = [...byPnl].reverse().filter((r) => r.realized < 0).slice(0, 5).map(outcome);

  const notes = [
    `Based on trades from the last ${WINDOW_DAYS} days that CoinGecko returned for this wallet; PnL is FIFO inside that window.`,
    "Swaps between SOL and stablecoins and trades under $1 are ignored.",
    ...(truncated ? ["This wallet trades a lot: only the most recent trades of each time slice were read, so totals are a sample."] : []),
    ...(unmatchedSells > 0 ? [`${unmatchedSells} sells were of tokens bought before the window; they are left out of PnL and holding time.`] : []),
    "Category comes from CoinGecko and many tokens have none; those are shown as unclassified. Some categories are launchpads rather than themes.",
    "CoinGecko's own wallet PnL total covers every token over a longer period, so it will differ from the PnL computed here.",
  ];

  const attrs = pnlRes?.data?.attributes;
  const intel: WalletIntel = {
    wallet, windowDays: WINDOW_DAYS, generatedAt: new Date().toISOString(),
    coverage: { trades: trades.length, first: firstT ? new Date(firstT * 1000).toISOString() : null, last: lastT ? new Date(lastT * 1000).toISOString() : null, truncated },
    archetype, botScore: bot.score, botReasons: bot.reasons,
    metrics, winners, losers, categories,
    unclassifiedBuyShare: lookedUpBuy > 0 ? unclassBuy / lookedUpBuy : null,
    recent: { last7, prior, shifts },
    findings: [],
    apiPnl: attrs ? { realizedUsd: n(attrs.total_realized_pnl_usd), unrealizedUsd: n(attrs.total_unrealized_pnl_usd), tokens: n(attrs.total_tokens) } : null,
    notes, upstream,
  };
  intel.findings = buildFindings(intel);
  return intel;
}

// ---------- deterministic findings (work without any AI key). Short on purpose: the card already shows the main numbers.
export function buildFindings(w: WalletIntel): Finding[] {
  const m = w.metrics;
  const f: Finding[] = [];
  const add = (id: string, tone: Finding["tone"], text: string, metrics: string[]) => f.push({ id, tone, text, metrics });

  if (m.trades === 0) {
    add("empty", "info", `No token trades in the last ${w.windowDays} days`, ["trades"]);
    return f;
  }
  add("activity", "info", `${m.tradesPerDay.toFixed(1)} trades/day over ${m.activeDays} active days`, ["tradesPerDay", "activeDays"]);
  if (w.archetype === "Bot-like") add("bot", "watch", `Looks automated: ${w.botReasons.join(", ")}`, ["botScore"]);
  if (m.top3ProfitShare != null && m.realizedUsd > 0 && m.top3ProfitShare >= 0.7) add("consistency", "watch", "Profit rests on a few trades", ["top3ProfitShare"]);
  if (m.profitFactor != null) add("pf", "info", `Gross profit is ${m.profitFactor.toFixed(2)}x gross loss`, ["profitFactor"]);
  if (m.tradesPerDay >= 30 && m.realizedUsd <= 0 && w.archetype !== "Bot-like") add("overtrading", "watch", `${m.tradesPerDay.toFixed(0)} trades/day, net PnL ${usdFmt(m.realizedUsd)}`, ["tradesPerDay", "realizedUsd"]);
  if (m.top1BuyShare != null && m.top1BuyShare >= 0.3 && m.distinctTokens >= 3) add("concentration", m.top1BuyShare >= 0.5 ? "watch" : "info", `Top token took ${pctFmt(m.top1BuyShare)} of buys`, ["top1BuyShare"]);
  if (m.medianEntryUsd != null) add("sizing", "info", `Median entry ${usdFmt(m.medianEntryUsd)}`, ["medianEntryUsd"]);
  const bestCat = w.categories.find((c) => c.realizedUsd > 0);
  if (bestCat) {
    const totalPos = sum(w.categories.filter((c) => c.realizedUsd > 0), (c) => c.realizedUsd);
    add("narrative", "info", `Most profit from ${bestCat.name} (${pctFmt(bestCat.realizedUsd / totalPos)})`, ["categories"]);
  }
  if (w.unclassifiedBuyShare != null && w.unclassifiedBuyShare >= 0.3) add("unclassified", "info", `${pctFmt(w.unclassifiedBuyShare)} of buys have no category`, ["unclassifiedBuyShare"]);
  const win = w.winners[0];
  const loss = w.losers[0];
  if (win || loss) add("extremes", "info", [win && `Best ${win.symbol} ${usdFmt(win.realizedUsd)}`, loss && `worst ${loss.symbol} ${usdFmt(loss.realizedUsd)}`].filter(Boolean).join(" · "), ["winners", "losers"]);
  for (const [i, t] of w.recent.shifts.entries()) add(`shift${i}`, "info", t, ["recent"]);
  return f;
}
