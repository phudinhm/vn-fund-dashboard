import { memo, useMemo } from 'react'
import type { FundComparisonData } from '../hooks/useCalculations'
import { bestIndex, buildScorecard } from '../utils/riskScorecard'
import { useDecimal, useTRich, type TranslationKey } from '../i18n'
import { daysBetween } from '../utils/dateMath'

interface Props {
  funds: FundComparisonData[]
  names: string[]
  startDate: string
  endDate: string
  benchmarkIndex: number
  riskFreePct: number
}

/** Dưới ngưỡng này, các tỷ số rủi ro dựa trên quá ít chu kỳ thị trường. */
const SHORT_HISTORY_YEARS = 5

interface Line {
  key: TranslationKey
  vars: Record<string, string | number>
  tone: 'good' | 'neutral' | 'warn'
}

/**
 * "Tóm tắt nhanh": kết luận trước, số liệu sau. Đọc từ cùng bảng điểm với
 * ScorecardBlock nên không bao giờ lệch số. Chỉ nói những điều dữ liệu chứng
 * minh được (ai dẫn đầu, có đánh đổi hay không, độ tin cậy), không khuyên mua.
 */
function TakeawaysBlockImpl({ funds, names, startDate, endDate, benchmarkIndex, riskFreePct }: Props) {
  const tr = useTRich()
  const dec = useDecimal()
  const years = daysBetween(startDate, endDate) / 365.25

  const lines = useMemo<Line[]>(() => {
    if (funds.length === 0) return []
    const rows = buildScorecard(
      funds.map(f => ({
        id: f.id, returns: f.returns, yearly: f.yearly, monthly: f.monthly,
        cagr: f.kpi.cagr, maxDrawdown: f.kpi.maxDrawdown,
      })),
      { riskFree: riskFreePct / 100, benchmarkIndex },
    )
    const pct = (v: number, d = 1) => dec(v * 100, d)
    const out: Line[] = []

    const cagrs = funds.map(f => f.kpi.cagr)
    const dds = funds.map(f => f.kpi.maxDrawdown)
    const sortinos = rows.map(r => r.sortino)
    const calmars = rows.map(r => r.calmar)

    // Quỹ dẫn đầu từng tiêu chí. Hiệu quả: Sortino, thiếu thì Calmar.
    const growth = bestIndex(cagrs, 'high')
    const shallow = bestIndex(dds, 'high') // gần 0 hơn = nông hơn
    let eff = bestIndex(sortinos, 'high')
    let effLabel: 'Sortino' | 'Calmar' = 'Sortino'
    let effValue = eff >= 0 ? sortinos[eff]! : 0
    if (eff < 0) {
      eff = bestIndex(calmars, 'high')
      effLabel = 'Calmar'
      effValue = eff >= 0 ? calmars[eff]! : 0
    }

    if (funds.length === 1) {
      const c = cagrs[0]
      if (c !== null && c !== undefined) {
        out.push({ key: 'cmp.sum.single', vars: { fund: names[0]!, cagr: pct(c), dd: dds[0] != null ? pct(dds[0]) : 'n/a' }, tone: 'neutral' })
      }
    } else {
      const dominant = growth >= 0 && growth === eff && eff === shallow
      if (dominant) {
        // Một quỹ thắng cả ba tiêu chí: ba dòng riêng chỉ lặp tên, gộp thành một.
        out.push({
          key: 'cmp.sum.dominant',
          vars: { fund: names[growth]!, cagr: pct(cagrs[growth]!), metric: effLabel, v: dec(effValue, 2), dd: pct(dds[shallow]!) },
          tone: 'warn',
        })
      } else {
        if (growth >= 0) {
          const others = cagrs.filter((_, i) => i !== growth && cagrs[i] !== null) as number[]
          const runnerUp = others.length > 0 ? Math.max(...others) : null
          out.push({
            key: 'cmp.sum.growth',
            vars: { fund: names[growth]!, cagr: pct(cagrs[growth]!), other: runnerUp !== null ? pct(runnerUp) : 'n/a' },
            tone: 'good',
          })
        }
        if (eff >= 0) {
          out.push({ key: 'cmp.sum.efficient', vars: { fund: names[eff]!, metric: effLabel, v: dec(effValue, 2) }, tone: 'good' })
        }
        if (shallow >= 0) {
          out.push({ key: 'cmp.sum.shallow', vars: { fund: names[shallow]!, dd: pct(dds[shallow]!) }, tone: 'good' })
        }
        if (growth >= 0 && shallow >= 0 && growth !== shallow) {
          out.push({ key: 'cmp.sum.tradeoff', vars: { fast: names[growth]!, steady: names[shallow]! }, tone: 'neutral' })
        }
      }
      // Capture: chỉ nêu cho tối đa 2 quỹ ngoài mốc, và chỉ khi cả hai chiều có số.
      let shown = 0
      rows.forEach((r, i) => {
        if (i === benchmarkIndex || shown >= 2) return
        if (r.upCapture !== null && r.downCapture !== null) {
          out.push({
            key: 'cmp.sum.capture',
            vars: { fund: names[i]!, bench: names[benchmarkIndex]!, up: pct(r.upCapture, 0), down: pct(r.downCapture, 0) },
            tone: 'neutral',
          })
          shown++
        }
      })
    }

    if (years < SHORT_HISTORY_YEARS) {
      out.push({ key: 'cmp.sum.short', vars: { years: dec(years, 1) }, tone: 'warn' })
    }
    return out
  }, [funds, names, benchmarkIndex, riskFreePct, years, dec])

  if (lines.length === 0) return null

  return (
    <div className="chart-container takeaways" role="region" aria-labelledby="takeaways-title">
      <div className="chart-header">
        <h3 id="takeaways-title">{tr('cmp.sum.title')}</h3>
      </div>
      <ul className="takeaways-list">
        {lines.map((l, i) => (
          <li key={l.key + i} className={`takeaways-item takeaways-item--${l.tone}`} style={{ '--i': i } as React.CSSProperties}>
            <span className="takeaways-dot" aria-hidden="true" />
            <span>{tr(l.key, l.vars)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export const TakeawaysBlock = memo(TakeawaysBlockImpl)
