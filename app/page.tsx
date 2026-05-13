"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";

const GOAL_HOURS = [12, 16, 18, 24, 36] as const;
const DEFAULT_GOAL_HOURS: GoalHours = 16;
const STARTED_AT_KEY = "hungryTimer.startedAt";
const GOAL_HOURS_KEY = "hungryTimer.goalHours";
const STORAGE_SYNC_EVENT = "hungryTimer.storageSync";
const HOUR_MS = 60 * 60 * 1000;

type GoalHours = (typeof GOAL_HOURS)[number];
type CopyStatus = "idle" | "success" | "error";

type HungerStatus = {
  minHours: number;
  level: number;
  message: string;
  title: string;
};

const HUNGER_STATUSES: HungerStatus[] = [
  {
    minHours: 24,
    level: 100,
    message: "修行僧モード。かなりすごい。",
    title: "断食仙人",
  },
  {
    minHours: 16,
    level: 80,
    message: "UberEatsを開いたら負け。",
    title: "空腹の支配者",
  },
  {
    minHours: 12,
    level: 60,
    message: "ここからが本番。空腹との心理戦。",
    title: "ファスティング戦士",
  },
  {
    minHours: 6,
    level: 40,
    message: "冷蔵庫の存在感が強くなってきた。",
    title: "冷蔵庫スルー職人",
  },
  {
    minHours: 3,
    level: 20,
    message: "ちょっと何か食べたい気がしてきた。",
    title: "空腹チャレンジャー",
  },
  {
    minHours: 0,
    level: 1,
    message: "まだ余裕。これはただの準備運動。",
    title: "見習いファスター",
  },
];

const SUPPORT_MESSAGES = [
  "今食べないあなた、かなり偉い。",
  "空腹は波。少し待てば落ち着く。",
  "水を飲んで一回リセットしよう。",
  "ここで耐えたら明日の自分が喜ぶ。",
  "冷蔵庫を開ける前に、この画面を見よう。",
];

function isGoalHours(value: number): value is GoalHours {
  return GOAL_HOURS.some((goal) => goal === value);
}

function readGoalHours(): GoalHours {
  if (typeof window === "undefined") {
    return DEFAULT_GOAL_HOURS;
  }

  const stored = window.localStorage.getItem(GOAL_HOURS_KEY);
  const parsed = Number(stored);

  return isGoalHours(parsed) ? parsed : DEFAULT_GOAL_HOURS;
}

function readStartedAt(): number | null {
  if (typeof window === "undefined") {
    return null;
  }

  const stored = window.localStorage.getItem(STARTED_AT_KEY);
  const parsed = Number(stored);

  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function subscribeToTimerStorage(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(STORAGE_SYNC_EVENT, onStoreChange);

  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(STORAGE_SYNC_EVENT, onStoreChange);
  };
}

