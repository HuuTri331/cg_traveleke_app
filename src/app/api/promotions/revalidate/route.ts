import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';

interface RevalidateBody {
  hotelId?: string | number;
  reason?: string;
  tags?: string[];
}

export async function POST(request: NextRequest) {
  const expectedSecret = process.env.REVALIDATE_SECRET || 'traveleke-internal-revalidate';
  const providedSecret = request.headers.get('x-revalidate-secret');
  const originHeader = request.headers.get('origin');
  const isSameOrigin = originHeader !== null && originHeader === request.nextUrl.origin;

  if (providedSecret !== expectedSecret && !isSameOrigin) {
    return NextResponse.json(
      { revalidated: false, message: 'Unauthorized revalidation request' },
      { status: 401 },
    );
  }

  let body: RevalidateBody = {};
  try {
    body = (await request.json()) as RevalidateBody;
  } catch {
    body = {};
  }

  const hotelId = body.hotelId !== undefined ? String(body.hotelId).trim() : '';
  const tags = new Set<string>(['promotions']);
  if (hotelId) {
    tags.add(`hotel-promotions-${hotelId}`);
  }
  if (Array.isArray(body.tags)) {
    for (const t of body.tags) {
      if (typeof t === 'string' && t.trim()) {
        tags.add(t.trim());
      }
    }
  }

  for (const tag of tags) {
    revalidateTag(tag, { expire: 0 });
  }

  if (hotelId) {
    revalidatePath(`/hotels_home/${hotelId}`);
  }
  revalidatePath('/process-order');
  revalidatePath('/hotels_home');

  return NextResponse.json({
    revalidated: true,
    tags: [...tags],
    reason: body.reason || 'PROMOTION_REVALIDATED',
    timestamp: new Date().toISOString(),
  });
}
