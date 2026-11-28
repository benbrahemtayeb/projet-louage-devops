export type Station = {
  id: number;
  name: string;
  city: string;
  latitude: number;
  longitude: number;
};

export type TripStatus = 'waiting' | 'boarding' | 'departed' | 'arrived';

export type Trip = {
  id: number;
  plate: string;
  driver: string;
  rating: number;
  from: string;
  to: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  eta: string; // HH:MM (arrival)
  price: number; // TND
  seatsTotal: number;
  seatsLeft: number;
  status: TripStatus;
  latitude: number;
  longitude: number;
};

export function effectiveTripStatus(trip: Trip, now = Date.now()): TripStatus {
  if (trip.status === 'arrived') return 'arrived';

  const departure = new Date(`${trip.date}T${trip.time}`).getTime();
  let arrival = new Date(`${trip.date}T${trip.eta}`).getTime();
  if (arrival < departure) arrival += 24 * 60 * 60 * 1000;
  if (now >= arrival) return 'arrived';
  if (now >= departure) return 'departed';
  return trip.status === 'boarding' ? 'boarding' : 'waiting';
}

export type Role = 'passenger' | 'driver' | 'manager' | 'admin';
export type DriverStatus = 'pending' | 'approved' | 'rejected';

export type User = {
  id: number;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  role: Role;
  createdAt: string;
  driverStatus: DriverStatus | null;
  licenseNumber: string | null;
  ratingAvg: number | null;
  stationId: number | null;
  stationName: string | null;
};

/** Incident report types (F28), shared by the passenger form and the admin tab. */
export const reportTypeLabels: Record<string, string> = {
  overcharging: 'Prix abusif / supplément demandé',
  unsafe_driving: 'Conduite dangereuse',
  delay: 'Retard important',
  other: 'Autre problème',
};

/** Every report type, for display (incident types + the two support types). */
export const reportTypeDisplay: Record<string, string> = {
  ...reportTypeLabels,
  bug: 'Bug de l’application',
  account: 'Problème de compte',
};

export type ReportStatus = 'open' | 'in_review' | 'resolved';

export const reportStatusDisplay: Record<ReportStatus, { text: string; cls: string }> = {
  open: { text: 'Ouvert', cls: 'red' },
  in_review: { text: 'En cours d’examen', cls: 'orange' },
  resolved: { text: 'Résolu', cls: 'green' },
};
