'use client';

import React, { useState } from 'react';
import { Hotel, HotelStatus } from '@/types/hotel';
import { HOTEL_TYPES, LOCATIONS, HOTEL_STATUS_OPTIONS } from '@/lib/constants';
import { getFullImageUrl } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Dropdown } from '@/components/ui/Dropdown';
import { Pagination } from '@/components/ui/Pagination';
import { PaginationMeta } from '@/types/common';
import {
  Search,
  Plus,
  MoreVertical,
  Edit,
  Eye,
  Image as ImageIcon,
  Star,
  Building2,
  MapPin,
  CheckCircle2,
  XCircle,
  ChevronDown,
} from 'lucide-react';

export interface HotelTableProps {
  hotels: Hotel[];
  loading: boolean;
  meta: PaginationMeta;
  search: string;
  onSearchChange: (val: string) => void;
  status: HotelStatus | '';
  onStatusChange: (val: HotelStatus | '') => void;
  locationId: number | '';
  onLocationChange: (val: number | '') => void;
  hotelTypeId: number | '';
  onHotelTypeChange: (val: number | '') => void;
  onPageChange: (page: number) => void;
  onOpenCreate: () => void;
  onOpenEdit: (hotel: Hotel) => void;
  onOpenGallery: (hotel: Hotel) => void;
  onOpenDetail: (hotel: Hotel) => void;
  onToggleStatus: (hotel: Hotel, nextStatus: HotelStatus) => void;
  canCreateHotel?: boolean;
  canManageHotel?: (hotelId: string | number) => boolean;
}

