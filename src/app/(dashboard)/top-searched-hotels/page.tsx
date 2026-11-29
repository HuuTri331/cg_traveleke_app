'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { Breadcrumb } from '@/components/dashboard/Breadcrumb';
import { Badge } from '@/components/ui/Badge';
import {
  Flame,
  Eye,
  Users,
  Tag,
  MapPin,
  ExternalLink,
  Filter,
  BarChart3,
  Lightbulb,
  Trophy,
  Medal,
  Award,
} from 'lucide-react';
import { analyticsApi, type AdminSearchTrendsResponse } from '@/services/api/analytics.api';
import { formatCurrency, getFullImageUrl } from '@/lib/utils';

export default function TopSearchedHotelsPage() {
  const currentDate = new Date();
  const [selectedMonth, setSelectedMonth] = useState<number>(currentDate.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(currentDate.getFullYear());
  const [data, setData] = useState<AdminSearchTrendsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchTrends = useCallback(async () => {
    try {
      setLoading(true);
      const res = await analyticsApi.getAdminSearchTrends(selectedMonth, selectedYear);
      setData(res);
    } catch (err) {
      console.error('Lỗi khi tải xu hướng tìm kiếm:', err);
    } finally {
      setLoading(false);
    }
  }, [selectedMonth, selectedYear]);

  useEffect(() => {
    void Promise.resolve().then(fetchTrends);
  }, [fetchTrends]);

  const months = Array.from({ length: 12 }, (_, i) => i + 1);
  const years = [2025, 2026, 2027];

  const topHotelsList = data?.topHotels;
  const totalUniqueVisitors = useMemo(() => {
    if (!topHotelsList || topHotelsList.length === 0) return 0;
    return topHotelsList.reduce((acc, item) => acc + (Number(item.uniqueVisitors) || 0), 0);
  }, [topHotelsList]);

  return (
    <div className="space-y-5">
      <Breadcrumb
        pageTitle="Khách Sạn Được Tìm Kiếm Nhiều Nhất"
        description="Báo cáo nhu cầu tìm kiếm thực tế và phân bổ ngân sách phòng theo từng kỳ thống kê"
        items={[{ label: 'Thống kê thị trường' }, { label: 'Xu hướng tìm kiếm' }]}
        actions={
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-1.5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-1.5 px-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              <Filter className="h-3.5 w-3.5" />
              <span>Kỳ:</span>
            </div>

            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 tabular-nums"
            >
              {months.map((m) => (
                <option key={m} value={m}>
                  Tháng {m}
                </option>
              ))}
            </select>

            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 tabular-nums"
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  Năm {y}
                </option>
              ))}
            </select>
          </div>
        }
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Tổng lượt tìm & xem
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-700 dark:bg-brand-950/50 dark:text-brand-300">
              <Eye className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3">
            {loading ? (
              <div className="h-7 w-24 rounded ops-skeleton" />
            ) : (
              <span className="text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {(data?.summary.totalInteractions ?? 0).toLocaleString('vi-VN')}
              </span>
            )}
          </div>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Ghi nhận trong tháng {selectedMonth}/{selectedYear}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Cơ sở dẫn đầu kỳ
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
              <Flame className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3">
            {loading ? (
              <div className="h-6 w-40 rounded ops-skeleton" />
            ) : (
              <h2 className="line-clamp-1 text-sm font-bold text-slate-900 dark:text-slate-100">
                {data?.summary.topHotelName || 'Chưa có dữ liệu'}
              </h2>
            )}
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            Lượt quan tâm cao nhất tháng {selectedMonth}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Khoảng giá tìm nhiều nhất
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300">
              <Tag className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3">
            {loading ? (
              <div className="h-6 w-36 rounded ops-skeleton" />
            ) : (
              <h2 className="line-clamp-1 text-sm font-bold text-brand-700 dark:text-brand-300 tabular-nums">
                {data?.summary.mostSearchedPriceRange || 'Chưa có dữ liệu'}
              </h2>
            )}
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            Căn cứ tối ưu gói giá phòng & khuyến mãi
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Khách truy cập riêng biệt
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
              <Users className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3">
            {loading ? (
              <div className="h-7 w-20 rounded ops-skeleton" />
            ) : (
              <span className="text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {totalUniqueVisitors.toLocaleString('vi-VN')}
              </span>
            )}
          </div>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Tổng hợp theo phiên truy cập không trùng lặp
          </p>
        </div>
      </div>

      {/* Biểu đồ phân bổ khoảng giá */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 mb-4">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-brand-600 dark:text-brand-400" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Phân bổ khoảng giá khách hàng tìm kiếm (Tháng {selectedMonth}/{selectedYear})
            </h2>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Tổng hợp từ bộ lọc tìm kiếm và lượt xem phòng
          </span>
        </div>

        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="space-y-1.5">
                <div className="h-3.5 w-48 rounded ops-skeleton" />
                <div className="h-2.5 w-full rounded-full ops-skeleton" />
              </div>
            ))}
          </div>
        ) : data?.priceDistribution && data.priceDistribution.length > 0 ? (
          <div className="space-y-3.5">
            {data.priceDistribution.map((item) => (
              <div key={item.range} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-slate-700 dark:text-slate-300 tabular-nums">{item.range}</span>
                  <span className="text-slate-900 dark:text-slate-100 font-mono tabular-nums">
                    {item.percentage}% ({item.count.toLocaleString('vi-VN')} lượt)
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full transition-all duration-500 ease-out"
                    style={{
                      width: `${Math.min(100, Math.max(0, item.percentage))}%`,
                      backgroundColor: item.color || '#1e4752',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
            Chưa có dữ liệu phân bổ khoảng giá cho kỳ đã chọn.
          </p>
        )}

        {data?.summary.mostSearchedPriceRange && (
          <div className="mt-4 rounded-lg border border-brand-200/70 bg-brand-50/60 p-3 text-xs text-slate-700 dark:border-brand-800/50 dark:bg-brand-950/30 dark:text-slate-300 flex items-start gap-2.5">
            <Lightbulb className="h-4 w-4 shrink-0 text-brand-600 dark:text-brand-400 mt-0.5" />
            <span>
              <strong className="text-slate-900 dark:text-slate-100">Gợi ý điều hành giá:</strong> Phân khúc{' '}
              <strong className="tabular-nums">{data.summary.mostSearchedPriceRange}</strong> đang chiếm tỷ
              trọng tìm kiếm cao nhất. Có thể kết hợp gói ưu đãi lưu trú kèm bữa sáng hoặc xe đưa đón để nâng
              tỷ lệ đặt phòng hoàn tất.
            </span>
          </div>
        )}
      </div>

      {/* Bảng Xếp Hạng Top Khách Sạn */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Bảng xếp hạng khách sạn được quan tâm nhất tháng {selectedMonth}/{selectedYear}
            </h2>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Sắp xếp theo tổng lượt tương tác
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300 font-semibold">
              <tr>
                <th className="py-3 px-4">Hạng</th>
                <th className="py-3 px-4">Khách sạn</th>
                <th className="py-3 px-4 text-right">Tổng tương tác</th>
                <th className="py-3 px-4 text-right">Khách riêng biệt</th>
                <th className="py-3 px-4">Khoảng giá phổ biến</th>
                <th className="py-3 px-4 text-right">Giá niêm yết từ</th>
                <th className="py-3 px-4 text-right">Trang công khai</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={idx}>
                    {Array.from({ length: 7 }).map((__, colIdx) => (
                      <td key={colIdx} className="py-3.5 px-4">
                        <div className="h-4 w-full max-w-[120px] rounded ops-skeleton" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : data?.topHotels && data.topHotels.length > 0 ? (
                data.topHotels.map((hotel) => (
                  <tr
                    key={hotel.hotelId}
                    className="hover:bg-slate-50/70 transition-colors dark:hover:bg-slate-800/40"
                  >
                    <td className="py-3.5 px-4 font-bold tabular-nums">
                      {hotel.rank === 1 ? (
                        <span className="inline-flex h-7 px-2 items-center justify-center rounded-md bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 font-bold text-xs gap-1">
                          <Trophy className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                          <span>#1</span>
                        </span>
                      ) : hotel.rank === 2 ? (
                        <span className="inline-flex h-7 px-2 items-center justify-center rounded-md bg-slate-200/80 text-slate-800 dark:bg-slate-800 dark:text-slate-200 font-bold text-xs gap-1">
                          <Medal className="h-3.5 w-3.5 text-slate-600 dark:text-slate-400" />
                          <span>#2</span>
                        </span>
                      ) : hotel.rank === 3 ? (
                        <span className="inline-flex h-7 px-2 items-center justify-center rounded-md bg-amber-50 text-amber-800 border border-amber-200 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-300 font-bold text-xs gap-1">
                          <Award className="h-3.5 w-3.5 text-amber-700 dark:text-amber-400" />
                          <span>#3</span>
                        </span>
                      ) : (
                        <span className="inline-flex h-7 px-2 items-center justify-center text-slate-500 dark:text-slate-400 font-mono">
                          #{hotel.rank}
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={getFullImageUrl(hotel.coverImageUrl)}
                          alt={hotel.name}
                          className="h-10 w-10 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = '/images/hotel-placeholder.png';
                          }}
                        />
                        <div>
                          <span className="font-semibold text-slate-900 dark:text-slate-100 line-clamp-1">
                            {hotel.name}
                          </span>
                          <span className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                            <MapPin className="h-3 w-3 shrink-0" />
                            {hotel.address || 'Việt Nam'}
                          </span>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                      {hotel.totalInteractions.toLocaleString('vi-VN')}
                    </td>

                    <td className="py-3.5 px-4 text-right font-mono font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                      {hotel.uniqueVisitors.toLocaleString('vi-VN')}
                    </td>

                    <td className="py-3.5 px-4">
                      <Badge variant="info">{hotel.popularPriceRange}</Badge>
                    </td>

                    <td className="py-3.5 px-4 text-right font-mono font-bold text-brand-700 dark:text-brand-300 tabular-nums">
                      {formatCurrency(hotel.minPricePerNight)}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <Link
                        href={`/hotels_home/${hotel.hotelId}`}
                        target="_blank"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-brand-500 hover:text-brand-600 transition-colors dark:border-slate-700 dark:text-slate-300 dark:hover:text-brand-300"
                      >
                        <span>Mở trang</span>
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500 dark:text-slate-400">
                    Chưa có dữ liệu thống kê cho tháng {selectedMonth}/{selectedYear}.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
