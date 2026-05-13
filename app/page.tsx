"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";

const GOAL_HOURS = [12, 16, 18, 24, 36] as const;
const DEFAULT_GOAL_HOURS: GoalHours = 16;
const HOUR_MS = 60 * 60 * 1000;
const STORAGE_SYNC_EVENT = "hungryTimer.storageSync";

const STORAGE_KEYS = {
  startedAt: "hungryTimer.startedAt",
  goalHours: "hungryTimer.goalHours",
  endurancePoints: "hungryTimer.endurancePoints",
  waterCount: "hungryTimer.waterCount",
  resistCount: "hungryTimer.resistCount",
  distractCount: "hungryTimer.distractCount",
  unlockedAchievements: "hungryTimer.unlockedAchievements",
  lastTitle: "hungryTimer.lastTitle",
  currentEvent: "hungryTimer.currentEvent",
} as const;

type GoalHours = (typeof GOAL_HOURS)[number];
type CopyStatus = "idle" | "success" | "error";

type HungerStatus = {
  minHours: number;
  level: number;
  message: string;
  title: string;
  character: string;
  characterName: string;
  comment: string;
};

type HungerEvent = {
  id: string;
  title: string;
  description: string;
};

type Achievement = {
  id: string;
  name: string;
  condition: string;
};

const HUNGER_STATUSES: HungerStatus[] = [
  {
    minHours: 24,
    level: 100,
    message: "修行僧モード。かなりすごい。",
    title: "断食仙人",
    character: "🧙",
    characterName: "断食仙人",
    comment: "今の自分、けっこう強い。",
  },
  {
    minHours: 16,
    level: 80,
    message: "UberEatsを開いたら負け。",
    title: "空腹の支配者",
    character: "🧘",
    characterName: "空腹の支配者",
    comment: "空腹の波はそのうち引く。",
  },
  {
    minHours: 12,
    level: 60,
    message: "ここからが本番。空腹との心理戦。",
    title: "ファスティング戦士",
    character: "🔥",
    characterName: "ファスティング戦士",
    comment: "ここで食べたらもったいない。",
  },
  {
    minHours: 6,
    level: 40,
    message: "冷蔵庫の存在感が強くなってきた。",
    title: "冷蔵庫スルー職人",
    character: "😵",
    characterName: "冷蔵庫スルー職人",
    comment: "水を飲んで耐えよう。",
  },
  {
    minHours: 3,
    level: 20,
    message: "ちょっと何か食べたい気がしてきた。",
    title: "空腹チャレンジャー",
    character: "😐",
    characterName: "空腹チャレンジャー",
    comment: "空腹の波はそのうち引く。",
  },
  {
    minHours: 0,
    level: 1,
    message: "まだ余裕。これはただの準備運動。",
    title: "見習いファスター",
    character: "🙂",
    characterName: "見習い",
    comment: "まだいける。",
  },
];

const SUPPORT_MESSAGES = [
  "今食べないあなた、かなり偉い。",
  "空腹は波。少し待てば落ち着く。",
  "水を飲んで一回リセットしよう。",
  "ここで耐えたら明日の自分が喜ぶ。",
  "冷蔵庫を開ける前に、この画面を見よう。",
];

const HUNGER_EVENTS: HungerEvent[] = [
  {
    id: "ramen",
    title: "🍜 深夜ラーメンの誘惑",
    description: "友達から「ラーメン行かない？」と連絡が来た。",
  },
  {
    id: "burger",
    title: "🍔 ハンバーガーの幻覚",
    description: "街中からポテトの匂いがした気がする。",
  },
  {
    id: "fridge",
    title: "🧊 冷蔵庫の魔力",
    description: "なぜか冷蔵庫の前に立っている。",
  },
  {
    id: "yakiniku",
    title: "🍖 焼肉の記憶",
    description: "昨日見た焼肉動画を思い出した。",
  },
  {
    id: "ubereats",
    title: "📱 UberEatsの誘惑",
    description: "アプリを開きそうになった。",
  },
  {
    id: "senbei",
    title: "🍘 せんべい1枚なら理論",
    description: "1枚だけなら大丈夫では？と思い始めた。",
  },
];

