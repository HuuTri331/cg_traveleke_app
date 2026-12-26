'use client';

import React, { useState } from 'react';
import { Room, RoomStatus } from '@/types/room';
import { Hotel } from '@/types/hotel';
import { ROOM_STATUS_OPTIONS } from '@/lib/constants';
import { getFullImageUrl, formatCurrency } from '@/lib/utils';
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
  Trash2,
  Image as ImageIcon,
  BedDouble,
  Users,
  Building2,
  CheckCircle2,
  Lock,
  ChevronDown,
} from 'lucide-react';
import { describeCapacity, maxGuestsOf } from '@/utils/room-capacity';

export interface RoomTableProps {
  rooms: Room[];
  hotels: Hotel[];
  loading: boolean;
  meta: PaginationMeta;
  selectedHotelId: number | '';
  onHotelChange: (val: number | '') => void;
  search: string;
  onSearchChange: (val: string) => void;
  status: RoomStatus | '';
  onStatusChange: (val: RoomStatus | '') => void;
  onPageChange: (page: number) => void;
  onOpenCreate: () => void;
  onOpenEdit: (room: Room) => void;
  onOpenDetail: (room: Room) => void;
  onOpenGallery: (room: Room) => void;
  onDeleteRoom: (room: Room) => void;
  onToggleStatus: (room: Room, nextStatus: RoomStatus) => void;
  canManageHotel?: (hotelId: string | number) => boolean;
  canCreateAny?: boolean;
}

