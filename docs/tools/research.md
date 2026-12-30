# 調べもの

id: research
spec: TOOL-SPEC v1
状態: 実装済み(2026-12-30。設計は Kai が承認)

## 目的
Claude Duet・Dot・Muse が調べた会社、事業の事例、似た製品を 1件ずつためる。Kai が自分のプロジェクトの参考に、SelfDesk の画面で見返し、絞り込み、評価を付ける。

## 完了の条件
- `#/research` で 1件の追加・表示・編集ができ、種類・関係するもの・Kai の評価での絞り込みと、言葉での検索ができる(幅 390px でも読める)
- リモート版 MCP の `collection_schemas` に `research` が出て、`collection_add` / `collection_update` / `collection_list` が使える
- `pm` と `agents` のデータが変わっておらず、試しのデータが残っていない

## 新ツールを作る前の確認
1. **既存のどのデータで足りるか**: メモ(`Note`)は自由文なので、種類・評価での絞り込みや、出典・確かめた状況の記入漏れの防止ができない。`agents` は作業の受け渡し、`pm` は決定と課題の記録で、調べた内容をためる場所ではない。そのためコレクションにする。
2. **何を `ref` でつなぐか**: 任意の `related`(参考にしたいプロジェクト・タスク・メモ、調査を頼んだ `agents` の項目)。どのプロジェクトの参考になるかは `target` に名前で持つ。
3. **どこに出すか**: 専用画面 `#/research`、⌘K「調べものを開く」「調べものを追加」。MCP は `collection_*` で自動対応。「今日」画面には出さない。
4. **後から壊さずに拡張できるか**: 項目は追加のみ。選択肢も後から足せる。将来足しそうな項目: 画像、最後に確かめ直した日。

## データ
- コレクション ID: `research`(ラベル「調べもの」)
  | key | 型 | 内容 |
  |---|---|---|
  | `name` | text(必須) | 名前(会社名・事例名・製品名) |
  | `kind` | select(必須) | 会社 / 事業の事例 / 似た製品 / その他 |
  | `target` | tags | 関係するもの(参考になるプロジェクト・ブランドの名前。複数可) |
  | `country` | text | 国 |
  | `offering` | longtext | 何を作り、売っているか |
  | `products` | longtext | 代表的な商品と価格 |
  | `model` | longtext | どう稼いでいるか |
  | `scale` | longtext | 規模や売上の数字(いつの数字かも書く) |
  | `insight` | longtext | 参考になる点 |
  | `tryout` | longtext | 試せそうなこと |
  | `rating` | select | Kai の評価: まだ見ていない / 近い / 違う |
  | `memo` | longtext | Kai のメモ |
  | `verified` | select | 確かめた状況: 出典で確認済み / 一部未確認 |
  | `sources` | longtext | 出典。1行に1件「ページの名前 URL」 |
  | `researcher` | select | 調べた人: Claude / Dot / Muse |
  | `researchedOn` | date | 調べた日 |
  | `related` | ref | 関連する項目(任意) |
  | `tags` | tags | 自由なラベル |

- **評価の初期値**: スキーマに初期値の仕組みが無い。画面から足すときは「まだ見ていない」を入れておき、AI には説明文で入れるよう求める。空のまま届いた項目も、画面では「まだ見ていない」として表示・絞り込みする。
- **案からの変更**: `related` を足した。`target` は選択肢を固定せず、名前の配列にした。このリポジトリは公開なので、ブランド名をコードや文書に書かず、非公開のデータ側だけに置くため(Kai の希望、2026-12-30)。画面の絞り込みの選択肢は、たまったデータから作る。

## AI からの使い方
会社・事例・製品を調べ終えたら、`collection_list`(query に名前)で同じものが無いか確かめ、無ければ `collection_add`、あれば `collection_update` で足す。未確認の内容は `verified` を「一部未確認」にし、どこが未確認かを本文に書く。`rating` と `memo` は Kai の欄なので、AI は追加時の「まだ見ていない」以外は書かない(Kai に頼まれたときを除く)。

## 画面
- `registerView({ id: 'research', title: '調べもの', … })`: 検索、絞り込み3つ(種類・関係するもの・評価)、件数、一覧(新しい順)。項目を押すと読むためのシートが開き、出典は押せるリンクになる。評価はその場で変えられ、「編集」で全項目を直せる
- `registerCommand`: `research.open` / `research.add`
- コレクションは `customView: true`(`pm`・`agents` と同じ)

## 本体への依頼
なし。ただし件数が増えると次の2つが効いてくる(1日6件の予定)。
- `collection_list` は1回 200 件までで、続きを取る手段が無い(約1か月で届く)。名前での検索は全件が対象なので、重複の確認には影響しない。
- データは `data.json` 1つに入る。HANDOFF §9 は 1MB を超える頃を分割・DB 移行の検討の目安にしている。1件 2〜3KB と仮定すると、このコレクションだけで約2〜3か月で届く。

## 確認方法
- `npm run check` / `npx tsx tests/tools/research.test.ts`(モックで MCP の往復を確かめる。本番データには触れない)/ `npm run check:scope -- research`
- `#/research` で追加・表示・編集・削除・絞り込み・検索を試す。確認は、同期を設定していないブラウザで行う(試しのデータを本番に残さないため)。2026-12-30 に、ライト / ダーク / 幅 390px で確認済み
- リモート版 MCP は、反映後に `collection_schemas` に `research` が出ることで確かめる。main への push だけでは更新されない(`ENABLE_REMOTE_MCP` が未設定のため、自動デプロイは飛ばされる)
