'use client';

import React, { useState, useMemo } from 'react';
import { Doughnut, Pie, PolarArea, Bar as ChartJsBar } from 'react-chartjs-2';
import type { ChartOptions } from 'chart.js';
import {
  ResponsiveContainer,
  BarChart,
  AreaChart,
  Bar,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend as RechartsLegend,
} from 'recharts';
import {
  PieChart as PieChartIcon,
  BarChart3,
  Layers,
  TrendingUp,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import type {
  HotelMonthlyStatisticsResponse,
  CampaignDiscountScopeCategory,
  PromotionSubsidyAmounts,
  PromotionSubsidySourceKey,
} from '@/services/api/analytics.api';
import { formatCurrency, cn } from '@/lib/utils';

/** Bốn nguồn tiền giảm giá, cùng thứ tự với `data.sources`. */
const SOURCES = {
  DIRECT_ROOM: { amountKey: 'directRoomAmount', name: 'Giảm phòng', color: '#1E4752' },
  DIRECT_SERVICE: { amountKey: 'directServiceAmount', name: 'Giảm dịch vụ', color: '#059669' },
  COMPENSATED_ROOM: { amountKey: 'compensatedRoomAmount', name: 'Bù phòng', color: '#E8A700' },
  COMPENSATED_SERVICE: {
    amountKey: 'compensatedServiceAmount',
    name: 'Bù dịch vụ',
    color: '#0284C7',
  },
} as const satisfies Record<
  PromotionSubsidySourceKey,
  { amountKey: keyof PromotionSubsidyAmounts; name: string; color: string }
>;
const SOURCE_LIST = Object.values(SOURCES);

type PromoChartMode =
  | 'DOUGHNUT'
  | 'PIE'
  | 'POLAR'
  | 'CAMPAIGN_STACKED_BAR'
  | 'ITEM_HORIZONTAL_BAR'
  | 'DAILY_AREA';

function formatShortVnd(value: number): string {
  const num = Number(value || 0);
  if (num >= 1_000_000_000) {
    return `${(num / 1_000_000_000).toFixed(1).replace(/\.0$/, '')} tỷ`;
  }
  if (num >= 1_000_000) {
    return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')} tr`;
  }
  if (num >= 1_000) {
    return `${Math.round(num / 1_000)}k`;
  }
  return `${num}đ`;
}

function formatViDate(isoOrYmd?: string | null): string {
  if (!isoOrYmd) return '—';
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoOrYmd)) {
    const [y, m, d] = isoOrYmd.split('-');
    return `${d}/${m}/${y}`;
  }
  const dt = new Date(isoOrYmd);
  if (Number.isNaN(dt.getTime())) return isoOrYmd;
  return dt.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function getScopeBadge(cat: CampaignDiscountScopeCategory | null): {
  label: string;
  variant: 'brand' | 'info' | 'warning';
} | null {
  switch (cat) {
    case 'BOTH_ROOM_AND_SERVICE':
      return { label: 'Phòng + Dịch vụ trả phí', variant: 'warning' };
    case 'SERVICE_ONLY':
      return { label: 'Chỉ dịch vụ trả phí', variant: 'info' };
    case 'ROOM_ONLY':
      return { label: 'Chỉ thuê phòng', variant: 'brand' };
    default:
      return null;
  }
}

export interface PromotionSubsidiesChartCardProps {
  periodLabel: string;
  data: HotelMonthlyStatisticsResponse['promotionSubsidies'] | null;
  loading: boolean;
}

