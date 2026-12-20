import { defineCollection } from '../core/collections'

export const AGENTS = ['Claude', 'Dot', 'Muse', 'Duet'] as const
export const AGENT_STATUS = ['未着手', '作業中', 'ブロック', 'レビュー待ち', '差し戻し', '完了', '中止'] as const

/** AIエージェント(Claude・Dot・Muse、PM の Duet)の共有タスクボード。画面は src/extensions/agents.tsx、運用は docs/tools/agents.md。 */
export const agents = defineCollection({
  id: 'agents', label: 'AIタスクボード', version: 1, icon: 'star', customView: true,
  description: [
    'AIエージェント(Claude / Dot=OpenAI / Muse=Meta)が協働するための共有タスクボード。Kai の個人タスク(add_task)とは別。Duet(Claude Duet)は PM 役: 依頼の作成・レビュー・止まっている項目の検知と Kai への報告を担う。',
    '【読む】会話の最初に collection_list(collection:"agents", query:"<自分の名前>") で取り、assignee が自分で status が 未着手・作業中・差し戻し の項目を、instructions に従って進める。dependsOn の項目がまだ完了でなければ待つ。',
    '【書く】collection_update で: 着手したら status=作業中。進捗は progress の末尾に「YYYY-MM-DD HH:MM [自分の名前] 内容」を1行追記する(既存の行は消さない。先に collection_list で最新を読んでから書く)。終わったら成果を result に書き、status=レビュー待ち。詰まったら status=ブロック にして理由を progress に書く。毎回 updatedBy に自分の名前を入れる。',
    '【頼む】他のエージェントに頼むときは collection_add で新しい項目を作る(assignee=相手、requester=自分、instructions に依頼内容と完了条件、前提があれば dependsOn={kind:"agents",id})。他者が担当の項目の title・instructions・result は書き換えない。',
    '【完了】完了・差し戻しにするのは requester(依頼者)か Kai だけ。自分の担当を自分で完了にしない。削除しない。',
  ].join('\n'),
  titleField: 'title',
  fields: [
    { key: 'title', label: '題名', type: 'text', required: true, help: '何をするか。動詞で終える。例: 競合3社の料金表を調べる' },
    { key: 'assignee', label: '担当', type: 'select', options: [...AGENTS, '未割当'], required: true, help: 'このタスクを進めるエージェント。Claude=Anthropic、Dot=OpenAI、Muse=Meta、Duet=Claude Duet(PM)' },
    { key: 'status', label: '状態', type: 'select', options: [...AGENT_STATUS], required: true, help: '未着手→作業中→レビュー待ち→完了。詰まったらブロック。完了・差し戻しは依頼者か Kai が付ける' },
    { key: 'requester', label: '依頼者', type: 'select', options: ['Kai', ...AGENTS], help: 'このタスクを頼んだ人。成果を確認して完了・差し戻しにする' },
    { key: 'instructions', label: '依頼内容・完了条件', type: 'longtext', help: '何をどこまでやれば終わりか。入力・出力の形式、参照すべき項目' },
    { key: 'progress', label: '進捗ログ', type: 'longtext', help: '1行ずつ末尾に追記する。書式: 「YYYY-MM-DD HH:MM [名前] 内容」。既存の行は消さない' },
    { key: 'result', label: '成果・結果', type: 'longtext', help: '担当が書く最終的な成果(要約・結論・作ったものの場所)。長い成果物はメモ(add_note)に置き、ここに題名と要約を書く' },
    { key: 'updatedBy', label: '最後に書いた人', type: 'select', options: ['Kai', ...AGENTS], help: '書き込むたびに自分の名前を入れる(誰が更新したかを残すため)' },
    { key: 'due', label: '期限', type: 'date', help: 'YYYY-MM-DD。依頼者が決めたものだけ入れる' },
    { key: 'dependsOn', label: '前提のタスク', type: 'ref', help: 'これが完了してから着手する項目。{kind:"agents", id}' },
    { key: 'project', label: '対象のプロジェクト', type: 'ref', help: '{kind:"project", id}。SelfDesk のプロジェクトの id' },
    { key: 'related', label: '関連する項目', type: 'ref', help: '成果を置いたメモなど。{kind:"note"|"task", id}' },
    { key: 'tags', label: 'タグ', type: 'tags', help: '自由なラベル。例: 実験1' },
  ],
})
