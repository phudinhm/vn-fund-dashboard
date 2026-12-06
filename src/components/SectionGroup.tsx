import type { ReactNode } from 'react'
import { useCollapsed } from '../hooks/useCollapsed'

interface Props {
  /** Id dùng cho mục lục (#anchor) và để nhớ trạng thái thu gọn. */
  id: string
  /** Khoá lưu trạng thái, thường là `<tab>.<id>`. */
  storageKey: string
  step?: number
  title: string
  hint?: string
  children: ReactNode
}

/**
 * Một cụm nội dung có tiêu đề, thu gọn được. Gom các biểu đồ trả lời cùng một
 * câu hỏi (tăng trưởng, rủi ro, độ ổn định...) để trang dài đọc theo mạch thay
 * vì một dãy thẻ ngang hàng. Thu gọn bằng grid 1fr -> 0fr để tween chiều cao
 * auto mà không phải đo bằng JS, và nội dung vẫn mount (Recharts giữ nguyên
 * biểu đồ đã vẽ, không dựng lại khi mở).
 */
export function SectionGroup({ id, storageKey, step, title, hint, children }: Props) {
  const [collapsed, toggle] = useCollapsed(storageKey)
  return (
    <section
      id={id}
      className={`sec-group${collapsed ? ' sec-group--closed' : ''}`}
      style={step !== undefined ? ({ '--sec-i': step } as React.CSSProperties) : undefined}
    >
      <h3 className="sec-group-title">
        <button
          type="button"
          className="sec-group-head"
          aria-expanded={!collapsed}
          aria-controls={`${id}-body`}
          onClick={() => toggle()}
        >
          {step !== undefined && <span className="sec-group-step" aria-hidden="true">{step}</span>}
          <span className="sec-group-text">
            <span className="sec-group-name">{title}</span>
            {hint && <span className="sec-group-hint">{hint}</span>}
          </span>
          <svg className="sec-group-chevron" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </h3>
      <div className="sec-group-body" id={`${id}-body`} {...(collapsed ? { inert: '' } : {})}>
        <div className="sec-group-inner">{children}</div>
      </div>
    </section>
  )
}