export function PromotionSubsidiesChartCard({
  periodLabel,
  data,
  loading,
}: PromotionSubsidiesChartCardProps) {
  const [chartMode, setChartMode] = useState<PromoChartMode>('DOUGHNUT');
  const [showCampaignsAudit, setShowCampaignsAudit] = useState(false);

  const slices = useMemo(() => (data?.sources || []).filter((s) => s.amount > 0), [data?.sources]);

  const circleData = useMemo(
    () => ({
      labels: slices.map((s) => s.label),
      datasets: [
        {
          label: 'Giá trị giảm giá (VNĐ)',
          data: slices.map((s) => s.amount),
          backgroundColor: slices.map((s) => SOURCES[s.key].color),
          borderColor: '#ffffff',
          borderWidth: 2,
          hoverOffset: 8,
        },
      ],
    }),
    [slices],
  );

  const tooltipCallbacks = useMemo(
    () => ({
      label: (ctx: { label?: string; parsed: unknown }) => {
        const rawVal =
          typeof ctx.parsed === 'number'
            ? ctx.parsed
            : typeof (ctx.parsed as { r?: number })?.r === 'number'
              ? Number((ctx.parsed as { r: number }).r)
              : 0;
        const grand = data?.totalAmount || 0;
        const pct = grand > 0 ? ((rawVal / grand) * 100).toFixed(1) : '0.0';
        return ` ${ctx.label || ''}: ${formatCurrency(rawVal)} (${pct}%)`;
      },
    }),
    [data?.totalAmount],
  );

  const doughnutOptions: ChartOptions<'doughnut'> = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      cutout: '62%',
      plugins: { legend: { display: false }, tooltip: { callbacks: tooltipCallbacks } },
    }),
    [tooltipCallbacks],
  );

  const pieOptions: ChartOptions<'pie'> = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: { callbacks: tooltipCallbacks } },
    }),
    [tooltipCallbacks],
  );

  const polarOptions: ChartOptions<'polarArea'> = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: { callbacks: tooltipCallbacks } },
      scales: {
        r: {
          ticks: {
            callback: (v) => formatShortVnd(Number(v)),
            font: { size: 10 },
          },
        },
      },
    }),
    [tooltipCallbacks],
  );

  const horizontalBarData = useMemo(() => {
    const rows = [
      {
        label: 'Tiền phòng',
        direct: data?.directRoomAmount ?? 0,
        compensated: data?.compensatedRoomAmount ?? 0,
      },
      ...(data?.services || []).map((s) => ({
        label: s.serviceName,
        direct: s.directServiceAmount,
        compensated: s.compensatedServiceAmount,
      })),
    ].filter((row) => row.direct + row.compensated > 0);
    return {
      labels: rows.map((row) => row.label),
      datasets: [
        {
          label: 'Giảm trực tiếp trên hóa đơn',
          data: rows.map((row) => row.direct),
          backgroundColor: '#1E4752',
          borderRadius: 6,
          barThickness: 20,
        },
        {
          label: 'Bù sau thanh toán',
          data: rows.map((row) => row.compensated),
          backgroundColor: '#E8A700',
          borderRadius: 6,
          barThickness: 20,
        },
      ],
    };
  }, [data]);

  const horizontalBarOptions: ChartOptions<'bar'> = useMemo(
    () => ({
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: 'top' as const, labels: { boxWidth: 11, font: { size: 11 } } },
        tooltip: {
          callbacks: {
            label: (ctx) => ` ${ctx.dataset.label}: ${formatCurrency(Number(ctx.parsed.x || 0))}`,
          },
        },
      },
      scales: {
        x: {
          stacked: true,
          ticks: { callback: (v) => formatShortVnd(Number(v)) },
          grid: { color: 'rgba(148, 163, 184, 0.15)' },
        },
        y: { stacked: true, grid: { display: false } },
      },
    }),
    [],
  );

  const campaignRows = useMemo(
    () => (data?.campaigns || []).filter((c) => c.totalAmount > 0),
    [data?.campaigns],
  );

  return (
    <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs flex flex-col overflow-hidden h-full">
      {/* Header */}
      <div className="border-b border-slate-200 dark:border-slate-800 px-5 py-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-amber-500 text-slate-950 text-xs font-bold">
                2
              </span>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                Tổng giá trị chương trình giảm giá ({periodLabel})
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Gồm tiền{' '}
              <strong className="text-slate-700 dark:text-slate-200">
                giảm trực tiếp trên hóa đơn
              </strong>{' '}
              và tiền{' '}
              <strong className="text-slate-700 dark:text-slate-200">bù sau thanh toán</strong>. Khách
              dùng số dư đã được bù thì không cộng thêm lần nữa.
            </p>
          </div>
          <Badge variant="warning" size="sm">
            {data?.campaignsCount ?? 0} chương trình
          </Badge>
        </div>

        {/* Multi-chart tabs */}
        <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 p-1 text-xs">
          {(
            [
              { id: 'DOUGHNUT', label: 'Tròn tâm tổng', icon: PieChartIcon },
              { id: 'PIE', label: 'Tròn đặc', icon: PieChartIcon },
              { id: 'POLAR', label: 'Biểu đồ Cực', icon: PieChartIcon },
              { id: 'CAMPAIGN_STACKED_BAR', label: 'Theo chương trình', icon: BarChart3 },
              { id: 'ITEM_HORIZONTAL_BAR', label: 'Phòng & dịch vụ', icon: Layers },
              { id: 'DAILY_AREA', label: 'Theo ngày', icon: TrendingUp },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = chartMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setChartMode(tab.id)}
                className={cn(
                  'inline-flex items-center gap-1 rounded-lg px-2 py-1.5 font-semibold transition-all cursor-pointer',
                  active
                    ? 'bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-300 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200',
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Body */}
      <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
        {loading ? (
          <div className="h-[290px] w-full rounded-xl ops-skeleton" />
        ) : (
          <>
            {/* Chart & Itemized Legend Split */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/40 p-3.5">
              <div
                className={cn(
                  'h-[245px] w-full',
                  chartMode === 'DOUGHNUT' || chartMode === 'PIE' || chartMode === 'POLAR'
                    ? 'md:col-span-6'
                    : 'md:col-span-12',
                )}
              >
                {(chartMode === 'DOUGHNUT' || chartMode === 'PIE' || chartMode === 'POLAR') &&
                  (slices.length > 0 ? (
                    <div className="relative h-full w-full flex items-center justify-center">
                      {chartMode === 'DOUGHNUT' && (
                        <>
                          <Doughnut data={circleData} options={doughnutOptions} />
                          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
                            <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                              Tổng giá trị
                            </span>
                            <span className="text-sm font-extrabold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                              {formatCurrency(data?.totalAmount ?? 0)}
                            </span>
                            <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                              {data?.customersCount ?? 0} khách hưởng lợi
                            </span>
                          </div>
                        </>
                      )}
                      {chartMode === 'PIE' && <Pie data={circleData} options={pieOptions} />}
                      {chartMode === 'POLAR' && (
                        <PolarArea data={circleData} options={polarOptions} />
                      )}
                    </div>
                  ) : (
                    <div className="h-full flex items-center justify-center text-center text-xs text-slate-500 px-4">
                      Chưa có khách nào được giảm giá trong tháng này.
                    </div>
                  ))}

                {chartMode === 'CAMPAIGN_STACKED_BAR' &&
                  (campaignRows.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={campaignRows}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                        <XAxis dataKey="code" tick={{ fontSize: 10 }} />
                        <YAxis
                          tickFormatter={(v) => formatShortVnd(Number(v))}
                          tick={{ fontSize: 10 }}
                        />
                        <RechartsTooltip
                          formatter={(val: unknown, name: unknown) => [
                            formatCurrency(Number(val || 0)),
                            String(name || ''),
                          ]}
                        />
                        <RechartsLegend wrapperStyle={{ fontSize: 11 }} />
                        {SOURCE_LIST.map((source) => (
                          <Bar
                            key={source.amountKey}
                            dataKey={source.amountKey}
                            stackId="sub"
                            name={source.name}
                            fill={source.color}
                            maxBarSize={42}
                          />
                        ))}
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center text-xs text-slate-500">
                      Chưa có chương trình nào giảm giá cho khách trong tháng này.
                    </div>
                  ))}

                {chartMode === 'ITEM_HORIZONTAL_BAR' &&
                  ((data?.totalAmount ?? 0) > 0 ? (
                    <ChartJsBar data={horizontalBarData} options={horizontalBarOptions} />
                  ) : (
                    <div className="h-full flex items-center justify-center text-xs text-slate-500">
                      Chưa có khoản giảm giá nào phát sinh trong tháng này.
                    </div>
                  ))}

                {chartMode === 'DAILY_AREA' && (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data?.daily || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                      <XAxis dataKey="dayLabel" tick={{ fontSize: 10 }} interval={2} />
                      <YAxis
                        tickFormatter={(v) => formatShortVnd(Number(v))}
                        tick={{ fontSize: 10 }}
                      />
                      <RechartsTooltip
                        formatter={(val: unknown, name: unknown) => [
                          formatCurrency(Number(val || 0)),
                          String(name || ''),
                        ]}
                      />
                      <RechartsLegend wrapperStyle={{ fontSize: 11 }} />
                      {SOURCE_LIST.map((source) => (
                        <Area
                          key={source.amountKey}
                          type="monotone"
                          dataKey={source.amountKey}
                          stackId="1"
                          name={source.name}
                          stroke={source.color}
                          fill={source.color}
                          fillOpacity={0.3}
                        />
                      ))}
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </div>

              {/* Itemized List right next to Circle Chart */}
              {(chartMode === 'DOUGHNUT' || chartMode === 'PIE' || chartMode === 'POLAR') && (
                <div className="md:col-span-6 space-y-2 max-h-[245px] overflow-y-auto pr-1 custom-scrollbar tabular-nums">
                  {(data?.sources || []).map((source) => (
                    <div
                      key={source.key}
                      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="h-3 w-3 rounded-xs shrink-0"
                          style={{ backgroundColor: SOURCES[source.key].color }}
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                            {source.label}
                          </p>
                          <p className="text-[10px] text-slate-500">
                            {source.customersCount} khách • {source.ordersCount} đơn •{' '}
                            {source.percentage}%
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-extrabold text-slate-900 dark:text-slate-100 shrink-0">
                        {formatCurrency(source.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Bottom Summary + Program Audit Toggle */}
            <div className="space-y-2.5 tabular-nums">
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-2.5">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                    Giảm trực tiếp trên hóa đơn
                  </span>
                  <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {formatCurrency(
                      (data?.directRoomAmount ?? 0) + (data?.directServiceAmount ?? 0),
                    )}
                  </span>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-2.5">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                    Bù vào số dư sau thanh toán
                  </span>
                  <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {formatCurrency(
                      (data?.compensatedRoomAmount ?? 0) + (data?.compensatedServiceAmount ?? 0),
                    )}
                  </span>
                  {(data?.compensationUsedAmount ?? 0) > 0 && (
                    <span className="block text-[10px] text-slate-500">
                      Khách đã dùng {formatCurrency(data?.compensationUsedAmount)} (không cộng thêm)
                    </span>
                  )}
                </div>
              </div>

              <div className="rounded-xl bg-amber-500/15 dark:bg-amber-500/15 border border-amber-300/80 dark:border-amber-700/60 px-4 py-3 flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-medium text-amber-900 dark:text-amber-200">
                    Tổng giá trị chương trình giảm giá ({data?.customersCount ?? 0} khách •{' '}
                    {data?.ordersCount ?? 0} đơn)
                  </p>
                  <p className="text-lg font-extrabold text-amber-800 dark:text-amber-300">
                    {formatCurrency(data?.totalAmount ?? 0)}
                  </p>
                </div>
                {(data?.campaigns.length ?? 0) > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowCampaignsAudit((prev) => !prev)}
                    className="rounded-lg bg-amber-600 hover:bg-amber-700 px-2.5 py-1.5 text-[11px] font-semibold text-white transition-colors cursor-pointer shrink-0"
                  >
                    {showCampaignsAudit ? 'Ẩn chương trình' : 'Đối soát CT'}
                  </button>
                )}
              </div>

              {showCampaignsAudit && (data?.campaigns.length ?? 0) > 0 && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto max-h-60 overflow-y-auto custom-scrollbar">
                  <table className="w-full text-left text-xs tabular-nums">
                    <thead className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-semibold sticky top-0">
                      <tr>
                        <th className="px-3 py-2">Chương trình</th>
                        <th className="px-3 py-2">Thời gian diễn ra</th>
                        <th className="px-3 py-2 text-right">Giá trị</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {data!.campaigns.map((camp) => {
                        const badge = getScopeBadge(camp.scopeCategory);
                        return (
                          <tr key={camp.campaignId} className="align-top">
                            <td className="px-3 py-2">
                              <div className="font-semibold text-slate-900 dark:text-slate-100">
                                {camp.name}
                              </div>
                              <div className="mt-1 flex flex-wrap items-center gap-1">
                                {badge && (
                                  <Badge variant={badge.variant} size="sm">
                                    {badge.label}
                                  </Badge>
                                )}
                                <span className="text-[11px] text-slate-500">
                                  • {camp.ordersCount} đơn
                                </span>
                              </div>
                            </td>
                            <td className="px-3 py-2">
                              <div className="font-semibold text-slate-800 dark:text-slate-200">
                                {formatViDate(camp.startDate)} → {formatViDate(camp.endInclusiveDate)}
                              </div>
                              <div className="text-[10px] text-slate-500">
                                {camp.discountSummaryText}
                              </div>
                            </td>
                            <td className="px-3 py-2 text-right">
                              <div className="font-bold text-slate-900 dark:text-slate-100">
                                {formatCurrency(camp.totalAmount)}
                              </div>
                              {SOURCE_LIST.filter((source) => camp[source.amountKey] > 0).map(
                                (source) => (
                                  <div
                                    key={source.amountKey}
                                    className="text-[10px] text-slate-500 whitespace-nowrap"
                                  >
                                    {source.name}: {formatCurrency(camp[source.amountKey])}
                                  </div>
                                ),
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
