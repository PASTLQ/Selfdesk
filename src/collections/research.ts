import { defineCollection } from '../core/collections'

export const KINDS = ['会社', '事業の事例', '似た製品', 'その他'] as const
export const RATINGS = ['まだ見ていない', '近い', '違う'] as const

/** 調べた会社・事業の事例・似た製品をためる場所。画面は src/extensions/research.tsx、設計は docs/tools/research.md。 */
export const research = defineCollection({
  id: 'research', label: '調べもの', version: 1, icon: 'search', customView: true,
  description: [
    '調べた会社・事業の事例・似た製品を、1件=1項目でためる。Kai が自分のプロジェクトの参考に見返す。会社や事例や製品を調べ終えたとき、過去に調べたものを探すときに使う。作業の依頼は agents、決めたことは pm に置く。',
    '【足す前】collection_list(collection:"research", query:"<名前>") で同じものが無いか確かめる。あれば collection_update で足し、二重に作らない。',
    '【書く】collection_add で足す。rating は「まだ見ていない」を入れる。sources は必ず入れる。出典で確かめられない内容があれば verified を「一部未確認」にし、その箇所の本文に「(未確認)」と書く。分からない項目は推測で埋めず、空のままにする。',
    '【関係するもの】target には、参考になる Kai のプロジェクト・ブランドの名前を配列で入れる(複数可)。既存の項目と同じ書き方にそろえる(collection_list で確かめる)。どれにも当たらなければ空にする。',
    '【触らない】rating と memo は Kai の欄。追加時の「まだ見ていない」以外は、Kai に頼まれたときだけ書く。',
  ].join('\n'),
  titleField: 'name',
  fields: [
    { key: 'name', label: '名前', type: 'text', required: true, help: '会社名・事例名・製品名' },
    { key: 'kind', label: '種類', type: 'select', options: [...KINDS], required: true, help: '会社=会社そのものの紹介 / 事業の事例=ある事業や取り組み / 似た製品=作りたいものに似た製品' },
    { key: 'target', label: '関係するもの', type: 'tags', help: '参考になるプロジェクト・ブランドの名前。複数可。例: ["A", "B"]' },
    { key: 'country', label: '国', type: 'text', help: '例: 日本、デンマーク' },
    { key: 'offering', label: '何を作り、売っているか', type: 'longtext' },
    { key: 'products', label: '代表的な商品と価格', type: 'longtext', help: '1行に1つ。価格は通貨も書く' },
    { key: 'model', label: 'どう稼いでいるか', type: 'longtext', help: '売り方・収入の柱' },
    { key: 'scale', label: '規模や売上の数字', type: 'longtext', help: 'いつの数字かも書く。例: 売上 12億円(2025年度)' },
    { key: 'insight', label: '参考になる点', type: 'longtext' },
    { key: 'tryout', label: '試せそうなこと', type: 'longtext' },
    { key: 'rating', label: 'Kaiの評価', type: 'select', options: [...RATINGS], help: 'Kai が付ける。追加時は「まだ見ていない」を入れる(空も同じ扱い)' },
    { key: 'memo', label: 'Kaiのメモ', type: 'longtext', help: 'Kai が書く欄' },
    { key: 'verified', label: '確かめた状況', type: 'select', options: ['出典で確認済み', '一部未確認'], help: '未確認の内容は、本文のその箇所に「(未確認)」と書く' },
    { key: 'sources', label: '出典', type: 'longtext', help: '1行に1件「ページの名前 URL」。例: 会社概要 https://example.com/about' },
    { key: 'researcher', label: '調べた人', type: 'select', options: ['Claude', 'Dot', 'Muse'], help: '実際に調べたエージェント(登録した人ではない)' },
    { key: 'researchedOn', label: '調べた日', type: 'date', help: 'YYYY-MM-DD' },
    { key: 'related', label: '関連する項目', type: 'ref', help: '任意。参考にしたいプロジェクトや、調査を頼んだタスクなど。{kind:"project"|"task"|"note"|"agents", id}' },
    { key: 'tags', label: 'タグ', type: 'tags', help: '自由なラベル。例: 文具、サブスク' },
  ],
})
