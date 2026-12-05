import { Bike, Booking, BikeCategory, TransmissionType } from '../types';
import { DEFAULT_FLEET } from './defaultFleet';
import { normalizeImageUrl } from './image';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '/api';
const DEFAULT_WHATSAPP = '94770000000';
const FLEET_STORAGE_KEY = 'opv_fleet_vehicles';

export const fallbackBikes: Bike[] = DEFAULT_FLEET;

export function getOfficialWhatsAppNumber(): string {
  if (typeof window !== 'undefined') {
    try {
      const saved = localStorage.getItem('opv_whatsapp_number');
      if (saved && saved.trim()) {
        let clean = saved.replace(/[\s\+\-()]/g, '');
        if (clean.startsWith('0')) clean = '94' + clean.substring(1);
        return clean;
      }
    } catch {
      // fallback
    }
  }
  return process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || DEFAULT_WHATSAPP;
}

export function setOfficialWhatsAppNumber(number: string): string {
  let clean = number.replace(/[\s\+\-()]/g, '');
  if (clean.startsWith('0')) clean = '94' + clean.substring(1);
  if (!clean) clean = DEFAULT_WHATSAPP;

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem('opv_whatsapp_number', clean);
      window.dispatchEvent(new Event('opv_whatsapp_updated'));
    } catch (e) {
      console.warn('Storage error', e);
    }
  }
  return clean;
}

