import type { SVGProps } from 'react'

const P: Record<string, string> = {
  search: 'M7 11.8A4.8 4.8 0 107 2.2a4.8 4.8 0 000 9.6zM10.6 10.6L14 14',
  list: 'M2.5 4h11M2.5 8h11M2.5 12h7',
  moon: 'M13.5 9.5A5.5 5.5 0 016.5 2.5a5.5 5.5 0 107 7z',
  sun: 'M8 11a3 3 0 100-6 3 3 0 000 6zM8 1v1.5M8 13.5V15M1 8h1.5M13.5 8H15M3 3l1 1M12 12l1 1M3 13l1-1M12 4l1-1',
  warn: 'M8 1.8l6.5 11.4H1.5zM8 6.5v3M8 11.4v.1',
  alert: 'M8 14.3A6.3 6.3 0 108 1.7a6.3 6.3 0 000 12.6zM8 4.8v3.6M8 10.8v.1',
  refresh: 'M13.5 8A5.5 5.5 0 113 4.6M3 1.8v3h3',
  up: 'M4 10l4-4 4 4',
  down: 'M4 6l4 4 4-4',
  left: 'M10 3L5 8l5 5',
  right: 'M6 3l5 5-5 5',
  ext: 'M6 3h7v7M13 3L5 11',
  close: 'M4 4l8 8M12 4l-8 8',
  card: 'M1.8 5a1.5 1.5 0 011.5-1.5h9.4A1.5 1.5 0 0114.2 5v6a1.5 1.5 0 01-1.5 1.5H3.3A1.5 1.5 0 011.8 11zM1.8 6.5h12.4',
  bolt: 'M9 1.5L3.5 9h4L7 14.5 12.5 7h-4z',
  copy: 'M5 6.5A1.5 1.5 0 016.5 5h6A1.5 1.5 0 0114 6.5v6a1.5 1.5 0 01-1.5 1.5h-6A1.5 1.5 0 015 12.5zM11 5V3.5A1.5 1.5 0 009.5 2h-6A1.5 1.5 0 002 3.5v6A1.5 1.5 0 003.5 11H5',
  check: 'M3 8.5l3.2 3L13 4.5',
  bell: 'M4 11V7a4 4 0 118 0v4l1.2 1.5H2.8zM6.5 14h3',
  bookmark: 'M4 2.5h8v11l-4-3-4 3z',
  download: 'M8 2v8M4.5 6.8L8 10.3l3.5-3.5M2.5 13.5h11',
  plus: 'M8 3v10M3 8h10',
  clock: 'M8 14.3A6.3 6.3 0 108 1.7a6.3 6.3 0 000 12.6zM8 4.5V8l2.5 1.5',
  logout: 'M6 2.5H3.5v11H6M10 5l3 3-3 3M13 8H6',
  calc: 'M3.5 1.8h9v12.4h-9zM5.5 4h5M5.5 7.5h.1M8 7.5h.1M10.5 7.5h.1M5.5 10h.1M8 10h.1M10.5 10h.1M5.5 12.2h5',
  radar: 'M8 14.3A6.3 6.3 0 108 1.7a6.3 6.3 0 000 12.6zM8 10.8a2.8 2.8 0 100-5.6 2.8 2.8 0 000 5.6zM8 8l4.2-4.2',
  antenna: 'M8 8v6.5M5.5 14.5h5M4.6 4.6a4.8 4.8 0 000 6.8M11.4 4.6a4.8 4.8 0 010 6.8M6.4 6.4a2.2 2.2 0 000 3.2M9.6 6.4a2.2 2.2 0 010 3.2',
  review: 'M3 2.5h7l3 3v8H3zM10 2.5v3h3M5.5 9l1.8 1.8L10.8 7',
  people: 'M6 7.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM1.5 13.5c.4-2.5 2.2-4 4.5-4s4.1 1.5 4.5 4M10.8 2.7a2.4 2.4 0 010 4.6M12.2 9.8c1.2.6 2 1.8 2.3 3.7',
  wallet: 'M2 4.5A1.5 1.5 0 013.5 3h8A1.5 1.5 0 0113 4.5V5h-9.5M2 4.5v7A1.5 1.5 0 003.5 13h9a1.5 1.5 0 001.5-1.5v-5A1.5 1.5 0 0012.5 5H3.5M11 9.2h.1',
  chart: 'M2.5 13.5h11M4 11V7.5M7 11V4M10 11V8.5M13 11V5.5',
  gear: 'M8 10.2a2.2 2.2 0 100-4.4 2.2 2.2 0 000 4.4zM8 1.5v1.6M8 12.9v1.6M1.5 8h1.6M12.9 8h1.6M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M3.4 12.6l1.1-1.1M11.5 4.5l1.1-1.1',
  more: 'M3.5 8h.1M8 8h.1M12.5 8h.1',
  link: 'M6.5 9.5l3-3M7 4.5l1.2-1.2a2.6 2.6 0 013.6 3.6L10.6 8M9 11.5l-1.2 1.2a2.6 2.6 0 01-3.6-3.6L5.4 8',
  edit: 'M10.5 2.8l2.7 2.7L6 12.7l-3.3.6.6-3.3z',
  play: 'M5 3.2l8 4.8-8 4.8z',
  filter: 'M2.5 3.5h11l-4.2 5v4l-2.6 1.3V8.5z',
}

export function Icon({ name, size = 15, sw = 1.6, ...rest }: { name: keyof typeof P | string; size?: number; sw?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...rest}>
      <path d={P[name] ?? ''} />
    </svg>
  )
}

export function Logo({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" aria-hidden="true">
      <circle cx="20" cy="20" r="15" opacity=".5" />
      <circle cx="20" cy="20" r="8" opacity=".8" />
      <path d="M20 20L31 9" />
      <circle cx="25" cy="26" r="3.4" fill="#fff" stroke="none" />
    </svg>
  )
}
