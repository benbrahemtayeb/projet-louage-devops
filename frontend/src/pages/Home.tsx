import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  FaCalendarAlt,
  FaExchangeAlt,
  FaMapMarkerAlt,
  FaQrcode,
  FaRedo,
  FaRoute,
  FaSearch,
  FaSlidersH,
  FaTaxi,
  FaTicketAlt,
  FaUsers,
} from 'react-icons/fa';
import TripCard from '../components/TripCard';
import MapView from '../components/MapView';
import { effectiveTripStatus } from '../types';
import type { Station, Trip } from '../types';
import '../css/Home.css';

const API = 'http://localhost:3000';

type Search = { from: string; to: string; date: string; seats: number };
type TimeSlot = 'all' | 'morning' | 'afternoon' | 'evening';
type Sort = 'time' | 'price' | 'seats' | 'rating';

function todayISO(): string {
  return new Date().toISOString().split('T')[0];
}

function inSlot(time: string, slot: TimeSlot): boolean {
  const hour = Number(time.split(':')[0]);
  if (slot === 'morning') return hour < 12;
  if (slot === 'afternoon') return hour >= 12 && hour < 18;
  if (slot === 'evening') return hour >= 18;
  return true;
}

export default function Home() {
  const [stations, setStations] = useState<Station[]>([]);
  const [apiError, setApiError] = useState(false);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [tripsLoading, setTripsLoading] = useState(true);
  const [tripsError, setTripsError] = useState(false);

  // search form (F5)
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [date, setDate] = useState(todayISO());
  const [seats, setSeats] = useState(1);
  const [search, setSearch] = useState<Search | null>(null);
  const [formError, setFormError] = useState('');

  // filters (F6)
  const [slot, setSlot] = useState<TimeSlot>('all');
  const [maxPrice, setMaxPrice] = useState(40);
  const [minRating, setMinRating] = useState(0);
  const [sort, setSort] = useState<Sort>('time');
  const [now, setNow] = useState(() => Date.now());

  const resultsRef = useRef<HTMLElement>(null);

  useEffect(() => {
    fetch(`${API}/stations`)
      .then((res) => res.json())
      .then((data: Station[]) => setStations(data))
      .catch(() => setApiError(true));
  }, []);

  const loadTrips = useCallback(() => {
    fetch(`${API}/trips`)
      .then((res) => {
        if (!res.ok) throw new Error('trips');
        return res.json();
      })
      .then((data: Trip[]) => {
        setTrips(data);
        setTripsError(false);
      })
      .catch(() => setTripsError(true))
      .finally(() => setTripsLoading(false));
  }, []);

  useEffect(() => {
    loadTrips();
    // seats change when other passengers book or cancel: refresh every 30 seconds
    const timer = window.setInterval(loadTrips, 10_000);
    return () => window.clearInterval(timer);
  }, [loadTrips]);

  const cities = useMemo(
    () => Array.from(new Set(stations.map((s) => s.city))).sort(),
    [stations],
  );

  const results = useMemo(() => {
    const list = trips.filter((t) => {
      const status = effectiveTripStatus(t, now);
      if (status === 'arrived') return false;
      if (search) {
        if (search.from && t.from !== search.from) return false;
        if (search.to && t.to !== search.to) return false;
        if (search.date && t.date !== search.date) return false;
        if (t.seatsLeft < search.seats && status !== 'departed') return false;
      }
      if (!inSlot(t.time, slot)) return false;
      if (t.price > maxPrice) return false;
      if (t.rating < minRating) return false;
      return true;
    });

    const sorters: Record<Sort, (a: (typeof list)[0], b: (typeof list)[0]) => number> = {
      time: (a, b) => (a.date + a.time).localeCompare(b.date + b.time),
      price: (a, b) => a.price - b.price,
      seats: (a, b) => b.seatsLeft - a.seatsLeft,
      rating: (a, b) => b.rating - a.rating,
    };
    return [...list].sort(sorters[sort]);
  }, [trips, search, slot, maxPrice, minRating, sort, now]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const todayTrips = trips.filter((t) => t.date === todayISO());
  const totalSeats = todayTrips.reduce((sum, t) => sum + t.seatsLeft, 0);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (from && to && from === to) {
      setFormError('Le départ et la destination doivent être différents.');
      return;
    }
    setFormError('');
    setSearch({ from, to, date, seats });
    resultsRef.current?.scrollIntoView({ behavior: 'smooth' });
  }

  function swap() {
    setFrom(to);
    setTo(from);
  }

  function resetAll() {
    setFrom('');
    setTo('');
    setDate(todayISO());
    setSeats(1);
    setSearch(null);
    setSlot('all');
    setMaxPrice(40);
    setMinRating(0);
    setSort('time');
    setFormError('');
  }

  return (
    <div className="home">
      {/* HERO + SEARCH */}
      <section className="hero">
        <div className="container hero-inner">
          <h1>Trouvez votre louage, réservez votre place, suivez-le en direct</h1>
          <p>
            Consultez les louages en attente dans les stations, voyez les places restantes,
            réservez en ligne et suivez votre trajet sur la carte.
          </p>

          <form className="search" onSubmit={handleSubmit}>
            <label>
              <span>
                <FaMapMarkerAlt /> Départ
              </span>
              <select value={from} onChange={(e) => setFrom(e.target.value)}>
                <option value="">Toutes les villes</option>
                {cities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <button type="button" className="swap" onClick={swap} aria-label="Inverser">
              <FaExchangeAlt />
            </button>

            <label>
              <span>
                <FaMapMarkerAlt /> Destination
              </span>
              <select value={to} onChange={(e) => setTo(e.target.value)}>
                <option value="">Toutes les villes</option>
                {cities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <span>
                <FaCalendarAlt /> Date
              </span>
              <input
                type="date"
                min={todayISO()}
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>

            <label>
              <span>
                <FaUsers /> Places
              </span>
              <select value={seats} onChange={(e) => setSeats(Number(e.target.value))}>
                {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>

            <button type="submit" className="search-btn">
              <FaSearch /> Rechercher
            </button>
          </form>

          {formError && <p className="form-error">{formError}</p>}
          {apiError && (
            <p className="form-error">
              Les stations n'ont pas pu être chargées. Vérifiez que le serveur est démarré.
            </p>
          )}
        </div>
      </section>

      {/* STATS */}
      <section className="container stats">
        <div className="stat">
          <strong>{todayTrips.length}</strong>
          <span>Louages aujourd'hui</span>
        </div>
        <div className="stat">
          <strong>{totalSeats}</strong>
          <span>Places disponibles</span>
        </div>
        <div className="stat">
          <strong>{stations.length}</strong>
          <span>Stations</span>
        </div>
        <div className="stat">
          <strong>{cities.length}</strong>
          <span>Villes desservies</span>
        </div>
      </section>

      {/* RESULTS */}
      <section id="louages" className="container section" ref={resultsRef}>
        <div className="section-head">
          <div>
            <h2>Louages disponibles</h2>
            <p>
              {results.length} louage{results.length > 1 ? 's' : ''} trouvé
              {results.length > 1 ? 's' : ''}
              {search?.from && ` au départ de ${search.from}`}
              {search?.to && ` vers ${search.to}`}
            </p>
          </div>
          <button className="reset-btn" onClick={resetAll}>
            <FaRedo /> Réinitialiser
          </button>
        </div>

        <div className="filters">
          <span className="filters-title">
            <FaSlidersH /> Filtres
          </span>

          <label>
            Heure de départ
            <select value={slot} onChange={(e) => setSlot(e.target.value as TimeSlot)}>
              <option value="all">Toute la journée</option>
              <option value="morning">Matin (avant 12h)</option>
              <option value="afternoon">Après-midi (12h à 18h)</option>
              <option value="evening">Soir (après 18h)</option>
            </select>
          </label>

          <label>
            Prix maximum : {maxPrice} TND
            <input
              type="range"
              min={5}
              max={40}
              step={1}
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
            />
          </label>

          <label>
            Note du chauffeur
            <select value={minRating} onChange={(e) => setMinRating(Number(e.target.value))}>
              <option value={0}>Toutes</option>
              <option value={4}>4,0 et plus</option>
              <option value={4.5}>4,5 et plus</option>
            </select>
          </label>

          <label>
            Trier par
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
              <option value="time">Heure de départ</option>
              <option value="price">Prix</option>
              <option value="seats">Places restantes</option>
              <option value="rating">Note</option>
            </select>
          </label>
        </div>

        {tripsLoading ? (
          <div className="empty">
            <h3>Chargement des louages...</h3>
          </div>
        ) : tripsError ? (
          <div className="empty">
            <h3>Impossible de charger les louages</h3>
            <p>Vérifiez que le serveur est démarré, puis rechargez la page.</p>
          </div>
        ) : results.length > 0 ? (
          <div className="trip-grid">
            {results.map((t) => (
              <TripCard key={t.id} trip={t} onBooked={loadTrips} />
            ))}
          </div>
        ) : (
          <div className="empty">
            <FaTaxi />
            <h3>Aucun louage ne correspond à votre recherche</h3>
            <p>Essayez une autre date, un autre horaire ou réinitialisez les filtres.</p>
          </div>
        )}
      </section>

      {/* MAP */}
      <section id="carte" className="container section">
        <div className="section-head">
          <div>
            <h2>Carte des stations et des louages</h2>
            <p>Les stations du réseau et les louages actuellement en route.</p>
          </div>
        </div>
        <MapView stations={stations} trips={trips} />
      </section>

      {/* HOW IT WORKS */}
      <section id="comment" className="how">
        <div className="container">
          <h2 className="center">Comment ça marche</h2>
          <p className="center sub">Quatre étapes pour voyager sans attendre.</p>
          <div className="steps">
            <div className="step">
              <span className="step-num">1</span>
              <FaSearch />
              <h3>Recherchez</h3>
              <p>Choisissez votre trajet, la date et le nombre de places.</p>
            </div>
            <div className="step">
              <span className="step-num">2</span>
              <FaTicketAlt />
              <h3>Réservez</h3>
              <p>Votre place est bloquée pendant la confirmation, sans double réservation.</p>
            </div>
            <div className="step">
              <span className="step-num">3</span>
              <FaQrcode />
              <h3>Recevez votre billet</h3>
              <p>Un billet avec code QR, validé par le chauffeur à l'embarquement.</p>
            </div>
            <div className="step">
              <span className="step-num">4</span>
              <FaRoute />
              <h3>Suivez en direct</h3>
              <p>Position du louage et heure d'arrivée estimée, mises à jour en continu.</p>
            </div>
          </div>
        </div>
      </section>



      {/* CTA */}
      <section className="container">
        <div className="cta">
          <div>
            <h2>Vous êtes chauffeur ou responsable de station ?</h2>
            <p>Gérez vos départs, vos places et vos trajets depuis un seul tableau de bord.</p>
          </div>
          <Link to="/register" className="cta-btn">
            Créer un compte professionnel
          </Link>
        </div>
      </section>
    </div>
  );
}