export function HotelTable({
  hotels,
  loading,
  meta,
  search,
  onSearchChange,
  status,
  onStatusChange,
  locationId,
  onLocationChange,
  hotelTypeId,
  onHotelTypeChange,
  onPageChange,
  onOpenCreate,
  onOpenEdit,
  onOpenGallery,
  onOpenDetail,
  onToggleStatus,
  canCreateHotel = false,
  canManageHotel,
}: HotelTableProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedIds(hotels.map((h) => h.id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const statusVariantMap = {
    ACTIVE: 'success',
    DRAFT: 'warning',
    INACTIVE: 'danger',
  } as const;

  const statusLabelMap = {
    ACTIVE: 'Đang hoạt động',
    DRAFT: 'Bản nháp',
    INACTIVE: 'Tạm ngưng',
  };

  const selectClass =
    'h-9 appearance-none rounded-lg border border-slate-300 bg-white pl-3 pr-8 text-xs text-slate-800 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer';

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900">
      {/* Filter Toolbar */}
      <div className="border-b border-slate-200 px-4 sm:px-5 py-3.5 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          {/* Search Box */}
          <div className="relative flex-1 max-w-md">
            <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
              <Search className="h-4 w-4" />
            </span>
            <input
              type="text"
              placeholder="Tìm theo tên khách sạn, địa chỉ..."
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              className="h-9 w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          {/* Filter Selects */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <select
                value={status}
                onChange={(e) => onStatusChange(e.target.value as HotelStatus | '')}
                className={selectClass}
              >
                <option value="">Tất cả trạng thái</option>
                {HOTEL_STATUS_OPTIONS.map((st) => (
                  <option key={st.value} value={st.value}>
                    {st.label}
                  </option>
                ))}
              </select>
              <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400">
                <ChevronDown className="h-3.5 w-3.5" />
              </span>
            </div>

            <div className="relative">
              <select
                value={locationId}
                onChange={(e) =>
                  onLocationChange(e.target.value ? Number(e.target.value) : '')
                }
                className={selectClass}
              >
                <option value="">Tất cả địa điểm</option>
                {LOCATIONS.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name}
                  </option>
                ))}
              </select>
              <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400">
                <ChevronDown className="h-3.5 w-3.5" />
              </span>
            </div>

            <div className="relative">
              <select
                value={hotelTypeId}
                onChange={(e) =>
                  onHotelTypeChange(e.target.value ? Number(e.target.value) : '')
                }
                className={selectClass}
              >
                <option value="">Tất cả loại hình</option>
                {HOTEL_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400">
                <ChevronDown className="h-3.5 w-3.5" />
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Table Area */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 font-semibold">
            <tr>
              <th className="w-11 px-4 sm:px-5 py-3">
                <input
                  type="checkbox"
                  aria-label="Chọn tất cả khách sạn"
                  checked={hotels.length > 0 && selectedIds.length === hotels.length}
                  onChange={handleSelectAll}
                  className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500 dark:border-slate-700 dark:bg-slate-900 cursor-pointer"
                />
              </th>
              <th className="px-4 sm:px-5 py-3">Khách sạn</th>
              <th className="px-4 sm:px-5 py-3">Loại hình & Địa phương</th>
              <th className="px-4 sm:px-5 py-3">Hạng sao</th>
              <th className="px-4 sm:px-5 py-3">Nhận / Trả phòng</th>
              <th className="px-4 sm:px-5 py-3">Trạng thái</th>
              <th className="px-4 sm:px-5 py-3 text-right">Thao tác</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {loading ? (
              Array.from({ length: 5 }).map((_, idx) => (
                <tr key={idx}>
                  <td className="px-4 sm:px-5 py-4">
                    <div className="h-4 w-4 rounded ops-skeleton" />
                  </td>
                  <td className="px-4 sm:px-5 py-4">
                    <div className="flex items-center gap-3">
                      <div className="h-11 w-11 rounded-lg ops-skeleton shrink-0" />
                      <div className="space-y-1.5">
                        <div className="h-4 w-40 rounded ops-skeleton" />
                        <div className="h-3 w-52 rounded ops-skeleton" />
                      </div>
                    </div>
                  </td>
                  {Array.from({ length: 5 }).map((__, colIdx) => (
                    <td key={colIdx} className="px-4 sm:px-5 py-4">
                      <div className="h-4 w-24 rounded ops-skeleton" />
                    </td>
                  ))}
                </tr>
              ))
            ) : hotels.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-5 py-12 text-center">
                  <div className="mx-auto flex flex-col items-center justify-center max-w-sm">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400 mb-2.5">
                      <Building2 className="h-5 w-5" />
                    </div>
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Không tìm thấy khách sạn nào
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-3">
                      Thử thay đổi bộ lọc tìm kiếm hoặc tạo mới cơ sở lưu trú.
                    </p>
                    {canCreateHotel && (
                      <Button size="sm" onClick={onOpenCreate} leftIcon={<Plus className="h-3.5 w-3.5" />}>
                        Thêm khách sạn
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              hotels.map((hotel) => {
                const hotelType = HOTEL_TYPES.find((t) => t.id === Number(hotel.hotelTypeId));
                const location = LOCATIONS.find((l) => l.id === Number(hotel.locationId));
                const isSelected = selectedIds.includes(hotel.id);
                const canManageThisHotel = canManageHotel ? canManageHotel(hotel.id) : true;

                return (
                  <tr
                    key={hotel.id}
                    className={`transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40 ${
                      isSelected ? 'bg-brand-50/40 dark:bg-brand-950/20' : ''
                    }`}
                  >
                    <td className="w-11 px-4 sm:px-5 py-3.5">
                      <input
                        type="checkbox"
                        aria-label={`Chọn ${hotel.name}`}
                        checked={isSelected}
                        onChange={() => handleSelectOne(hotel.id)}
                        className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500 dark:border-slate-700 dark:bg-slate-900 cursor-pointer"
                      />
                    </td>

                    <td className="px-4 sm:px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          className="h-11 w-11 shrink-0 rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 cursor-pointer group"
                          onClick={() => onOpenGallery(hotel)}
                          title="Quản lý album ảnh"
                        >
                          <img
                            src={getFullImageUrl(hotel.coverImageUrl)}
                            alt={hotel.name}
                            className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-200"
                            onError={(e) => {
                              (e.target as HTMLImageElement).src =
                                'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=150&q=80';
                            }}
                          />
                        </button>
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => onOpenDetail(hotel)}
                            className="font-semibold text-slate-900 hover:text-brand-600 dark:text-slate-100 dark:hover:text-brand-300 transition-colors text-left truncate block max-w-xs cursor-pointer text-xs"
                          >
                            {hotel.name}
                          </button>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-xs mt-0.5 flex items-center gap-1">
                            <MapPin className="h-3 w-3 shrink-0 text-slate-400" />
                            {hotel.address}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 sm:px-5 py-3.5">
                      <div className="space-y-1">
                        <Badge variant="neutral">
                          {hotelType?.name || `Loại #${hotel.hotelTypeId}`}
                        </Badge>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {location?.name || `Địa điểm #${hotel.locationId}`}
                        </p>
                      </div>
                    </td>

                    <td className="px-4 sm:px-5 py-3.5">
                      <div className="flex items-center gap-1 text-amber-500 tabular-nums">
                        {Array.from({ length: hotel.starRating || 0 }).map((_, i) => (
                          <Star key={i} className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                        ))}
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 ml-1">
                          {hotel.starRating || 0} sao
                        </span>
                      </div>
                    </td>

                    <td className="px-4 sm:px-5 py-3.5 tabular-nums">
                      <div className="text-[11px] text-slate-600 dark:text-slate-400 space-y-0.5">
                        <p>
                          Nhận:{' '}
                          <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                            {hotel.checkInTime}
                          </span>
                        </p>
                        <p>
                          Trả:{' '}
                          <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                            {hotel.checkOutTime}
                          </span>
                        </p>
                      </div>
                    </td>

                    <td className="px-4 sm:px-5 py-3.5 whitespace-nowrap">
                      <Badge variant={statusVariantMap[hotel.status] || 'neutral'} dot>
                        {statusLabelMap[hotel.status] || hotel.status}
                      </Badge>
                    </td>

                    <td className="px-4 sm:px-5 py-3.5 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => onOpenDetail(hotel)}
                          title="Xem chi tiết"
                          aria-label={`Xem chi tiết ${hotel.name}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 transition-colors cursor-pointer"
                        >
                          <Eye className="h-4 w-4" />
                        </button>

                        {canManageThisHotel && (
                          <>
                            <button
                              type="button"
                              onClick={() => onOpenGallery(hotel)}
                              title="Album ảnh"
                              aria-label={`Album ảnh ${hotel.name}`}
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-brand-50 hover:text-brand-700 dark:text-slate-400 dark:hover:bg-brand-950/50 dark:hover:text-brand-300 transition-colors cursor-pointer"
                            >
                              <ImageIcon className="h-4 w-4" />
                            </button>

                            <button
                              type="button"
                              onClick={() => onOpenEdit(hotel)}
                              title="Chỉnh sửa"
                              aria-label={`Chỉnh sửa ${hotel.name}`}
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 transition-colors cursor-pointer"
                            >
                              <Edit className="h-4 w-4" />
                            </button>

                            <Dropdown
                              trigger={
                                <button
                                  type="button"
                                  aria-label="Thao tác khác"
                                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                >
                                  <MoreVertical className="h-4 w-4" />
                                </button>
                              }
                              items={[
                                {
                                  label: 'Xem chi tiết',
                                  icon: <Eye className="h-4 w-4" />,
                                  onClick: () => onOpenDetail(hotel),
                                },
                                {
                                  label: 'Chỉnh sửa thông tin',
                                  icon: <Edit className="h-4 w-4" />,
                                  onClick: () => onOpenEdit(hotel),
                                },
                                {
                                  label: 'Quản lý album ảnh',
                                  icon: <ImageIcon className="h-4 w-4" />,
                                  onClick: () => onOpenGallery(hotel),
                                },
                                {
                                  label:
                                    hotel.status === 'ACTIVE'
                                      ? 'Chuyển sang Tạm ngưng'
                                      : 'Kích hoạt Hoạt động',
                                  icon:
                                    hotel.status === 'ACTIVE' ? (
                                      <XCircle className="h-4 w-4 text-amber-500" />
                                    ) : (
                                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                                    ),
                                  onClick: () =>
                                    onToggleStatus(
                                      hotel,
                                      hotel.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'
                                    ),
                                },
                              ]}
                            />
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {!loading && hotels.length > 0 && (
        <Pagination meta={meta} onPageChange={onPageChange} />
      )}
    </div>
  );
}
