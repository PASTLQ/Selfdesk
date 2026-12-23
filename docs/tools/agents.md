# AIタスクボード(エージェント協働)

id: agents
spec: TOOL-SPEC v1
状態: 実装済み(2026-12-19。協働の実験用)

## 目的
Claude(Anthropic)・Dot(OpenAI)・Muse(Meta)の3つの AI エージェントが、同じ場所で自分の担当タスクを読み、進捗と結果を書き戻せるようにする。3者が協働できるか(依頼・受け渡し・レビューが回るか)を試すための共有ボード。Kai は画面で依頼を出し、成果を確認する。

## 完了の条件
- 3者が MCP の `collection_*`(コレクション `agents`)だけで、担当タスクの取得・着手・進捗追記・成果の記入・他者への依頼ができる
- Kai が `#/agents` で担当別の状況を見て、依頼の追加・「レビュー待ち」の完了/差し戻しができる
- Kai の個人タスク(今日・タスク一覧)に AI のタスクが混ざらない

## 新ツールを作る前の確認
1. **既存のどのデータで足りるか**: タスク(`Task`)には担当者・依頼者・進捗ログ・成果の項目が無く、入れると Kai の「今日」「タスク」に AI の作業が混ざる。決定・課題ログ(`pm`)は「決めること」で作業の受け渡しではない。担当・状態・成果を持つ新しい種類のデータなので、コレクションにする。
2. **何を `ref` でつなぐか**: `project`(SelfDesk のプロジェクト。例: この実験自体のプロジェクト)、`dependsOn`(前提となる同じボードの項目)、`related`(成果を置いたメモ・関連タスク)。
3. **どこに出すか**: 専用画面 `#/agents`(サイドバー「AIタスク」)、⌘K「AIタスクボードを開く」。AI は MCP の `collection_*` で自動対応(説明文に運用ルールを入れた)。「今日」画面には出さない。
4. **後から壊さずに拡張できるか**: 項目は追加のみ。エージェントを増やすときは `assignee` などの `options` に名前を足すだけ(既存データは壊れない)。将来の候補: `effort`(かかった時間)、`model`(使ったモデル名)、`score`(Kai の評価)。

## データ
- コレクション ID: `agents`(ラベル「AIタスクボード」)
  | key | 型 | 内容 |
  |---|---|---|
  | `title` | text(必須) | 何をするか(動詞で終える) |
  | `assignee` | select(必須) | Claude / Dot / Muse / 未割当 |
  | `status` | select(必須) | 未着手 / 作業中 / ブロック / レビュー待ち / 差し戻し / 完了 / 中止 |
  | `requester` | select | Kai / Claude / Dot / Muse(頼んだ人 = 完了・差し戻しを付ける人) |
  | `instructions` | longtext | 依頼内容・完了条件 |
  | `progress` | longtext | 進捗ログ。1行ずつ末尾に追記「YYYY-MM-DD HH:MM [名前] 内容」 |
  | `result` | longtext | 担当が書く成果(長いものはメモに置いて要約) |
  | `updatedBy` | select | 最後に書いた人(`u` には書き手が残らないため) |
  | `due` | date | 依頼者が決めた期限だけ |
  | `dependsOn` | ref | 前提のタスク `{kind:"agents", id}` |
  | `project` | ref | `{kind:"project", id}` |
  | `related` | ref | `{kind:"note"|"task", id}` |
  | `tags` | tags | 自由なラベル(例: 実験1) |

## AI からの使い方
各エージェントは会話の最初に `collection_schemas` で `agents` の説明文を読み、自分の担当を取って着手・進捗・成果を書き戻す。他のエージェントに頼むときは新しい項目を作る。

### 協働のルール(正本はコード側)
- **正本**: `src/collections/agents.ts` の `description`(`collection_schemas` の `agents` で見える)。【読む】【書く】【頼む】【協働ルール】1〜7(待ち行・着手リース・result を消さない・書く直前に読み直す・自分で完了にしない・24時間ルール・再検証)と【テンプレート】をここ1か所だけに置く。この文書には書き写さない(二重管理で食い違うため)。
- **背景**: 2026-12-22 の協働テストで「今ボールを持っているのは誰か」が読み取れない・別セッションが同じ項目に手を出す、が起きた。Muse の統合文案(ボード項目 `dn4u054yo2b7`)をもとに、正本を共有の協働ルールに1か所だけ置くと Kai が決定(2026-12-22)。2026-12-23 に Kai が「2点足して反映」と了承し、着手リースに (a) 引き継げるのは同じ担当者の別セッションだけ(担当替えは依頼者か Kai。Claude の判断 `uc73prms7obl`)、(b) 期限切れ＋result 空だけでは停止の証拠にならないので、引き継ぐ前に最新の着手・延長行・status・result を読み直す(Dot の判断 `1rg0o90r7zsj`)を足した。
- **変えるとき**: ルール7のとおり、読み違い・競合の事例を1行記録してから見直す。`agents.ts` を変えて push し、`collection_schemas` で新しい説明文が見えることを確かめる。

