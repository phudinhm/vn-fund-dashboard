import { memo, useMemo, useState } from 'react'
import { useMultiFundSeries } from '../hooks/useFundData'
import { useMultiComparison } from '../hooks/useCalculations'
import { FundSelector } from './FundSelector'
import { KPICards } from './KPICards'
import { AssetPriceChart, type AssetPriceSeries } from './AssetPriceChart'
import { CumulativeReturnChart } from './CumulativeReturnChart'
import { DrawdownChart } from './DrawdownChart'
import { YearlyPerformanceChart } from './YearlyPerformanceChart'
import { RollingReturnChart } from './RollingReturnChart'
import { CompareStoryBlock } from './CompareStoryBlock'
import { CorrelationBlock } from './CorrelationBlock'
import { MonthlyHeatmap } from './MonthlyHeatmap'
import { DataQualityBlock } from './DataQualityBlock'
import { DividendNotice } from './DividendNotice'
import { FeeNetGrowthBlock } from './FeeNetGrowthBlock'
import { DateRangePicker } from './DateRangePicker'
import { ShareButton } from './ShareButton'
import { SectionGroup } from './SectionGroup'
import { SectionIndex, type SectionIndexItem } from './SectionIndex'
import { TakeawaysBlock } from './TakeawaysBlock'
import { ScorecardBlock } from './ScorecardBlock'
import { FUND_COLORS } from '../constants'
import { assetDisplayName, isSavingsAssetId } from '../utils/savingsAsset'
import { useT, type TranslationKey } from '../i18n'
import type { ChartSeries, FundMeta } from '../types'

interface Props {
  metadata: FundMeta[]
  funds: string[]
  dateFrom: string | null
  dateTo: string | null
  rollingPeriod: number
  onChangeFunds: (funds: string[]) => void
  onChangeDateFrom: (v: string | null) => void
  onChangeDateTo: (v: string | null) => void
  onChangeRollingPeriod: (p: number) => void
}

/**
 * Tab "So Sánh", tách riêng khỏi App.tsx để có thể React.memo. App.tsx luôn
 * mount cả 5 tab (ẩn bằng display:none), nên nếu tab này còn nằm inline
 * trong App(), nó sẽ re-render/reconcile lại mỗi khi chuyển sang tab khác,
 * dù không phải tab đang hiển thị.
 */
