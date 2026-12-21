import { useEffect, useState } from 'react'
import { Icon } from './Icon'

/** 灵动岛式全局提示。任何地方调用 toast() 即可。 */
type T = { text: string; err?: boolean; key: number }
const subs = new Set<(t: T) => void>()
let k = 0
export function toast(text: string, err = false) { k++; subs.forEach((f) => f({ text, err, key: k })) }

export function Island() {
  const [t, setT] = useState<T | null>(null)
  const [show, setShow] = useState(false)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const f = (x: T) => {
      setShow(false)
      requestAnimationFrame(() => { setT(x); setShow(true) })
      clearTimeout(timer)
      timer = setTimeout(() => setShow(false), 2300)
    }
    subs.add(f)
    return () => { subs.delete(f); clearTimeout(timer) }
  }, [])
  return (
    <div className={'island' + (show ? ' show' : '') + (t?.err ? ' err' : '')} role="status" aria-live="polite">
      <span className="dot"><Icon name={t?.err ? 'close' : 'check'} size={12} sw={2.4} /></span>
      <span>{t?.text}</span>
    </div>
  )
}
