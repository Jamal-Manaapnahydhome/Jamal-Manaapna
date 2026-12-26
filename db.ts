import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { STARTER_CONTACT_PHONES, STARTER_LISTINGS } from '../data/catalog';
import {
  FIELD_LIMITS,
  ID_REGEX,
  type Inquiry,
  type InquiryStatus,
  type PaymentMethod,
  type Property,
  type PropertyContact,
  type PropertyStatus,
  type SavedProperty,
  type Subscription,
  type SubscriptionPlan,
  type UnlockedContact,
  type UserProfile,
} from '../types';
import { OperationType, db, handleFirestoreError } from './firebase';

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

export function generateDocId(prefix: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) || 'item';
  const rand =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : Math.random().toString(36).slice(2, 12);
  const id = `${cleanPrefix}-${Date.now().toString(36)}-${rand}`;
  return id.slice(0, FIELD_LIMITS.idMax);
}

export function makeOwnerLabel(displayName: string | null | undefined): string {
  const raw = (displayName || 'Homeowner').trim();
  const first = raw.split(/\s+/)[0] || 'Homeowner';
  const label = `${first} · Direct Owner`;
  return label.slice(0, FIELD_LIMITS.ownerLabelMax);
}

export function sanitizeString(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}

export function isValidCustomUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.length > FIELD_LIMITS.customImageUrlMax) return false;
  return (
    /^https:\/\/.+/.test(trimmed) ||
    /^\/api\/uploads\/property-photos\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/.test(trimmed)
  );
}

