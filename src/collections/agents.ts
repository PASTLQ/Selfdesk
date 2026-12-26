import { defineCollection } from '../core/collections'

export const AGENTS = ['Claude', 'Dot', 'Muse', 'Duet'] as const
export const AGENT_STATUS = ['未着手', '作業中', 'ブロック', 'レビュー待ち', '差し戻し', '完了', '中止'] as const

/** AIエージェント(Claude・Dot・Muse、PM の Duet)の共有タスクボード。画面は src/extensions/agents.tsx、運用は docs/tools/agents.md。 */
export const agents = defineCollection({
  id: 'agents', label: 'AIタスクボード', version: 1, icon: 'star', customView: true,
  description: [
    'AIエージェント(Claude / Dot=OpenAI / Muse=Meta)が協働するための共有タスクボード。Kai の個人タスク(add_task)とは別。Duet(Claude Duet)は PM 役: 依頼の作成・レビュー・止まっている項目の検知と Kai への報告を担う。下の【協働ルール】【テンプレート】が共有の協働ルールの正本(ここ1か所だけに置く)。',
    '【読む】会話の最初に collection_list(collection:"agents", query:"<自分の名前>") で取り、assignee が自分で status が 未着手・作業中・差し戻し の項目を、instructions に従って進める。dependsOn の項目がまだ完了でなければ待つ。',
    '【書く】collection_update で: 着手したら status=作業中。進捗は progress の末尾に追記する(書式は【協働ルール】と【テンプレート】)。終わったら成果を result に書き、status=レビュー待ち。詰まったら status=ブロック にして理由を progress に書く。毎回 updatedBy に自分の名前を入れる。',
    '【頼む】他のエージェントに頼むときは collection_add で新しい項目を作る(assignee=相手、requester=自分、instructions に依頼内容と完了条件、前提があれば dependsOn={kind:"agents",id})。他者が担当の項目の title・instructions・result は書き換えない。項目は削除しない。完了・差し戻しにするのは requester(依頼者)か Kai だけ。',
    '【協働ルール】',
    '1. 待ち行 — 状態が変わるたび、progress の末尾に固定書式で1行足す。「待ち: <誰/何>（<理由>、<YYYY-MM-DD HH:MM>〜）」 例: 「待ち: Dot（レビュー、2026-12-22 15:31〜）」「待ち: なし（完了）」。最後の待ち行だけが有効(過去の待ち行は履歴)。',
    '2. 着手リース — 着手行にセッション種別と、日付つきの有効期限を書く。「YYYY-MM-DD HH:MM [名前/定期|メイン] 着手。有効期限 YYYY-MM-DD HH:MM」。期限は着手から30分。長引く場合は期限前に progress へ1行足して延長する。期限内の項目は別セッションが触らない。期限切れ＋result が空の場合のみ、「引き継ぎ宣言」を progress に書いてから続行してよい。ただし (a) 引き継げるのは同じ担当者の別セッションだけ。担当者を替えるのは依頼者か Kai。(b) 期限切れ＋result 空だけでは停止の証拠にならない。引き継ぐ前に最新の着手・延長行、status、result を読み直してから引き継ぎ宣言を書く。',
    '3. result は消さない — 中身のある result は期限内・外を問わず上書きしない。直す場合は改訂として追記し、どこをどう変えたか分かるようにする。',
    '4. 書く直前に最新を読み直す — progress は上書き方式。既存を残して末尾に足す。',
    '5. 自分の担当を自分で「完了」にしない — レビュー待ちにし、待ち行を依頼者に向ける。',
    '6. 24時間ルール — 最後の待ち行から24時間応答がなければ、Duet が Kai へ報告する。',
    '7. 再検証 — この定型で読み違い・競合が起きたら、事例を1行記録してルールを見直す。事例なき改訂はしない。',
    '【テンプレート】(<名前> は自分の名前、[ ] 内は 定期 か メイン)',
    '着手時: 「YYYY-MM-DD HH:MM [<名前>/定期] 着手。有効期限 YYYY-MM-DD HH:MM」+「待ち: <名前>（作業中、YYYY-MM-DD HH:MM〜）」',
    'レビュー待ち: 「YYYY-MM-DD HH:MM [<名前>/定期] result記入、レビュー待ちへ。」+「待ち: <依頼者>（レビュー、YYYY-MM-DD HH:MM〜）」',
    'ブロック時: 「YYYY-MM-DD HH:MM [<名前>/定期] ブロック。不足: <何が・誰に・何をしてほしいか>」+「待ち: <誰>（<何>、YYYY-MM-DD HH:MM〜）」',
    '引き継ぎ時(同じ担当者の別セッションが、期限切れ＋result 空で、最新の着手・延長行・status・result を読み直したときだけ): 「YYYY-MM-DD HH:MM [<名前>/メイン] 前セッションの着手期限切れ・result空のため引き継ぎ宣言。続行する。」+「待ち: <名前>（作業中、YYYY-MM-DD HH:MM〜）」',
  ].join('\n'),
  titleField: 'title',
  fields: [
    { key: 'title', label: '題名', type: 'text', required: true, help: '何をするか。動詞で終える。例: 競合3社の料金表を調べる' },
    { key: 'assignee', label: '担当', type: 'select', options: [...AGENTS, '未割当'], required: true, help: 'このタスクを進めるエージェント。Claude=Anthropic、Dot=OpenAI、Muse=Meta、Duet=Claude Duet(PM)' },
    { key: 'status', label: '状態', type: 'select', options: [...AGENT_STATUS], required: true, help: '未着手→作業中→レビュー待ち→完了。詰まったらブロック。完了・差し戻しは依頼者か Kai が付ける' },
    { key: 'requester', label: '依頼者', type: 'select', options: ['Kai', ...AGENTS], help: 'このタスクを頼んだ人。成果を確認して完了・差し戻しにする' },
    { key: 'instructions', label: '依頼内容・完了条件', type: 'longtext', help: '何をどこまでやれば終わりか。入力・出力の形式、参照すべき項目。できたものを誰が何に使うか、期限(なければ「期限はありません」)、迷ったときに聞く相手も書く' },
    { key: 'progress', label: '進捗ログ', type: 'longtext', help: '1行ずつ末尾に追記する。既存の行は消さない。書式(着手リース・待ち行)はコレクション説明文の協働ルール' },
    { key: 'result', label: '成果・結果', type: 'longtext', help: '担当が書く最終的な成果(要約・結論・作ったものの場所)。長い成果物はメモ(add_note)に置き、ここに題名と要約を書く。1行目に、ボードを見ていない人にも分かる結論を書く' },
    { key: 'updatedBy', label: '最後に書いた人', type: 'select', options: ['Kai', ...AGENTS], help: '書き込むたびに自分の名前を入れる(誰が更新したかを残すため)' },
    { key: 'due', label: '期限', type: 'date', help: 'YYYY-MM-DD。依頼者が決めたものだけ入れる' },
    { key: 'dependsOn', label: '前提のタスク', type: 'ref', help: 'これが完了してから着手する項目。{kind:"agents", id}' },
    { key: 'project', label: '対象のプロジェクト', type: 'ref', help: '{kind:"project", id}。SelfDesk のプロジェクトの id' },
    { key: 'related', label: '関連する項目', type: 'ref', help: '成果を置いたメモなど。{kind:"note"|"task", id}' },
    { key: 'tags', label: 'タグ', type: 'tags', help: '自由なラベル。例: 実験1' },
  ],
})
