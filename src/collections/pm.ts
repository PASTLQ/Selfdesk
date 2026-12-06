import { defineCollection } from '../core/collections'

/** PM(プロジェクトマネジメント)の決定・課題ログ。画面は src/extensions/pm.tsx。 */
export const pm = defineCollection({
  id: 'pm', label: '決定・課題ログ', version: 1, icon: 'tree', customView: true,
  description: 'プロジェクトの「決めたこと・まだ決まっていないこと・課題・リスク」を1件ずつ残す。方針を決めたとき、不明点や課題・リスクに気づいたとき、後から「なぜそうしたか」を辿りたいときに追加する。未決定のまま放置せず、決める期限があれば due を入れる。',
  titleField: 'title',
  fields: [
    { key: 'title', label: '何について(題名)', type: 'text', required: true, help: '例: 映像の2方向をどう使い分けるか' },
    { key: 'kind', label: '種類', type: 'select', options: ['未決定', '決定', '課題', 'リスク'], required: true, help: '未決定=まだ決めていない / 決定=決めた / 課題=いま起きている問題 / リスク=起こりうる問題' },
    { key: 'status', label: '状態', type: 'select', options: ['未対応', '対応中', '解決', '見送り'], required: true, help: '決定は決めた時点で「解決」にする' },
    { key: 'project', label: '対象のプロジェクト', type: 'ref', help: '{kind:"project", id} の形。SelfDesk のプロジェクト(isProject)の id' },
    { key: 'due', label: '期限', type: 'date', help: '決める・対処する期限(YYYY-MM-DD)' },
    { key: 'decision', label: '内容・方針', type: 'longtext', help: '決めた内容。未決定なら選択肢と現時点の方針' },
    { key: 'rationale', label: '理由・根拠', type: 'longtext', help: '後から「なぜそうしたか」を辿れるように' },
    { key: 'decidedOn', label: '決めた日', type: 'date', help: 'YYYY-MM-DD' },
    { key: 'related', label: '関連する項目', type: 'ref', help: '関連するタスク・メモ。{kind:"task"|"note", id}' },
  ],
})
