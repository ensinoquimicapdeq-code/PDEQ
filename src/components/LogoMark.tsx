import { useId } from 'react'

/**
 * Marca do PDEQ: um Erlenmeyer dentro do anel de benzeno. O líquido tem as cores
 * do indicador de pH usadas nas áreas do site (física-química, orgânica, geral, laboratório).
 * public/favicon.svg é a mesma figura.
 */
export function LogoMark({ size = 40 }: { size?: number }) {
  const id = useId()
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}-ph`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#d98a0b" />
          <stop offset="0.35" stopColor="#17845a" />
          <stop offset="0.68" stopColor="#2443c9" />
          <stop offset="1" stopColor="#6e44c9" />
        </linearGradient>
      </defs>
      <path d="M26.5 5.5 44.7 16v21L26.5 47.5 8.3 37V16z" fill="#2443c9" />
      <path d="M24 3 42.2 13.5v21L24 45 5.8 34.5v-21z" fill="#14213d" />
      <path d="M17.7 27.5h12.6l3.6 5.9c.9 1.5-.2 3.1-1.9 3.1H16c-1.7 0-2.8-1.6-1.9-3.1z" fill={`url(#${id}-ph)`} />
      <path
        d="M19.6 12.5h8.8M21.2 12.5v8.2l-7.1 12.7c-.9 1.5.2 3.1 1.9 3.1h16c1.7 0 2.8-1.6 1.9-3.1l-7.1-12.7v-8.2"
        fill="none"
        stroke="#fff"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="22.6" cy="24.2" r="1.2" fill="#fff" />
      <circle cx="25.6" cy="20.6" r="0.9" fill="#fff" />
    </svg>
  )
}
