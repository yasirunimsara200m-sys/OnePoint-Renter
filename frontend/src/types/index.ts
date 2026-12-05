export type BikeCategory =
  | 'SCOOTER'
  | 'GEAR_BIKE'
  | 'ADVENTURE'
  | 'TUK_TUK'
  | 'CAR'
  | 'SUV'
  | 'VAN'
  | 'ELECTRIC'
  | 'OTHER';

export type TransmissionType = 'AUTOMATIC' | 'MANUAL' | 'HYBRID' | 'ELECTRIC';
export type BikeStatus = 'AVAILABLE' | 'RENTED' | 'MAINTENANCE';
export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED';

export interface Bike {
  id: string;
  name: string;
  brand: string;
  modelYear: number;
  category: BikeCategory;
  vehicleType?: string;
  engineCapacity: number;
  transmission: TransmissionType;
  dailyRateLkr: number;
  weeklyRateLkr?: number;
  depositLkr: number;
  status: BikeStatus;
  location: string;
  plateNumber: string;
  imageUrl: string;
  features: string[];
  description?: string;
}

export type Vehicle = Bike;

export const VEHICLE_CATEGORIES: {
  id: BikeCategory;
  label: string;
  shortLabel: string;
  badgeColor: string;
  isTwoWheeler: boolean;
}[] = [
  { id: 'SCOOTER', label: 'Scooter (Automatic)', shortLabel: 'Scooter', badgeColor: 'bg-orange-500', isTwoWheeler: true },
  { id: 'GEAR_BIKE', label: 'Gear Bike (Manual)', shortLabel: 'Gear Bike', badgeColor: 'bg-blue-600', isTwoWheeler: true },
  { id: 'ADVENTURE', label: 'Adventure / Cruiser', shortLabel: 'Cruiser', badgeColor: 'bg-purple-600', isTwoWheeler: true },
  { id: 'TUK_TUK', label: 'Tuk-Tuk (Three-Wheeler)', shortLabel: 'Tuk-Tuk', badgeColor: 'bg-amber-600', isTwoWheeler: false },
  { id: 'CAR', label: 'Car (Sedan / Hatchback)', shortLabel: 'Car', badgeColor: 'bg-emerald-600', isTwoWheeler: false },
  { id: 'SUV', label: 'SUV / 4x4 Jeep', shortLabel: 'SUV / 4x4', badgeColor: 'bg-teal-600', isTwoWheeler: false },
  { id: 'VAN', label: 'Van / Mini-Coach', shortLabel: 'Van', badgeColor: 'bg-indigo-600', isTwoWheeler: false },
  { id: 'ELECTRIC', label: 'Electric Vehicle (EV)', shortLabel: 'Electric', badgeColor: 'bg-cyan-600', isTwoWheeler: true },
  { id: 'OTHER', label: 'Other Vehicle (Custom)', shortLabel: 'Vehicle', badgeColor: 'bg-slate-700', isTwoWheeler: false },
];

export function getCategoryMeta(category: string, customLabel?: string) {
  const found = VEHICLE_CATEGORIES.find((c) => c.id === category);
  if (found) {
    return {
      ...found,
      displayLabel: customLabel?.trim() ? customLabel.trim() : found.shortLabel,
    };
  }
  return {
    id: 'OTHER' as BikeCategory,
    label: customLabel || category || 'Vehicle',
    shortLabel: customLabel || category || 'Vehicle',
    displayLabel: customLabel?.trim() || category || 'Vehicle',
    badgeColor: 'bg-slate-700',
    isTwoWheeler: false,
  };
}

export function formatTransmissionLabel(transmission: string): string {
  switch (transmission) {
    case 'AUTOMATIC':
      return 'Automatic';
    case 'MANUAL':
      return 'Manual';
    case 'HYBRID':
      return 'Hybrid';
    case 'ELECTRIC':
      return 'Electric';
    default:
      return transmission || 'Automatic';
  }
}

export interface Booking {
  id: string;
  bookingReference: string;
  bikeId: string;
  bike: Bike;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  customerNicOrPassport: string;
  drivingLicenseNumber: string;
  pickupLocation: string;
  dropoffLocation: string;
  startDate: string;
  endDate: string;
  totalDays: number;
  dailyRateLkr: number;
  helmetsCount: number;
  helmetFeeLkr: number;
  totalAmountLkr: number;
  depositLkr: number;
  status: BookingStatus;
  notes?: string;
  createdAt: string;
}

export interface AdminStats {
  totalBikes: number;
  availableBikes: number;
  totalBookings: number;
  pendingBookings: number;
  activeRentals: number;
  totalRevenueLkr: number;
}
