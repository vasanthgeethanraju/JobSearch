import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'

const FOCUSABLE = 'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])'

interface Props {
  open: boolean
  label: string // read out by screen readers when the drawer opens
  onClose: () => void
  // Where keyboard focus goes on close (default: wherever it was before opening)
  returnFocus?: () => HTMLElement | null
  children: ReactNode
}

// Slides in from the right over a dimmed page; full-width on phones.
// Behaves as a modal dialog for keyboard and screen-reader users: focus moves in on open, Tab stays inside,
// and focus goes back to the page on close (Escape is handled by the page's shortcuts).
function Drawer({ open, label, onClose, returnFocus, children }: Props) {
  const panel = useRef<HTMLElement>(null)
  const returnFocusRef = useRef(returnFocus)
  useEffect(() => { returnFocusRef.current = returnFocus })

  useEffect(() => {
    if (!open) return
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    panel.current?.focus()
    // Shortcuts like j / k can move focus to a card behind the drawer; bring it back
    const keepFocusInside = (e: FocusEvent) => {
      if (panel.current && e.target instanceof Node && !panel.current.contains(e.target)) panel.current.focus()
    }
    document.addEventListener('focusin', keepFocusInside)
    return () => {
      document.removeEventListener('focusin', keepFocusInside)
      ;(returnFocusRef.current?.() ?? previous)?.focus({ preventScroll: true })
    }
  }, [open])

  // Tab and Shift+Tab wrap around inside the drawer
  function trapTab(e: KeyboardEvent) {
    if (e.key !== 'Tab' || !panel.current) return
    const items = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(el => el.offsetParent !== null)
    if (items.length === 0) return
    const first = items[0], last = items[items.length - 1]
    const active = document.activeElement
    if (e.shiftKey && (active === first || active === panel.current)) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && active === last) {
      e.preventDefault()
      first.focus()
    }
  }
  // Mount closed, then flip to open on the next frame so the slide-in transition runs
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const frame = requestAnimationFrame(() => setVisible(open))
    return () => cancelAnimationFrame(frame)
  }, [open])

  // Stop the page behind from scrolling while the drawer is open
  useEffect(() => {
    if (!open) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = previous }
  }, [open])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-40">
      <div
        onClick={onClose}
        className={`absolute inset-0 bg-zinc-950/40 transition-opacity duration-200 ${visible ? 'opacity-100' : 'opacity-0'}`}
      />
      <aside
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        onKeyDown={trapTab}
        className={`outline-none absolute inset-y-0 right-0 w-full max-w-2xl overflow-y-auto bg-white dark:bg-zinc-900 border-l border-zinc-200 dark:border-zinc-800 shadow-2xl transition-transform duration-200 ease-out ${
          visible ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {children}
      </aside>
    </div>
  )
}

export default Drawer
