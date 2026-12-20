export type RoomStatus = 'AVAILABLE' | 'UNAVAILABLE' | 'MAINTENANCE';
export type RoomServiceTier = 'ECONOMY' | 'STANDARD' | 'VIP';

export type RoomServiceOfferMode =
  | 'NOT_OFFERED'
  | 'GLOBAL_INCLUDED'
  | 'INCLUDED_ALL'
  | 'INCLUDED_QUOTA'
  | 'PAID_ADDON';

export type RoomServiceQuotaCycle = 'PER_NIGHT' | 'PER_STAY' | 'UNLIMITED';

export type RoomServiceBenefitSource = 'HOTEL_COMMON' | 'ROOM_TIER';

export interface RoomImage {
  id: string;
  roomId: string;
  imageUrl: string;
  caption: string | null;
  sortOrder: number;
  isPrimary: number;
  createdAt: string;
}

export interface RoomServiceTierAssignmentInput {
  serviceId: number;
  offerMode: RoomServiceOfferMode;
  includedQuantity?: number | null;
  quotaCycle?: RoomServiceQuotaCycle | null;
  allowExtraPurchase?: boolean;
  customPrice?: number | null;
  maxQuantityOverride?: number | null;
}

export interface RoomAssignedService {
  id: number;
  serviceId?: number;
  name: string;
  description: string | null;
  unit: string;
  benefitSource?: RoomServiceBenefitSource;
  offerMode?: Exclude<RoomServiceOfferMode, 'NOT_OFFERED'>;
  isGlobalComplimentary?: boolean;
  isComplimentary: boolean;
  serviceType: string;
  includedQuantity?: number | null;
  quotaCycle?: RoomServiceQuotaCycle | null;
  allowExtraPurchase?: boolean;
  canPurchase?: boolean;
  purchaseBlockedReason?: string | null;
  basePrice: number;
  customPrice?: number | null;
  effectiveUnitPrice?: number | null;
  maxQuantity?: number | null;
  version?: number;
  category: {
    id: number;
    code: string;
    name: string;
    icon: string | null;
  } | null;
}

export interface Room {
  id: string;
  hotelId: string;
  name: string;
  slug: string;
  description: string | null;
  pricePerNight: string;
  serviceTier?: RoomServiceTier;
  checkInTime: string;
  checkOutTime: string;
  maxAdults: number;
  maxChildren: number;
  totalRooms: number;
  availableRooms: number;
  bedCount: number;
  bedType: string;
  roomSize: number | null;
  rating: string;
  reviewCount: number;
  coverImageUrl: string | null;
  status: RoomStatus;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  images?: RoomImage[];
  services?: RoomAssignedService[];
}

export interface CreateRoomInput {
  hotelId: number;
  name: string;
  slug?: string;
  description?: string | null;
  serviceTier?: RoomServiceTier;
  pricePerNight: number;
  checkInTime?: string;
  checkOutTime?: string;
  maxAdults?: number;
  maxChildren?: number;
  totalRooms?: number;
  availableRooms?: number;
  bedCount?: number;
  bedType?: string;
  roomSize?: number | null;
  rating?: number;
  reviewCount?: number;
  coverImageUrl?: string | null;
  status?: RoomStatus;
  serviceIds?: number[];
  serviceAssignments?: RoomServiceTierAssignmentInput[];
}

export type UpdateRoomInput = Partial<CreateRoomInput> & {
  addonServiceIds?: number[];
};

export interface QueryRoomParams {
  page?: number;
  perPage?: number;
  hotelId?: number;
  search?: string;
  status?: RoomStatus;
  minPrice?: number;
  maxPrice?: number;
  adults?: number;
  children?: number;
}

export interface RoomSearchParams {
  keyword?: string;
  hotelId?: number;
  minPrice?: number;
  maxPrice?: number;
  maxAdults?: number;
  maxChildren?: number;
  bedType?: string;
  minRating?: number;
  status?: RoomStatus;
  page?: number;
  limit?: number;
}

export interface RoomSearchResponse {
  data: Room[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
