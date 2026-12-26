'use client';

import React, { useMemo, useState } from 'react';
import type {
  HotelPromotionCatalogRoom,
  PromotionCampaignItem,
} from '@/services/api/promotions.api';
import { DiscountReviewNotice } from './DiscountReviewNotice';
import {
  borderCls,
  FieldError,
  inputCls,
  labelCls,
  PromotionBasicsFields,
  PromotionFormFooter,
  PromotionFormProps,
  PromotionLockNotice,
  usePromotionForm,
} from './promotion-form-fields';
import {
  findLowestPricedRoom,
  formatVnd,
  maxFixedDiscountForRoomPrice,
  priceAfterDiscount,
  ROOM_RENTAL_MAX_PERCENT,
  RoomRentalDiscountType,
  validateRoomRentalDiscount,
} from './room-rental-promotion-rules';

interface RoomRentalPromotionFormProps extends PromotionFormProps {
  rooms: HotelPromotionCatalogRoom[];
}

function initialRoomIds(
  campaign: PromotionCampaignItem | null,
  rooms: HotelPromotionCatalogRoom[],
): string[] {
  if (!campaign) return [];
  const allIds = rooms.map((r) => String(r.id));
  if (campaign.targetScope === 'ALL_ROOMS' || campaign.packageConfig?.roomSelectionMode === 'ALL_ROOMS') {
    return allIds;
  }
  const targets = new Set((campaign.targetRoomIds || []).map(String));
  return allIds.filter((id) => targets.has(id));
}

