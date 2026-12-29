# ツール台帳

SelfDesk に載っているツールの一覧。**1ツール = 1行 + カード(`docs/tools/<id>.md`)。**
実装の規則は [../TOOL-SPEC.md](../TOOL-SPEC.md)。カードのひな形は [_TEMPLATE.md](_TEMPLATE.md)。
`npm run check` が、コレクションと拡張のそれぞれにカードがあることを検査する。

| ID | 名前 | 種類 | データ | つなぐ先 | 状態 |
|---|---|---|---|---|---|
| (まだありません) | | | | | |
| pm | PM(プロジェクトマネジメント) | both | 決定・課題ログ(`pm`)。タスクは既存を映す | project / task / note(ref) | 実装済み |
| agents | AIタスクボード(Claude・Dot・Muse の協働) | both | 共有タスク(`agents`): 担当・状態・進捗ログ・成果 | project / agents / note / task(ref) | 実装済み |
| research | 調べもの | both | 調べた会社・事業の事例・似た製品(`research`): 内容・出典・Kai の評価 | project / task / note / agents(ref) | 実装済み |

種類: `collection`(データあり) / `extension`(画面・集計のみ) / `both`
