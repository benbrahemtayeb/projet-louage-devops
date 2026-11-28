import { useEffect, useState } from 'react';
import { api } from '../../api';

type Stats = {
  totals: {
    passengers: number;
    drivers: number;
    trips: number;
    tripsCompleted: number;
    bookings: number;
    revenue: number;
    reviews: number;
    avgRating: number;
    openReports: number;
  };
  tripsPerRoute: { from: string; to: string; trips: number; passengers: number }[];
  peakHours: { hour: number; passengers: number }[];
  demandByCity: { city: string; passengers: number }[];
  punctuality: { departed: number; onTime: number; percent: number | null };
  fillRate: number;
  ratingDistribution: { rating: number; count: number }[];
  reportsByType: { type: string; count: number }[];
};

const typeLabels: Record<string, string> = {
  overcharging: 'Prix abusif',
  unsafe_driving: 'Conduite dangereuse',
  delay: 'Retard',
  other: 'Autre',
  bug: 'Bug',
  account: 'Compte',
};

/** A list of horizontal bars drawn with plain CSS (no chart library). */
function BarList({ rows, unit }: { rows: { label: string; value: number }[]; unit: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (rows.length === 0) return <p className="empty-note">Pas encore de données.</p>;
  return (
    <div className="bar-list">
      {rows.map((r) => (
        <div className="bar-row" key={r.label}>
          <span className="bar-label">{r.label}</span>
          <span className="bar-track">
            <span className="bar-fill" style={{ width: `${(r.value / max) * 100}%` }} />
          </span>
          <span className="bar-value">
            {r.value} {unit}
          </span>
        </div>
      ))}
    </div>
  );
}

export default function StatsTab() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      try {
        setStats(await api<Stats>('/admin/stats'));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Chargement impossible.');
      }
    }
    void load();
  }, []);

  if (error) return <p className="msg err">{error}</p>;
  if (!stats) return <p className="empty-note">Chargement des statistiques...</p>;

  const t = stats.totals;
  const tiles: [string, string][] = [
    ['Passagers inscrits', String(t.passengers)],
    ['Chauffeurs approuvés', String(t.drivers)],
    ['Trajets programmés', String(t.trips)],
    ['Trajets terminés', String(t.tripsCompleted)],
    ['Réservations', String(t.bookings)],
    ['Recettes encaissées', `${t.revenue} TND`],
    ['Taux de remplissage', `${stats.fillRate} %`],
    ['Ponctualité', stats.punctuality.percent === null ? '—' : `${stats.punctuality.percent} %`],
    ['Note moyenne', t.reviews ? `${t.avgRating.toFixed(1)} / 5` : '—'],
    ['Signalements à traiter', String(t.openReports)],
  ];

  return (
    <>
      <div className="card">
        <h2>Vue d’ensemble</h2>
        <p className="panel-sub">
          Ponctualité : part des départs effectués au plus 5 minutes après l’heure prévue ({stats.punctuality.onTime} sur{' '}
          {stats.punctuality.departed}). Remplissage : places réservées sur les places offertes, pour les trajets partis.
        </p>
        <div className="stat-grid">
          {tiles.map(([label, value]) => (
            <div className="stat-tile" key={label}>
              <span>{label}</span>
              <strong>{value}</strong>
            </div>
          ))}
        </div>
      </div>

      <div className="stats-columns">
        <div className="card">
          <h2>Trajets par ligne</h2>
          <BarList rows={stats.tripsPerRoute.map((r) => ({ label: `${r.from} → ${r.to}`, value: r.trips }))} unit="trajet(s)" />
        </div>
        <div className="card">
          <h2>Heures de pointe</h2>
          <p className="panel-sub">Passagers par heure de départ.</p>
          <BarList rows={stats.peakHours.map((h) => ({ label: `${String(h.hour).padStart(2, '0')}h`, value: h.passengers }))} unit="pass." />
        </div>
        <div className="card">
          <h2>Demande par ville de départ</h2>
          <BarList rows={stats.demandByCity.map((c) => ({ label: c.city, value: c.passengers }))} unit="pass." />
        </div>
        <div className="card">
          <h2>Notes des passagers</h2>
          <BarList
            rows={[5, 4, 3, 2, 1].map((n) => ({
              label: `${n} ★`,
              value: stats.ratingDistribution.find((d) => d.rating === n)?.count ?? 0,
            }))}
            unit="avis"
          />
        </div>
        <div className="card">
          <h2>Signalements par type</h2>
          <BarList rows={stats.reportsByType.map((r) => ({ label: typeLabels[r.type] ?? r.type, value: r.count }))} unit="" />
        </div>
      </div>
    </>
  );
}
