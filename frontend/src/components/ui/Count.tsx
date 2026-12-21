import { fmt } from '@/domain/format'
import { useCountUp } from '@/hooks/useCountUp'

export function Count({ value, pre = '', suf = '', dur }: { value: number; pre?: string; suf?: string; dur?: number }) {
  const v = useCountUp(value, dur)
  return <>{pre}{fmt(v)}{suf}</>
}
