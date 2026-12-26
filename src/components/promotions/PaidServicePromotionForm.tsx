'use client';

import React, { useMemo, useState } from 'react';
import { MultiSelect } from '@/components/ui/MultiSelect';
import type { HotelPromotionCatalogRoom } from '@/services/api/promotions.api';
import {
  formatPriceRange,
  initialServiceIds,
  listPaidServices,
  PaidServiceOption,
  SERVICE_MAX_PERCENT_EXCLUSIVE,
  unitPriceAfterPercent,
  validateServicePercent,
} from './paid-service-promotion-rules';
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
import { formatVnd } from './room-rental-promotion-rules';

interface PaidServicePromotionFormProps extends PromotionFormProps {
  rooms: HotelPromotionCatalogRoom[];
}

function ServicePriceTable({
  services,
  percent,
}: {
  services: PaidServiceOption[];
  /** null khi mức giảm chưa hợp lệ */
  percent: number | null;
}) {
  return (
    <div className="mt-2 max-h-56 overflow-auto rounded-lg border border-slate-200 dark:border-slate-700">
      <table className="w-full text-left text-xs tabular-nums">
        <thead className="sticky top-0 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
          <tr>
            <th scope="col" className="px-3 py-2 font-semibold">Hạng phòng</th>
            <th scope="col" className="px-3 py-2 font-semibold">Tặng sẵn</th>
            <th scope="col" className="px-3 py-2 font-semibold text-right">Giá mỗi suất mua</th>
          </tr>
        </thead>
        {services.map((service) => (
          <tbody key={service.id} className="border-t border-slate-200 dark:border-slate-700">
            <tr>
              <th
                scope="rowgroup"
                colSpan={3}
                className="px-3 pt-2 pb-1 font-semibold text-slate-900 dark:text-slate-100"
              >
                {service.name}
              </th>
            </tr>
            {service.rooms.map((room) => (
              <tr key={room.roomId} className="text-slate-600 dark:text-slate-300">
                <td className="px-3 py-1.5">{room.roomName}</td>
                <td className="px-3 py-1.5">
                  {room.alwaysFree
                    ? 'Miễn phí hoàn toàn'
                    : room.freeUnits > 0
                      ? `${room.freeUnits} ${service.unit}/${room.freeCycle}`
                      : 'Không'}
                </td>
                <td className="px-3 py-1.5 text-right whitespace-nowrap">
                  {room.alwaysFree ? (
                    '0 ₫'
                  ) : (
                    <>
                      <span className={percent !== null ? 'line-through text-slate-400' : ''}>
                        {formatVnd(room.unitPrice)}
                      </span>
                      {percent !== null && (
                        <strong className="ml-2 text-emerald-700 dark:text-emerald-400">
                          {formatVnd(unitPriceAfterPercent(room.unitPrice, percent))}
                        </strong>
                      )}
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}

export function PaidServicePromotionForm({ rooms, ...formProps }: PaidServicePromotionFormProps) {
  const { campaign, onCancel } = formProps;
  const form = usePromotionForm(formProps);
  const services = useMemo(() => listPaidServices(rooms), [rooms]);

  const savedType = campaign?.packageConfig?.serviceDiscountType ?? campaign?.discountType;
  const savedValue = Number(campaign?.packageConfig?.serviceDiscountValue ?? campaign?.discountValue ?? 0);
  const isLegacyFixedAmount = campaign !== null && savedType !== 'PERCENT';

  const [selectedIds, setSelectedIds] = useState<string[]>(() => initialServiceIds(campaign, services));
  const [percentText, setPercentText] = useState(
    campaign && !isLegacyFixedAmount ? String(savedValue) : '',
  );

  const selectedServices = services.filter((s) => selectedIds.includes(s.id));
  const percent = percentText ? Number(percentText) : NaN;
  const servicesError = selectedServices.length === 0 ? 'Vui lòng chọn ít nhất 1 dịch vụ.' : null;
  const percentError = validateServicePercent(percent);
  const shownServicesError = form.showAllErrors ? servicesError : null;
  const shownPercentError = percentText || form.showAllErrors ? percentError : null;
  const allSelected = selectedServices.length === services.length;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void form.submit(Boolean(servicesError || percentError), {
      promotionKind: 'ROOM_SERVICE',
      serviceSelectionMode: 'SELECTED_ROOM_SERVICES',
      targetServiceIds: selectedServices.map((s) => s.id),
      discountType: 'PERCENT',
      discountValue: percent,
    });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <PromotionLockNotice reason={form.lockReason} />

      <fieldset disabled={form.isLocked || form.saving} className="space-y-4">
        <PromotionBasicsFields
          form={form}
          namePlaceholder="Ví dụ: Ưu đãi Buffet và Spa cuối năm"
          periodHint="Dịch vụ đặt kèm phòng được giảm khi kỳ ở có ít nhất 1 đêm trong khoảng này. Dịch vụ gọi thêm lúc đang ở được giảm theo ngày sử dụng."
        />

        <div>
          <span className={labelCls}>Đối tượng áp dụng</span>
          <div className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-800 dark:text-slate-200">
            Dịch vụ trả phí
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label
              id="promo-services-label"
              htmlFor="promo-services"
              className="text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Dịch vụ được giảm giá ({selectedServices.length}/{services.length})
            </label>
            {!form.isLocked && services.length > 1 && (
              <button
                type="button"
                onClick={() => setSelectedIds(allSelected ? [] : services.map((s) => s.id))}
                className="text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline cursor-pointer"
              >
                {allSelected ? 'Bỏ chọn hết' : 'Chọn hết'}
              </button>
            )}
          </div>
          {services.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Khách sạn chưa có dịch vụ trả phí nào để giảm giá.
            </p>
          ) : (
            <MultiSelect
              id="promo-services"
              options={services.map((s) => ({ value: s.id, label: s.name, hint: formatPriceRange(s) }))}
              value={selectedIds}
              onChange={setSelectedIds}
              placeholder="Chọn hoặc gõ tên dịch vụ..."
              emptyText="Không có dịch vụ trả phí nào khớp."
              disabled={form.isLocked || form.saving}
              invalid={Boolean(shownServicesError)}
              aria-labelledby="promo-services-label"
              aria-describedby="promo-services-error"
            />
          )}
          <FieldError id="promo-services-error" message={shownServicesError} />
        </div>

        <div>
          <label htmlFor="promo-percent" className={labelCls}>
            Mức giảm cho mỗi suất (%)
          </label>
          <input
            id="promo-percent"
            type="number"
            min={1}
            max={SERVICE_MAX_PERCENT_EXCLUSIVE - 0.01}
            step="any"
            value={percentText}
            onChange={(e) => setPercentText(e.target.value)}
            aria-invalid={Boolean(shownPercentError)}
            aria-describedby="promo-percent-hint promo-percent-error"
            className={`${inputCls} tabular-nums ${borderCls(Boolean(shownPercentError))}`}
          />
          <FieldError id="promo-percent-error" message={shownPercentError} />
          {!shownPercentError && (
            <p id="promo-percent-hint" className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Phải thấp hơn {SERVICE_MAX_PERCENT_EXCLUSIVE}%. Suất tặng sẵn theo hạng phòng không tính tiền; chỉ các suất khách mua được giảm.
            </p>
          )}
          {isLegacyFixedAmount && (
            <p className="mt-1 text-xs text-amber-700 dark:text-amber-400">
              Chương trình cũ này đang giảm {formatVnd(savedValue)} mỗi suất. Khi sửa, hãy nhập lại mức giảm theo %.
            </p>
          )}
          {selectedServices.length > 0 && (
            <ServicePriceTable services={selectedServices} percent={percentError ? null : percent} />
          )}
        </div>
      </fieldset>

      <PromotionFormFooter form={form} onCancel={onCancel} />
    </form>
  );
}
