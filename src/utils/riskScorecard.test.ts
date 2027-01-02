import { describe, expect, it } from 'vitest'
import { bestIndex, buildScorecard, captureRatios, downsideDeviation, type ScorecardInput } from './riskScorecard'
import type { ReturnPoint } from '../types'

function weekly(values: number[], start = '2020-01-03'): ReturnPoint[] {
  const t0 = new Date(start).getTime()
  return values.map((value, i) => ({
    date: new Date(t0 + i * 7 * 24 * 3600 * 1000).toISOString().slice(0, 10),
    value,
  }))
}

function input(id: string, returns: ReturnPoint[], over: Partial<ScorecardInput> = {}): ScorecardInput {
  return { id, returns, yearly: [], monthly: [], cagr: 0.1, maxDrawdown: -0.2, ...over }
}

describe('downsideDeviation', () => {
  it('is 0 when no period falls below the minimum acceptable return', () => {
    expect(downsideDeviation(weekly([0.01, 0.02, 0.01, 0.03]))).toBe(0)
  })

  it('matches a hand calculation: only losses count, averaged over all periods', () => {
    const r = weekly([0.02, -0.01, 0.02, -0.03])
    const ppy = 4 / ((new Date(r[3]!.date).getTime() - new Date(r[0]!.date).getTime()) / (365.25 * 24 * 3600 * 1000))
    const expected = Math.sqrt((0.01 ** 2 + 0.03 ** 2) / 4) * Math.sqrt(ppy)
    expect(downsideDeviation(r)).toBeCloseTo(expected, 12)
  })

  it('returns null for fewer than two points', () => {
    expect(downsideDeviation(weekly([0.01]))).toBeNull()
  })
})

describe('captureRatios', () => {
  it('a fund that doubles the benchmark captures 200% both ways', () => {
    const bench = weekly([0.01, -0.02, 0.03, -0.01])
    const fund = weekly([0.02, -0.04, 0.06, -0.02])
    const { up, down } = captureRatios(fund, bench)
    expect(up).toBeCloseTo(2, 12)
    expect(down).toBeCloseTo(2, 12)
  })

  it('matches by date, ignoring points the fund lacks', () => {
    const bench = weekly([0.01, 0.02, -0.01])
    const fund = bench.slice(1).map(p => ({ ...p, value: p.value * 0.5 }))
    const { up, down } = captureRatios(fund, bench)
    expect(up).toBeCloseTo(0.5, 12)
    expect(down).toBeCloseTo(0.5, 12)
  })

  it('returns null when the benchmark never goes up or never goes down', () => {
    const bench = weekly([0.01, 0.02])
    expect(captureRatios(bench, bench).down).toBeNull()
    expect(captureRatios(bench, bench).up).toBeCloseTo(1, 12)
  })
})

describe('buildScorecard', () => {
  const vols = weekly(Array.from({ length: 104 }, (_, i) => (i % 2 === 0 ? 0.02 : -0.01)))

  it('Sharpe equals (CAGR - rf) / volatility and falls as rf rises', () => {
    const [row0] = buildScorecard([input('A', vols, { cagr: 0.12 })])
    const [row5] = buildScorecard([input('A', vols, { cagr: 0.12 })], { riskFree: 0.05 })
    expect(row0!.sharpe).toBeCloseTo(0.12 / row0!.volatility!, 12)
    expect(row5!.sharpe).toBeCloseTo(0.07 / row5!.volatility!, 12)
    expect(row5!.sharpe!).toBeLessThan(row0!.sharpe!)
  })

  it('Calmar is CAGR over absolute max drawdown, null without a drawdown', () => {
    const rows = buildScorecard([
      input('A', vols, { cagr: 0.1, maxDrawdown: -0.25 }),
      input('B', vols, { cagr: 0.1, maxDrawdown: 0 }),
    ])
    expect(rows[0]!.calmar).toBeCloseTo(0.4, 12)
    expect(rows[1]!.calmar).toBeNull()
  })

  it('suppresses ratio metrics for a zero-volatility asset such as bank savings', () => {
    const flat = weekly(Array.from({ length: 60 }, () => 0.001))
    const [row] = buildScorecard([input('SAV', flat)])
    expect(row!.sharpe).toBeNull()
    expect(row!.sortino).toBeNull()
  })

  it('counts only complete months and years', () => {
    const [row] = buildScorecard([input('A', vols, {
      monthly: [
        { year: 2020, month: 1, value: 0.02, isPartial: true },
        { year: 2020, month: 2, value: 0.01, isPartial: false },
        { year: 2020, month: 3, value: -0.01, isPartial: false },
        { year: 2020, month: 4, value: 0.03, isPartial: false },
      ],
      yearly: [
        { year: 2020, value: 0.9, isPartial: true },
        { year: 2021, value: 0.2, isPartial: false },
        { year: 2022, value: -0.3, isPartial: false },
      ],
    })])
    expect(row!.positiveMonths).toBeCloseTo(2 / 3, 12)
    expect(row!.bestYear).toEqual({ year: 2021, value: 0.2 })
    expect(row!.worstYear).toEqual({ year: 2022, value: -0.3 })
  })

  it('leaves the benchmark capture empty and fills it for the others', () => {
    const rows = buildScorecard([
      input('BENCH', weekly([0.01, -0.02, 0.03, -0.01])),
      input('HALF', weekly([0.005, -0.01, 0.015, -0.005])),
    ])
    expect(rows[0]!.upCapture).toBeNull()
    expect(rows[1]!.upCapture).toBeCloseTo(0.5, 12)
    expect(rows[1]!.downCapture).toBeCloseTo(0.5, 12)
  })

  it('clamps an out-of-range benchmark index instead of throwing', () => {
    expect(() => buildScorecard([input('A', vols)], { benchmarkIndex: 9 })).not.toThrow()
  })
})

describe('bestIndex', () => {
  it('finds the max or min and ignores nulls', () => {
    expect(bestIndex([0.5, null, 1.2], 'high')).toBe(2)
    expect(bestIndex([0.9, 0.4, null], 'low')).toBe(1)
  })

  it('returns -1 with fewer than two values or a full tie', () => {
    expect(bestIndex([1.2, null], 'high')).toBe(-1)
    expect(bestIndex([1, 1, 1], 'high')).toBe(-1)
  })
})