export async function fetchOfficialWhatsAppNumber(): Promise<{
  whatsappNumber: string;
  source: string;
}> {
  try {
    const res = await fetch(`${API_BASE}/settings`, { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      if (data?.source === 'database' && data?.whatsappNumber) {
        setOfficialWhatsAppNumber(data.whatsappNumber);
        return { whatsappNumber: data.whatsappNumber, source: 'database' };
      }
      // In memory mode (no DATABASE_URL on Vercel), keep localStorage value if admin already set it in this browser
      const localNum = getOfficialWhatsAppNumber();
      if (typeof window !== 'undefined' && localStorage.getItem('opv_whatsapp_number')) {
        return { whatsappNumber: localNum, source: 'local' };
      }
      if (data?.whatsappNumber) {
        return { whatsappNumber: data.whatsappNumber, source: data.source || 'memory' };
      }
    }
  } catch (e) {
    console.warn('Failed to fetch WhatsApp settings from API:', e);
  }
  return { whatsappNumber: getOfficialWhatsAppNumber(), source: 'local' };
}

export async function saveOfficialWhatsAppNumber(number: string): Promise<{
  whatsappNumber: string;
  source: string;
}> {
  const clean = setOfficialWhatsAppNumber(number);
  try {
    const res = await fetch(`${API_BASE}/settings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ whatsappNumber: clean }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.whatsappNumber) {
        setOfficialWhatsAppNumber(data.whatsappNumber);
        return { whatsappNumber: data.whatsappNumber, source: data.source || 'api' };
      }
    }
  } catch (e) {
    console.warn('Failed to save WhatsApp settings to API:', e);
  }
  return { whatsappNumber: clean, source: 'local' };
}

export function formatPhoneNumber(num?: string): string {
  const raw = num || getOfficialWhatsAppNumber();
  let clean = raw.replace(/[\s\+\-]/g, '');
  if (clean.startsWith('0')) clean = '94' + clean.substring(1);
  if (clean.length === 11 && clean.startsWith('94')) {
    return `+${clean.substring(0, 2)} ${clean.substring(2, 4)} ${clean.substring(4, 7)} ${clean.substring(7)}`;
  }
  return `+${clean}`;
}

export function getStoredFleet(): Bike[] | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(FLEET_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export function saveStoredFleet(vehicles: Bike[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(FLEET_STORAGE_KEY, JSON.stringify(vehicles));
    window.dispatchEvent(new Event('opv_fleet_updated'));
  } catch (e) {
    console.warn('Failed to save fleet locally:', e);
  }
}

function applyClientFilters(
  list: Bike[],
  params?: {
    category?: BikeCategory;
    transmission?: TransmissionType;
    location?: string;
    maxDailyRate?: number;
  }
): Bike[] {
  let filtered = [...list];
  if (params?.category) filtered = filtered.filter((b) => b.category === params.category);
  if (params?.transmission) filtered = filtered.filter((b) => b.transmission === params.transmission);
  if (params?.location && params.location !== 'All') {
    filtered = filtered.filter((b) => b.location.toLowerCase() === params.location?.toLowerCase());
  }
  if (params?.maxDailyRate) filtered = filtered.filter((b) => b.dailyRateLkr <= params.maxDailyRate!);
  return filtered;
}

export async function fetchBikes(params?: {
  category?: BikeCategory;
  transmission?: TransmissionType;
  location?: string;
  maxDailyRate?: number;
}): Promise<Bike[]> {
  try {
    const query = new URLSearchParams();
    if (params?.category) query.append('category', params.category);
    if (params?.transmission) query.append('transmission', params.transmission);
    if (params?.location && params.location !== 'All') query.append('location', params.location);
    if (params?.maxDailyRate) query.append('maxDailyRate', params.maxDailyRate.toString());

    const res = await fetch(`${API_BASE}/bikes?${query.toString()}`, { cache: 'no-store' });
    if (!res.ok) throw new Error('Failed to fetch from API');
    const storageMode = res.headers.get('X-Storage-Mode');
    const data: Bike[] = await res.json();

    if (storageMode === 'database') {
      if (!params) saveStoredFleet(data);
      return data.length ? data : DEFAULT_FLEET;
    }

    // In memory/fallback mode (e.g. Vercel without DATABASE_URL), prefer browser localStorage fleet if present
    const localFleet = getStoredFleet();
    if (localFleet) {
      return applyClientFilters(localFleet, params);
    }
    return data.length ? data : DEFAULT_FLEET;
  } catch (err) {
    console.warn('Backend API unavailable, using cached fleet data:', err);
    const localFleet = getStoredFleet();
    return applyClientFilters(localFleet || DEFAULT_FLEET, params);
  }
}

export async function createVehicle(
  payload: Omit<Bike, 'id'> & { id?: string },
  currentFleet: Bike[]
): Promise<{ vehicle: Bike; fleet: Bike[]; storageMode: string }> {
  const prepared: Bike = {
    ...payload,
    id: payload.id || `veh-${Date.now()}`,
    imageUrl: normalizeImageUrl(payload.imageUrl),
    plateNumber: payload.plateNumber.trim().toUpperCase(),
  };

  let savedVehicle = prepared;
  let storageMode = 'local';

  try {
    const res = await fetch(`${API_BASE}/bikes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(prepared),
    });
    if (res.ok) {
      savedVehicle = await res.json();
      storageMode = res.headers.get('X-Storage-Mode') || 'api';
    }
  } catch (e) {
    console.warn('API vehicle create failed, persisting locally:', e);
  }

  const nextFleet = [savedVehicle, ...currentFleet.filter((v) => v.id !== savedVehicle.id)];
  saveStoredFleet(nextFleet);
  return { vehicle: savedVehicle, fleet: nextFleet, storageMode };
}

