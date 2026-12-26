'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { DiscountReviewNotice } from '@/components/promotions/DiscountReviewNotice';
import { Breadcrumb } from '@/components/dashboard/Breadcrumb';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { RoomTable } from '@/features/rooms/components/RoomTable';
import { RoomCreateModal } from '@/features/rooms/components/RoomCreateModal';
import { RoomEditModal } from '@/features/rooms/components/RoomEditModal';
import { RoomDetailModal } from '@/features/rooms/components/RoomDetailModal';
import { RoomGalleryModal } from '@/features/rooms/components/RoomGalleryModal';
import { EarlyCheckInFeePolicyModal } from '@/components/booking/EarlyCheckInFeePolicyModal';
import { useRooms } from '@/features/rooms/hooks/useRooms';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { hotelStaffApi } from '@/services/api/hotel-staff.api';
import { Room, RoomStatus } from '@/types/room';
import { roomsApi } from '@/services/api/rooms.api';
import { Coins, Plus, RefreshCw } from 'lucide-react';

interface StaffAssignmentItem {
  staffUserId?: string | number;
  hotelId?: string | number;
  staffRole?: string;
  status?: string;
}

function extractApiErrMsg(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null) {
    const maybe = err as {
      response?: { data?: { message?: string | string[] } };
      message?: string;
    };
    const msg = maybe.response?.data?.message;
    if (Array.isArray(msg) && msg.length > 0) return msg.join(', ');
    if (typeof msg === 'string' && msg.trim()) return msg;
    if (typeof maybe.message === 'string' && maybe.message.trim()) return maybe.message;
  }
  return fallback;
}