export function RoomTable({
  rooms,
  hotels,
  loading,
  meta,
  selectedHotelId,
  onHotelChange,
  search,
  onSearchChange,
  status,
  onStatusChange,
  onPageChange,
  onOpenCreate,
  onOpenEdit,
  onOpenDetail,
  onOpenGallery,
  onDeleteRoom,
  onToggleStatus,
  canManageHotel,
  canCreateAny = true,
}: RoomTableProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedIds(rooms.map((r) => r.id));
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
    AVAILABLE: 'success',
    UNAVAILABLE: 'danger',
    MAINTENANCE: 'warning',
  } as const;

  const statusLabelMap = {
    AVAILABLE: 'Đang mở đặt',
    UNAVAILABLE: 'Đã khóa / Tạm ngưng',
    MAINTENANCE: 'Đang bảo trì',
  };

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900">
      {/* Filter Toolbar */}
      <div className="border-b border-slate-200 px-4 sm:px-5 py-3.5 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative min-w-56">
              <select
                value={selectedHotelId}
                onChange={(e) =>
                  onHotelChange(e.target.value ? Number(e.target.value) : '')
                }
                className="h-9 w-full appearance-none rounded-lg border border-slate-300 bg-white pl-3 pr-8 text-xs font-medium text-slate-900 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 cursor-pointer"
              >
                <option value="">Tất cả khách sạn</option>
                {hotels.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name} (#{h.id})
                  </option>
                ))}
              </select>
              <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400">
                <ChevronDown className="h-3.5 w-3.5" />
              </span>
            </div>

            <div className="relative">
              <select
                value={status}
                onChange={(e) => onStatusChange(e.target.value as RoomStatus | '')}
                className="h-9 appearance-none rounded-lg border border-slate-300 bg-white pl-3 pr-8 text-xs text-slate-800 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
              >
                <option value="">Tất cả trạng thái</option>
                {ROOM_STATUS_OPTIONS.map((st) => (
                  <option key={st.value} value={st.value}>
                    {st.label}
                  </option>
                ))}
              </select>
              <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400">
                <ChevronDown className="h-3.5 w-3.5" />
              </span>
            </div>
          </div>

          <div className="relative w-full sm:w-72">
            <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
              <Search className="h-4 w-4" />
            </span>
            <input
              type="text"
              placeholder="Tìm theo tên hạng phòng..."
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              className="h-9 w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>
        </div>
      </div>

      {/* Main Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 font-semibold">
            <tr>
              <th className="w-11 px-4 sm:px-5 py-3">
                <input
                  type="checkbox"
                  aria-label="Chọn tất cả phòng"
                  checked={rooms.length > 0 && selectedIds.length === rooms.length}
                  onChange={handleSelectAll}
                  className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500 dark:border-slate-700 dark:bg-slate-900 cursor-pointer"
                />
              </th>
              <th className="px-4 sm:px-5 py-3">Hạng phòng</th>
              <th className="px-4 sm:px-5 py-3">Cơ sở lưu trú</th>
              <th className="px-4 sm:px-5 py-3 text-right">Giá niêm yết</th>
              <th className="px-4 sm:px-5 py-3">Giường & Diện tích</th>
              <th className="px-4 sm:px-5 py-3">Sức chứa</th>
              <th className="px-4 sm:px-5 py-3 text-right">Khả dụng</th>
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
                        <div className="h-4 w-36 rounded ops-skeleton" />
                        <div className="h-3 w-28 rounded ops-skeleton" />
                      </div>
                    </div>
                  </td>
                  {Array.from({ length: 7 }).map((__, colIdx) => (
                    <td key={colIdx} className="px-4 sm:px-5 py-4">
                      <div className="h-4 w-20 rounded ops-skeleton" />
                    </td>
                  ))}
                </tr>
              ))
            ) : rooms.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-5 py-12 text-center">
                  <div className="mx-auto flex flex-col items-center justify-center max-w-sm">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400 mb-2.5">
                      <BedDouble className="h-5 w-5" />
                    </div>
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Chưa có hạng phòng nào
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-3">
                      Chọn cơ sở lưu trú khác hoặc tạo hạng phòng mới.
                    </p>
                    {canCreateAny && (
                      <Button size="sm" onClick={onOpenCreate} leftIcon={<Plus className="h-3.5 w-3.5" />}>
                        Thêm phòng mới
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              rooms.map((room) => {
                const hotel = hotels.find((h) => String(h.id) === String(room.hotelId));
                const isSelected = selectedIds.includes(room.id);
                const canManageThisRoom = canManageHotel ? canManageHotel(room.hotelId) : true;

                return (
                  <tr
                    key={room.id}
                    className={`transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40 ${
                      isSelected ? 'bg-brand-50/40 dark:bg-brand-950/20' : ''
                    }`}
                  >
                    <td className="w-11 px-4 sm:px-5 py-3.5">
                      <input
                        type="checkbox"
                        aria-label={`Chọn ${room.name}`}
                        checked={isSelected}
                        onChange={() => handleSelectOne(room.id)}
                        className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500 dark:border-slate-700 dark:bg-slate-900 cursor-pointer"
                      />
                    </td>

                    <td className="px-4 sm:px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          className="h-11 w-11 shrink-0 rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 cursor-pointer group"
                          onClick={() => onOpenGallery(room)}
                          title="Album ảnh phòng"
                        >
                          <img
                            src={getFullImageUrl(room.coverImageUrl)}
                            alt={room.name}
                            className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-200"
                            onError={(e) => {
                              (e.target as HTMLImageElement).src =
                                'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=150&q=80';
                            }}
                          />
                        </button>
                        <div>
                          <button
                            type="button"
                            onClick={() => onOpenDetail(room)}
                            className="font-semibold text-slate-900 dark:text-slate-100 hover:text-brand-600 dark:hover:text-brand-300 transition-colors text-left truncate block max-w-xs text-xs cursor-pointer"
                          >
                            {room.name}
                          </button>
                          <p className="text-[11px] text-slate-400 font-mono mt-0.5 truncate max-w-xs">
                            /{room.slug}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 sm:px-5 py-3.5">
                      <div className="flex items-center gap-1.5 text-slate-800 dark:text-slate-200 font-medium">
                        <Building2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        <span className="truncate max-w-44">
                          {hotel?.name || `Khách sạn #${room.hotelId}`}
                        </span>
                      </div>
                    </td>

                    <td className="px-4 sm:px-5 py-3.5 text-right whitespace-nowrap tabular-nums">
                      <span className="text-xs font-mono font-bold text-brand-700 dark:text-brand-300">
                        {formatCurrency(room.pricePerNight)}
                      </span>
                      <span className="text-[11px] text-slate-400 block">/ đêm</span>
                    </td>

                    <td className="px-4 sm:px-5 py-3.5 tabular-nums">
                      <div className="space-y-0.5">
                        <p className="font-semibold text-slate-800 dark:text-slate-200">
                          {room.bedCount} × {room.bedType}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {room.roomSize ? `${room.roomSize} m²` : '—'}
                        </p>
                      </div>
                    </td>

                    <td className="px-4 sm:px-5 py-3.5 tabular-nums">
                      <div className="flex items-center gap-1 text-xs text-slate-700 dark:text-slate-300">
                        <Users className="h-3.5 w-3.5 text-slate-400" />
                        <span title={describeCapacity(room)}>
                          {maxGuestsOf(room)} người · {room.maxAdults} NL
                          {room.maxChildren > 0 && ` · ${room.maxChildren} TE`}
                        </span>
                      </div>
                    </td>

                    <td className="px-4 sm:px-5 py-3.5 text-right whitespace-nowrap font-mono tabular-nums">
                      <span className="font-bold text-slate-900 dark:text-slate-100">
                        {room.availableRooms}
                      </span>
                      <span className="text-slate-400"> / {room.totalRooms}</span>
                    </td>

                    <td className="px-4 sm:px-5 py-3.5 whitespace-nowrap">
                      <Badge variant={statusVariantMap[room.status] || 'neutral'} dot>
                        {statusLabelMap[room.status] || room.status}
                      </Badge>
                    </td>

                    <td className="px-4 sm:px-5 py-3.5 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => onOpenDetail(room)}
                          title="Xem chi tiết"
                          aria-label={`Xem chi tiết ${room.name}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 transition-colors cursor-pointer"
                        >
                          <Eye className="h-4 w-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => onOpenGallery(room)}
                          title="Album ảnh phòng"
                          aria-label={`Album ảnh ${room.name}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-brand-50 hover:text-brand-700 dark:text-slate-400 dark:hover:bg-brand-950/50 dark:hover:text-brand-300 transition-colors cursor-pointer"
                        >
                          <ImageIcon className="h-4 w-4" />
                        </button>

                        {canManageThisRoom && (
                          <button
                            type="button"
                            onClick={() => onOpenEdit(room)}
                            title="Chỉnh sửa"
                            aria-label={`Chỉnh sửa ${room.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 transition-colors cursor-pointer"
                          >
                            <Edit className="h-4 w-4" />
                          </button>
                        )}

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
                              label: 'Xem chi tiết phòng',
                              icon: <Eye className="h-4 w-4" />,
                              onClick: () => onOpenDetail(room),
                            },
                            {
                              label: 'Album ảnh phòng',
                              icon: <ImageIcon className="h-4 w-4" />,
                              onClick: () => onOpenGallery(room),
                            },
                            ...(canManageThisRoom
                              ? [
                                  {
                                    label: 'Chỉnh sửa phòng & dịch vụ',
                                    icon: <Edit className="h-4 w-4" />,
                                    onClick: () => onOpenEdit(room),
                                  },
                                  {
                                    label:
                                      room.status === 'AVAILABLE'
                                        ? 'Khóa tạm thời hạng phòng'
                                        : 'Mở khóa hạng phòng',
                                    icon:
                                      room.status === 'AVAILABLE' ? (
                                        <Lock className="h-4 w-4 text-amber-500" />
                                      ) : (
                                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                                      ),
                                    onClick: () =>
                                      onToggleStatus(
                                        room,
                                        room.status === 'AVAILABLE' ? 'UNAVAILABLE' : 'AVAILABLE',
                                      ),
                                  },
                                  {
                                    label: 'Khóa & Xóa mềm hạng phòng',
                                    icon: <Trash2 className="h-4 w-4" />,
                                    variant: 'danger' as const,
                                    onClick: () => onDeleteRoom(room),
                                  },
                                ]
                              : []),
                          ]}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {!loading && rooms.length > 0 && (
        <Pagination meta={meta} onPageChange={onPageChange} />
      )}
    </div>
  );
}
