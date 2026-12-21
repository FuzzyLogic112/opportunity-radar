import { useEffect, useMemo, useRef, useState } from 'react'
import { addLeaveGuard } from '@/app/router'
import { business, DEMO, errText, RadarError, type S } from '@/lib/biz'
import { blankDraft, clearLocal, loadLocal, saveLocal, toRef, type RunLocal } from './draft'

const empty = ():RunLocal => ({sel: [], drafts: {}, cands: {}})
function entriesOf(local: RunLocal): S['DraftEntryRequest'][] {
  const ids = new Set([...local.sel, ...Object.keys(local.drafts).map(Number)])
  return [...ids].map(candidate => {
    const fields:Record<string, unknown> = {...local.drafts[candidate]}
    delete fields.origin
    delete fields.savedAt
    return { candidate, selected: local.sel.includes(candidate), fields }
  })
}

async function restore(run: number, state: S['DraftState'], signal: AbortSignal) {
  const data = empty()
  const remaining = new Map(state.entries.map(e => [e.candidate,e]))
  function apply(c:S['Candidate']) {
    const row = remaining.get(c.id)
    if (!row || c.run !== run) return
    remaining.delete(c.id)
    const ref = toRef(c)
    data.cands[c.id] = ref
    if (row.selected) data.sel.push(c.id)
    if (!Object.keys(row.fields).length) return
    const draft = blankDraft(ref)
    for (const [k,v] of Object.entries(row.fields)) {
      if (!Object.hasOwn(draft,k) || k==='origin' || k==='savedAt') continue
      const value = draft[k as keyof typeof draft]
      Object.assign(draft,{[k]:typeof value==='string' ? String(v ?? '') : typeof value===typeof v ? v : value})
    }
    draft.savedAt=state.updated_at ?? ''
    data.drafts[c.id]=draft
  }
  if (remaining.size<=5) {
    const found=await Promise.all([...remaining.keys()].map(id=>business.candidates.get(id,signal)))
    found.forEach(apply)
  } else {
    for (let page=1; remaining.size; page++) {
      const result=await business.candidates.list({run,ordering:'id',page},signal)
      result.results.forEach(apply)
      if (!result.next) break
    }
  }
  if (remaining.size) throw new Error('部分候选资料缺失，请重新读取本批次。')
  return data
}

export function useReviewDrafts(run:number) {
  const [local,setLocal] = useState<RunLocal>(()=>DEMO ? loadLocal(run) : empty())
  const [revision,setRevision]=useState<number>()
  const [error,setError]=useState('')
  const [conflict,setConflict]=useState(false)
  const [writing,setWriting]=useState(false)
  const [attempt,reload]=useState(0)
  const sent=useRef('[]')
  const closed=useRef(false)
  const entries=useMemo(()=>entriesOf(local),[local])
  const serialized=JSON.stringify(entries)
  const pending=!DEMO && !closed.current && revision!==undefined && serialized!==sent.current
  useEffect(()=>{
    if (DEMO) return
    const ac=new AbortController()
    void (async()=>{
      try {
        const state=await business.runs.draft(run,ac.signal)
        const data=await restore(run,state,ac.signal)
        if (ac.signal.aborted) return
        sent.current=JSON.stringify(entriesOf(data))
        setLocal(data)
        setRevision(state.revision)
      } catch(e) { if(!ac.signal.aborted) setError(errText(e)) }
    })()
    return ()=>ac.abort()
  },[run,attempt])
  useEffect(()=>{
    if (DEMO) { saveLocal(run,local); return }
    if (!pending || writing || error || revision===undefined) return
    setWriting(true)
    business.runs.saveDraft(run,{revision,entries}).then(state=>{
      sent.current=serialized
      setRevision(state.revision)
    }).catch(e=>{
      setConflict(e instanceof RadarError && e.status===409)
      setError(errText(e))
    }).finally(()=>setWriting(false))
  },[run,local,revision,pending,writing,error,entries,serialized])
  useEffect(()=>addLeaveGuard(()=>pending ? '草稿尚未同步至服务器，仍要离开？' : null),[pending])
  function finish(){
    closed.current=true
    if(DEMO)clearLocal(run)
    setLocal(empty())
  }
  function retry(){
    setError('')
    if (revision===undefined) reload(x=>x+1)
  }
  function reset(){
    setError('');setConflict(false);setRevision(undefined);setLocal(empty())
    reload(x=>x+1)
  }
  return {local,setLocal,revision,pending,error,conflict,retry,reset,finish,ready: DEMO || revision!==undefined}
}
