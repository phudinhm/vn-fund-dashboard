import { useEffect, useState } from 'react'
import { expandCollapsed } from '../hooks/useCollapsed'

export interface SectionIndexItem {
  id: string
  label: string
  storageKey: string
}

/** Chừa chỗ cho header dính (≈58px) và chính thanh mục lục (≈46px). */
const SCROLL_OFFSET = 112

/**
 * Thanh mục lục dính đỉnh: nhảy tới từng cụm và tô cụm đang đọc (scroll-spy).
 * Tab So Sánh dài hàng nghìn px, không có thanh này thì muốn tới "Chi phí" phải
 * cuộn mò. Bấm vào cụm đang đóng sẽ mở nó ra trước khi cuộn.
 */
export function SectionIndex({ items, label }: { items: SectionIndexItem[]; label: string }) {
  const [active, setActive] = useState(items[0]?.id ?? '')

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return
    const visible = new Map<string, number>()
    const observer = new IntersectionObserver(
      entries => {
        for (const e of entries) {
          if (e.isIntersecting) visible.set(e.target.id, e.boundingClientRect.top)
          else visible.delete(e.target.id)
        }
        if (visible.size === 0) return
        // Cụm nằm cao nhất trong vùng nhìn được là cụm đang đọc.
        const [top] = [...visible.entries()].sort((a, b) => a[1] - b[1])
        if (top) setActive(top[0])
      },
      { rootMargin: `-${SCROLL_OFFSET}px 0px -55% 0px` },
    )
    for (const item of items) {
      const el = document.getElementById(item.id)
      if (el) observer.observe(el)
    }
    return () => observer.disconnect()
  }, [items])

  function jump(item: SectionIndexItem) {
    expandCollapsed(item.storageKey)
    setActive(item.id)
    const el = document.getElementById(item.id)
    if (!el) return
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const top = el.getBoundingClientRect().top + window.scrollY - SCROLL_OFFSET + 8
    window.scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' })
  }

  return (
    <nav className="sec-index" aria-label={label}>
      {items.map(item => (
        <button
          key={item.id}
          type="button"
          className={`sec-index-chip${active === item.id ? ' sec-index-chip--on' : ''}`}
          aria-current={active === item.id ? 'true' : undefined}
          onClick={() => jump(item)}
        >
          {item.label}
        </button>
      ))}
    </nav>
  )
}
