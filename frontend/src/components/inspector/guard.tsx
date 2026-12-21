import { useEffect } from 'react'
import { hasDrafts } from './FollowUpTab'

/** 有未保存的跟进修改时，离开页面前提示 */
export function FollowUpTabDraftsGuard() {
  useEffect(() => {
    const f = (e: BeforeUnloadEvent) => { if (hasDrafts()) { e.preventDefault(); e.returnValue = '' } }
    addEventListener('beforeunload', f)
    return () => removeEventListener('beforeunload', f)
  }, [])
  return null
}
