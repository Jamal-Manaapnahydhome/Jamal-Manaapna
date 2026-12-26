export type Purpose = 'rent' | 'buy' | 'pg' | 'commercial';
export type PropertyType = 'apartment' | 'villa' | 'independent' | 'studio' | 'office' | 'retail';
export type Furnishing = 'furnished' | 'semi-furnished' | 'unfurnished';
export type Facing = 'East' | 'North' | 'West' | 'South' | 'North-East';
export type Parking = 'Covered Car' | 'Open Car' | 'Two-Wheeler' | 'None';
export type ImageKey = 'hero' | 'gachibowli' | 'jubilee' | 'kondapur' | 'kokapet' | 'commercial';
export type PropertyStatus = 'available' | 'rented' | 'sold';
export type InquiryStatus = 'new' | 'contacted' | 'closed';
export type PlanId = 'starter_1m' | 'standard_2m' | 'value_3m' | 'unlimited_4m';
export type PaymentMethod = 'upi' | 'card' | 'netbanking';
export type SubscriptionStatus = 'active' | 'expired';

export interface SubscriptionPlan {
  id: PlanId;
  label: string;
  durationLabel: string;
  durationDays: number;
  baseAmountInr: number;
  gstPercent: number;
  amountInr: number; // Rounded total including 18% GST
  contactLimit: number; // -1 for unlimited
  contactsSummary: string;
  tagline: string;
  recommended?: boolean;
  features: string[];
}

export interface Subscription {
  id: string;
  uid: string;
  planId: PlanId;
  planLabel: string;
  amountInr: number;
  durationDays: number;
  contactLimit: number;
  contactsUsed: number;
  paymentMethod: PaymentMethod;
  paymentReference: string;
  paymentMode: 'demo' | 'phonepe';
  status: SubscriptionStatus;
  startedAt?: unknown;
  expiresAt?: unknown;
  expiresAtMs?: number;
  startedAtMs?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PropertyContact {
  propertyId: string;
  ownerId: string;
  contactName: string;
  contactPhone: string;
  bestTimeToCall: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UnlockedContact {
  propertyId: string;
  subscriptionId: string;
  propertyTitle: string;
  locality: string;
  ownerLabel: string;
  unlockedAt?: unknown;
  unlockedAtMs?: number;
}

export interface Property {
  id: string;
  ownerId: string;
  ownerLabel: string;
  purpose: Purpose;
  propertyType: PropertyType;
  title: string;
  locality: string;
  landmark: string;
  bhk: number;
  areaSqft: number;
  price: number;
  deposit: number;
  maintenance: number;
  furnishing: Furnishing;
  facing: Facing;
  floorInfo: string;
  parking: Parking;
  availableFrom: string;
  description: string;
  amenities: string[];
  imageKey: ImageKey;
  customImageUrl: string;
  photoUrls?: string[];
  latitude?: number | null;
  longitude?: number | null;
  status: PropertyStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
  createdAtMs?: number;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phone: string;
  cityPreference: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SavedProperty {
  propertyId: string;
  title: string;
  locality: string;
  price: number;
  purpose: Purpose;
  imageKey: ImageKey;
  bhk: number;
  areaSqft: number;
  savedAt?: unknown;
}

export interface Inquiry {
  id: string;
  propertyId: string;
  propertyTitle: string;
  propertyLocality: string;
  ownerId: string;
  senderId: string;
  senderName: string;
  senderPhone: string;
  visitPreference: string;
  message: string;
  status: InquiryStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
  createdAtMs?: number;
}

export const FIELD_LIMITS = {
  idMax: 128,
  ownerLabelMin: 2,
  ownerLabelMax: 80,
  titleMin: 5,
  titleMax: 120,
  localityMin: 2,
  localityMax: 60,
  landmarkMin: 2,
  landmarkMax: 100,
  floorInfoMax: 40,
  availableFromMax: 40,
  descriptionMin: 10,
  descriptionMax: 1200,
  maxAmenities: 12,
  amenityMaxLen: 40,
  customImageUrlMax: 400,
  maxPhotos: 6,
  senderNameMin: 2,
  senderNameMax: 80,
  senderPhoneMin: 7,
  senderPhoneMax: 20,
  visitPreferenceMax: 60,
  messageMin: 5,
  messageMax: 800,
} as const;

export const ID_REGEX = /^[a-zA-Z0-9_-]+$/;
