/**
 * Bảng điểm rủi ro điều chỉnh theo lợi nhuận cho tab So Sánh.
 *
 * KPI cũ (CAGR, sụt giảm tối đa, rolling, tỷ lệ thắng) trả lời "lãi bao nhiêu,
 * sụt bao nhiêu". Bảng này thêm câu thứ ba mà người ra quyết định cần: "lãi đó
 * có xứng với rủi ro phải chịu không", và câu thứ tư: "so với mốc tham chiếu,
 * quỹ ăn bao nhiêu phần khi thị trường lên và chịu bao nhiêu khi xuống".
 *
 * Mọi hàm thuần, không phụ thuộc React, để test được bằng số tay.
 * Input là chuỗi lợi nhuận kỳ (tuần) đã căn chỉnh theo cùng ngày giữa các quỹ.
 */
import type { MonthlyReturn, ReturnPoint, YearlyReturn } from '../types'
import { ZERO_VOLATILITY_EPSILON, annualizedStdev } from './calculations'

/** Dưới ngưỡng này coi như không sụt giảm (tránh chia cho nhiễu dấu phẩy động). */
const NO_DRAWDOWN_EPSILON = 1e-9

export interface ScorecardInput {
  id: string
  returns: ReturnPoint[]
  yearly: YearlyReturn[]
  monthly: MonthlyReturn[]
  /** CAGR dạng phân số (0.11 = 11%), null nếu chưa đủ dữ liệu. */
  cagr: number | null
  /** Sụt giảm tối đa, âm (-0.42 = -42%). */
  maxDrawdown: number | null
}

export interface YearMark {
  year: number
  value: number
}

export interface ScorecardRow {
  id: string
  /** Biến động quy năm. */
  volatility: number | null
  /** (CAGR - lãi suất phi rủi ro) / biến động. */
  sharpe: number | null
  /** (CAGR - lãi suất phi rủi ro) / độ lệch chuẩn phía giảm. */
  sortino: number | null
  /** CAGR / |sụt giảm tối đa|. */
  calmar: number | null
  /** Tỷ lệ tháng dương, 0..1, chỉ tính tháng đủ. */
  positiveMonths: number | null
  bestYear: YearMark | null
  worstYear: YearMark | null
  /** Phần lợi nhuận ăn được khi mốc tham chiếu tăng, 1 = 100%. null cho chính mốc. */
  upCapture: number | null
  /** Phần thua lỗ phải chịu khi mốc tham chiếu giảm, 1 = 100%. Thấp là tốt. */
  downCapture: number | null
}

export interface ScorecardOptions {
  /** Lãi suất phi rủi ro quy năm dạng phân số. Mặc định 0. */
  riskFree?: number
  /** Chỉ số của mốc tham chiếu trong mảng funds. Mặc định 0. */
  benchmarkIndex?: number
}

function periodsPerYear(returns: ReturnPoint[]): number | null {
  if (returns.length < 2) return null
  const ms = new Date(returns[returns.length - 1]!.date).getTime() - new Date(returns[0]!.date).getTime()
  const years = ms / (365.25 * 24 * 3600 * 1000)
  return years > 0 ? returns.length / years : null
}

/**
 * Độ lệch chuẩn quy năm của phần lợi nhuận kém hơn mức tối thiểu chấp nhận (MAR).
 * MAR theo kỳ suy từ lãi suất phi rủi ro quy năm. Trung bình bình phương lấy trên
 * TẤT CẢ các kỳ (kỳ tốt tính 0), đúng định nghĩa Sortino.
 */
export function downsideDeviation(returns: ReturnPoint[], riskFree = 0): number | null {
  const ppy = periodsPerYear(returns)
  if (ppy === null) return null
  const mar = (1 + riskFree) ** (1 / ppy) - 1
  let sum = 0
  for (const r of returns) {
    const shortfall = Math.min(0, r.value - mar)
    sum += shortfall * shortfall
  }
  return Math.sqrt(sum / returns.length) * Math.sqrt(ppy)
}

