import type { ReactElement, RefObject } from 'react'
import { TAB_GROUPS, TAB_REGISTRY, type TabGroupId, type TabId } from '../tabRegistry'
import { useCollapsed } from '../hooks/useCollapsed'
import { useT, type TranslationKey } from '../i18n'
import {
  IconBank,
  IconBitcoin,
  IconCalculator,
  IconCalendar,
  IconCandles,
  IconCloud,
  IconCoin,
  IconCompare,
  IconCompass,
  IconOverlap,
  IconRefresh,
  IconRuler,
  IconScale,
  IconSearch,
  IconStar,
  IconTarget,
  IconTrophy,
} from './icons'

/** Nút bấm được trong nav, tab ẩn không tính. */
const VISIBLE_TABS = TAB_REGISTRY.filter(tab => !tab.hidden)

/**
 * Icon gợi ý cho từng tab, thuần trang trí để quét nhanh bằng mắt. SVG nét đơn
 * thay vì emoji: emoji có màu riêng theo hệ điều hành, không theo được theme.
 */
const TAB_ICONS: Record<TabId, ReactElement> = {
  compare: <IconCompare />,
  ranking: <IconTrophy />,
  myportfolio: <IconCoin />,
  advisor: <IconCompass />,
  watchlist: <IconStar />,
  dca: <IconCalendar />,
  stockdca: <IconCandles />,
  lsdca: <IconScale />,
  fundanalysis: <IconSearch />,
  overlap: <IconOverlap />,
  rebalance: <IconRefresh />,
  tactical: <IconTarget />,
  bitcoin: <IconBitcoin />,
  wallofworry: <IconCloud />,
  calculator: <IconCalculator />,
  profiles: <IconBank />,
  methodology: <IconRuler />,
}

interface Props {
  active: TabId
  onSelect: (id: TabId) => void
  navRef: RefObject<HTMLElement>
  pillRef: RefObject<HTMLSpanElement>
  registerTab: (id: TabId) => (el: HTMLButtonElement | null) => void
}

/**
 * Thanh điều hướng chia nhóm theo luồng việc: Khám phá, Mô phỏng, Kế hoạch,
 * Tra cứu. Từ 1000px nhóm thu gọn được (nhớ lựa chọn); nhóm đang chứa tab mở
 * luôn mở để không bao giờ giấu mất vị trí hiện tại. Trên màn hẹp, nav là một
 * hàng cuộn ngang và tiêu đề nhóm ẩn đi (xem .tab-group trong index.css).
 */
export function NavTabs({ active, onSelect, navRef, pillRef, registerTab }: Props) {
  const t = useT()
  return (
    <nav className="tabs" aria-label={t('app.nav.label')} ref={navRef}>
      <span className="tabs-pill" ref={pillRef} aria-hidden="true" />
      {TAB_GROUPS.map(group => {
        const tabs = VISIBLE_TABS.filter(tab => tab.group === group)
        if (tabs.length === 0) return null
        return (
          <NavGroup key={group} group={group} hasActive={tabs.some(tab => tab.id === active)}>
            {tabs.map(tab => (
              <button
                key={tab.id}
                ref={registerTab(tab.id)}
                className={`tab ${active === tab.id ? 'tab-active' : ''}`}
                onClick={() => onSelect(tab.id)}
                aria-current={active === tab.id ? 'page' : undefined}
              >
                <span className="tab-icon" aria-hidden="true">{TAB_ICONS[tab.id]}</span>
                {t(`tab.${tab.id}`)}
              </button>
            ))}
          </NavGroup>
        )
      })}
    </nav>
  )
}

function NavGroup({ group, hasActive, children }: { group: TabGroupId; hasActive: boolean; children: React.ReactNode }) {
  const t = useT()
  const [collapsed, toggle] = useCollapsed(`nav.${group}`)
  // Nhóm đang chứa tab hiện tại không được đóng, kể cả khi người dùng từng đóng nó.
  const closed = collapsed && !hasActive
  const label = t(`nav.group.${group}` as TranslationKey)
  return (
    <div className={`tab-group${closed ? ' tab-group--closed' : ''}`}>
      <button
        type="button"
        className="tab-group-head"
        aria-expanded={!closed}
        aria-disabled={hasActive}
        onClick={() => { if (!hasActive) toggle() }}
      >
        <span>{label}</span>
        <svg className="tab-group-chevron" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <div className="tab-group-body">
        <div className="tab-group-inner">{children}</div>
      </div>
    </div>
  )
}
