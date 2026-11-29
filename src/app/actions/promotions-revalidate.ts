'use server';

import { revalidatePath, revalidateTag, updateTag } from 'next/cache';

export async function revalidateHotelPromotionsAction(
  hotelId: string,
  reason: string = 'PROMOTION_EXPIRED',
): Promise<{ revalidated: boolean; tags: string[]; reason: string; timestamp: string }> {
  const hid = String(hotelId || '').trim();
  const tags = ['promotions'];
  if (hid) {
    tags.push(`hotel-promotions-${hid}`);
  }

  for (const tag of tags) {
    updateTag(tag);
    revalidateTag(tag, { expire: 0 });
  }

  if (hid) {
    revalidatePath(`/hotels_home/${hid}`);
  }
  revalidatePath('/process-order');
  revalidatePath('/hotels_home');

  return {
    revalidated: true,
    tags,
    reason,
    timestamp: new Date().toISOString(),
  };
}