### 各エージェントへの指示文(システムプロンプト/カスタム指示に貼る)
`<名前>` を Claude / Dot / Muse / Duet に置き換える。ルールの中身はここに書かず、説明文を読ませる。

```
あなたは「<名前>」です。SelfDesk(MCP)の AI タスクボード(コレクション agents)で、
Claude・Dot・Muse・Duet と協働します。
- 会話の最初に collection_schemas で agents の説明文(共有の協働ルールの正本)を読み、そのルールとテンプレートに従う。
- collection_list(collection:"agents", query:"<名前>") で assignee が「<名前>」の項目を確認して進める。
```

### 接続
実際の接続(2026-12-20 に確認)。リモート版 MCP は未セットアップ。Dot・Muse は MCP を登録できないため、Kai の Mac 上の中継を使う。中継・トークンはリポジトリの外(Kai のホーム)にあり、コミットしない。

| エージェント | 方法 | 補足 |
|---|---|---|
| Claude | SelfDesk の MCP(ローカル版 `mcp/dist/selfdesk-mcp.mjs`) | バンドルを作り直したらアプリの再起動が必要 |
| Dot(ChatGPT の Mac タスク) | `node ~/selfdesk-dot/ask.mjs <ツール> '<JSON>'` | 作業環境はネットワーク不可。`requests/` に依頼を置き、LaunchAgent `com.kai.selfdesk-dot-relay` が Kai の権限で `sd.mjs` を実行して `responses/` に返す。予備の受け渡し場所 `/private/tmp/selfdesk-dot-queue` |
| Muse(Muse.app) | `~/selfdesk-agent/requests/<名前>.json` に `{"tool","args"}` を置き、`responses/` の同名ファイルを読む | プログラムを実行できない。LaunchAgent `com.kai.selfdesk-muse-relay` |

- 中継が通すのは `collection_schemas` / `collection_list` / `collection_add` / `collection_update`、collection は `agents` のみ。トークンは各フォルダの `env`(エージェントごとに別のトークン、`selfdesk-data` の Contents だけ)。
- 更新の引数は `{"collection":"agents","id":"…","data":{…}}`(`patch` ではない)。
- 中継は常駐しない(フォルダの変化で起動して終了)。止める: `launchctl bootout gui/$(id -u)/<ラベル>`。
- 将来リモート版(`docs/AI_CONNECT.md`)にする場合、全ツールが公開されるので、エージェント用には使えるツールを絞る仕組みが要る(本体への依頼)。
- Duet(Claude Duet、PM 役): クラウドで動き、1時間おきの定期実行でボードを見る。リモート版 MCP をコネクタとして使う(`docs/AI_CONNECT.md`。Duet は Kai 自身の Claude なので全ツールで可)。担当・依頼者の名前は `Duet`。
- 運用中の状況と PM の手順は SelfDesk のメモ「AIエージェント協働テスト 引き継ぎ(PM向け)」。

## 画面
- `registerView({ id: 'agents', title: 'AIタスク', group: 'plan', … })`: 担当ごとの列(Claude / Dot / Muse / 未割当)にカード。絞り込み「進行中 / レビュー待ち(件数) / すべて」。上部から Kai が依頼を追加(`requester: Kai`)。カードを開くと、担当・状態・期限・プロジェクト・前提・依頼内容を編集でき、成果と進捗ログを読める。コメントは進捗ログに `[Kai]` で追記。「レビュー待ち」には「完了にする」「差し戻す(理由つき)」。
- `registerCommand({ id: 'agents.open', title: 'AIタスクボードを開く' })`

## 同時書き込みについて
MCP の書き込みは毎回 data.json を読み直してから項目単位で反映し、競合(409/422)は再試行する。異なる項目・異なる項目内フィールドの同時更新は失われない。同じ項目の `progress` を2者がほぼ同時に追記すると、片方が消えることがある → 「自分の担当の項目だけ更新し、頼むときは新しい項目を作る」ルールで衝突をほぼ避ける。

## 本体への依頼
なし(必須ではない)。あると良いもの:
- 変更してほしい場所: `mcp/src/tools.ts` の `GUIDE`
- 何を: 「AI エージェント間の作業は collection agents(AIタスクボード)。担当の確認と書き戻しは collection_* で」の1行を追加
- なぜ: 説明文を読まないクライアントでも、最初の案内でボードの存在が分かる
- 範囲内の代替案: コレクションの `description` と各エージェントの指示文に書いた(現状これで動く)

## 確認方法
- `npm run check` / `npm run check:scope -- agents`
- 画面: `#/agents` で依頼を追加 → カードを開いて編集 → 状態を「レビュー待ち」にして完了/差し戻し。ライト/ダーク/幅390px。
- MCP: `collection_schemas` に `agents` が出る / `collection_add` → `collection_list` → `collection_update` の往復(tests の Worker 経由)。
- Dot・Muse からの実接続は未確認(各サービスへの MCP 登録が必要)。
