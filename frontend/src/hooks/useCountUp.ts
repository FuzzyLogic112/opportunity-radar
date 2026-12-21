import { useEffect, useRef, useState } from 'react'

const reduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** 数字滚动（ease-out quart） */
export function useCountUp(target: number, dur = 900) {
  const [v, setV] = useState(reduce ? target : 0)
  const from = useRef(reduce ? target : 0)
  useEffect(() => {
    if (reduce) { setV(target); return }
    const start = from.current
    if (start === target) return
    const t0 = performance.now()
    let raf = 0
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / dur)
      const e = 1 - Math.pow(1 - p, 4)
      const cur = Math.round(start + (target - start) * e)
      setV(cur)
      from.current = cur
      if (p < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target, dur])
  return v
}

export const prefersReducedMotion = reduce