export default function RoomsPage() {
  const { user, isAdmin } = useAuth();
  const [managedHotelIds, setManagedHotelIds] = useState<string[]>([]);
  const [promotionWarnings, setPromotionWarnings] = useState<string[]>([]);

  const {
    rooms,
    hotels,
    loading,
    meta,
    selectedHotelId,
    setSelectedHotelId,
    search,
    setSearch,
    status,
    setStatus,
    setCurrentPage,
    refresh,
    showSuccessToast,
    showErrorToast,
  } = useRooms();

  useEffect(() => {
    if (isAdmin || !user?.id) return;
    let active = true;
    Promise.resolve().then(async () => {
      try {
        const res = await hotelStaffApi.getAll();
        if (!active || !Array.isArray(res.data)) return;
        const ids = (res.data as StaffAssignmentItem[])
          .filter((s) => {
            const roleUpper = String(s.staffRole || '').toUpperCase();
            return (
              String(s.staffUserId) === String(user.id) &&
              s.status === 'ACTIVE' &&
              (roleUpper === 'MANAGER' || roleUpper === 'QUAN_LY')
            );
          })
          .map((s) => String(s.hotelId));
        setManagedHotelIds(ids);
      } catch {
        if (active) setManagedHotelIds([]);
      }
    });
    return () => {
      active = false;
    };
  }, [isAdmin, user?.id]);

  const canManageHotel = useCallback(
    (hotelId: string | number) => {
      if (isAdmin) return true;
      return managedHotelIds.includes(String(hotelId));
    },
    [isAdmin, managedHotelIds],
  );

  const manageableHotels = useMemo(
    () => (isAdmin ? hotels : hotels.filter((h) => managedHotelIds.includes(String(h.id)))),
    [isAdmin, hotels, managedHotelIds],
  );

  const canCreateAny = isAdmin || managedHotelIds.length > 0;

  // Modals state
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [galleryModalOpen, setGalleryModalOpen] = useState(false);
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Room | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [earlyFeePolicyOpen, setEarlyFeePolicyOpen] = useState(false);
  const activePolicyHotelId = String(
    selectedHotelId || manageableHotels[0]?.id || hotels[0]?.id || '',
  );
  const activePolicyHotelName =
    hotels.find((h) => String(h.id) === activePolicyHotelId)?.name || undefined;

  const handleOpenDetail = (room: Room) => {
    setSelectedRoom(room);
    setDetailModalOpen(true);
  };

  const handleOpenEdit = (room: Room) => {
    setSelectedRoom(room);
    setEditModalOpen(true);
  };

  const handleOpenGallery = (room: Room) => {
    setSelectedRoom(room);
    setGalleryModalOpen(true);
  };

  const handleConfirmDeleteRoom = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      const res = await roomsApi.remove(deleteTarget.id);
      showSuccessToast(
        'Đã khóa & xóa mềm hạng phòng',
        res?.message ||
          `Phòng "${deleteTarget.name}" đã được khóa và xóa mềm an toàn (giữ nguyên hóa đơn lịch sử).`,
      );
      setDeleteTarget(null);
      refresh();
    } catch (err: unknown) {
      const msg = extractApiErrMsg(err, 'Không thể khóa / xóa mềm hạng phòng.');
      showErrorToast('Chặn xóa hạng phòng', msg);
    } finally {
      setDeleting(false);
    }
  };

  const handleToggleStatus = async (room: Room, nextStatus: RoomStatus) => {
    try {
      await roomsApi.update(room.id, { status: nextStatus });
      showSuccessToast(
        nextStatus === 'AVAILABLE' ? 'Đã mở khóa hạng phòng' : 'Đã khóa tạm thời hạng phòng',
        nextStatus === 'AVAILABLE'
          ? `Phòng "${room.name}" đã mở nhận đặt phòng trở lại.`
          : `Phòng "${room.name}" đã chuyển sang trạng thái khóa tạm thời (giữ nguyên toàn bộ hóa đơn cũ).`,
      );
      refresh();
    } catch (err: unknown) {
      const msg = extractApiErrMsg(err, 'Không thể cập nhật trạng thái phòng.');
      showErrorToast('Chặn khóa hạng phòng', msg);
    }
  };

  return (
    <div className="space-y-5">
      <Breadcrumb
        pageTitle="Quản Lý Hạng Phòng Khách Sạn"
        description="Thiết lập giá niêm yết theo đêm, sức chứa tối đa, quỹ phòng khả dụng và dịch vụ đính kèm"
        items={[{ label: 'Danh mục lưu trú' }, { label: 'Hạng phòng' }]}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              leftIcon={<RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />}
              onClick={refresh}
            >
              Làm mới
            </Button>
            {activePolicyHotelId && (
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Coins className="h-3.5 w-3.5 text-amber-600" />}
                onClick={() => setEarlyFeePolicyOpen(true)}
              >
                Quy định phí Check-in sớm
              </Button>
            )}
            {canCreateAny && (
              <Button
                variant="primary"
                size="sm"
                leftIcon={<Plus className="h-3.5 w-3.5" />}
                onClick={() => setCreateModalOpen(true)}
              >
                Thêm phòng mới
              </Button>
            )}
          </div>
        }
      />

      <DiscountReviewNotice
        warnings={promotionWarnings}
        action={
          <div className="flex gap-4 pt-1 font-semibold">
            <Link href="/promotions" className="underline">
              Đi tới chương trình giảm giá
            </Link>
            <button
              type="button"
              onClick={() => setPromotionWarnings([])}
              className="underline cursor-pointer"
            >
              Đóng
            </button>
          </div>
        }
      />

      <RoomTable
        rooms={rooms}
        hotels={hotels}
        loading={loading}
        meta={meta}
        selectedHotelId={selectedHotelId}
        onHotelChange={setSelectedHotelId}
        search={search}
        onSearchChange={setSearch}
        status={status}
        onStatusChange={setStatus}
        onPageChange={setCurrentPage}
        onOpenCreate={() => setCreateModalOpen(true)}
        onOpenEdit={handleOpenEdit}
        onOpenDetail={handleOpenDetail}
        onOpenGallery={handleOpenGallery}
        onDeleteRoom={(room) => setDeleteTarget(room)}
        onToggleStatus={handleToggleStatus}
        canManageHotel={canManageHotel}
        canCreateAny={canCreateAny}
      />

      <RoomCreateModal
        hotels={manageableHotels}
        defaultHotelId={selectedHotelId}
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onSuccess={refresh}
      />

      <RoomEditModal
        room={selectedRoom}
        hotels={manageableHotels.length > 0 ? manageableHotels : hotels}
        isOpen={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        onSuccess={(warnings) => {
          setPromotionWarnings(warnings);
          refresh();
        }}
      />

      <RoomDetailModal
        room={selectedRoom}
        hotels={hotels}
        isOpen={detailModalOpen}
        onClose={() => setDetailModalOpen(false)}
        onEdit={() => setEditModalOpen(true)}
        onOpenGallery={() => setGalleryModalOpen(true)}
      />

      <RoomGalleryModal
        room={selectedRoom}
        isOpen={galleryModalOpen}
        onClose={() => setGalleryModalOpen(false)}
        onSuccess={refresh}
      />

      {activePolicyHotelId && (
        <EarlyCheckInFeePolicyModal
          isOpen={earlyFeePolicyOpen}
          onClose={() => setEarlyFeePolicyOpen(false)}
          hotelId={activePolicyHotelId}
          hotelName={activePolicyHotelName}
          onSaved={(msg) => showSuccessToast('Đã cập nhật quy định phí Check-in sớm', msg)}
        />
      )}

      <Modal
        isOpen={!!deleteTarget}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Xác Nhận Khóa & Xóa Mềm Hạng Phòng"
        maxWidth="sm"
      >
        <div className="space-y-4 text-xs">
          <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
            Bạn có chắc chắn muốn ngừng cung cấp hạng phòng{' '}
            <strong className="text-slate-900 dark:text-slate-100">{deleteTarget?.name}</strong>? Hệ thống{' '}
            <strong>không xóa cứng</strong> dữ liệu mà sẽ chuyển sang trạng thái khóa & xóa mềm nhằm giữ
            nguyên toàn bộ thông tin trên các hóa đơn đã hoàn thành và chương trình giảm giá trong quá khứ.
          </p>
          <p className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 rounded-lg px-3 py-2">
            Lưu ý: Chỉ thực hiện được khi toàn bộ đơn đặt chứa hạng phòng này đã hoàn tất trả phòng
            (check-out) và không còn sự kiện giảm giá nào đang diễn ra.
          </p>
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button
              variant="outline"
              size="sm"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
            >
              Hủy
            </Button>
            <Button
              variant="danger"
              size="sm"
              isLoading={deleting}
              onClick={handleConfirmDeleteRoom}
            >
              Xác nhận khóa & xóa mềm
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
