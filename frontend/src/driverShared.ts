/** Types and labels shared by the driver pages (Mon louage, Historique). */

export type DriverTrip = {
  id: number;
  status: string;
  seatsTotal: number;
  seatsLeft: number;
  scheduledDeparture: string;
  eta: string;
  plate: string;
  from: string;
  to: string;
  bookings: { id: number; passenger: string; seats: number; status: string; paymentMethod: string; totalPrice: number }[];
  canBoard: boolean;
  boardingOpensAt: string;
};

export const tripStatusLabels: Record<string, string> = {
  waiting: 'En attente',
  boarding: 'Embarquement',
  departed: 'En route',
  arrived: 'Arrivé',
  cancelled: 'Annulé',
};

export const bookingStatusLabels: Record<string, string> = {
  locked: 'paiement en attente',
  confirmed: 'confirmée',
  used: 'terminée',
  no_show: 'absent',
};
