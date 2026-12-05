import { useMemo } from 'react'
import { useStore } from '../store'
import { rollup, subProjects } from '../core/tree'
import { today, fmtShort, durLabel } from '../lib/date'
import type { Task } from '../types'

/** プロジェクトのカード。直属の子プロジェクト(未完了)を下に並べ、それぞれへ移動できる */
export function ProjectCard({ p }: { p: Task }) {
  const tasks = useStore(s => s.tasks); const td = today()
  const r = useMemo(() => rollup(tasks, p.id, td), [tasks, p.id, td])
  const kids = useMemo(() => subProjects(tasks, p.id).filter(c => !c.archived), [tasks, p.id])
  const openKids = kids.filter(c => !c.done)
  return <div className="pcard">
    <a className="pcard-main" href={'#/projects/' + p.id}>
      <b>{p.title}</b>
      {p.goal ? <p className="small muted clamp">{p.goal}</p> : <p className="small muted">目標が未設定です</p>}
      <div className="track" role="progressbar" aria-valuenow={r.pct} aria-valuemin={0} aria-valuemax={100} aria-label="進捗"><i style={{ width: r.pct + '%' }} /></div>
      <div className="meta"><span>{r.pct}%({r.done}/{r.leaves})</span>{r.remainMin > 0 && <span>残り {durLabel(r.remainMin)}</span>}{r.end && <span>〜{fmtShort(r.end)}</span>}{kids.length > 0 && <span>子プロジェクト {kids.length}{kids.length > openKids.length ? `(完了 ${kids.length - openKids.length})` : ''}</span>}{r.overdue > 0 && <span className="late">超過 {r.overdue}</span>}</div>
    </a>
    {openKids.length > 0 && <ul className="psubs" aria-label={p.title + 'の子プロジェクト'}>
      {openKids.map(c => <SubRow key={c.id} c={c} tasks={tasks} td={td} />)}
    </ul>}
  </div>
}

function SubRow({ c, tasks, td }: { c: Task; tasks: Task[]; td: string }) {
  const r = rollup(tasks, c.id, td); const due = c.due || r.end
  return <li><a href={'#/projects/' + c.id}><span className="psub-t">■ {c.title}</span><span className="meta"><span>{r.pct}%</span>{due && <span className={c.due && c.due < td ? 'late' : ''}>〜{fmtShort(due)}</span>}{r.overdue > 0 && <span className="late">超過 {r.overdue}</span>}</span></a></li>
}
