'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { ImageUploadZone } from '@/components/ui/ImageUploadZone';
import { Hotel, HotelImage } from '@/types/hotel';
import { hotelsApi } from '@/services/api/hotels.api';
import { getFullImageUrl } from '@/lib/utils';
import { Star, Trash2, CheckCircle2, Image as ImageIcon, AlertCircle } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';

export interface HotelGalleryModalProps {
  hotel: Hotel | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function HotelGalleryModal({
  hotel,
  isOpen,
  onClose,
  onSuccess,
}: HotelGalleryModalProps) {
  const { success, error } = useToast();
  const [images, setImages] = useState<HotelImage[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);

  const fetchImages = useCallback(async () => {
    if (!hotel) return;
    try {
      setLoading(true);
      const res = await hotelsApi.getImages(hotel.id);
      setImages(res);
    } catch (err: unknown) {
      error('Lỗi tải album ảnh', err instanceof Error ? err.message : 'Không thể tải danh sách ảnh.');
    } finally {
      setLoading(false);
    }
  }, [hotel, error]);

  useEffect(() => {
    if (isOpen && hotel) {
      void Promise.resolve().then(fetchImages);
    }
  }, [isOpen, hotel, fetchImages]);

  const handleUpload = async (files: File[]) => {
    if (!hotel) return;
    try {
      setUploading(true);
      await hotelsApi.uploadImages(hotel.id, files);
      success('Tải ảnh thành công', `Đã thêm ${files.length} ảnh vào album khách sạn.`);
      await fetchImages();
      onSuccess();
    } catch (err: unknown) {
      error('Lỗi tải ảnh lên', err instanceof Error ? err.message : 'Không thể tải ảnh lên.');
    } finally {
      setUploading(false);
    }
  };

  const handleSetPrimary = async (imageId: string) => {
    if (!hotel) return;
    try {
      await hotelsApi.setPrimaryImage(hotel.id, imageId);
      success('Đã đổi ảnh đại diện', 'Ảnh được chọn đã được đặt làm ảnh đại diện chính.');
      await fetchImages();
      onSuccess();
    } catch (err: unknown) {
      error('Lỗi đổi ảnh chính', err instanceof Error ? err.message : 'Không thể đổi ảnh đại diện.');
    }
  };

  const handleDelete = async (imageId: string) => {
    if (!hotel) return;
    try {
      await hotelsApi.deleteImage(hotel.id, imageId);
      success('Đã xóa ảnh', 'Ảnh đã được gỡ khỏi album thành công.');
      await fetchImages();
      onSuccess();
    } catch (err: unknown) {
      error('Lỗi xóa ảnh', err instanceof Error ? err.message : 'Không thể xóa ảnh.');
    }
  };

  if (!hotel) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Album Ảnh: ${hotel.name}`}
      subtitle={`Quản lý tối đa 6 ảnh cho cơ sở lưu trú. Hiện có ${images.length}/6 ảnh.`}
      maxWidth="4xl"
    >
      <div className="space-y-5">
        {images.length < 6 ? (
          <div className="rounded-xl bg-slate-50/80 p-4 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
            <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-3 flex items-center gap-2">
              <ImageIcon className="h-4 w-4 text-brand-600 dark:text-brand-400" />
              <span>Tải thêm ảnh lên album (Tối đa 6 ảnh)</span>
            </h4>
            <ImageUploadZone
              maxFiles={6}
              currentCount={images.length}
              onFilesSelected={handleUpload}
              isUploading={uploading}
            />
          </div>
        ) : (
          <div className="flex items-center gap-2 rounded-xl bg-amber-50 p-3.5 text-xs font-medium text-amber-800 dark:bg-amber-950/30 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60">
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              Khách sạn này đã đạt giới hạn tối đa 6 ảnh trong album. Hãy gỡ bớt ảnh cũ nếu cần cập nhật ảnh
              mới.
            </span>
          </div>
        )}

        <div>
          <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-3 flex items-center justify-between tabular-nums">
            <span>Danh sách ảnh hiện tại ({images.length})</span>
          </h4>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div key={idx} className="aspect-video w-full rounded-xl ops-skeleton" />
              ))}
            </div>
          ) : images.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 py-10 text-center dark:border-slate-700">
              <ImageIcon className="h-9 w-9 text-slate-400 mb-2" />
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                Chưa có ảnh nào trong album khách sạn
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Kéo thả hoặc chọn tệp ở khung bên trên để thêm hình ảnh.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {images.map((img) => {
                const isPrimary = Number(img.isPrimary) === 1;
                return (
                  <div
                    key={img.id}
                    className={`group relative rounded-xl overflow-hidden border bg-white dark:bg-slate-900 shadow-2xs transition-all ${
                      isPrimary
                        ? 'border-brand-600 ring-2 ring-brand-500/20'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="aspect-video w-full overflow-hidden bg-slate-100 dark:bg-slate-800 relative">
                      <img
                        src={getFullImageUrl(img.imageUrl)}
                        alt={img.caption || hotel.name}
                        className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src =
                            'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=600&q=80';
                        }}
                      />

                      <button
                        type="button"
                        onClick={() => handleDelete(img.id)}
                        aria-label="Xóa ảnh khỏi album"
                        className="absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900/75 text-white hover:bg-rose-600 transition-colors cursor-pointer"
                        title="Xóa ảnh này khỏi album"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="p-3 bg-white dark:bg-slate-900 flex items-center justify-between border-t border-slate-100 dark:border-slate-800">
                      {isPrimary ? (
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-brand-700 dark:text-brand-300">
                          <CheckCircle2 className="h-4 w-4" />
                          <span>Ảnh đại diện chính</span>
                        </div>
                      ) : (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          leftIcon={<Star className="h-3.5 w-3.5 text-amber-500" />}
                          onClick={() => handleSetPrimary(img.id)}
                        >
                          Đặt làm ảnh chính
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex justify-end pt-3 border-t border-slate-100 dark:border-slate-800">
          <Button variant="outline" size="sm" onClick={onClose}>
            Đóng cửa sổ
          </Button>
        </div>
      </div>
    </Modal>
  );
}