export async function updateVehicle(
  id: string,
  updates: Partial<Bike>,
  currentFleet: Bike[]
): Promise<{ vehicle: Bike | null; fleet: Bike[]; storageMode: string }> {
  const preparedUpdates: Partial<Bike> = {
    ...updates,
    ...(updates.imageUrl !== undefined ? { imageUrl: normalizeImageUrl(updates.imageUrl) } : {}),
    ...(updates.plateNumber !== undefined ? { plateNumber: updates.plateNumber.trim().toUpperCase() } : {}),
  };

  let updatedVehicle: Bike | null = null;
  let storageMode = 'local';

  try {
    const res = await fetch(`${API_BASE}/bikes/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(preparedUpdates),
    });
    if (res.ok) {
      updatedVehicle = await res.json();
      storageMode = res.headers.get('X-Storage-Mode') || 'api';
    }
  } catch (e) {
    console.warn('API vehicle update failed, persisting locally:', e);
  }

  const nextFleet = currentFleet.map((item) => {
    if (item.id === id) {
      const merged = updatedVehicle || { ...item, ...preparedUpdates };
      updatedVehicle = merged;
      return merged;
    }
    return item;
  });

  saveStoredFleet(nextFleet);
  return { vehicle: updatedVehicle, fleet: nextFleet, storageMode };
}

export async function deleteVehicle(
  id: string,
  currentFleet: Bike[]
): Promise<{ fleet: Bike[] }> {
  try {
    await fetch(`${API_BASE}/bikes/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  } catch (e) {
    console.warn('API vehicle delete failed, deleting locally:', e);
  }

  const nextFleet = currentFleet.filter((item) => item.id !== id);
  saveStoredFleet(nextFleet);
  return { fleet: nextFleet };
}

export async function createBooking(payload: any): Promise<{ booking: Booking; whatsappLink: string }> {
  const enrichedPayload = {
    ...payload,
    targetWhatsapp: payload.targetWhatsapp || getOfficialWhatsAppNumber(),
  };

  try {
    const res = await fetch(`${API_BASE}/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(enrichedPayload),
    });
    if (res.ok) {
      return await res.json();
    }
  } catch (e) {
    console.warn('API error, generating local WhatsApp link:', e);
  }

  const bookingRef = `OPR-${new Date().getFullYear()}-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
  const whatsappLink = generateDirectWhatsAppLink({
    ...enrichedPayload,
    bookingReference: bookingRef,
    targetPhone: enrichedPayload.targetWhatsapp,
  });

  return {
    booking: {
      ...enrichedPayload,
      id: `local-${Date.now()}`,
      bookingReference: bookingRef,
      status: 'PENDING',
      createdAt: new Date().toISOString(),
    },
    whatsappLink,
  };
}

export function generateDirectWhatsAppLink(data: {
  bookingReference?: string;
  bikeName: string;
  customerName: string;
  customerPhone: string;
  customerNicOrPassport: string;
  pickupLocation: string;
  startDate: string;
  endDate: string;
  totalDays: number;
  totalAmountLkr: number;
  depositLkr: number;
  helmetsCount: number;
  targetPhone?: string;
}): string {
  const helmetLine = data.helmetsCount > 0 ? `\n*Helmets:* ${data.helmetsCount}` : '';
  const text = `*🚘 ONEPOINT RENTER - VEHICLE RESERVATION*
----------------------------------------
*Ref:* ${data.bookingReference || 'NEW-BOOKING'}
*Name:* ${data.customerName}
*Phone / WhatsApp:* ${data.customerPhone}
*NIC / Passport:* ${data.customerNicOrPassport}

*Vehicle:* ${data.bikeName}
*Pickup / Return Hub:* ${data.pickupLocation} (Denipitiya / Mirissa)
*Dates:* ${data.startDate} to ${data.endDate} (${data.totalDays} Days)${helmetLine}

*Total Rent:* LKR ${Number(data.totalAmountLkr).toLocaleString()}
*Deposit:* LKR ${Number(data.depositLkr).toLocaleString()}
----------------------------------------
Hello OnePoint Renter! I would like to reserve this vehicle in Denipitiya / Mirissa. Please confirm availability!`;

  const phone = data.targetPhone || getOfficialWhatsAppNumber();
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}

export function generateQuickChatLink(customMessage?: string, targetPhone?: string): string {
  const phone = targetPhone || getOfficialWhatsAppNumber();
  const msg = customMessage || 'Hello OnePoint Renter! I want to inquire about renting a vehicle in Denipitiya / Mirissa.';
  return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
}
