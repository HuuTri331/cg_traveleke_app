'use client';

import React, { useState } from 'react';
import { Breadcrumb } from '@/components/dashboard/Breadcrumb';
import { Button } from '@/components/ui/Button';
import { HotelTable } from '@/features/hotels/components/HotelTable';
import { HotelCreateModal } from '@/features/hotels/components/HotelCreateModal';
import { HotelEditModal } from '@/features/hotels/components/HotelEditModal';
import { HotelGalleryModal } from '@/features/hotels/components/HotelGalleryModal';
import { HotelDetailModal } from '@/features/hotels/components/HotelDetailModal';
import { RoomDetailModal } from '@/features/rooms/components/RoomDetailModal';
import { RoomCreateModal } from '@/features/rooms/components/RoomCreateModal';
import { useHotels } from '@/features/hotels/hooks/useHotels';
import { Hotel, HotelStatus } from '@/types/hotel';
import { Room } from '@/types/room';
import { hotelsApi } from '@/services/api/hotels.api';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { Plus, RefreshCw } from 'lucide-react';

export default function HotelsPage() {
  const { isAdmin, canManageHotelId } = useAuth();
  const {
    hotels,
    loading,
    meta,
    search,
    setSearch,
    status,
    setStatus,
    locationId,
    setLocationId,
    hotelTypeId,
    setHotelTypeId,
    setCurrentPage,
    refresh,
    showSuccessToast,
    showErrorToast,
  } = useHotels();

  // Modals state
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [galleryModalOpen, setGalleryModalOpen] = useState(false);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [selectedHotel, setSelectedHotel] = useState<Hotel | null>(null);

  // Room view inside hotel
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [roomDetailOpen, setRoomDetailOpen] = useState(false);
  const [roomCreateOpen, setRoomCreateOpen] = useState(false);
  const [roomCreateHotelId, setRoomCreateHotelId] = useState<number | ''>('');

  const handleOpenEdit = (hotel: Hotel) => {
    setSelectedHotel(hotel);
    setEditModalOpen(true);
  };

  const handleOpenGallery = (hotel: Hotel) => {
    setSelectedHotel(hotel);
    setGalleryModalOpen(true);
  };

  const handleOpenDetail = (hotel: Hotel) => {
    setSelectedHotel(hotel);
    setDetailModalOpen(true);
  };

  const handleViewRoomDetail = (room: Room) => {
    setSelectedRoom(room);
    setRoomDetailOpen(true);
  };

  const handleAddRoomForHotel = (hotelId: string) => {
    setRoomCreateHotelId(Number(hotelId));
    setRoomCreateOpen(true);
  };

  const handleToggleStatus = async (hotel: Hotel, nextStatus: HotelStatus) => {
    try {
      await hotelsApi.update(hotel.id, { status: nextStatus });
      showSuccessToast(
        'Đã cập nhật trạng thái',
        `Cơ sở "${hotel.name}" đã được chuyển sang trạng thái ${nextStatus}.`
      );
      refresh();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Không thể cập nhật trạng thái khách sạn.';
      showErrorToast('Lỗi cập nhật trạng thái', msg);
    }
  };

  return (
    <div className="space-y-5">
      <Breadcrumb
        pageTitle="Quản Lý Khách Sạn"
        description="Quản lý danh mục cơ sở lưu trú, tiêu chuẩn sao, khung giờ nhận trả phòng và thư viện hình ảnh"
        items={[{ label: 'Danh mục lưu trú' }, { label: 'Khách sạn' }]}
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
            {isAdmin && (
              <Button
                variant="primary"
                size="sm"
                leftIcon={<Plus className="h-3.5 w-3.5" />}
                onClick={() => setCreateModalOpen(true)}
              >
                Thêm khách sạn
              </Button>
            )}
          </div>
        }
      />

      <HotelTable
        hotels={hotels}
        loading={loading}
        meta={meta}
        search={search}
        onSearchChange={setSearch}
        status={status}
        onStatusChange={setStatus}
        locationId={locationId}
        onLocationChange={setLocationId}
        hotelTypeId={hotelTypeId}
        onHotelTypeChange={setHotelTypeId}
        onPageChange={setCurrentPage}
        onOpenCreate={() => setCreateModalOpen(true)}
        onOpenEdit={handleOpenEdit}
        onOpenGallery={handleOpenGallery}
        onOpenDetail={handleOpenDetail}
        onToggleStatus={handleToggleStatus}
        canCreateHotel={isAdmin}
        canManageHotel={canManageHotelId}
      />

      <HotelCreateModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onSuccess={refresh}
      />

      <HotelEditModal
        hotel={selectedHotel}
        isOpen={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        onSuccess={refresh}
      />

      <HotelGalleryModal
        hotel={selectedHotel}
        isOpen={galleryModalOpen}
        onClose={() => setGalleryModalOpen(false)}
        onSuccess={refresh}
      />

      <HotelDetailModal
        hotel={selectedHotel}
        isOpen={detailModalOpen}
        onClose={() => setDetailModalOpen(false)}
        onEdit={() => selectedHotel && handleOpenEdit(selectedHotel)}
        onOpenGallery={() => selectedHotel && handleOpenGallery(selectedHotel)}
        onViewRoomDetail={handleViewRoomDetail}
        onAddRoomForHotel={handleAddRoomForHotel}
      />

      <RoomDetailModal
        room={selectedRoom}
        hotels={hotels}
        isOpen={roomDetailOpen}
        onClose={() => setRoomDetailOpen(false)}
        onEdit={() => {
          setRoomDetailOpen(false);
        }}
        onOpenGallery={() => {
          setRoomDetailOpen(false);
        }}
      />

      <RoomCreateModal
        hotels={hotels}
        defaultHotelId={roomCreateHotelId}
        isOpen={roomCreateOpen}
        onClose={() => setRoomCreateOpen(false)}
        onSuccess={refresh}
      />
    </div>
  );
}
