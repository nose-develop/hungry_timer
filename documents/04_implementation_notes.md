# 実装メモ

## 前提

- このプロジェクトは Next.js 16.2.6、React 19.2.4、Tailwind CSS 4 を使用している。
- `AGENTS.md` の指示に従い、Next.jsの実装を行う前に `node_modules/next/dist/docs/` の関連ガイドを確認する。
- localStorageやclipboardはブラウザAPIのため、タイマーUIはClient Componentで実装する。

## 想定ファイル構成

```text
app/
  layout.tsx
  page.tsx
  globals.css
```

1日で完成できる規模を優先し、初回実装では `app/page.tsx` に主要ロジックを集約してよい。肥大化した場合のみ、以下のように分割する。

```text
app/
  page.tsx
  components/
    GoalSelector.tsx
    TimerCard.tsx
    HungerStatusCard.tsx
    ActionButtons.tsx
  lib/
    hungry-timer.ts
```

## Client Component方針

- `app/page.tsx` の先頭に `"use client";` を置く。
- 初回レンダー時点ではlocalStorageを直接読まない。
- `useEffect` 内でlocalStorageを読み、stateに反映する。
- hydration差分を避けるため、初期stateは固定値にする。

## タイマー更新

- `setInterval` を `useEffect` で設定し、1秒ごとに `now` を更新する。
- cleanupで `clearInterval` する。
- 開始前でも `now` 更新は可能だが、無駄を減らすなら開始後のみintervalを動かす。

## 時間フォーマット

- ミリ秒を秒に変換してから、時間、分、秒に分解する。
- 表示形式は `○時間○分○秒`。
- 負値は0に丸める。

## localStorage防御

- `typeof window === "undefined"` の環境ではlocalStorageへアクセスしない。
- `goalHours` は数値化後、許可された選択肢に含まれるか確認する。
- `startedAt` は数値化後、有限数か確認する。

## Clipboard防御

- `navigator.clipboard` が利用できる前提でよいが、例外はcatchする。
- コピー成功時は `コピーしました`、失敗時は `コピーに失敗しました` を表示する。
- コピー状態は数秒後に消すと操作感がよい。

## アクセシビリティ

- 操作ボタンはbutton要素を使う。
- 進捗バーには可能であれば `role="progressbar"` と `aria-valuenow` を設定する。
- コピー完了メッセージは `aria-live="polite"` を設定すると親切。
- 色だけで状態を伝えず、テキストでも進捗率やレベルを表示する。

## 確認観点

- 初回表示で16時間が選択される。
- 目標時間を変更するとlocalStorageに保存される。
- 開始後、1秒ごとに経過時間が進む。
- リロード後も経過時間が継続する。
- 残り時間が0以下になると `目標達成！` が表示される。
- 進捗率が100%を超えてもバー表示は100%で止まる。
- 各時間レンジの空腹レベル、メッセージ、称号が正しく切り替わる。
- リセット時に確認ダイアログが出る。
- リセットしても目標時間は維持される。
- 共有文コピー後に完了メッセージが出る。
- `npm run lint` とTypeScriptチェックでエラーが出ない。
