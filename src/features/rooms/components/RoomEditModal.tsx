'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { Button } from '@/components/ui/Button';
import { TimePicker } from '@/components/ui/TimePicker';
import { MultiImageUploadSection } from '@/components/ui/MultiImageUploadSection';
import { RoomServicesPicker } from './RoomServicesPicker';
import { BED_TYPES, ROOM_STATUS_OPTIONS } from '@/lib/constants';
import { roomsApi } from '@/services/api/rooms.api';
import { apiClient } from '@/services/api/client';
import {
  Room,
  RoomAssignedService,
  RoomImage,
  RoomPriceEditLock,
  RoomServiceTierAssignmentInput,
  RoomStatus,
  UpdateRoomInput,
} from '@/types/room';
import { Hotel } from '@/types/hotel';
import { BedDouble, DollarSign } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { findCapacityError, RoomCapacityFields } from './RoomCapacityFields';
import { maxGuestsOf } from '@/utils/room-capacity';

export interface RoomEditModalProps {
  room: Room | null;
  hotels: Hotel[];
  isOpen: boolean;
  onClose: () => void;
  /** Nhận cảnh báo các chương trình giảm giá cần xem lại mức giảm sau khi đổi giá phòng */
  onSuccess: (promotionWarnings: string[]) => void;
}

