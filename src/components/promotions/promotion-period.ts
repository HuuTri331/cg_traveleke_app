import type { PromotionCampaignItem, PromotionProgramKind } from '@/services/api/promotions.api';

/** Khoảng ngày đã có chương trình cùng loại, tính cả ngày cuối. */
export interface BusyPeriod {
  name: string;
  start: string;
  end: string;
}

const SCHEDULED_STATUSES = new Set(['APPROVED', 'SCHEDULED', 'ACTIVE']);

export function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function localToday(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function formatDateVi(dateStr: string): string {
  const [y, m, d] = String(dateStr || '').split('-');
  return y && m && d ? `${d}/${m}/${y}` : dateStr;
}

export function campaignKind(c: PromotionCampaignItem): PromotionProgramKind {
  if (c.promotionKind) return c.promotionKind;
  if (c.packageConfig?.promotionKind) return c.packageConfig.promotionKind;
  if (
    c.chargeComponentType === 'SERVICE_ITEM' ||
    (c.packageConfig?.applyServiceDiscount && !c.packageConfig?.applyRoomDiscount)
  ) {
    return 'ROOM_SERVICE';
  }
  return 'ROOM_RENTAL';
}

/** Chương trình cùng loại đang chạy hoặc đã lên lịch; hai chương trình khác loại được chạy song song. */
export function busyPeriodsOfKind(
  campaigns: PromotionCampaignItem[],
  kind: PromotionProgramKind,
  editingId?: string,
): BusyPeriod[] {
  const today = localToday();
  return campaigns
    .filter(
      (c) =>
        SCHEDULED_STATUSES.has(c.status) && campaignKind(c) === kind && String(c.id) !== String(editingId),
    )
    .map((c) => ({
      name: c.name,
      start: c.stayStartDate,
      end: addDays(c.stayEndExclusiveDate, -1),
    }))
    .filter((p) => p.end >= today)
    .sort((a, b) => a.start.localeCompare(b.start));
}

const overlaps = (p: BusyPeriod, start: string, end: string) => start <= p.end && end >= p.start;

export function findOverlap(periods: BusyPeriod[], start: string, end: string): BusyPeriod | null {
  return periods.find((p) => overlaps(p, start, end)) ?? null;
}

/** Gợi ý khoảng 4 ngày còn trống gần nhất, sớm nhất là ngày mai. */
export function suggestPeriod(periods: BusyPeriod[]): { start: string; end: string } {
  let start = addDays(localToday(), 1);
  for (const p of periods) {
    if (overlaps(p, start, addDays(start, 3))) start = addDays(p.end, 1);
  }
  return { start, end: addDays(start, 3) };
}