function CompareTabImpl({
  metadata, funds, dateFrom, dateTo, rollingPeriod,
  onChangeFunds, onChangeDateFrom, onChangeDateTo, onChangeRollingPeriod,
}: Props) {
  const t = useT()
  // Mốc tham chiếu của up/down capture và lãi suất phi rủi ro của Sharpe/Sortino.
  // Chỉ là lựa chọn xem số liệu nên giữ cục bộ, không đưa vào URL chia sẻ.
  const [benchmarkIndex, setBenchmarkIndex] = useState(0)
  const [riskFreePct, setRiskFreePct] = useState(0)
  const dualPriceFundIds = useMemo(
    () => new Set(metadata.filter(m => m.type === 'gold').map(m => m.id)),
    [metadata],
  )
  const {
    data: fundData,
    purchase: purchasePriceData,
    loading: fundsLoading,
    errors: fundErrors,
  } = useMultiFundSeries(funds, { dualPriceFundIds })

  const comparison = useMultiComparison(
    funds,
    fundData,
    rollingPeriod,
    dateFrom,
    dateTo,
    purchasePriceData,
  )

  const chartSeries: ChartSeries[] = comparison.status === 'ready'
    ? comparison.data.funds.map((f, i) => ({
      name: assetDisplayName(f.id),
      color: FUND_COLORS[i % FUND_COLORS.length]!,
      data: f.cumulative,
    }))
    : []

  // Biểu đồ "Giá tài sản" cố ý BỎ QUA tiết kiệm ngân hàng. Chuỗi giá của nó là
  // chỉ số giả lập gốc 100 do dashboard tự sinh, không phải giá thật của một
  // đơn vị tài sản nào ngoài đời. Vẽ nó cạnh giá CCQ hay giá một lượng vàng sẽ
  // ngầm nói rằng "tiết kiệm cũng có giá đơn vị", tức dạy sai người dùng.
  // Giữ nguyên màu theo vị trí gốc để khớp màu với các biểu đồ còn lại.
  const priceSeries: AssetPriceSeries[] = comparison.status === 'ready'
    ? comparison.data.funds
      .map((f, i) => ({ fund: f, color: FUND_COLORS[i % FUND_COLORS.length]! }))
      .filter(({ fund }) => !isSavingsAssetId(fund.id))
      .map(({ fund, color }) => {
        const sellByDate = new Map(purchasePriceData.get(fund.id)?.map(p => [p.date, p.price]))
        const secondaryData = fund.prices.flatMap(p => {
          const sell = sellByDate.get(p.date)
          return sell === undefined ? [] : [{ date: p.date, value: sell }]
        })

        return {
          assetId: fund.id,
          name: assetDisplayName(fund.id),
          color,
          data: fund.prices,
          secondaryData: secondaryData.length > 0 ? secondaryData : undefined,
        }
      })
    : []

  const drawdownSeries: ChartSeries[] = comparison.status === 'ready'
    ? comparison.data.funds.map((f, i) => ({
      name: assetDisplayName(f.id),
      color: FUND_COLORS[i % FUND_COLORS.length]!,
      data: f.drawdown,
    }))
    : []

  const rollingSeries: ChartSeries[] = comparison.status === 'ready'
    ? comparison.data.funds.map((f, i) => ({
      name: assetDisplayName(f.id),
      color: FUND_COLORS[i % FUND_COLORS.length]!,
      data: f.rolling,
    }))
    : []

  const yearlySeries = comparison.status === 'ready'
    ? comparison.data.funds.map((f, i) => ({
      name: assetDisplayName(f.id),
      color: FUND_COLORS[i % FUND_COLORS.length]!,
      data: f.yearly,
    }))
    : []

  const monthlySeries = comparison.status === 'ready'
    ? comparison.data.funds.map((f, i) => ({
      name: assetDisplayName(f.id),
      color: FUND_COLORS[i % FUND_COLORS.length]!,
      data: f.monthlyFull,
    }))
    : []

  const kpiFunds = comparison.status === 'ready'
    ? comparison.data.funds.map((f, i) => ({
      name: assetDisplayName(f.id),
      color: FUND_COLORS[i % FUND_COLORS.length]!,
      kpi: f.kpi,
    }))
    : []

  // Tổng lợi nhuận theo NAV của từng tài sản trong kỳ so sánh, cho khối phí/net.
  const feeFunds = useMemo(
    () => comparison.status === 'ready'
      ? comparison.data.funds
        .map((f, i) => ({
          id: f.id,
          name: assetDisplayName(f.id),
          color: FUND_COLORS[i % FUND_COLORS.length]!,
          gross: f.cumulative[f.cumulative.length - 1]?.value ?? 0,
        }))
        .filter(f => !isSavingsAssetId(f.id))
      : [],
    [comparison],
  )

  // Đổi id thô sang tên hiển thị cho CompareStoryBlock. PHẢI bọc useMemo: khối
  // đó có useMemo riêng phụ thuộc vào chính mảng này, bên trong chạy
  // drawdownStats + rollingReturns cho từng quỹ. Tạo mảng mới mỗi lần render
  // sẽ khiến nó tính lại toàn bộ dù dữ liệu không hề đổi.
  const storyFunds = useMemo(
    () => comparison.status === 'ready'
      ? comparison.data.funds.map(f => ({ ...f, id: assetDisplayName(f.id) }))
      : [],
    [comparison],
  )

  const errorMessages = Array.from(fundErrors.entries())
    .map(([id, msg]) => `${id}: ${msg}`)

  return (
    <>
      <div className="panel-header">
        <h2>{t('compare.title')}</h2>
        <ShareButton getUrl={() => window.location.href} />
      </div>
      <FundSelector
        allFunds={metadata}
        selectedFunds={funds}
        onChangeFunds={onChangeFunds}
        startDate={comparison.status === 'ready' ? comparison.data.startDate : undefined}
        endDate={comparison.status === 'ready' ? comparison.data.endDate : undefined}
      />

      <DateRangePicker
        dateFrom={dateFrom}
        dateTo={dateTo}
        onChangeFrom={onChangeDateFrom}
        onChangeTo={onChangeDateTo}
      />

      {fundsLoading && <div className="loading-indicator">{t('compare.loadingFunds')}</div>}
      {errorMessages.length > 0 && (
        <div className="error-banner">
          {errorMessages.map(msg => <p key={msg}>{msg}</p>)}
        </div>
      )}

      {comparison.status === 'error' && (
        <div className="error-banner">
          {comparison.error.detail ?? t(comparison.error.messageKey)}
        </div>
      )}

      {comparison.status === 'ready' && (() => {
        const result = comparison.data
        const names = result.funds.map(f => assetDisplayName(f.id))
        const bench = Math.min(benchmarkIndex, result.funds.length - 1)
        const multi = result.funds.length >= 2

        // Thứ tự theo câu hỏi người dùng đặt ra: kết luận -> tăng bao nhiêu ->
        // sụt thế nào -> có đều không -> có đa dạng hoá không -> mất bao nhiêu phí
        // -> giải thích bằng lời. Cụm rỗng (không đủ dữ liệu) không có trong mục lục.
        const groups: { id: string; title: TranslationKey; hint: TranslationKey; show: boolean }[] = [
          { id: 'cmp-overview', title: 'cmp.group.overview', hint: 'cmp.group.overview.hint', show: true },
          { id: 'cmp-growth', title: 'cmp.group.growth', hint: 'cmp.group.growth.hint', show: true },
          { id: 'cmp-risk', title: 'cmp.group.risk', hint: 'cmp.group.risk.hint', show: true },
          { id: 'cmp-consistency', title: 'cmp.group.consistency', hint: 'cmp.group.consistency.hint', show: true },
          { id: 'cmp-diversify', title: 'cmp.group.diversify', hint: 'cmp.group.diversify.hint', show: multi },
          { id: 'cmp-cost', title: 'cmp.group.cost', hint: 'cmp.group.cost.hint', show: feeFunds.length > 0 },
          { id: 'cmp-verdict', title: 'cmp.group.verdict', hint: 'cmp.group.verdict.hint', show: multi },
        ]
        const visible = groups.filter(g => g.show)
        const stepOf = (id: string) => visible.findIndex(g => g.id === id) + 1
        const group = (id: string, children: React.ReactNode) => {
          const g = groups.find(x => x.id === id)!
          return (
            <SectionGroup id={id} storageKey={`cmp.${id}`} step={stepOf(id)} title={t(g.title)} hint={t(g.hint)}>
              {children}
            </SectionGroup>
          )
        }
        const indexItems: SectionIndexItem[] = visible.map(g => ({ id: g.id, label: t(g.title), storageKey: `cmp.${g.id}` }))

        return (
          <>
            <DividendNotice fundIds={funds} />

            {/* Tiết kiệm ngân hàng không có nguồn dữ liệu nào để mà kiểm tra chất
                lượng: chuỗi giá sinh tại chỗ nên luôn "đủ ngày, mới tinh". Đưa nó
                vào bảng này chỉ tạo cảm giác an tâm giả, nên loại thẳng ra. */}
            <DataQualityBlock
              fundIds={funds.filter(id => !isSavingsAssetId(id))}
              fundData={fundData}
              colors={FUND_COLORS}
              dateFrom={dateFrom}
              dateTo={dateTo}
              alignedStart={result.startDate}
              alignedEnd={result.endDate}
            />

            <SectionIndex items={indexItems} label={t('cmp.index.label')} />

            {group('cmp-overview', (
              <>
                <TakeawaysBlock
                  funds={result.funds}
                  names={names}
                  startDate={result.startDate}
                  endDate={result.endDate}
                  benchmarkIndex={bench}
                  riskFreePct={riskFreePct}
                />
                <KPICards funds={kpiFunds} />
                <ScorecardBlock
                  funds={result.funds}
                  names={names}
                  colors={FUND_COLORS}
                  benchmarkIndex={bench}
                  onBenchmarkChange={setBenchmarkIndex}
                  riskFreePct={riskFreePct}
                  onRiskFreeChange={setRiskFreePct}
                />
              </>
            ))}

            {group('cmp-growth', (
              <>
                <CumulativeReturnChart series={chartSeries} />
                <AssetPriceChart series={priceSeries} metadata={metadata} />
              </>
            ))}

            {group('cmp-risk', <DrawdownChart series={drawdownSeries} />)}

            {group('cmp-consistency', (
              <>
                <YearlyPerformanceChart series={yearlySeries} />
                <MonthlyHeatmap series={monthlySeries} />
                <RollingReturnChart
                  series={rollingSeries}
                  period={rollingPeriod}
                  availablePeriods={result.availableRollingPeriods}
                  onPeriodChange={onChangeRollingPeriod}
                />
              </>
            ))}

            {/* Đa dạng hoá thật hay chỉ trên danh nghĩa: các quỹ có đi cùng nhịp không. */}
            {multi && group('cmp-diversify', (
              <CorrelationBlock funds={result.funds} colors={FUND_COLORS} displayName={assetDisplayName} />
            ))}

            {feeFunds.length > 0 && group('cmp-cost', (
              <FeeNetGrowthBlock
                funds={feeFunds}
                metadata={metadata}
                startDate={result.startDate}
                endDate={result.endDate}
              />
            ))}

            {multi && group('cmp-verdict', (
              <CompareStoryBlock
                funds={storyFunds}
                colors={FUND_COLORS}
                startDate={result.startDate}
                endDate={result.endDate}
              />
            ))}
          </>
        )
      })()}
    </>
  )
}

export const CompareTab = memo(CompareTabImpl)
