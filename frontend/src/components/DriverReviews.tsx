import { useEffect, useState } from 'react';
import { api } from '../api';
import Stars from './Stars';

type Summary = {
  average: number;
  count: number;
  recent: { rating: number; comment: string | null; createdAt: string; passengerFirstName: string; from: string; to: string }[];
};

/** F27: the driver sees his average score and the latest comments. */
export default function DriverReviews() {
  const [data, setData] = useState<Summary | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      try {
        setData(await api<Summary>('/reviews/driver'));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Chargement impossible.');
      }
    }
    void load();
  }, []);

  return (
    <div className="card">
      <h2>Avis des passagers</h2>
      {error && <p className="msg err">{error}</p>}
      {!data ? (
        !error && <p className="empty-note">Chargement...</p>
      ) : data.count === 0 ? (
        <p className="empty-note">Aucun avis pour le moment. Les passagers peuvent vous noter après chaque trajet.</p>
      ) : (
        <>
          <div className="rating-summary">
            <strong>{data.average.toFixed(1)}</strong>
            <div>
              <Stars value={data.average} size={20} />
              <p className="panel-sub">
                {data.count} avis
              </p>
            </div>
          </div>
          <ul className="review-list">
            {data.recent.map((r, i) => (
              <li key={i}>
                <div className="review-head">
                  <Stars value={r.rating} size={14} />
                  <span className="panel-sub">
                    {r.passengerFirstName} · {r.from} → {r.to} · {r.createdAt}
                  </span>
                </div>
                {r.comment && <p>{r.comment}</p>}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
