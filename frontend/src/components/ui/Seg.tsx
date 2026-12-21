import { useLayoutEffect, useRef } from 'react'

/** 带滑块的分段控件（Apple segmented control） */
export function Seg<T extends string>({ value, options, onChange, label }: {
  value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const thumb = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const on = ref.current?.querySelector<HTMLButtonElement>('button[aria-pressed=true]')
    if (on && thumb.current) {
      thumb.current.style.width = `${on.offsetWidth}px`
      thumb.current.style.transform = `translateX(${on.offsetLeft - 3}px)`
    }
  })
  return (
    <div className="seg" role="group" aria-label={label} ref={ref}>
      <span className="thumb" ref={thumb} aria-hidden="true" style={{ left: 3 }} />
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  )
}

export function Tabs<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const thumb = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const on = ref.current?.querySelector<HTMLButtonElement>('button[aria-selected=true]')
    if (on && thumb.current) {
      thumb.current.style.width = `${on.offsetWidth}px`
      thumb.current.style.transform = `translateX(${on.offsetLeft}px)`
    }
  })
  return (
    <div className="tabs" role="tablist" ref={ref}>
      <span className="thumb" ref={thumb} aria-hidden="true" style={{ left: 0 }} />
      {options.map((o) => (
        <button key={o.value} type="button" role="tab" aria-selected={o.value === value} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  )
}
