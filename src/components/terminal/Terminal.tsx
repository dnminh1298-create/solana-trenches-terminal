"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, type LogKind } from "@/lib/api";
import { usePoll } from "@/hooks/usePoll";
import { DEFAULT_FOLLOW } from "@/lib/leaderboard";
import { money, pct, pctColor, price, short } from "@/lib/format";
import type { FollowResponse, FollowTrade } from "@/lib/follow-types";
import type { Portfolio, Position } from "@/lib/types";
import type { CheckHistoryItem, ValueMode, FeedResponse, ModalTarget, Narrative, PoolRow, RadarResponse, ScanResult } from "@/lib/terminal-types";
import { FollowModal } from "./FollowModal";
import { TrendingPanel } from "./TrendingPanel";
import { WalletFeedPanel } from "./WalletFeedPanel";
import { PoolsPanel } from "./PoolsPanel";
import { RadarPanel } from "./RadarPanel";
import { ScannerPanel } from "./ScannerPanel";
import { TokenModal } from "./TokenModal";
import { IntelModal } from "./IntelModal";
import { ReplayModal } from "./ReplayModal";
import { WalletPanel } from "./WalletPanel";

const ADDR = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
type LogLine = { id: number; t: string; msg: string; kind: LogKind };

const HELP = [
  "scan <token address>   run the Token Risk Scanner",
  "wallet <address>       load a wallet's positions and PnL",
  "intel <address>        Investigate: how a wallet trades (style, holding time, consistency, bot check)",
  "follow <address>       follow a wallet: its new trades show up in the Wallet Feed (max 40)",
  "unfollow <address>     stop following a wallet",
  "replay <address>       Wallet Replay: step through a wallet's last 7 days of trades on the chart",
  "radar                  refresh the Narrative Radar now",
  "<address>              shortcut for scan",
  "log                    show or hide this log      clear  empty it      help  this list",
];

