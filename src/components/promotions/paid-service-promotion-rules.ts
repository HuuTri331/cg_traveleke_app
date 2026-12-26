import type {
  HotelPromotionCatalogRoom,
  PromotionCampaignItem,
} from '@/services/api/promotions.api';
import { formatVnd } from './room-rental-promotion-rules';

/** Phải khớp với backend/src/promotions/paid-service-promotion-policy.ts */
export const SERVICE_MAX_PERCENT_EXCLUSIVE = 50;

export interface PaidServiceRoomPrice {
  roomId: string;
  roomName: string;
  unitPrice: number;
  /** Số suất tặng kèm hạng phòng; mua thêm mới tính tiền */
  freeUnits: number;
  freeCycle: 'đêm' | 'kỳ ở';
  /** Hạng phòng này dùng dịch vụ hoàn toàn miễn phí */
  alwaysFree: boolean;
}

export interface PaidServiceOption {
  id: string;
  name: string;
  unit: string;
  rooms: PaidServiceRoomPrice[];
}

/** Gom các dịch vụ trả phí của khách sạn, kèm giá và số suất tặng ở từng hạng phòng. */
export function listPaidServices(rooms: HotelPromotionCatalogRoom[]): PaidServiceOption[] {
  const map = new Map<string, PaidServiceOption>();
  for (const room of rooms) {
    for (const svc of room.paidServices || []) {
      const id = String(svc.id);
      const option = map.get(id) ?? { id, name: svc.name, unit: svc.unit, rooms: [] };
      option.rooms.push({
        roomId: String(room.id),
        roomName: room.name,
        unitPrice: Number(svc.paidUnitPrice ?? svc.basePrice ?? 0),
        freeUnits: Number(svc.includedFreeUnits ?? 0),
        freeCycle: svc.quotaCycle === 'PER_STAY' ? 'kỳ ở' : 'đêm',
        alwaysFree: Boolean(svc.isFreeAllOnThisLuxuryTier),
      });
      map.set(id, option);
    }
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'vi'));
}

export function formatPriceRange(service: PaidServiceOption): string {
  const paid = service.rooms.filter((r) => !r.alwaysFree);
  const prices = (paid.length > 0 ? paid : service.rooms).map((r) => r.unitPrice);
  const low = Math.min(...prices);
  const high = Math.max(...prices);
  return `${low === high ? formatVnd(low) : `${formatVnd(low)} – ${formatVnd(high)}`}/${service.unit}`;
}

export function initialServiceIds(
  campaign: PromotionCampaignItem | null,
  services: PaidServiceOption[],
): string[] {
  if (!campaign) return [];
  const targets = new Set((campaign.targetServiceIds || []).map(String));
  const appliesToAll =
    targets.size === 0 &&
    (campaign.targetScope === 'ALL_SERVICES' ||
      campaign.packageConfig?.serviceSelectionMode === 'ALL_ROOM_SERVICES');
  return services.filter((s) => appliesToAll || targets.has(s.id)).map((s) => s.id);
}

export function validateServicePercent(value: number): string | null {
  if (!Number.isFinite(value) || value <= 0) return 'Vui lòng nhập mức giảm lớn hơn 0.';
  return value < 1 || value >= SERVICE_MAX_PERCENT_EXCLUSIVE
    ? `Mức giảm phải từ 1% và thấp hơn ${SERVICE_MAX_PERCENT_EXCLUSIVE}%.`
    : null;
}

/** Giá 1 suất sau khi giảm; làm tròn trên từng suất giống lúc tính hóa đơn. */
export function unitPriceAfterPercent(unitPrice: number, percent: number): number {
  return unitPrice - Math.round((unitPrice * percent) / 100);
}