export async function fetchProperties(): Promise<Property[]> {
  const path = 'properties';
  try {
    const q = query(
      collection(db, path),
      where('status', 'in', ['available', 'rented', 'sold']),
      limit(60)
    );
    const snap = await getDocs(q);
    const items: Property[] = snap.docs.map((d) => {
      const data = d.data() as Property;
      return {
        ...data,
        id: d.id,
        createdAtMs: toMillis(data.createdAt),
      };
    });
    return items.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function publishStarterListings(user: User): Promise<number> {
  const path = 'properties';
  try {
    const existingSnap = await getDocs(
      query(
        collection(db, path),
        where('status', 'in', ['available', 'rented', 'sold']),
        limit(60)
      )
    );
    const existingIds = new Set(existingSnap.docs.map((d) => d.id));
    const toCreate = STARTER_LISTINGS.filter((item) => !existingIds.has(item.id));
    if (toCreate.length === 0) return 0;

    const batch = writeBatch(db);
    const ownerLabel = makeOwnerLabel(user.displayName);
    for (const item of toCreate) {
      const ref = doc(db, path, item.id);
      batch.set(ref, {
        ...item,
        ownerId: user.uid,
        ownerLabel,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const sampleContact = STARTER_CONTACT_PHONES[item.id] || {
        name: user.displayName || 'Property Owner',
        phone: '+91 98480 41209',
        window: '10 AM – 7 PM',
      };
      batch.set(doc(db, 'propertyContacts', item.id), {
        propertyId: item.id,
        ownerId: user.uid,
        contactName: sanitizeString(sampleContact.name, 80),
        contactPhone: sanitizeString(sampleContact.phone, 20),
        bestTimeToCall: sanitizeString(sampleContact.window, 60),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return toCreate.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export type PropertyInput = Omit<
  Property,
  'id' | 'ownerId' | 'status' | 'createdAt' | 'updatedAt' | 'createdAtMs'
> & {
  contactPhone?: string;
  bestTimeToCall?: string;
};

export function validatePropertyInput(input: PropertyInput): string | null {
  const title = input.title.trim();
  if (title.length < FIELD_LIMITS.titleMin || title.length > FIELD_LIMITS.titleMax) {
    return `Title must be between ${FIELD_LIMITS.titleMin} and ${FIELD_LIMITS.titleMax} characters.`;
  }
  const locality = input.locality.trim();
  if (locality.length < FIELD_LIMITS.localityMin || locality.length > FIELD_LIMITS.localityMax) {
    return 'Please select or enter a valid Hyderabad locality.';
  }
  const landmark = input.landmark.trim();
  if (landmark.length < FIELD_LIMITS.landmarkMin || landmark.length > FIELD_LIMITS.landmarkMax) {
    return 'Please include a nearby landmark or area name.';
  }
  const description = input.description.trim();
  if (description.length < FIELD_LIMITS.descriptionMin || description.length > FIELD_LIMITS.descriptionMax) {
    return `Description must be between ${FIELD_LIMITS.descriptionMin} and ${FIELD_LIMITS.descriptionMax} characters.`;
  }
  if (!Number.isFinite(input.areaSqft) || input.areaSqft < 100 || input.areaSqft > 50000) {
    return 'Area must be between 100 and 50,000 sq ft.';
  }
  if (!Number.isFinite(input.price) || input.price < 1000 || input.price > 500000000) {
    return 'Please enter a valid price between ₹1,000 and ₹50 Cr.';
  }
  if (!Number.isFinite(input.deposit) || input.deposit < 0 || input.deposit > 100000000) {
    return 'Security deposit must be between ₹0 and ₹10 Cr.';
  }
  if (!Number.isFinite(input.maintenance) || input.maintenance < 0 || input.maintenance > 500000) {
    return 'Maintenance fee must be between ₹0 and ₹5,00,000.';
  }
  if (!Number.isFinite(input.bhk) || input.bhk < 0 || input.bhk > 8) {
    return 'BHK must be between 0 and 8.';
  }
  if (!isValidCustomUrl(input.customImageUrl)) {
    return 'Custom photo URL must be an uploaded photo or start with https:// (under 400 characters).';
  }
  if (input.photoUrls && input.photoUrls.length > FIELD_LIMITS.maxPhotos) {
    return `Please upload up to ${FIELD_LIMITS.maxPhotos} photos per listing.`;
  }
  if (input.photoUrls && input.photoUrls.some((u) => !u.trim() || !isValidCustomUrl(u))) {
    return 'One or more uploaded photo links are invalid. Please remove and re-upload them.';
  }
  if (input.amenities.length > FIELD_LIMITS.maxAmenities) {
    return `Please select up to ${FIELD_LIMITS.maxAmenities} amenities.`;
  }
  const hasLat = typeof input.latitude === 'number';
  const hasLng = typeof input.longitude === 'number';
  if (hasLat !== hasLng) {
    return 'Please drop a complete map pin or clear the pin.';
  }
  if (hasLat && hasLng) {
    if (!Number.isFinite(input.latitude!) || input.latitude! < -90 || input.latitude! > 90) {
      return 'Invalid map latitude.';
    }
    if (!Number.isFinite(input.longitude!) || input.longitude! < -180 || input.longitude! > 180) {
      return 'Invalid map longitude.';
    }
  }
  return null;
}

export async function createPropertyListing(user: User, input: PropertyInput): Promise<Property> {
  const err = validatePropertyInput(input);
  if (err) throw new Error(err);

  const id = generateDocId('hyd');
  const path = 'properties';
  const payload = {
    id,
    ownerId: user.uid,
    ownerLabel: sanitizeString(input.ownerLabel || makeOwnerLabel(user.displayName), FIELD_LIMITS.ownerLabelMax),
    purpose: input.purpose,
    propertyType: input.propertyType,
    title: sanitizeString(input.title, FIELD_LIMITS.titleMax),
    locality: sanitizeString(input.locality, FIELD_LIMITS.localityMax),
    landmark: sanitizeString(input.landmark, FIELD_LIMITS.landmarkMax),
    bhk: Math.round(input.bhk),
    areaSqft: Math.round(input.areaSqft),
    price: Math.round(input.price),
    deposit: Math.round(input.deposit),
    maintenance: Math.round(input.maintenance),
    furnishing: input.furnishing,
    facing: input.facing,
    floorInfo: sanitizeString(input.floorInfo || 'Ground', FIELD_LIMITS.floorInfoMax),
    parking: input.parking,
    availableFrom: sanitizeString(input.availableFrom || 'Immediate', FIELD_LIMITS.availableFromMax),
    description: sanitizeString(input.description, FIELD_LIMITS.descriptionMax),
    amenities: input.amenities
      .slice(0, FIELD_LIMITS.maxAmenities)
      .map((a) => sanitizeString(a, FIELD_LIMITS.amenityMaxLen))
      .filter(Boolean),
    imageKey: input.imageKey,
    customImageUrl: sanitizeString(
      (input.photoUrls && input.photoUrls.length > 0 ? input.photoUrls[0] : input.customImageUrl) || '',
      FIELD_LIMITS.customImageUrlMax
    ),
    ...(input.photoUrls && input.photoUrls.length > 0
      ? {
          photoUrls: input.photoUrls
            .slice(0, FIELD_LIMITS.maxPhotos)
            .map((u) => sanitizeString(u, FIELD_LIMITS.customImageUrlMax))
            .filter(Boolean),
        }
      : {}),
    latitude: typeof input.latitude === 'number' ? Number(input.latitude.toFixed(6)) : null,
    longitude: typeof input.longitude === 'number' ? Number(input.longitude.toFixed(6)) : null,
    status: 'available' as PropertyStatus,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, path, id), payload);
    const cleanPhone = sanitizeString(input.contactPhone || '', 20);
    if (cleanPhone.length >= 7) {
      batch.set(doc(db, 'propertyContacts', id), {
        propertyId: id,
        ownerId: user.uid,
        contactName: sanitizeString(user.displayName || 'Property Owner', 80),
        contactPhone: cleanPhone,
        bestTimeToCall: sanitizeString(input.bestTimeToCall || '10 AM – 7 PM', 60),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return { ...payload, createdAtMs: Date.now() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${path}/${id}`);
  }
}

export async function updatePropertyListing(
  propertyId: string,
  input: PropertyInput,
  user?: User
): Promise<void> {
  const err = validatePropertyInput(input);
  if (err) throw new Error(err);
  if (!ID_REGEX.test(propertyId)) throw new Error('Invalid listing ID.');

  const path = `properties/${propertyId}`;
  try {
    await updateDoc(doc(db, 'properties', propertyId), {
      ownerLabel: sanitizeString(input.ownerLabel, FIELD_LIMITS.ownerLabelMax),
      purpose: input.purpose,
      propertyType: input.propertyType,
      title: sanitizeString(input.title, FIELD_LIMITS.titleMax),
      locality: sanitizeString(input.locality, FIELD_LIMITS.localityMax),
      landmark: sanitizeString(input.landmark, FIELD_LIMITS.landmarkMax),
      bhk: Math.round(input.bhk),
      areaSqft: Math.round(input.areaSqft),
      price: Math.round(input.price),
      deposit: Math.round(input.deposit),
      maintenance: Math.round(input.maintenance),
      furnishing: input.furnishing,
      facing: input.facing,
      floorInfo: sanitizeString(input.floorInfo || 'Ground', FIELD_LIMITS.floorInfoMax),
      parking: input.parking,
      availableFrom: sanitizeString(input.availableFrom || 'Immediate', FIELD_LIMITS.availableFromMax),
      description: sanitizeString(input.description, FIELD_LIMITS.descriptionMax),
      amenities: input.amenities
        .slice(0, FIELD_LIMITS.maxAmenities)
        .map((a) => sanitizeString(a, FIELD_LIMITS.amenityMaxLen))
        .filter(Boolean),
      imageKey: input.imageKey,
      customImageUrl: sanitizeString(
        (input.photoUrls && input.photoUrls.length > 0 ? input.photoUrls[0] : input.customImageUrl) || '',
        FIELD_LIMITS.customImageUrlMax
      ),
      photoUrls: input.photoUrls
        ? input.photoUrls
            .slice(0, FIELD_LIMITS.maxPhotos)
            .map((u) => sanitizeString(u, FIELD_LIMITS.customImageUrlMax))
            .filter(Boolean)
        : [],
      latitude: typeof input.latitude === 'number' ? Number(input.latitude.toFixed(6)) : null,
      longitude: typeof input.longitude === 'number' ? Number(input.longitude.toFixed(6)) : null,
      updatedAt: serverTimestamp(),
    });

    const cleanPhone = sanitizeString(input.contactPhone || '', 20);
    if (user && cleanPhone.length >= 7) {
      const contactRef = doc(db, 'propertyContacts', propertyId);
      const existingContact = await getDoc(contactRef).catch(() => null);
      if (existingContact && existingContact.exists()) {
        await updateDoc(contactRef, {
          contactName: sanitizeString(user.displayName || 'Property Owner', 80),
          contactPhone: cleanPhone,
          bestTimeToCall: sanitizeString(input.bestTimeToCall || '10 AM – 7 PM', 60),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(contactRef, {
          propertyId,
          ownerId: user.uid,
          contactName: sanitizeString(user.displayName || 'Property Owner', 80),
          contactPhone: cleanPhone,
          bestTimeToCall: sanitizeString(input.bestTimeToCall || '10 AM – 7 PM', 60),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markPropertyClosed(
  propertyId: string,
  newStatus: 'rented' | 'sold'
): Promise<void> {
  const path = `properties/${propertyId}`;
  try {
    await updateDoc(doc(db, 'properties', propertyId), {
      status: newStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePropertyListing(propertyId: string): Promise<void> {
  const path = `properties/${propertyId}`;
  try {
    await deleteDoc(doc(db, 'properties', propertyId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertUserProfile(
  user: User,
  overrides?: { phone?: string; cityPreference?: string; displayName?: string }
): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const profile = {
        uid: user.uid,
        displayName: sanitizeString(overrides?.displayName || user.displayName || 'Member', 80),
        email: sanitizeString(user.email || 'user@example.com', 120),
        phone: sanitizeString(overrides?.phone || '', 20),
        cityPreference: sanitizeString(overrides?.cityPreference || 'Gachibowli', 60),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(ref, profile);
      return profile;
    }

    const existing = snap.data() as UserProfile;
    if (overrides) {
      const nextDisplay = sanitizeString(overrides.displayName ?? existing.displayName, 80) || existing.displayName;
      const nextPhone = sanitizeString(overrides.phone ?? existing.phone, 20);
      const nextCity = sanitizeString(overrides.cityPreference ?? existing.cityPreference, 60);
      await updateDoc(ref, {
        displayName: nextDisplay,
        email: sanitizeString(user.email || existing.email, 120),
        phone: nextPhone,
        cityPreference: nextCity,
        updatedAt: serverTimestamp(),
      });
      return {
        ...existing,
        displayName: nextDisplay,
        phone: nextPhone,
        cityPreference: nextCity,
      };
    }
    return existing;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchSavedProperties(uid: string): Promise<SavedProperty[]> {
  const path = `users/${uid}/saved`;
  try {
    const snap = await getDocs(query(collection(db, 'users', uid, 'saved'), limit(60)));
    return snap.docs.map((d) => d.data() as SavedProperty);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function savePropertyForUser(uid: string, property: Property): Promise<SavedProperty> {
  const path = `users/${uid}/saved/${property.id}`;
  const payload = {
    propertyId: property.id,
    title: sanitizeString(property.title, FIELD_LIMITS.titleMax),
    locality: sanitizeString(property.locality, FIELD_LIMITS.localityMax),
    price: property.price,
    purpose: property.purpose,
    imageKey: property.imageKey,
    bhk: property.bhk,
    areaSqft: property.areaSqft,
    savedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'saved', property.id), payload);
    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeSavedProperty(uid: string, propertyId: string): Promise<void> {
  const path = `users/${uid}/saved/${propertyId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'saved', propertyId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchUserInquiries(uid: string): Promise<{
  received: Inquiry[];
  sent: Inquiry[];
}> {
  try {
    const [recvSnap, sentSnap] = await Promise.all([
      getDocs(query(collection(db, 'inquiries'), where('ownerId', '==', uid), limit(50))),
      getDocs(query(collection(db, 'inquiries'), where('senderId', '==', uid), limit(50))),
    ]);
    const received = recvSnap.docs
      .map((d) => {
        const data = d.data() as Inquiry;
        return { ...data, id: d.id, createdAtMs: toMillis(data.createdAt) };
      })
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));

    const sent = sentSnap.docs
      .map((d) => {
        const data = d.data() as Inquiry;
        return { ...data, id: d.id, createdAtMs: toMillis(data.createdAt) };
      })
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));

    return { received, sent };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'inquiries');
  }
}

export async function createInquiry(params: {
  sender: User;
  property: Property;
  senderName: string;
  senderPhone: string;
  visitPreference: string;
  message: string;
}): Promise<Inquiry> {
  const { sender, property, senderName, senderPhone, visitPreference, message } = params;
  const cleanName = sanitizeString(senderName, FIELD_LIMITS.senderNameMax);
  const cleanPhone = sanitizeString(senderPhone, FIELD_LIMITS.senderPhoneMax);
  const cleanMessage = sanitizeString(message, FIELD_LIMITS.messageMax);

  if (cleanName.length < FIELD_LIMITS.senderNameMin) {
    throw new Error('Please enter your name.');
  }
  if (cleanPhone.length < FIELD_LIMITS.senderPhoneMin) {
    throw new Error('Please enter a valid contact phone number.');
  }
  if (cleanMessage.length < FIELD_LIMITS.messageMin) {
    throw new Error('Please add a brief message for the owner.');
  }
  if (property.ownerId === sender.uid) {
    throw new Error('You cannot send an inquiry to your own listing.');
  }

  const id = generateDocId('inq');
  const path = `inquiries/${id}`;
  const payload = {
    id,
    propertyId: property.id,
    propertyTitle: sanitizeString(property.title, FIELD_LIMITS.titleMax),
    propertyLocality: sanitizeString(property.locality, FIELD_LIMITS.localityMax),
    ownerId: property.ownerId,
    senderId: sender.uid,
    senderName: cleanName,
    senderPhone: cleanPhone,
    visitPreference: sanitizeString(visitPreference || 'Weekend Afternoon', FIELD_LIMITS.visitPreferenceMax),
    message: cleanMessage,
    status: 'new' as InquiryStatus,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'inquiries', id), payload);
    return { ...payload, createdAtMs: Date.now() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateInquiryStatus(
  inquiryId: string,
  status: 'contacted' | 'closed'
): Promise<void> {
  const path = `inquiries/${inquiryId}`;
  try {
    await updateDoc(doc(db, 'inquiries', inquiryId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteInquiry(inquiryId: string): Promise<void> {
  const path = `inquiries/${inquiryId}`;
  try {
    await deleteDoc(doc(db, 'inquiries', inquiryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Subscriptions & Contact Unlocks

export function getActiveSubscription(subs: Subscription[]): Subscription | null {
  const now = Date.now();
  const valid = subs.filter(
    (s) => s.status === 'active' && (s.expiresAtMs || 0) > now
  );
  if (valid.length === 0) return null;
  // Prefer unlimited plan with quota, then plans with remaining credits, then latest expiry
  return valid.sort((a, b) => {
    const aHasQuota = a.contactLimit === -1 || a.contactsUsed < a.contactLimit;
    const bHasQuota = b.contactLimit === -1 || b.contactsUsed < b.contactLimit;
    if (aHasQuota !== bHasQuota) return aHasQuota ? -1 : 1;
    if (a.contactLimit === -1 && b.contactLimit !== -1) return -1;
    if (b.contactLimit === -1 && a.contactLimit !== -1) return 1;
    return (b.expiresAtMs || 0) - (a.expiresAtMs || 0);
  })[0];
}

export async function fetchUserSubscriptions(uid: string): Promise<Subscription[]> {
  const path = `users/${uid}/subscriptions`;
  try {
    const snap = await getDocs(query(collection(db, 'users', uid, 'subscriptions'), limit(30)));
    return snap.docs
      .map((d) => {
        const data = d.data() as Subscription;
        return {
          ...data,
          id: d.id,
          startedAtMs: toMillis(data.startedAt),
          expiresAtMs: toMillis(data.expiresAt),
        };
      })
      .sort((a, b) => (b.startedAtMs || 0) - (a.startedAtMs || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createSubscription(
  user: User,
  plan: SubscriptionPlan,
  paymentMethod: PaymentMethod,
  options?: { paymentMode?: 'demo' | 'phonepe'; paymentReference?: string }
): Promise<Subscription> {
  const id = generateDocId('sub');
  const path = `users/${user.uid}/subscriptions/${id}`;
  const nowMs = Date.now();
  const expiresAtMs = nowMs + plan.durationDays * 86400 * 1000;
  const paymentMode: 'demo' | 'phonepe' = options?.paymentMode === 'phonepe' ? 'phonepe' : 'demo';
  const refCode = options?.paymentReference?.trim()
    ? options.paymentReference.trim().slice(0, 64)
    : `DEMO-${Math.random().toString(36).slice(2, 8).toUpperCase()}-${nowMs.toString(36).slice(-4).toUpperCase()}`;

  const payload = {
    id,
    uid: user.uid,
    planId: plan.id,
    planLabel: sanitizeString(plan.label, 60),
    amountInr: plan.amountInr,
    durationDays: plan.durationDays,
    contactLimit: plan.contactLimit,
    contactsUsed: 0,
    paymentMethod,
    paymentReference: refCode,
    paymentMode,
    status: 'active' as const,
    startedAt: serverTimestamp(),
    expiresAt: Timestamp.fromMillis(expiresAtMs),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', user.uid, 'subscriptions', id), payload);
    return { ...payload, startedAtMs: nowMs, expiresAtMs };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchUnlockedContacts(uid: string): Promise<UnlockedContact[]> {
  const path = `users/${uid}/unlockedContacts`;
  try {
    const snap = await getDocs(query(collection(db, 'users', uid, 'unlockedContacts'), limit(100)));
    return snap.docs
      .map((d) => {
        const data = d.data() as UnlockedContact;
        return {
          ...data,
          propertyId: d.id,
          unlockedAtMs: toMillis(data.unlockedAt),
        };
      })
      .sort((a, b) => (b.unlockedAtMs || 0) - (a.unlockedAtMs || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchPropertyContact(propertyId: string): Promise<PropertyContact | null> {
  const path = `propertyContacts/${propertyId}`;
  try {
    const snap = await getDoc(doc(db, 'propertyContacts', propertyId));
    if (!snap.exists()) return null;
    return snap.data() as PropertyContact;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function unlockPropertyContact(params: {
  user: User;
  property: Property;
  subscription: Subscription;
}): Promise<{ unlocked: UnlockedContact; contact: PropertyContact | null; updatedContactsUsed: number }> {
  const { user, property, subscription } = params;
  if (subscription.contactLimit !== -1 && subscription.contactsUsed >= subscription.contactLimit) {
    throw new Error('Your contact unlock limit has been reached. Please upgrade or renew your plan.');
  }

  const nextUsed = subscription.contactsUsed + 1;
  const subRef = doc(db, 'users', user.uid, 'subscriptions', subscription.id);
  const unlockedRef = doc(db, 'users', user.uid, 'unlockedContacts', property.id);
  const unlockedData = {
    propertyId: property.id,
    subscriptionId: subscription.id,
    propertyTitle: sanitizeString(property.title, FIELD_LIMITS.titleMax),
    locality: sanitizeString(property.locality, FIELD_LIMITS.localityMax),
    ownerLabel: sanitizeString(property.ownerLabel, FIELD_LIMITS.ownerLabelMax),
    unlockedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.update(subRef, {
      contactsUsed: nextUsed,
      updatedAt: serverTimestamp(),
    });
    batch.set(unlockedRef, unlockedData);
    await batch.commit();

    const contact = await fetchPropertyContact(property.id).catch(() => null);
    return {
      unlocked: { ...unlockedData, unlockedAtMs: Date.now() },
      contact,
      updatedContactsUsed: nextUsed,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}/unlockedContacts/${property.id}`);
  }
}