export function Terminal() {
  const [logs, setLogs] = useState<LogLine[]>([]);
  const logId = useRef(0);
  const log = useCallback((msg: string, kind: LogKind = "info") => {
    const t = new Date().toISOString().slice(11, 19);
    setLogs((prev) => [...prev.slice(-79), { id: logId.current++, t, msg, kind }]);
  }, []);

  const radar = usePoll<RadarResponse>(() => api("/api/radar", log), 60_000);
  const feed = usePoll<FeedResponse>(() => api("/api/feed", log), 30_000);

  const [valueMode, setValueMode] = useState<ValueMode>("price"); // price or market cap column, shared by both pool tables
  const [selectedNarrative, setSelectedNarrative] = useState<string | null>(null);
  const narrative: Narrative | null =
    radar.data?.narratives.find((n) => n.id === selectedNarrative) ?? radar.data?.narratives[0] ?? null;

  // ---- scanner
  const [scan, setScan] = useState<ScanResult | null>(null);
  const [scanLoading, setScanLoading] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanTarget, setScanTarget] = useState<string | null>(null);
  const [checks, setChecks] = useState<CheckHistoryItem[]>([]);

  const runScan = useCallback(
    async (address: string) => {
      setScanTarget(address);
      setScanLoading(true);
      setScanError(null);
      try {
        const r = await api<ScanResult>(`/api/scan/${address}`, log);
        setScan(r);
        setChecks((prev) =>
          [{ address: r.address, symbol: r.symbol, name: r.name, score: r.riskScore, grade: r.grade, at: Date.now() }, ...prev.filter((h) => h.address !== r.address)].slice(0, 8),
        );
      } catch (e) {
        setScanError(e instanceof Error ? e.message : "Scan failed");
      } finally {
        setScanLoading(false);
      }
    },
    [log],
  );

  // ---- token popup (chart + scan), opened by clicking a pool row
  const [modal, setModal] = useState<ModalTarget | null>(null);
  const openToken = useCallback(
    (t: ModalTarget) => {
      setModal(t);
      void runScan(t.tokenAddress);
    },
    [runScan],
  );
  const openPool = useCallback(
    (pool: PoolRow) => {
      if (pool.tokenAddress) openToken({ tokenAddress: pool.tokenAddress, pool });
    },
    [openToken],
  );

  // ---- wallet
  const [portfolio, setPortfolio] = useState<Portfolio | null>(null);
  const [walletLoading, setWalletLoading] = useState(false);
  const [walletError, setWalletError] = useState<string | null>(null);
  const [wallets, setWallets] = useState<{ address: string; at: number }[]>([]); // wallets checked this session, newest first
  const trackWallet = useCallback((address: string) => {
    setWallets((prev) => [{ address, at: Date.now() }, ...prev.filter((w) => w.address !== address)].slice(0, 8));
  }, []);

  const runWallet = useCallback(
    async (address: string) => {
      trackWallet(address);
      setWalletLoading(true);
      setWalletError(null);
      setPortfolio(null);
      try {
        const p = await api<Portfolio>(`/api/wallet/${address}`, log);
        setPortfolio(p);
        if (p.positions.length === 0) setWalletError("No priced token holdings found for this wallet.");

      } catch (e) {
        setWalletError(e instanceof Error ? e.message : "Wallet lookup failed");
      } finally {
        setWalletLoading(false);
      }
    },
    [log, trackWallet],
  );

  const openPosition = useCallback(
    (p: Position) => {
      if (!portfolio) return;
      // native SOL is reported as the system program address; its token data lives under Wrapped SOL
      const tokenAddress = p.address === "11111111111111111111111111111111" ? "So11111111111111111111111111111111111111112" : p.address;
      openToken({ tokenAddress, position: p, wallet: portfolio.wallet });
    },
    [portfolio, openToken],
  );

  // ---- wallet investigate + replay popups
  const [intelWallet, setIntelWallet] = useState<string | null>(null);
  const [replayWallet, setReplayWallet] = useState<string | null>(null);
  const openIntel = useCallback((a: string) => {
    trackWallet(a);
    setIntelWallet(a);
  }, [trackWallet]);
  const openReplay = useCallback((a: string) => {
    trackWallet(a);
    setReplayWallet(a);
  }, [trackWallet]);

  // ---- follow wallets: poll their latest trades and announce new ones
  const FOLLOW_KEY = "solterm.follow.v3";
  const MAX_FOLLOW = 40;
  const [following, setFollowing] = useState<string[]>([]);
  const followLoaded = useRef(false);
  const seenIds = useRef<Set<string>>(new Set());
  const baselined = useRef<Set<string>>(new Set());
  const [fresh, setFresh] = useState<Set<string>>(new Set());

  useEffect(() => {
    const t = setTimeout(() => {
      try {
        // first visit (nothing saved yet): follow the default list; a saved list, even an empty one, is respected
        const saved = localStorage.getItem(FOLLOW_KEY);
        const arr = saved === null ? DEFAULT_FOLLOW : JSON.parse(saved);
        if (Array.isArray(arr)) setFollowing(arr.filter((a): a is string => typeof a === "string" && ADDR.test(a)).slice(0, MAX_FOLLOW));
      } catch {
        /* unreadable saved list: start empty */
      }
      followLoaded.current = true;
    }, 0);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    if (followLoaded.current) localStorage.setItem(FOLLOW_KEY, JSON.stringify(following));
  }, [following]);

  const handleFollowData = useCallback(
    (r: FollowResponse, wallets: string[]) => {
      // the first answer for a wallet is its baseline: existing trades are shown but not announced
      const added: FollowTrade[] = [];
      for (const w of wallets) {
        if (r.errors[w]) continue;
        const mine = r.trades.filter((t) => t.wallet === w);
        if (!baselined.current.has(w)) {
          mine.forEach((t) => seenIds.current.add(t.id));
          baselined.current.add(w);
          continue;
        }
        for (const t of mine) {
          if (!seenIds.current.has(t.id)) {
            seenIds.current.add(t.id);
            added.push(t);
          }
        }
      }
      if (added.length === 0) return;
      // light the new rows up for 10 seconds, then let them fade
      const ids = added.map((t) => t.id);
      setFresh((prev) => new Set([...prev, ...ids]));
      setTimeout(() => setFresh((prev) => new Set([...prev].filter((id) => !ids.includes(id)))), 10_000);
      added.sort((a, b) => a.t - b.t);
      for (const t of added) log(`◆ ${short(t.wallet)} ${t.kind.toUpperCase()} ${t.symbol} ${money(t.usd)}${t.mcap != null ? " @ " + money(t.mcap) + " mcap" : ""}`);
    },
    [log],
  );

  const followFeed = usePoll<FollowResponse | null>(async () => {
    if (following.length === 0) return null;
    const wallets = [...following];
    const r = await api<FollowResponse>(`/api/follow?wallets=${wallets.join(",")}`, log);
    handleFollowData(r, wallets);
    return r;
  }, 30_000);
  const refreshFollow = followFeed.refresh;
  useEffect(() => {
    const t = setTimeout(() => void refreshFollow(), 0);
    return () => clearTimeout(t);
  }, [following, refreshFollow]);

  const followData = useMemo(
    () => (followFeed.data ? { ...followFeed.data, trades: followFeed.data.trades.filter((t) => following.includes(t.wallet)) } : null),
    [followFeed.data, following],
  );

  const [showFollow, setShowFollow] = useState(false);
  function unfollowWallet(a: string) {
    baselined.current.delete(a);
    setFollowing((prev) => prev.filter((x) => x !== a));
    log(`unfollowed ${short(a)}`);
  }
  function toggleFollow(a: string) {
    if (following.includes(a)) return unfollowWallet(a);
    if (following.length >= MAX_FOLLOW) {
      setShowLog(true);
      return log(`you can follow up to ${MAX_FOLLOW} wallets; unfollow one first`, "err");
    }
    setFollowing([...following, a]);
    log(`following ${short(a)}: new trades appear in Live Feed › wallets`);
  }

  // ---- command bar
  const [showLog, setShowLog] = useState(false); // hidden by default; opens for help and command errors
  const [cmd, setCmd] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const history = useRef<string[]>([]);
  const histIdx = useRef(-1);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "/" && document.activeElement !== inputRef.current) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function exec(raw: string) {
    const line = raw.trim();
    if (!line) return;
    history.current.unshift(line);
    histIdx.current = -1;
    log(`> ${line}`);
    const [c, arg] = line.split(/\s+/);
    const lc = c.toLowerCase();
    if (lc === "help") {
      setShowLog(true);
      HELP.forEach((h) => log(h));
    } else if (lc === "log") setShowLog((v) => !v);
    else if (lc === "clear") setLogs([]);
    else if (lc === "radar") void radar.refresh();
    else if (lc === "scan" || lc === "wallet" || lc === "intel" || lc === "replay" || lc === "follow" || lc === "unfollow") {
      if (!arg || !ADDR.test(arg)) {
        setShowLog(true);
        log(`usage: ${lc} <valid Solana address>`, "err");
      }
      else if (lc === "scan") openToken({ tokenAddress: arg });
      else if (lc === "follow") {
        if (!following.includes(arg)) toggleFollow(arg);
      } else if (lc === "unfollow") unfollowWallet(arg);
      else if (lc === "intel") openIntel(arg);
      else if (lc === "replay") openReplay(arg);
      else void runWallet(arg);
    } else if (ADDR.test(line)) openToken({ tokenAddress: line });
    else {
      setShowLog(true);
      log(`unknown command: ${c} (type help)`, "err");
    }
  }

  // ---- header clock
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const first = setTimeout(() => setNow(new Date()), 0);
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, []);

  const logEnd = useRef<HTMLDivElement>(null);
  useEffect(() => {
    logEnd.current?.scrollIntoView({ block: "nearest" });
  }, [logs]);

  const sol = feed.data?.sol;
  const live = !radar.error && !feed.error && (radar.data || feed.data);

  return (
    <div className="flex h-screen flex-col gap-1 bg-black p-1 font-mono text-zinc-200 max-xl:h-auto max-xl:min-h-screen">
      <header className="flex flex-wrap items-center justify-between gap-2 border border-emerald-500/25 bg-black px-3 py-1.5 text-[11px]">
        <div className="flex items-center gap-3">
          <span className="font-bold tracking-widest text-emerald-400">SOLANA TRENCHES TERMINAL</span>
          <span className="text-zinc-500">powered by CoinGecko API</span>
        </div>
        <div className="flex items-center gap-4 tabular-nums">
          <span>
            SOL <span className="text-zinc-100">{price(sol?.priceUsd)}</span>{" "}
            <span className={pctColor(sol?.change24h)}>{pct(sol?.change24h)}</span>
          </span>
          <button onClick={() => setShowLog((v) => !v)} className="text-zinc-500 hover:text-emerald-300" title="Show or hide the API call log">
            LOG {showLog ? "▾" : "▸"}
          </button>
          <span className="text-zinc-400">{now ? now.toISOString().slice(0, 19).replace("T", " ") + " UTC" : ""}</span>
          <span className={live ? "text-emerald-400" : "text-zinc-500"}>
            <span className={`mr-1 inline-block h-1.5 w-1.5 rounded-full ${live ? "animate-pulse bg-emerald-400" : "bg-zinc-600"}`} />
            {live ? "LIVE" : "CONNECTING"}
          </span>
        </div>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1.2fr)_minmax(0,1.5fr)_minmax(0,1fr)] gap-1 max-xl:grid-cols-2 max-md:grid-cols-1">
        <div className="order-1 grid min-h-0 grid-rows-2 gap-1 max-xl:grid-rows-none xl:order-none">
          <div className="min-h-0 max-xl:h-[34rem]">
            <RadarPanel
              data={radar.data}
              error={radar.error}
              loading={radar.loading}
              selected={narrative?.id ?? null}
              onSelect={(n) => {
                setSelectedNarrative(n.id);
              }}
            />
          </div>
          <div className="min-h-0 max-xl:h-[26rem]">
            <TrendingPanel data={feed.data} error={feed.error} loading={feed.loading} onPick={openPool} mode={valueMode} onModeChange={setValueMode} />
          </div>
        </div>

        <div className="order-3 grid min-h-0 grid-rows-2 gap-1 max-xl:col-span-2 max-xl:grid-rows-none max-md:col-span-1 xl:order-none">
          <div className="min-h-0 max-xl:h-[22rem]">
            <PoolsPanel narrative={narrative} onPick={openPool} mode={valueMode} onModeChange={setValueMode} />
          </div>
          <div className="min-h-0 max-xl:h-[26rem]">
            <WalletFeedPanel following={following} follow={followData} error={followFeed.error} loading={followFeed.loading} fresh={fresh} mode={valueMode} onModeChange={setValueMode} onManage={() => setShowFollow(true)} onPickToken={(a) => openToken({ tokenAddress: a })} />
          </div>
        </div>

        <div className="order-2 grid min-h-0 grid-rows-2 gap-1 max-xl:grid-rows-none xl:order-none">
          <div className="min-h-0 max-xl:h-[34rem]">
            <ScannerPanel history={checks} loading={scanLoading} error={modal ? null : scanError} onCheck={(a) => openToken({ tokenAddress: a })} />
          </div>
          <div className="min-h-0 max-xl:h-[34rem]">
            <WalletPanel portfolio={portfolio} loading={walletLoading} error={walletError} onLoad={(a) => void runWallet(a)} onOpen={openPosition} onIntel={openIntel} onReplay={openReplay} history={wallets} />
          </div>
        </div>
      </div>

      {modal && (
        <TokenModal
          key={modal.tokenAddress + (modal.position ? ":pnl" : "")}
          target={modal}
          scan={scan}
          scanLoading={scanLoading}
          scanError={scanError}
          onClose={() => setModal(null)}
          log={log}
        />
      )}

      {intelWallet && (
        <IntelModal
          key={intelWallet}
          wallet={intelWallet}
          followed={following.includes(intelWallet)}
          onToggleFollow={() => toggleFollow(intelWallet)}
          onClose={() => setIntelWallet(null)}
          onReplay={(w) => {
            setIntelWallet(null);
            setReplayWallet(w);
          }}
          log={log}
        />
      )}
      {showFollow && (
        <FollowModal
          following={following}
          max={MAX_FOLLOW}
          onClose={() => setShowFollow(false)}
          onFollow={(w) => toggleFollow(w)}
          onUnfollow={unfollowWallet}
          onInvestigate={openIntel}
          onReplay={openReplay}
        />
      )}

      {replayWallet && (
        <ReplayModal
          key={replayWallet}
          wallet={replayWallet}
          followed={following.includes(replayWallet)}
          onToggleFollow={() => toggleFollow(replayWallet)}
          onClose={() => setReplayWallet(null)}
          onInvestigate={(w) => {
            setReplayWallet(null);
            setIntelWallet(w);
          }}
          log={log}
        />
      )}

      {showLog && (
        <section className="h-24 shrink-0 overflow-auto border border-emerald-500/25 bg-black/80 px-3 py-1 text-[11px]">
          {logs.length === 0 && <div className="text-zinc-600">Type help for commands. Press / to focus the command line.</div>}
          {logs.map((l) => (
            <div key={l.id} className={l.kind === "err" ? "text-rose-400" : l.kind === "ok" ? "text-zinc-500" : "text-emerald-300"}>
              <span className="mr-2 text-zinc-600">{l.t}</span>
              {l.msg}
            </div>
          ))}
          <div ref={logEnd} />
        </section>
      )}

      <form
        className="flex shrink-0 items-center gap-2 border border-emerald-500/40 bg-black px-3 py-1.5 text-xs"
        onSubmit={(e) => {
          e.preventDefault();
          exec(cmd);
          setCmd("");
        }}
      >
        <span className="text-emerald-400">{scanTarget ? short(scanTarget) : "terminal"} ›</span>
        <input
          ref={inputRef}
          value={cmd}
          onChange={(e) => setCmd(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "ArrowUp") {
              e.preventDefault();
              histIdx.current = Math.min(history.current.length - 1, histIdx.current + 1);
              setCmd(history.current[histIdx.current] ?? "");
            } else if (e.key === "ArrowDown") {
              e.preventDefault();
              histIdx.current = Math.max(-1, histIdx.current - 1);
              setCmd(history.current[histIdx.current] ?? "");
            }
          }}
          placeholder="scan <token> · wallet <address> · intel <wallet> · replay <wallet> · help   ( / to focus )"
          spellCheck={false}
          autoComplete="off"
          className="min-w-0 flex-1 bg-transparent text-zinc-100 caret-emerald-400 outline-none placeholder:text-zinc-600"
        />
      </form>
    </div>
  );
}