const ACHIEVEMENTS: Achievement[] = [
  { id: "first-step", name: "はじめの一歩", condition: "タイマーを開始する" },
  { id: "three-hours", name: "3時間の壁突破", condition: "経過時間が3時間以上" },
  { id: "half-day", name: "半日ファスター", condition: "経過時間が12時間以上" },
  { id: "sixteen-hours", name: "16時間達成者", condition: "経過時間が16時間以上" },
  { id: "twenty-four-hours", name: "空腹の支配者", condition: "経過時間が24時間以上" },
  { id: "water-three", name: "水で耐えた者", condition: "水飲み回数が3回以上" },
  { id: "resist-five", name: "誘惑に勝った者", condition: "耐えるを5回以上押す" },
  { id: "distract-five", name: "気をそらす天才", condition: "気をそらすを5回以上押す" },
];

const CRAVING_SHOUTS = [
  "ラーメン食べたい！！！",
  "焼肉行きたい！！！",
  "ポテト食べたい！！！",
  "カレーの口になってきた！！！",
  "ハイボールと唐揚げが頭をよぎった！！！",
  "でも今は耐える！！！",
];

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

function readStorage(key: string) {
  if (typeof window === "undefined") {
    return null;
  }

  return window.localStorage.getItem(key);
}

function readNumber(key: string, fallback = 0) {
  const parsed = Number(readStorage(key));

  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

function readString(key: string, fallback = "") {
  return readStorage(key) ?? fallback;
}

function readUnlockedAchievementsRaw() {
  return readStorage(STORAGE_KEYS.unlockedAchievements) ?? "[]";
}

function setStorage(key: string, value: string | number | string[]) {
  if (Array.isArray(value)) {
    window.localStorage.setItem(key, JSON.stringify(value));
  } else {
    window.localStorage.setItem(key, String(value));
  }

  notifyTimerStorageChanged();
}

function removeStorageKeys(keys: string[]) {
  keys.forEach((key) => window.localStorage.removeItem(key));
  notifyTimerStorageChanged();
}

function isGoalHours(value: number): value is GoalHours {
  return GOAL_HOURS.some((goal) => goal === value);
}

function readGoalHours(): GoalHours {
  const parsed = Number(readStorage(STORAGE_KEYS.goalHours));

  return isGoalHours(parsed) ? parsed : DEFAULT_GOAL_HOURS;
}

function readStartedAt(): number | null {
  const parsed = Number(readStorage(STORAGE_KEYS.startedAt));

  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function readCurrentEventId() {
  const eventId = readString(STORAGE_KEYS.currentEvent, "");

  return HUNGER_EVENTS.some((event) => event.id === eventId) ? eventId : "";
}

function useStoredNumber(key: string, fallback = 0) {
  return useSyncExternalStore(
    subscribeToTimerStorage,
    () => readNumber(key, fallback),
    () => fallback,
  );
}

function useStoredString(key: string, fallback = "") {
  return useSyncExternalStore(
    subscribeToTimerStorage,
    () => readString(key, fallback),
    () => fallback,
  );
}

function useUnlockedAchievements() {
  const rawAchievements = useSyncExternalStore(
    subscribeToTimerStorage,
    readUnlockedAchievementsRaw,
    () => "[]",
  );

  return useMemo(() => {
    try {
      const parsed: unknown = JSON.parse(rawAchievements);

      return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
    } catch {
      return [];
    }
  }, [rawAchievements]);
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function getDurationParts(milliseconds: number) {
  const totalSeconds = Math.floor(Math.max(0, milliseconds) / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return { hours, minutes, seconds };
}

function formatDuration(milliseconds: number) {
  const { hours, minutes, seconds } = getDurationParts(milliseconds);

  return `${hours}時間${minutes}分${seconds}秒`;
}

function formatShareElapsed(milliseconds: number) {
  const { hours, minutes } = getDurationParts(milliseconds);

  return `${hours}時間${minutes}分`;
}

function getHungerStatus(elapsedMs: number) {
  const elapsedHours = Math.max(0, elapsedMs) / HOUR_MS;

  return HUNGER_STATUSES.find((status) => elapsedHours >= status.minHours) ?? HUNGER_STATUSES.at(-1)!;
}

function pickRandom<T>(items: readonly T[], current?: T) {
  const candidates = items.length > 1 && current ? items.filter((item) => item !== current) : items;
  const index = Math.floor(Math.random() * candidates.length);

  return candidates[index] ?? items[0];
}

function pickRandomEvent(currentId?: string) {
  const current = HUNGER_EVENTS.find((event) => event.id === currentId);

  return pickRandom(HUNGER_EVENTS, current);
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
  const goalHours = useSyncExternalStore(subscribeToTimerStorage, readGoalHours, () => DEFAULT_GOAL_HOURS);
  const startedAt = useSyncExternalStore(subscribeToTimerStorage, readStartedAt, () => null);
  const currentEventId = useSyncExternalStore(subscribeToTimerStorage, readCurrentEventId, () => "");
  const endurancePoints = useStoredNumber(STORAGE_KEYS.endurancePoints);
  const waterCount = useStoredNumber(STORAGE_KEYS.waterCount);
  const resistCount = useStoredNumber(STORAGE_KEYS.resistCount);
  const distractCount = useStoredNumber(STORAGE_KEYS.distractCount);
  const lastTitle = useStoredString(STORAGE_KEYS.lastTitle);
  const unlockedAchievements = useUnlockedAchievements();

  const [now, setNow] = useState(() => Date.now());
  const [supportMessage, setSupportMessage] = useState(SUPPORT_MESSAGES[0]);
  const [copyStatus, setCopyStatus] = useState<CopyStatus>("idle");
  const [actionMessage, setActionMessage] = useState("");
  const [achievementToast, setAchievementToast] = useState("");
  const [levelUpMessage, setLevelUpMessage] = useState("");
  const [cravingShout, setCravingShout] = useState("");

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setSupportMessage(pickRandom(SUPPORT_MESSAGES));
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

  useEffect(() => {
    if (!actionMessage) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      setActionMessage("");
    }, 2600);

    return () => window.clearTimeout(timeoutId);
  }, [actionMessage]);

  useEffect(() => {
    if (!achievementToast) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      setAchievementToast("");
    }, 3000);

    return () => window.clearTimeout(timeoutId);
  }, [achievementToast]);

  useEffect(() => {
    if (!levelUpMessage) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      setLevelUpMessage("");
    }, 3200);

    return () => window.clearTimeout(timeoutId);
  }, [levelUpMessage]);

  const elapsedMs = startedAt === null ? 0 : Math.max(0, now - startedAt);
  const goalMs = goalHours * HOUR_MS;
  const remainingMs = goalMs - elapsedMs;
  const progressPercent = Math.round(clamp((elapsedMs / goalMs) * 100, 0, 100));
  const hungerStatus = useMemo(() => getHungerStatus(elapsedMs), [elapsedMs]);
  const remainingText = remainingMs <= 0 ? "目標達成！" : formatDuration(remainingMs);
  const isRunning = startedAt !== null;
  const currentEvent = HUNGER_EVENTS.find((event) => event.id === currentEventId);
  const unlockedSet = useMemo(() => new Set(unlockedAchievements), [unlockedAchievements]);
  const unlockedCount = unlockedSet.size;

  useEffect(() => {
    if (!isRunning) {
      return;
    }

    const nextUnlocked = new Set(unlockedAchievements);

    if (startedAt !== null) nextUnlocked.add("first-step");
    if (elapsedMs >= 3 * HOUR_MS) nextUnlocked.add("three-hours");
    if (elapsedMs >= 12 * HOUR_MS) nextUnlocked.add("half-day");
    if (elapsedMs >= 16 * HOUR_MS) nextUnlocked.add("sixteen-hours");
    if (elapsedMs >= 24 * HOUR_MS) nextUnlocked.add("twenty-four-hours");
    if (waterCount >= 3) nextUnlocked.add("water-three");
    if (resistCount >= 5) nextUnlocked.add("resist-five");
    if (distractCount >= 5) nextUnlocked.add("distract-five");

    if (nextUnlocked.size === unlockedAchievements.length) {
      return;
    }

    const newlyUnlocked = ACHIEVEMENTS.find(
      (achievement) => nextUnlocked.has(achievement.id) && !unlockedSet.has(achievement.id),
    );

    setStorage(STORAGE_KEYS.unlockedAchievements, [...nextUnlocked]);

    if (newlyUnlocked) {
      window.setTimeout(() => {
        setAchievementToast(`実績解除！ ${newlyUnlocked.name}`);
      }, 0);
    }
  }, [distractCount, elapsedMs, isRunning, resistCount, startedAt, unlockedAchievements, unlockedSet, waterCount]);

  useEffect(() => {
    if (!isRunning) {
      return;
    }

    if (!lastTitle) {
      setStorage(STORAGE_KEYS.lastTitle, hungerStatus.title);
      return;
    }

    if (lastTitle === hungerStatus.title) {
      return;
    }

    setStorage(STORAGE_KEYS.lastTitle, hungerStatus.title);
    window.setTimeout(() => {
      setLevelUpMessage(`「${hungerStatus.title}」に進化した！`);
    }, 0);
  }, [hungerStatus.title, isRunning, lastTitle]);

  function handleGoalChange(nextGoal: GoalHours) {
    setStorage(STORAGE_KEYS.goalHours, nextGoal);
  }

  function handleStart() {
    const nextStartedAt = Date.now();
    const nextEvent = pickRandomEvent();

    window.localStorage.setItem(STORAGE_KEYS.startedAt, String(nextStartedAt));
    window.localStorage.setItem(STORAGE_KEYS.currentEvent, nextEvent.id);
    window.localStorage.setItem(STORAGE_KEYS.lastTitle, getHungerStatus(0).title);
    notifyTimerStorageChanged();
    setNow(nextStartedAt);
    setCopyStatus("idle");
    setActionMessage("ファスティング開始。今日の自分、ちょっと強い。");
  }

  function handleReset() {
    if (!window.confirm("ファスティングをリセットしますか？")) {
      return;
    }

    removeStorageKeys([
      STORAGE_KEYS.startedAt,
      STORAGE_KEYS.endurancePoints,
      STORAGE_KEYS.waterCount,
      STORAGE_KEYS.resistCount,
      STORAGE_KEYS.distractCount,
      STORAGE_KEYS.unlockedAchievements,
      STORAGE_KEYS.lastTitle,
      STORAGE_KEYS.currentEvent,
    ]);
    setNow(Date.now());
    setCopyStatus("idle");
    setActionMessage("");
    setAchievementToast("");
    setLevelUpMessage("");
    setCravingShout("");
  }

  function handleSupport() {
    setSupportMessage((current) => pickRandom(SUPPORT_MESSAGES, current));
  }

  function handleSwitchEvent() {
    const nextEvent = pickRandomEvent(currentEventId);

    setStorage(STORAGE_KEYS.currentEvent, nextEvent.id);
  }

  function addEndurancePoints(points: number) {
    setStorage(STORAGE_KEYS.endurancePoints, endurancePoints + points);
  }

  function handleResist() {
    addEndurancePoints(10);
    setStorage(STORAGE_KEYS.resistCount, resistCount + 1);
    setActionMessage("誘惑に耐えた！ 耐久ポイント +10");
  }

  function handleDrinkWater() {
    addEndurancePoints(5);
    setStorage(STORAGE_KEYS.waterCount, waterCount + 1);
    setActionMessage("💧 水分補給成功！空腹耐性が少し回復した。");
  }

  function handleDistract() {
    addEndurancePoints(3);
    setStorage(STORAGE_KEYS.distractCount, distractCount + 1);
    setSupportMessage((current) => pickRandom(SUPPORT_MESSAGES, current));
    setActionMessage("気をそらした！ 耐久ポイント +3");
  }

  function handleCravingShout() {
    setCravingShout((current) => pickRandom(CRAVING_SHOUTS, current));
  }

  async function handleCopyShareText() {
    const shareText = [
      `ファスティング ${formatShareElapsed(elapsedMs)} 経過！`,
      `称号：${hungerStatus.title}`,
      `空腹Lv.${hungerStatus.level}`,
      `耐久ポイント：${endurancePoints}pt`,
      `水分補給：${waterCount}回`,
      `実績解除：${unlockedCount}個`,
      "",
      "食べたい気持ち vs 今日の自分",
      "",
      "#空腹耐久タイマー #ファスティング",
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
      <div className="mx-auto w-full max-w-6xl">
        <header className="mb-6 text-center">
          <p className="mb-2 text-sm font-semibold uppercase text-lime-300">空腹耐久タイマー</p>
          <h1 className="text-4xl font-black text-white sm:text-6xl">Hungry Timer</h1>
          <p className="mt-3 text-base font-medium text-zinc-300 sm:text-lg">食べたい気持ち vs 今日の自分</p>
        </header>

        {(achievementToast || levelUpMessage) && (
          <div className="fixed left-4 right-4 top-4 z-20 mx-auto max-w-md rounded-3xl border border-lime-300/40 bg-zinc-950/95 p-4 text-center shadow-2xl shadow-lime-300/20">
            {achievementToast && <p className="text-lg font-black text-lime-200">{achievementToast}</p>}
            {levelUpMessage && (
              <div>
                <p className="font-mono text-2xl font-black text-amber-300">LEVEL UP!!</p>
                <p className="mt-1 font-bold text-white">{levelUpMessage}</p>
              </div>
            )}
          </div>
        )}

        <section className="grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="rounded-[2rem] border border-white/10 bg-zinc-950/78 p-4 shadow-2xl shadow-black/50 backdrop-blur sm:p-6">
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

          <div className="rounded-[2rem] border border-amber-300/20 bg-zinc-950/78 p-4 shadow-2xl shadow-black/50 backdrop-blur sm:p-6">
            <div className="grid gap-4 sm:grid-cols-[auto_1fr]">
              <div className="flex min-h-36 items-center justify-center rounded-3xl border border-white/10 bg-white/5 px-6 text-7xl">
                {hungerStatus.character}
              </div>
              <div>
                <div className="flex flex-wrap items-start justify-between gap-3">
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
                <p className="mt-3 text-sm font-bold text-cyan-100">
                  {hungerStatus.characterName}: {hungerStatus.comment}
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="mt-4 grid gap-4 lg:grid-cols-3">
          <div className="rounded-[2rem] border border-cyan-300/20 bg-zinc-950/78 p-4 shadow-xl shadow-black/30 sm:p-5">
            <p className="text-sm font-semibold text-zinc-300">空腹イベント</p>
            {isRunning && currentEvent ? (
              <>
                <h2 className="mt-3 text-xl font-black text-white">{currentEvent.title}</h2>
                <p className="mt-2 min-h-16 rounded-2xl bg-cyan-300/10 p-4 font-semibold leading-7 text-cyan-100">
                  {currentEvent.description}
                </p>
                <div className="mt-4 grid grid-cols-3 gap-2">
                  <button type="button" onClick={handleResist} className="min-h-11 rounded-2xl bg-lime-300 px-3 text-sm font-black text-zinc-950">
                    耐える
                  </button>
                  <button type="button" onClick={handleDrinkWater} className="min-h-11 rounded-2xl bg-cyan-300 px-3 text-sm font-black text-zinc-950">
                    水を飲む
                  </button>
                  <button type="button" onClick={handleDistract} className="min-h-11 rounded-2xl bg-amber-300 px-3 text-sm font-black text-zinc-950">
                    気をそらす
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleSwitchEvent}
                  className="mt-3 min-h-11 w-full rounded-2xl border border-white/10 bg-white/10 px-4 font-bold text-white transition hover:bg-white/15"
                >
                  イベントを切り替える
                </button>
              </>
            ) : (
              <p className="mt-3 rounded-2xl bg-white/5 p-4 font-semibold leading-7 text-zinc-300">
                ファスティング開始後に、空腹イベントが発生します。
              </p>
            )}
          </div>

          <div className="rounded-[2rem] border border-lime-300/20 bg-zinc-950/78 p-4 shadow-xl shadow-black/30 sm:p-5">
            <p className="text-sm font-semibold text-zinc-300">アクション</p>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-lime-300/10 p-4">
                <p className="text-xs font-bold text-lime-200">現在の耐久ポイント</p>
                <p className="mt-1 font-mono text-3xl font-black text-lime-300">{endurancePoints} pt</p>
              </div>
              <div className="rounded-2xl bg-cyan-300/10 p-4">
                <p className="text-xs font-bold text-cyan-200">今日の水分補給</p>
                <p className="mt-1 font-mono text-3xl font-black text-cyan-300">{waterCount}回</p>
              </div>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={handleDrinkWater}
                disabled={!isRunning}
                className="min-h-12 rounded-2xl bg-cyan-300 px-4 font-black text-zinc-950 transition hover:bg-cyan-200 disabled:cursor-not-allowed disabled:bg-zinc-700 disabled:text-zinc-300"
              >
                水を飲んだ
              </button>
              <button
                type="button"
                onClick={handleCravingShout}
                className="min-h-12 rounded-2xl border border-rose-300/40 bg-rose-400/10 px-4 font-bold text-rose-100 transition hover:bg-rose-400/20"
              >
                食べたい！
              </button>
            </div>
            <p className="mt-3 min-h-12 rounded-2xl bg-black/30 p-3 text-sm font-bold leading-6 text-zinc-100" aria-live="polite">
              {actionMessage || cravingShout || "つらくなったら、水分補給か叫びで一回逃がそう。"}
            </p>
          </div>

          <div className="rounded-[2rem] border border-white/10 bg-zinc-950/78 p-4 shadow-xl shadow-black/30 sm:p-5">
            <p className="text-sm font-semibold text-zinc-300">応援と操作</p>
            <p className="mt-3 min-h-16 rounded-2xl bg-cyan-300/10 p-4 text-base font-bold leading-7 text-cyan-100">
              {supportMessage}
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <button type="button" onClick={handleSupport} className="min-h-12 rounded-2xl border border-cyan-300/40 bg-cyan-300/15 px-4 font-bold text-cyan-100 transition hover:bg-cyan-300/25">
                応援して
              </button>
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
                className="min-h-12 rounded-2xl border border-rose-300/40 bg-rose-400/10 px-4 font-bold text-rose-100 transition hover:bg-rose-400/20 disabled:cursor-not-allowed disabled:border-white/10 disabled:bg-zinc-800 disabled:text-zinc-500 sm:col-span-2"
              >
                リセット
              </button>
            </div>
          </div>
        </section>

        <section className="mt-4 grid gap-4 lg:grid-cols-[1.4fr_0.6fr]">
          <div className="rounded-[2rem] border border-amber-300/20 bg-zinc-950/78 p-4 shadow-xl shadow-black/30 sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-zinc-300">実績</p>
              <p className="font-mono text-lg font-black text-amber-300">
                {unlockedCount}/{ACHIEVEMENTS.length}
              </p>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {ACHIEVEMENTS.map((achievement) => {
                const unlocked = unlockedSet.has(achievement.id);

                return (
                  <div
                    key={achievement.id}
                    className={`min-h-24 rounded-2xl border p-3 transition ${
                      unlocked
                        ? "border-amber-300/50 bg-amber-300/15 text-amber-50"
                        : "border-white/10 bg-white/5 text-zinc-500"
                    }`}
                  >
                    <p className="text-sm font-black">{unlocked ? "🏆 " : "🔒 "}{achievement.name}</p>
                    <p className="mt-2 text-xs font-semibold leading-5">{achievement.condition}</p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-[2rem] border border-white/10 bg-zinc-950/78 p-4 shadow-xl shadow-black/30 sm:p-5">
            <p className="text-sm font-semibold text-zinc-300">共有</p>
            <div className="mt-3 rounded-2xl bg-white/5 p-4 text-sm font-semibold leading-7 text-zinc-200">
              <p>称号：{hungerStatus.title}</p>
              <p>耐久ポイント：{endurancePoints}pt</p>
              <p>水分補給：{waterCount}回</p>
              <p>実績解除：{unlockedCount}個</p>
            </div>
            <button
              type="button"
              onClick={handleCopyShareText}
              className="mt-4 min-h-12 w-full rounded-2xl border border-white/10 bg-white/10 px-4 font-bold text-white transition hover:bg-white/15"
            >
              共有文をコピー
            </button>
            <p className="mt-3 min-h-6 text-center text-sm font-semibold text-lime-200" aria-live="polite">
              {copyStatus === "success" && "コピーしました"}
              {copyStatus === "error" && "コピーに失敗しました"}
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