/**
 * Up/down capture so với mốc tham chiếu, ghép theo NGÀY (không theo vị trí) để
 * chuỗi lệch độ dài vẫn đúng. Dùng trung bình số học trong các kỳ mốc tăng
 * (hoặc giảm). Trả null khi không có kỳ nào hoặc mẫu số bằng 0.
 */
export function captureRatios(
  fund: ReturnPoint[],
  benchmark: ReturnPoint[],
): { up: number | null; down: number | null } {
  const byDate = new Map(fund.map(p => [p.date, p.value]))
  let upF = 0, upB = 0, upN = 0
  let dnF = 0, dnB = 0, dnN = 0
  for (const b of benchmark) {
    const f = byDate.get(b.date)
    if (f === undefined) continue
    if (b.value > 0) { upF += f; upB += b.value; upN++ }
    else if (b.value < 0) { dnF += f; dnB += b.value; dnN++ }
  }
  const up = upN > 0 && upB !== 0 ? upF / upB : null
  const down = dnN > 0 && dnB !== 0 ? dnF / dnB : null
  return { up, down }
}

function extremeYear(yearly: YearlyReturn[], pick: 'best' | 'worst'): YearMark | null {
  // Năm dở dang (đầu/cuối kỳ) làm méo kết quả, chỉ dùng khi không còn năm nào đủ.
  const full = yearly.filter(y => !y.isPartial)
  const pool = full.length > 0 ? full : yearly
  if (pool.length === 0) return null
  const chosen = pool.reduce((a, b) => (pick === 'best' ? (b.value > a.value ? b : a) : (b.value < a.value ? b : a)))
  return { year: chosen.year, value: chosen.value }
}

export function buildScorecard(funds: ScorecardInput[], options: ScorecardOptions = {}): ScorecardRow[] {
  const riskFree = options.riskFree ?? 0
  const benchmarkIndex = Math.min(Math.max(options.benchmarkIndex ?? 0, 0), Math.max(funds.length - 1, 0))
  const benchmark = funds[benchmarkIndex]

  return funds.map((f, i) => {
    const vol = f.returns.length >= 2 ? annualizedStdev(f.returns) : null
    const hasRisk = vol !== null && vol > ZERO_VOLATILITY_EPSILON
    const excess = f.cagr === null ? null : f.cagr - riskFree
    const dd = hasRisk ? downsideDeviation(f.returns, riskFree) : null

    const fullMonths = f.monthly.filter(m => !m.isPartial)
    const positiveMonths = fullMonths.length > 0
      ? fullMonths.filter(m => m.value > 0).length / fullMonths.length
      : null

    const capture = benchmark && i !== benchmarkIndex
      ? captureRatios(f.returns, benchmark.returns)
      : { up: null, down: null }

    return {
      id: f.id,
      volatility: vol,
      sharpe: hasRisk && excess !== null ? excess / vol! : null,
      sortino: dd !== null && dd > ZERO_VOLATILITY_EPSILON && excess !== null ? excess / dd : null,
      calmar: f.cagr !== null && f.maxDrawdown !== null && f.maxDrawdown < -NO_DRAWDOWN_EPSILON
        ? f.cagr / Math.abs(f.maxDrawdown)
        : null,
      positiveMonths,
      bestYear: extremeYear(f.yearly, 'best'),
      worstYear: extremeYear(f.yearly, 'worst'),
      upCapture: capture.up,
      downCapture: capture.down,
    }
  })
}

/** Chỉ số của giá trị tốt nhất trong mảng (bỏ null). -1 nếu không có hoặc hoà toàn bộ. */
export function bestIndex(values: (number | null)[], direction: 'high' | 'low'): number {
  let best = -1
  let bestValue = 0
  let valid = 0
  values.forEach((v, i) => {
    if (v === null || !Number.isFinite(v)) return
    valid++
    if (best === -1 || (direction === 'high' ? v > bestValue : v < bestValue)) {
      best = i
      bestValue = v
    }
  })
  if (valid < 2) return -1
  // Hoà tuyệt đối: không có "người thắng" để tô.
  const tied = values.filter(v => v !== null && v === bestValue).length
  return tied === valid ? -1 : best
}
