# Hungry Timer Design Documents

このフォルダは「Hungry Timer｜空腹耐久タイマー」の設計書を管理する場所です。
実装、改修、レビューを行う前に、このフォルダ内の設計書を確認し、仕様と矛盾しないように作業してください。

## ドキュメント一覧

- [01_product_design.md](./01_product_design.md)
  - アプリの目的、スコープ、技術方針、完成条件
- [02_screen_design.md](./02_screen_design.md)
  - 1画面完結UI、レスポンシブ、表示要素、画面状態
- [03_functional_design.md](./03_functional_design.md)
  - 機能要件、localStorage、タイマー、共有文コピーなどの詳細仕様
- [04_implementation_notes.md](./04_implementation_notes.md)
  - Next.js / TypeScript / Tailwind CSSで実装する際の注意点と確認観点

## 基本方針

- DB、ログイン、外部APIは使用しない。
- 状態の永続化はlocalStorageのみで行う。
- スマホでの見やすさを優先しつつ、PCでも中央寄せで自然に表示する。
- 1日で完成できる規模を守り、機能追加よりも要件の確実な達成を優先する。