function notifyTimerStorageChanged() {
  window.dispatchEvent(new Event(STORAGE_SYNC_EVENT));
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function formatDuration(milliseconds: number) {
  const { hours, minutes, seconds } = getDurationParts(milliseconds);

  return `${hours}時間${minutes}分${seconds}秒`;
}

function getDurationParts(milliseconds: number) {
  const totalSeconds = Math.floor(Math.max(0, milliseconds) / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return { hours, minutes, seconds };
}

function getHungerStatus(elapsedMs: number) {
  const elapsedHours = Math.max(0, elapsedMs) / HOUR_MS;

  return HUNGER_STATUSES.find((status) => elapsedHours >= status.minHours) ?? HUNGER_STATUSES.at(-1)!;
}

function pickSupportMessage(current?: string) {
  const candidates =
    SUPPORT_MESSAGES.length > 1 && current
      ? SUPPORT_MESSAGES.filter((message) => message !== current)
      : SUPPORT_MESSAGES;
  const index = Math.floor(Math.random() * candidates.length);

  return candidates[index] ?? SUPPORT_MESSAGES[0];
}

function DurationDisplay({ milliseconds }: { milliseconds: number }) {
  const { hours, minutes, seconds } = getDurationParts(milliseconds);

  return (
    <span className="inline-grid grid-cols-[3ch_auto_2ch_auto_2ch_auto] items-baseline justify-center gap-x-1 whitespace-nowrap font-mono tabular-nums">
      <span className="text-right">{hours}</span>
      <span className="font-sans text-[0.58em]">時間</span>
      <span className="text-right">{minutes}</span>
      <span className="font-sans text-[0.58em]">分</span>
      <span className="text-right">{seconds}</span>
      <span className="font-sans text-[0.58em]">秒</span>
    </span>
  );
}

export default function Home() {
  const goalHours = useSyncExternalStore(
    subscribeToTimerStorage,
    readGoalHours,
    () => DEFAULT_GOAL_HOURS,
  );
  const startedAt = useSyncExternalStore(subscribeToTimerStorage, readStartedAt, () => null);
  const [now, setNow] = useState(() => Date.now());
  const [supportMessage, setSupportMessage] = useState(SUPPORT_MESSAGES[0]);
  const [copyStatus, setCopyStatus] = useState<CopyStatus>("idle");

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setSupportMessage(pickSupportMessage());
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, []);

  useEffect(() => {
    if (startedAt === null) {
      return;
    }

    const intervalId = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [startedAt]);

  useEffect(() => {
    if (copyStatus === "idle") {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      setCopyStatus("idle");
    }, 2400);

    return () => window.clearTimeout(timeoutId);
  }, [copyStatus]);

  const elapsedMs = startedAt === null ? 0 : Math.max(0, now - startedAt);
  const goalMs = goalHours * HOUR_MS;
  const remainingMs = goalMs - elapsedMs;
  const progressPercent = Math.round(clamp((elapsedMs / goalMs) * 100, 0, 100));
  const hungerStatus = useMemo(() => getHungerStatus(elapsedMs), [elapsedMs]);
  const elapsedText = formatDuration(elapsedMs);
  const remainingText = remainingMs <= 0 ? "目標達成！" : formatDuration(remainingMs);
  const isRunning = startedAt !== null;

  function handleGoalChange(nextGoal: GoalHours) {
    window.localStorage.setItem(GOAL_HOURS_KEY, String(nextGoal));
    notifyTimerStorageChanged();
  }

  function handleStart() {
    const nextStartedAt = Date.now();

    window.localStorage.setItem(STARTED_AT_KEY, String(nextStartedAt));
    notifyTimerStorageChanged();
    setNow(nextStartedAt);
    setCopyStatus("idle");
  }

  function handleReset() {
    if (!window.confirm("ファスティングをリセットしますか？")) {
      return;
    }

    window.localStorage.removeItem(STARTED_AT_KEY);
    notifyTimerStorageChanged();
    setNow(Date.now());
    setCopyStatus("idle");
  }

  function handleSupport() {
    setSupportMessage((current) => pickSupportMessage(current));
  }

  async function handleCopyShareText() {
    const shareText = [
      "Hungry Timerでファスティング中！",
      `経過時間: ${elapsedText}`,
      `称号: ${hungerStatus.title}`,
      `空腹レベル: Lv.${hungerStatus.level}`,
      hungerStatus.message,
    ].join("\n");

    try {
      await navigator.clipboard.writeText(shareText);
      setCopyStatus("success");
    } catch {
      setCopyStatus("error");
    }
  }

  return (
    <main className="min-h-screen overflow-hidden bg-[radial-gradient(circle_at_top,#293548_0%,#09090b_42%,#050505_100%)] px-4 py-6 text-zinc-50 sm:px-6 lg:px-8">
      <div className="mx-auto flex min-h-[calc(100vh-3rem)] w-full max-w-5xl items-center justify-center">
        <section className="w-full rounded-[2rem] border border-white/10 bg-zinc-950/78 p-4 shadow-2xl shadow-black/50 backdrop-blur sm:p-6 lg:p-8">
          <header className="mb-6 text-center">
            <p className="mb-2 text-sm font-semibold uppercase text-lime-300">空腹耐久タイマー</p>
            <h1 className="text-4xl font-black text-white sm:text-6xl">Hungry Timer</h1>
            <p className="mt-3 text-base font-medium text-zinc-300 sm:text-lg">
              食べたい気持ち vs 今日の自分
            </p>
          </header>

          <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
            <div className="rounded-3xl border border-white/10 bg-zinc-900/80 p-4 sm:p-6">
              <div className="mb-5">
                <p className="mb-3 text-sm font-semibold text-zinc-300">目標時間</p>
                <div className="grid grid-cols-5 gap-2">
                  {GOAL_HOURS.map((goal) => (
                    <button
                      key={goal}
                      type="button"
                      onClick={() => handleGoalChange(goal)}
                      className={`min-h-12 rounded-2xl border px-2 text-sm font-bold transition sm:text-base ${
                        goalHours === goal
                          ? "border-lime-300 bg-lime-300 text-zinc-950 shadow-lg shadow-lime-300/20"
                          : "border-white/10 bg-white/5 text-zinc-200 hover:border-cyan-300/70 hover:bg-cyan-300/10"
                      }`}
                    >
                      {goal}h
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-3xl border border-cyan-300/20 bg-black/35 p-5 text-center">
                <p className="text-sm font-semibold text-cyan-200">経過時間</p>
                <p className="mt-2 flex min-h-16 items-center justify-center text-4xl font-black text-white sm:min-h-24 sm:text-6xl">
                  <DurationDisplay milliseconds={elapsedMs} />
                </p>
                <div className="mt-4 rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                  <p className="text-xs font-semibold text-zinc-400">残り時間</p>
                  <p className={`mt-1 text-2xl font-black ${remainingMs <= 0 ? "text-lime-300" : "text-amber-200"}`}>
                    {remainingText}
                  </p>
                </div>
              </div>

              <div className="mt-5">
                <div className="mb-2 flex items-end justify-between gap-4">
                  <p className="text-sm font-semibold text-zinc-300">進捗</p>
                  <p className="font-mono text-3xl font-black text-lime-300">{progressPercent}%</p>
                </div>
                <div
                  role="progressbar"
                  aria-label="ファスティング進捗"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={progressPercent}
                  className="h-5 overflow-hidden rounded-full border border-white/10 bg-zinc-800"
                >
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-cyan-300 via-lime-300 to-amber-300 transition-all duration-500"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>
            </div>

            <aside className="flex flex-col gap-4">
              <div className="rounded-3xl border border-amber-300/20 bg-zinc-900/80 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-zinc-300">空腹レベル</p>
                    <p className="mt-1 font-mono text-5xl font-black text-amber-300">Lv.{hungerStatus.level}</p>
                  </div>
                  <span className="rounded-full border border-lime-300/30 bg-lime-300/10 px-3 py-1 text-sm font-bold text-lime-200">
                    {hungerStatus.title}
                  </span>
                </div>
                <p className="mt-4 rounded-2xl bg-black/30 p-4 text-base font-semibold leading-7 text-zinc-100">
                  {hungerStatus.message}
                </p>
              </div>

              <div className="rounded-3xl border border-cyan-300/20 bg-zinc-900/80 p-5">
                <p className="text-sm font-semibold text-zinc-300">応援メッセージ</p>
                <p className="mt-3 min-h-16 rounded-2xl bg-cyan-300/10 p-4 text-base font-bold leading-7 text-cyan-100">
                  {supportMessage}
                </p>
                <button
                  type="button"
                  onClick={handleSupport}
                  className="mt-4 min-h-12 w-full rounded-2xl border border-cyan-300/40 bg-cyan-300/15 px-4 font-bold text-cyan-100 transition hover:bg-cyan-300/25"
                >
                  応援して
                </button>
              </div>

              <div className="grid gap-3 rounded-3xl border border-white/10 bg-zinc-900/80 p-5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={handleStart}
                  disabled={isRunning}
                  className="min-h-12 rounded-2xl bg-lime-300 px-4 font-black text-zinc-950 transition hover:bg-lime-200 disabled:cursor-not-allowed disabled:bg-zinc-700 disabled:text-zinc-300"
                >
                  {isRunning ? "計測中" : "ファスティング開始"}
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  disabled={!isRunning}
                  className="min-h-12 rounded-2xl border border-rose-300/40 bg-rose-400/10 px-4 font-bold text-rose-100 transition hover:bg-rose-400/20 disabled:cursor-not-allowed disabled:border-white/10 disabled:bg-zinc-800 disabled:text-zinc-500"
                >
                  リセット
                </button>
                <button
                  type="button"
                  onClick={handleCopyShareText}
                  className="min-h-12 rounded-2xl border border-white/10 bg-white/10 px-4 font-bold text-white transition hover:bg-white/15 sm:col-span-2"
                >
                  共有文をコピー
                </button>
                <p className="min-h-6 text-center text-sm font-semibold text-lime-200 sm:col-span-2" aria-live="polite">
                  {copyStatus === "success" && "コピーしました"}
                  {copyStatus === "error" && "コピーに失敗しました"}
                </p>
              </div>
            </aside>
          </div>
        </section>
      </div>
    </main>
  );
}
