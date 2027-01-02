import { memo, useMemo, useState } from 'react'
import type { FundComparisonData } from '../hooks/useCalculations'
import { bestIndex, buildScorecard, type ScorecardRow } from '../utils/riskScorecard'
import { useDecimal, useT, type TranslationKey } from '../i18n'

interface Props {
  funds: FundComparisonData[]
  /** Tên hiển thị theo thứ tự funds. */
  names: string[]
  colors: string[]
  benchmarkIndex: number
  onBenchmarkChange: (index: number) => void
  /** Lãi suất phi rủi ro quy năm, % (vd 4 = 4%). */
  riskFreePct: number
  onRiskFreeChange: (pct: number) => void
}

type Col = {
  key: string
  labelKey: TranslationKey
  helpKey: TranslationKey
  value: (r: ScorecardRow) => number | null
  direction: 'high' | 'low' | null
  /** Cột chỉ có nghĩa khi có mốc tham chiếu (2 quỹ trở lên). */
  needsBenchmark?: boolean
}

const COLS: Col[] = [
  { key: 'vol', labelKey: 'cmp.score.vol', helpKey: 'cmp.score.vol.help', value: r => r.volatility, direction: 'low' },
  { key: 'sharpe', labelKey: 'cmp.score.sharpe', helpKey: 'cmp.score.sharpe.help', value: r => r.sharpe, direction: 'high' },
  { key: 'sortino', labelKey: 'cmp.score.sortino', helpKey: 'cmp.score.sortino.help', value: r => r.sortino, direction: 'high' },
  { key: 'calmar', labelKey: 'cmp.score.calmar', helpKey: 'cmp.score.calmar.help', value: r => r.calmar, direction: 'high' },
  { key: 'pos', labelKey: 'cmp.score.posMonths', helpKey: 'cmp.score.posMonths.help', value: r => r.positiveMonths, direction: 'high' },
  { key: 'up', labelKey: 'cmp.score.up', helpKey: 'cmp.score.up.help', value: r => r.upCapture, direction: 'high', needsBenchmark: true },
  { key: 'down', labelKey: 'cmp.score.down', helpKey: 'cmp.score.down.help', value: r => r.downCapture, direction: 'low', needsBenchmark: true },
]

function ScorecardBlockImpl({
  funds, names, colors, benchmarkIndex, onBenchmarkChange, riskFreePct, onRiskFreeChange,
}: Props) {
  const t = useT()
  const dec = useDecimal()
  // Gõ dở (rỗng, "4.") không được làm vỡ phép tính: giữ chuỗi thô ở đây, chỉ đẩy lên số hợp lệ.
  const [rfText, setRfText] = useState(String(riskFreePct))

  const rows = useMemo(
    () => buildScorecard(
      funds.map(f => ({
        id: f.id,
        returns: f.returns,
        yearly: f.yearly,
        monthly: f.monthly,
        cagr: f.kpi.cagr,
        maxDrawdown: f.kpi.maxDrawdown,
      })),
      { riskFree: riskFreePct / 100, benchmarkIndex },
    ),
    [funds, riskFreePct, benchmarkIndex],
  )

  const hasBenchmark = funds.length >= 2
  const cols = COLS.filter(c => hasBenchmark || !c.needsBenchmark)

  const fmt = (colKey: string, v: number | null): string => {
    if (v === null) return t('cmp.score.na')
    if (colKey === 'vol' || colKey === 'pos') return `${dec(v * 100, 1)}%`
    if (colKey === 'up' || colKey === 'down') return `${dec(v * 100, 0)}%`
    return dec(v, 2)
  }

  const fmtYear = (m: { year: number; value: number } | null) =>
    m ? `${dec(m.value * 100, 1)}% (${m.year})` : t('cmp.score.na')

  return (
    <div className="chart-container scorecard">
      <div className="chart-header">
        <h3>{t('cmp.score.title')}</h3>
        <span className="chart-tooltip-icon" title={t('cmp.score.lead')}>?</span>
      </div>
      <p className="scorecard-lead">{t('cmp.score.lead')}</p>

      <div className="scorecard-controls">
        <label className="scorecard-field">
          <span>{t('cmp.score.rf')}</span>
          <span className="scorecard-input">
            <input
              type="text"
              inputMode="decimal"
              value={rfText}
              aria-describedby="scorecard-rf-hint"
              onChange={e => {
                const raw = e.target.value
                setRfText(raw)
                const n = Number(raw.replace(',', '.'))
                if (raw.trim() !== '' && Number.isFinite(n) && n >= 0 && n <= 50) onRiskFreeChange(n)
              }}
              onBlur={() => setRfText(String(riskFreePct))}
            />
            <span aria-hidden="true">%</span>
          </span>
        </label>
        {hasBenchmark && (
          <label className="scorecard-field">
            <span>{t('cmp.score.bench')}</span>
            <select value={benchmarkIndex} onChange={e => onBenchmarkChange(Number(e.target.value))}>
              {names.map((n, i) => <option key={funds[i]!.id} value={i}>{n}</option>)}
            </select>
          </label>
        )}
      </div>
      <p className="scorecard-hint" id="scorecard-rf-hint">{t('cmp.score.rf.hint')}</p>

      <div className="scorecard-scroll">
        <table className="scorecard-table">
          <thead>
            <tr>
              <th scope="col" className="scorecard-th-name">{t('cmp.score.fund')}</th>
              {cols.map(c => (
                <th key={c.key} scope="col" title={t(c.helpKey)}>{t(c.labelKey)}</th>
              ))}
              <th scope="col" title={t('cmp.score.bestYear.help')}>{t('cmp.score.bestYear')}</th>
              <th scope="col" title={t('cmp.score.worstYear.help')}>{t('cmp.score.worstYear')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.id}>
                <th scope="row" className="scorecard-name">
                  <span className="scorecard-swatch" style={{ background: colors[i % colors.length] }} aria-hidden="true" />
                  {names[i]}
                  {hasBenchmark && i === benchmarkIndex && <span className="scorecard-bench-tag">{t('cmp.score.benchTag')}</span>}
                </th>
                {cols.map(c => {
                  const winner = c.direction !== null && bestIndex(rows.map(c.value), c.direction) === i
                  return (
                    <td key={c.key} className={winner ? 'scorecard-best' : undefined}>
                      {winner && <span className="scorecard-best-mark" title={t('cmp.score.best')} aria-label={t('cmp.score.best')}>★</span>}
                      {fmt(c.key, c.value(r))}
                    </td>
                  )
                })}
                <td>{fmtYear(r.bestYear)}</td>
                <td>{fmtYear(r.worstYear)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="scorecard-note">{t(hasBenchmark ? 'cmp.score.note' : 'cmp.score.noteSingle')}</p>
    </div>
  )
}

export const ScorecardBlock = memo(ScorecardBlockImpl)
