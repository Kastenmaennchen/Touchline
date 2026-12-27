import React, { useEffect, useRef } from 'react'
import { X } from 'lucide-react'

// Moves keyboard focus into a dialog, keeps it inside and returns it to the opener.
export function useFocus(box, close, when) {
  useEffect(() => {
    const opener = document.activeElement,
      el = box.current
    ;(el.querySelector('[data-first]') || el.querySelector('.iconbtn') || el.querySelector('button'))?.focus({ preventScroll: true })
    const key = (e) => {
      if (e.key === 'Escape' && close) {
        e.stopPropagation()
        close()
      }
      if (e.key !== 'Tab') return
      const list = [...el.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),a[href],[tabindex="0"]')]
      if (!list.length) return
      const first = list[0],
        last = list.at(-1)
      if (!el.contains(document.activeElement)) {
        e.preventDefault()
        first.focus()
      } else if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', key, true)
    return () => {
      document.removeEventListener('keydown', key, true)
      opener?.focus?.({ preventScroll: true })
    }
  }, [when])
}
// Uses the original dialog markup.
export default function Dialog({ title, close, children, cls = '' }) {
  const box = useRef()
  useFocus(box, close, title)
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && close?.()}>
      <section ref={box} className={'dialog panel ' + cls} role="dialog" aria-modal="true" aria-label={title}>
        <div className="paneltop">
          <h2>{title}</h2>
          {close && (
            <button className="iconbtn" aria-label="Close" onClick={close}>
              <X />
            </button>
          )}
        </div>
        {children}
      </section>
    </div>
  )
}