function extractApiErrorMessage(err: unknown, fallback: string): string {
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

export function RoomEditModal({
  room,
  hotels,
  isOpen,
  onClose,
  onSuccess,
}: RoomEditModalProps) {
  const { success, error } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [existingImages, setExistingImages] = useState<RoomImage[]>([]);
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [primaryNewIndex, setPrimaryNewIndex] = useState<number>(0);
  // null: chưa biết giá có bị khoá không nên chưa cho sửa
  const [priceLock, setPriceLock] = useState<RoomPriceEditLock | null>(null);
  const [serviceAssignments, setServiceAssignments] = useState<RoomServiceTierAssignmentInput[]>([]);
  const [policyValidation, setPolicyValidation] = useState<{
    isValid: boolean;
    includedCount: number;
    minRequired: 2 | 3;
    missingCount: number;
    paidAddonCount: number;
  }>({
    isValid: true,
    includedCount: 3,
    minRequired: 3,
    missingCount: 0,
    paidAddonCount: 0,
  });

  const mapAssignedServicesToInputs = useCallback(
    (list: RoomAssignedService[]): RoomServiceTierAssignmentInput[] => {
      return list
        .filter((s) => !s.isGlobalComplimentary && s.offerMode !== 'GLOBAL_INCLUDED')
        .map((s) => {
          const mode =
            s.offerMode ||
            (s.isComplimentary
              ? s.includedQuantity && s.includedQuantity > 0
                ? 'INCLUDED_QUOTA'
                : 'INCLUDED_ALL'
              : 'PAID_ADDON');
          return {
            serviceId: Number(s.serviceId ?? s.id),
            offerMode: mode,
            includedQuantity: mode === 'INCLUDED_QUOTA' ? Number(s.includedQuantity ?? 1) : null,
            quotaCycle:
              mode === 'INCLUDED_QUOTA'
                ? s.quotaCycle === 'PER_STAY'
                  ? 'PER_STAY'
                  : 'PER_NIGHT'
                : mode === 'INCLUDED_ALL'
                  ? 'UNLIMITED'
                  : null,
            allowExtraPurchase:
              mode === 'INCLUDED_QUOTA' ? Boolean(s.allowExtraPurchase) : mode === 'PAID_ADDON',
            customPrice:
              s.customPrice !== undefined && s.customPrice !== null ? Number(s.customPrice) : null,
            maxQuantityOverride: null,
          };
        });
    },
    [],
  );

  const [formData, setFormData] = useState<UpdateRoomInput>({
    hotelId: 1,
    name: '',
    slug: '',
    pricePerNight: 0,
    checkInTime: '14:00:00',
    checkOutTime: '12:00:00',
    maxAdults: 2,
    maxChildren: 1,
    maxGuests: 3,
    totalRooms: 1,
    availableRooms: 1,
    bedCount: 1,
    bedType: 'Giường Đôi',
    roomSize: 30,
    coverImageUrl: '',
    description: '',
    serviceTier: 'STANDARD',
    status: 'AVAILABLE' as RoomStatus,
  });

  const fetchImages = useCallback(async () => {
    if (!room) return;
    try {
      const res = await roomsApi.getImages(room.id);
      setExistingImages(res);
    } catch (err) {
      console.error('Failed to load room images:', err);
    }
  }, [room]);

  useEffect(() => {
    if (!room || !isOpen) return;
    let cancelled = false;

    Promise.resolve().then(() => {
      if (cancelled) return;
      setFormData({
        hotelId: Number(room.hotelId),
        name: room.name,
        slug: room.slug,
        pricePerNight: Number(room.pricePerNight),
        checkInTime: room.checkInTime,
        checkOutTime: room.checkOutTime,
        maxAdults: room.maxAdults,
        maxChildren: room.maxChildren,
        maxGuests: maxGuestsOf(room),
        totalRooms: room.totalRooms,
        availableRooms: room.availableRooms,
        bedCount: room.bedCount,
        bedType: room.bedType,
        roomSize: room.roomSize,
        coverImageUrl: room.coverImageUrl || '',
        description: room.description || '',
        serviceTier: room.serviceTier || 'STANDARD',
        status: room.status,
      });
      setNewFiles([]);
      setPrimaryNewIndex(0);
      fetchImages();

      setPriceLock(null);
      roomsApi
        .getPriceEditLock(room.id)
        .then((lock) => {
          if (!cancelled) setPriceLock(lock);
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          setPriceLock({
            locked: true,
            message: extractApiErrorMessage(
              err,
              'Chưa kiểm tra được điều kiện sửa giá. Vui lòng đóng và mở lại cửa sổ này.',
            ),
          });
        });

      // Luôn tải cấu hình mới nhất từ API /rooms/:id/services để đảm bảo đủ offerMode, định mức và giá riêng
      apiClient
        .get<RoomAssignedService[]>(`/rooms/${room.id}/services`)
        .then((res) => {
          if (!cancelled && Array.isArray(res.data)) {
            setServiceAssignments(mapAssignedServicesToInputs(res.data));
          }
        })
        .catch((err) => {
          console.error('Failed to load room services:', err);
          if (!cancelled && room.services && room.services.length > 0) {
            setServiceAssignments(mapAssignedServicesToInputs(room.services));
          }
        });
    });

    return () => {
      cancelled = true;
    };
  }, [room, isOpen, fetchImages, mapAssignedServicesToInputs]);

  const handleDeleteExisting = async (imageId: string) => {
    if (!room) return;
    try {
      await roomsApi.deleteImage(room.id, imageId);
      success('Đã xóa ảnh', 'Đã gỡ ảnh khỏi album phòng thành công.');
      await fetchImages();
    } catch (err: unknown) {
      error('Lỗi xóa ảnh', err instanceof Error ? err.message : 'Không thể xóa ảnh.');
    }
  };

  const handleSetPrimaryExisting = async (imageId: string) => {
    if (!room) return;
    try {
      await roomsApi.setPrimaryImage(room.id, imageId);
      success('Đã đổi ảnh chính', 'Ảnh được chọn đã được đặt làm ảnh đại diện cho phòng.');
      await fetchImages();
    } catch (err: unknown) {
      error('Lỗi đổi ảnh chính', err instanceof Error ? err.message : 'Không thể đổi ảnh đại diện.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!room) return;

    if (!policyValidation.isValid) {
      error(
        'Chưa đủ quyền lợi đã bao gồm tối thiểu',
        `Hạng phòng hiện mới có ${policyValidation.includedCount}/${policyValidation.minRequired} dịch vụ đã bao gồm (còn thiếu ${policyValidation.missingCount} quyền lợi).`,
      );
      return;
    }

    const capacityError = findCapacityError(formData);
    if (capacityError) {
      error('Sức chứa chưa đúng', capacityError);
      return;
    }

    try {
      setIsSubmitting(true);

      // Upload new files in batch if any
      if (newFiles.length > 0) {
        try {
          const uploaded = await roomsApi.uploadImages(room.id, newFiles);
          if (uploaded && uploaded.length > 0 && existingImages.length === 0) {
            const primaryId = uploaded[primaryNewIndex]?.id || uploaded[0].id;
            await roomsApi.setPrimaryImage(room.id, primaryId);
          }
        } catch (uploadErr: unknown) {
          console.error('Failed to upload new room images:', uploadErr);
        }
      }

      const isPriceChanged = Number(formData.pricePerNight) !== Number(room.pricePerNight);
      const updated = await roomsApi.update(room.id, {
        ...formData,
        hotelId: Number(formData.hotelId),
        pricePerNight: isPriceChanged ? Number(formData.pricePerNight) : undefined,
        maxAdults: Number(formData.maxAdults),
        maxChildren: Number(formData.maxChildren),
        maxGuests: Number(formData.maxGuests),
        totalRooms: Number(formData.totalRooms),
        availableRooms: Number(formData.availableRooms),
        bedCount: Number(formData.bedCount),
        roomSize: formData.roomSize ? Number(formData.roomSize) : null,
        serviceAssignments,
      });

      success('Thành công', `Đã cập nhật phòng "${formData.name}" thành công!`);
      onSuccess(updated.promotionWarnings ?? []);
      onClose();
    } catch (err: unknown) {
      error('Không thể cập nhật phòng', extractApiErrorMessage(err, 'Không thể cập nhật phòng.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!room) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Chỉnh Sửa Phòng: ${room.name}`}
      subtitle={`Cập nhật giá, sức chứa và quản lý album ảnh`}
      maxWidth="3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Hàng 1: Khách sạn, Phân hạng dịch vụ & Trạng thái */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Select
            label="Thuộc Khách sạn"
            value={formData.hotelId}
            disabled={true}
            options={hotels.map((h) => ({ value: h.id, label: `${h.name} (#${h.id})` }))}
          />
          <Select
            label="Phân hạng dịch vụ"
            value={formData.serviceTier || 'STANDARD'}
            onChange={(e) =>
              setFormData((prev) => ({
                ...prev,
                serviceTier: e.target.value as 'ECONOMY' | 'STANDARD' | 'VIP',
              }))
            }
            options={[
              { value: 'ECONOMY', label: 'ECONOMY (Phổ thông)' },
              { value: 'STANDARD', label: 'STANDARD (Tiêu chuẩn)' },
              { value: 'VIP', label: 'VIP (Cao cấp / Thượng hạng)' },
            ]}
          />
          <Select
            label="Trạng thái"
            value={formData.status}
            onChange={(e) =>
              setFormData((prev) => ({ ...prev, status: e.target.value as RoomStatus }))
            }
            options={ROOM_STATUS_OPTIONS.map((st) => ({
              value: st.value,
              label: st.label,
            }))}
          />
        </div>

        {/* Hàng 2: Tên & Slug */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Tên phòng *"
            value={formData.name || ''}
            onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
            required
            leftIcon={<BedDouble className="h-4 w-4" />}
          />
          <Input
            label="Slug"
            value={formData.slug || ''}
            onChange={(e) => setFormData((prev) => ({ ...prev, slug: e.target.value }))}
          />
        </div>

        {/* Hàng 3: Giá & Diện tích */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Giá mỗi đêm (VNĐ) *"
            type="number"
            min={0}
            step="any"
            value={formData.pricePerNight || 0}
            onChange={(e) =>
              setFormData((prev) => ({ ...prev, pricePerNight: Number(e.target.value) }))
            }
            required
            disabled={priceLock?.locked !== false}
            helperText={
              priceLock === null
                ? 'Đang kiểm tra điều kiện sửa giá…'
                : priceLock.message || 'Giá mới chỉ áp dụng cho đơn đặt sau này. Đơn đã đặt giữ nguyên giá cũ.'
            }
            leftIcon={<DollarSign className="h-4 w-4" />}
          />
          <Input
            label="Diện tích (m²)"
            type="number"
            min={1}
            value={formData.roomSize || ''}
            onChange={(e) =>
              setFormData((prev) => ({ ...prev, roomSize: Number(e.target.value) }))
            }
          />
        </div>

        {/* Hàng 4: Giường & Loại giường */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Số giường (Tối đa 2) *"
            type="number"
            min={1}
            max={2}
            value={formData.bedCount || 1}
            onChange={(e) =>
              setFormData((prev) => ({ ...prev, bedCount: Number(e.target.value) }))
            }
            required
          />
          <Select
            label="Loại giường"
            value={formData.bedType || 'Giường Đôi'}
            onChange={(e) => setFormData((prev) => ({ ...prev, bedType: e.target.value }))}
            options={BED_TYPES.map((b) => ({ value: b, label: b }))}
          />
        </div>

        {/* Hàng 5: Sức chứa */}
        <RoomCapacityFields
          value={formData}
          onChange={(capacity) => setFormData((prev) => ({ ...prev, ...capacity }))}
        />

        {/* Hàng 6: Tổng số phòng & Còn trống */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Tổng số phòng"
            type="number"
            min={1}
            value={formData.totalRooms || 1}
            onChange={(e) =>
              setFormData((prev) => ({ ...prev, totalRooms: Number(e.target.value) }))
            }
          />
          <Input
            label="Số phòng còn trống"
            type="number"
            min={0}
            value={formData.availableRooms || 0}
            onChange={(e) =>
              setFormData((prev) => ({ ...prev, availableRooms: Number(e.target.value) }))
            }
          />
        </div>

        {/* Hàng 7: Giờ nhận trả với TimePicker */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <TimePicker
            label="Giờ nhận phòng"
            value={formData.checkInTime || '14:00:00'}
            onChange={(val) => setFormData((prev) => ({ ...prev, checkInTime: val }))}
          />
          <TimePicker
            label="Giờ trả phòng"
            value={formData.checkOutTime || '12:00:00'}
            onChange={(val) => setFormData((prev) => ({ ...prev, checkOutTime: val }))}
          />
        </div>

        {/* Hàng 8: Quản lý Album & Tải nhiều ảnh cùng lúc */}
        <MultiImageUploadSection
          label="Album Ảnh Phòng (Tải thêm nhiều ảnh cùng lúc)"
          maxImages={5}
          existingImages={existingImages}
          onDeleteExisting={handleDeleteExisting}
          onSetPrimaryExisting={handleSetPrimaryExisting}
          newFiles={newFiles}
          onNewFilesChange={setNewFiles}
          primaryNewIndex={primaryNewIndex}
          onSetPrimaryNewIndex={setPrimaryNewIndex}
          helperText="Tải tối đa 5 ảnh. Bấm vào biểu tượng ngôi sao để chọn ảnh làm đại diện chính."
        />

        {/* Hàng 9: Quyền lợi theo hạng phòng & Dịch vụ bán thêm */}
        <RoomServicesPicker
          assignments={serviceAssignments}
          onChangeAssignments={setServiceAssignments}
          hotelId={formData.hotelId}
          onValidityChange={setPolicyValidation}
          helperNotice="Thay đổi quyền lợi hoặc dịch vụ bán thêm chỉ áp dụng cho các đơn đặt mới về sau; toàn bộ hóa đơn đã thanh toán trước đó giữ nguyên dữ liệu lịch sử."
        />

        {/* Hàng 10: Mô tả */}
        <Textarea
          label="Mô tả tiện nghi phòng"
          rows={3}
          value={formData.description || ''}
          onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
        />

        {/* Buttons */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100 dark:border-gray-800">
          <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
            Hủy bỏ
          </Button>
          <Button type="submit" isLoading={isSubmitting}>
            Lưu Thay Đổi
          </Button>
        </div>
      </form>
    </Modal>
  );
}
