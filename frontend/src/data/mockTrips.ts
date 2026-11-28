import type { Trip } from '../types';

// TEMPORARY DATA: replaced by the real API (GET /trips) in Sprint 3.
function dayOffset(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().split('T')[0];
}

type Seed = Omit<Trip, 'date' | 'seatsTotal'> & { day: number };

const seeds: Seed[] = [
  { id: 1, plate: '245 TUN 8812', driver: 'Mohamed Trabelsi', rating: 4.7, from: 'Tunis', to: 'Sousse', day: 0, time: '08:30', eta: '10:20', price: 14, seatsLeft: 3, status: 'waiting', latitude: 36.81, longitude: 10.15 },
  { id: 2, plate: '198 TUN 4471', driver: 'Karim Ben Salah', rating: 4.5, from: 'Tunis', to: 'Sousse', day: 0, time: '09:15', eta: '11:05', price: 14, seatsLeft: 0, status: 'waiting', latitude: 36.81, longitude: 10.15 },
  { id: 3, plate: '301 TUN 2290', driver: 'Slim Jebali', rating: 4.8, from: 'Tunis', to: 'Sfax', day: 0, time: '08:00', eta: '11:15', price: 22, seatsLeft: 5, status: 'boarding', latitude: 36.81, longitude: 10.15 },
  { id: 4, plate: '176 TUN 9034', driver: 'Walid Gharbi', rating: 4.6, from: 'Sousse', to: 'Tunis', day: 0, time: '07:45', eta: '09:35', price: 14, seatsLeft: 2, status: 'departed', latitude: 36.3, longitude: 10.38 },
  { id: 5, plate: '222 TUN 6150', driver: 'Anis Mejri', rating: 4.4, from: 'Sfax', to: 'Djerba', day: 0, time: '10:00', eta: '12:30', price: 18, seatsLeft: 4, status: 'waiting', latitude: 34.74, longitude: 10.76 },
  { id: 6, plate: '254 TUN 7713', driver: 'Hichem Khelifi', rating: 4.9, from: 'Djerba', to: 'Sfax', day: 0, time: '09:30', eta: '12:00', price: 18, seatsLeft: 6, status: 'boarding', latitude: 33.88, longitude: 10.86 },
  { id: 7, plate: '187 TUN 3326', driver: 'Rami Ayari', rating: 4.3, from: 'Monastir', to: 'Tunis', day: 0, time: '11:00', eta: '13:00', price: 15, seatsLeft: 7, status: 'waiting', latitude: 35.77, longitude: 10.83 },
  { id: 8, plate: '263 TUN 5589', driver: 'Fathi Dridi', rating: 4.7, from: 'Tunis', to: 'Djerba', day: 0, time: '06:30', eta: '12:40', price: 35, seatsLeft: 1, status: 'departed', latitude: 34.95, longitude: 10.7 },
  { id: 9, plate: '209 TUN 1148', driver: 'Nabil Hamdi', rating: 4.2, from: 'Sousse', to: 'Sfax', day: 0, time: '13:00', eta: '14:50', price: 9, seatsLeft: 5, status: 'waiting', latitude: 35.82, longitude: 10.63 },
  { id: 10, plate: '231 TUN 8467', driver: 'Sofien Zouari', rating: 4.6, from: 'Tunis', to: 'Monastir', day: 0, time: '16:00', eta: '17:50', price: 15, seatsLeft: 4, status: 'waiting', latitude: 36.81, longitude: 10.15 },
  { id: 11, plate: '245 TUN 8812', driver: 'Mohamed Trabelsi', rating: 4.7, from: 'Tunis', to: 'Sousse', day: 0, time: '18:30', eta: '20:20', price: 14, seatsLeft: 3, status: 'waiting', latitude: 36.81, longitude: 10.15 },
  { id: 12, plate: '212 TUN 7745', driver: 'Marouane Saidi', rating: 4.5, from: 'Tunis', to: 'Sousse', day: 1, time: '07:00', eta: '08:50', price: 14, seatsLeft: 8, status: 'waiting', latitude: 36.81, longitude: 10.15 },
  { id: 13, plate: '276 TUN 3902', driver: 'Slim Jebali', rating: 4.8, from: 'Sousse', to: 'Tunis', day: 1, time: '08:00', eta: '09:50', price: 14, seatsLeft: 8, status: 'waiting', latitude: 35.82, longitude: 10.63 },
];

export const mockTrips: Trip[] = seeds.map(({ day, ...t }) => ({
  ...t,
  date: dayOffset(day),
  seatsTotal: 8,
}));
