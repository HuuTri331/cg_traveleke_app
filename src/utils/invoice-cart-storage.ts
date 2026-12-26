import type { RoomAssignedService } from '@/types/room';

export const INVOICE_CART_STORAGE_KEY = 'traveleke_invoice_cart';

export interface InvoiceCartRoomItem {
  clientItemId: string;
  roomId: string;
  roomName: string;
  roomPrice: number;
  roomCount: number;
  adultsCount: number;
  childrenCount: number;
  maxAdults: number;
  maxChildren: number;
  /** Giỏ lưu từ trước chưa có trường này */
  maxGuests?: number | null;
  availableRooms?: number;
  bedCount?: number;
  bedType?: string;
  includedServices?: RoomAssignedService[];
  perRoomDesiredQuantities?: Record<string, number[]>;
}

export interface InvoiceCartState {
  hotelId: string;
  hotelName: string;
  hotelAddress?: string;
  hotelStar?: number | null;
  hotelImage?: string | null;
  checkInTime?: string;
  checkOutTime?: string;
  checkInAt: string;
  checkOutAt: string;
  items: InvoiceCartRoomItem[];
  updatedAt: string;
}

export function readInvoiceCart(): InvoiceCartState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw =
      sessionStorage.getItem(INVOICE_CART_STORAGE_KEY) ||
      localStorage.getItem(INVOICE_CART_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as InvoiceCartState;
    if (!parsed || !parsed.hotelId || !Array.isArray(parsed.items)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeInvoiceCart(cart: InvoiceCartState | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!cart || cart.items.length === 0) {
      sessionStorage.removeItem(INVOICE_CART_STORAGE_KEY);
      localStorage.removeItem(INVOICE_CART_STORAGE_KEY);
      return;
    }
    const serialized = JSON.stringify({
      ...cart,
      updatedAt: new Date().toISOString(),
    });
    sessionStorage.setItem(INVOICE_CART_STORAGE_KEY, serialized);
    localStorage.setItem(INVOICE_CART_STORAGE_KEY, serialized);
  } catch {}
}

export function clearInvoiceCart(): void {
  writeInvoiceCart(null);
}
