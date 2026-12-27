import React from 'react'
export function Ball() {
  return (
    <svg viewBox="0 0 32 32" width="1em" height="1em" aria-label="Football">
      <circle cx="16" cy="16" r="15" fill="#f3f6ff" />
      <path
        fill="#131823"
        d="M16 9l7 5-2.8 8h-8.5L9 14zM11 3a14 14 0 0 1 10 0l-5 3zM2 14l3-6 2 6-4 4zM30 14l-3-6-2 6 4 4zM5 24l6 1 1 4zM27 24l-6 1-1 4z"
      />
      <path
        d="M16 4v7M5 14h6m10 0h6M9 26l4-6m10 6-4-6"
        fill="none"
        stroke="#131823"
        strokeWidth="1.3"
      />
    </svg>
  )
}
export function PitchIcon() {
  return (
    <svg
      width="1.2em"
      height="1.2em"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
    >
      <rect x="1.5" y="4" width="21" height="16" rx="2" />
      <path d="M12 4v16M2 9h3v6H2m20-6h-3v6h3" />
      <circle cx="12" cy="12" r="3.3" />
    </svg>
  )
}