export function RoomRentalPromotionForm({ rooms, ...formProps }: RoomRentalPromotionFormProps) {
  const { campaign, discountEditOnly = false, discountReviewWarning, onCancel } = formProps;
  const form = usePromotionForm(formProps);
  const { isLocked, showAllErrors } = form;

  const [selectedIds, setSelectedIds] = useState<string[]>(() => initialRoomIds(campaign, rooms));
  const [discountType, setDiscountType] = useState<RoomRentalDiscountType>(
    !campaign || campaign.discountType === 'PERCENT' ? 'PERCENT' : 'FIXED_AMOUNT',
  );
  const [discountText, setDiscountText] = useState(
    campaign ? String(Number(campaign.discountValue)) : '',
  );

  const sortedRooms = useMemo(
    () => [...rooms].sort((a, b) => Number(a.pricePerNight) - Number(b.pricePerNight)),
    [rooms],
  );
  const selectedRooms = sortedRooms.filter((r) => selectedIds.includes(String(r.id)));
  const lowestRoom = findLowestPricedRoom(selectedRooms);
  const discountValue = discountText ? Number(discountText) : NaN;

  const roomsError = selectedRooms.length === 0 ? 'Vui lòng chọn ít nhất 1 hạng phòng.' : null;
  const discountError = validateRoomRentalDiscount(discountType, discountValue, lowestRoom);

  const shownRoomsError = showAllErrors ? roomsError : null;
  const shownDiscountError = discountText || showAllErrors ? discountError : null;

  const toggleRoom = (roomId: string) =>
    setSelectedIds((prev) =>
      prev.includes(roomId) ? prev.filter((id) => id !== roomId) : [...prev, roomId],
    );

  const changeDiscountType = (next: RoomRentalDiscountType) => {
    if (next === discountType) return;
    setDiscountType(next);
    setDiscountText('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void form.submit(Boolean(roomsError || discountError), {
      promotionKind: 'ROOM_RENTAL',
      roomSelectionMode: 'SELECTED_ROOMS',
      targetRoomIds: selectedRooms.map((r) => String(r.id)),
      discountType,
      discountValue,
    });
  };

  const discountHint =
    discountType === 'PERCENT'
      ? `Tối đa ${ROOM_RENTAL_MAX_PERCENT}% giá thuê mỗi đêm.`
      : lowestRoom
        ? `Tối đa ${formatVnd(maxFixedDiscountForRoomPrice(Number(lowestRoom.pricePerNight)))}, bằng 3/4 giá ${lowestRoom.name} (thấp nhất trong các hạng đã chọn).`
        : 'Chọn hạng phòng trước để biết mức giảm tối đa.';

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <PromotionLockNotice reason={form.lockReason} />
      <DiscountReviewNotice
        warnings={discountReviewWarning ? [discountReviewWarning] : []}
        action={
          discountEditOnly ? (
            <p>Chương trình đã có đơn hàng sử dụng nên chỉ sửa được mức giảm.</p>
          ) : undefined
        }
      />

      <fieldset disabled={isLocked || form.saving} className="space-y-4">
        <fieldset disabled={discountEditOnly} className="space-y-4">
          <PromotionBasicsFields
            form={form}
            namePlaceholder="Ví dụ: Ưu đãi Giáng Sinh 2026"
            periodHint="Chỉ giảm cho những đêm khách ở từ ngày bắt đầu đến hết ngày kết thúc. Đêm ngoài khoảng này tính giá gốc."
          />

          <div>
            <span className={labelCls}>Đối tượng áp dụng</span>
            <div className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-800 dark:text-slate-200">
              Giá thuê phòng mỗi đêm
            </div>
          </div>

          <div role="group" aria-labelledby="promo-rooms-label" aria-describedby="promo-rooms-error">
            <div className="flex items-center justify-between mb-1">
              <span id="promo-rooms-label" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Hạng phòng áp dụng ({selectedRooms.length}/{rooms.length})
              </span>
              {!isLocked && !discountEditOnly && rooms.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setSelectedIds(
                      selectedRooms.length === rooms.length ? [] : rooms.map((r) => String(r.id)),
                    )
                  }
                  className="text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline cursor-pointer"
                >
                  {selectedRooms.length === rooms.length ? 'Bỏ chọn hết' : 'Chọn hết'}
                </button>
              )}
            </div>
            {rooms.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Khách sạn chưa có hạng phòng nào để áp dụng.
              </p>
            ) : (
              <div
                className={`rounded-lg border divide-y divide-slate-100 dark:divide-slate-800 max-h-56 overflow-y-auto ${borderCls(Boolean(shownRoomsError))}`}
              >
                {sortedRooms.map((room) => {
                  const id = String(room.id);
                  const checked = selectedIds.includes(id);
                  const price = Number(room.pricePerNight);
                  const showNewPrice = checked && !discountError;
                  return (
                    <label
                      key={id}
                      className="flex items-center gap-3 px-3 py-2.5 text-sm cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleRoom(id)}
                        className="rounded border-slate-300 dark:border-slate-700"
                      />
                      <span className="flex-1 min-w-0 truncate font-medium text-slate-900 dark:text-slate-100">
                        {room.name}
                      </span>
                      <span className="tabular-nums text-xs text-right text-slate-500 dark:text-slate-400">
                        <span className={showNewPrice ? 'line-through' : ''}>{formatVnd(price)}</span>
                        {showNewPrice && (
                          <strong className="ml-2 text-emerald-700 dark:text-emerald-400">
                            {formatVnd(priceAfterDiscount(price, discountType, discountValue))}
                          </strong>
                        )}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
            <FieldError id="promo-rooms-error" message={shownRoomsError} />
          </div>
        </fieldset>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="promo-type" className={labelCls}>
              Hình thức giảm giá
            </label>
            <select
              id="promo-type"
              value={discountType}
              onChange={(e) => changeDiscountType(e.target.value as RoomRentalDiscountType)}
              className={`${inputCls} ${borderCls(false)}`}
            >
              <option value="PERCENT">Phần trăm (%)</option>
              <option value="FIXED_AMOUNT">Số tiền cụ thể (₫)</option>
            </select>
          </div>
          <div>
            <label htmlFor="promo-value" className={labelCls}>
              Mức giảm mỗi đêm ({discountType === 'PERCENT' ? '%' : '₫'})
            </label>
            {discountType === 'PERCENT' ? (
              <input
                id="promo-value"
                type="number"
                min={1}
                max={ROOM_RENTAL_MAX_PERCENT}
                step="any"
                value={discountText}
                onChange={(e) => setDiscountText(e.target.value)}
                aria-invalid={Boolean(shownDiscountError)}
                aria-describedby="promo-value-hint promo-value-error"
                className={`${inputCls} tabular-nums ${borderCls(Boolean(shownDiscountError))}`}
              />
            ) : (
              <input
                id="promo-value"
                type="text"
                inputMode="numeric"
                value={discountText ? Number(discountText).toLocaleString('vi-VN') : ''}
                onChange={(e) => setDiscountText(e.target.value.replace(/\D/g, '').slice(0, 12))}
                aria-invalid={Boolean(shownDiscountError)}
                aria-describedby="promo-value-hint promo-value-error"
                className={`${inputCls} tabular-nums ${borderCls(Boolean(shownDiscountError))}`}
              />
            )}
            <FieldError id="promo-value-error" message={shownDiscountError} />
            {!shownDiscountError && (
              <p id="promo-value-hint" className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {discountHint}
              </p>
            )}
          </div>
        </div>
      </fieldset>

      <PromotionFormFooter form={form} onCancel={onCancel} />
    </form>
  );
}
