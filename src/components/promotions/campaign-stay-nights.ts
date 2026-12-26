import type { PromotionCampaignItem } from '@/services/api/promotions.api';

type CampaignPeriod = Partial<Pick<PromotionCampaignItem, 'stayStartDate' | 'stayEndExclusiveDate'>>;

const toHotelDate = (value: Date | string) =>
  new Date(value).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });

/** Số đêm của kỳ ở nằm trong đợt giảm giá (đêm trả phòng không tính). */
export function countStayNightsInCampaign(
  campaign: CampaignPeriod,
  checkIn: Date | string,
  checkOut: Date | string,
): number {
  if (!campaign.stayStartDate || !campaign.stayEndExclusiveDate) return 0;
  const stayStart = toHotelDate(checkIn);
  const stayEnd = toHotelDate(checkOut);
  const from = stayStart > campaign.stayStartDate ? stayStart : campaign.stayStartDate;
  const to = stayEnd < campaign.stayEndExclusiveDate ? stayEnd : campaign.stayEndExclusiveDate;
  return Math.max(0, Math.round((Date.parse(to) - Date.parse(from)) / 86400000));
}

/** Khoảng ngày của đợt để hiển thị, tính cả ngày cuối. Ví dụ "20/12/2026 – 25/12/2026". */
export function formatCampaignStayPeriod(campaign: CampaignPeriod): string {
  if (!campaign.stayStartDate || !campaign.stayEndExclusiveDate) return '';
  const lastDay = new Date(Date.parse(campaign.stayEndExclusiveDate) - 86400000)
    .toISOString()
    .slice(0, 10);
  const vi = (day: string) => day.split('-').reverse().join('/');
  return `${vi(campaign.stayStartDate)} – ${vi(lastDay)}`;
}
