-- ============================================================
--  Louage Tracker : database schema
-- ============================================================
DROP TABLE IF EXISTS password_resets, notifications, reports, reviews, queue_entries,
  trip_positions, payments, waitlist_entries, bookings, trips, routes,
  vehicles, station_managers, driver_profiles, users, stations CASCADE;

-- 1. STATIONS --------------------------------------------------
CREATE TABLE stations (
  id         SERIAL PRIMARY KEY,
  name       VARCHAR(100) NOT NULL UNIQUE,
  city       VARCHAR(100) NOT NULL,
  address    VARCHAR(200),
  latitude   DOUBLE PRECISION NOT NULL,
  longitude  DOUBLE PRECISION NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- 2. USERS (passenger, driver, manager, admin) ------------------
CREATE TABLE users (
  id            SERIAL PRIMARY KEY,
  first_name    VARCHAR(60) NOT NULL,
  last_name     VARCHAR(60) NOT NULL,
  email         VARCHAR(120) UNIQUE,
  phone         VARCHAR(20) UNIQUE,
  password_hash VARCHAR(100) NOT NULL,
  role          VARCHAR(20) NOT NULL
                CHECK (role IN ('passenger', 'driver', 'manager', 'admin')),
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMP NOT NULL DEFAULT NOW(),
  CHECK (email IS NOT NULL OR phone IS NOT NULL)
);

-- 3. DRIVER PROFILES (one per driver, verified by the admin) ----
CREATE TABLE driver_profiles (
  user_id        INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  license_number VARCHAR(30) NOT NULL UNIQUE,
  status         VARCHAR(20) NOT NULL DEFAULT 'pending'
                 CHECK (status IN ('pending', 'approved', 'rejected')),
  rating_avg     NUMERIC(2,1) NOT NULL DEFAULT 0,
  approved_at    TIMESTAMP
);

-- 4. STATION MANAGERS (which station a manager runs) ------------
CREATE TABLE station_managers (
  user_id    INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  station_id INTEGER NOT NULL REFERENCES stations(id) ON DELETE CASCADE
);

-- 5. VEHICLES ----------------------------------------------------
CREATE TABLE vehicles (
  id        SERIAL PRIMARY KEY,
  plate     VARCHAR(20) NOT NULL UNIQUE,
  driver_id INTEGER NOT NULL REFERENCES users(id),
  model     VARCHAR(60),
  capacity  INTEGER NOT NULL DEFAULT 8 CHECK (capacity BETWEEN 1 AND 9),
  status    VARCHAR(20) NOT NULL DEFAULT 'active'
            CHECK (status IN ('active', 'inactive', 'maintenance'))
);
CREATE UNIQUE INDEX one_vehicle_per_driver ON vehicles (driver_id);

-- 6. ROUTES -------------------------------------------------------
CREATE TABLE routes (
  id                     SERIAL PRIMARY KEY,
  origin_station_id      INTEGER NOT NULL REFERENCES stations(id),
  destination_station_id INTEGER NOT NULL REFERENCES stations(id),
  distance_km            NUMERIC(6,1) NOT NULL,
  base_duration_min      INTEGER NOT NULL,
  fare                   NUMERIC(6,2) NOT NULL,
  UNIQUE (origin_station_id, destination_station_id),
  CHECK (origin_station_id <> destination_station_id)
);

-- 7. TRIPS --------------------------------------------------------
CREATE TABLE trips (
  id                  SERIAL PRIMARY KEY,
  vehicle_id          INTEGER NOT NULL REFERENCES vehicles(id),
  route_id            INTEGER NOT NULL REFERENCES routes(id),
  status              VARCHAR(20) NOT NULL DEFAULT 'waiting'
                      CHECK (status IN ('waiting', 'boarding', 'departed', 'arrived', 'cancelled')),
  seats_total         INTEGER NOT NULL DEFAULT 8,
  scheduled_departure TIMESTAMP NOT NULL,
  departed_at         TIMESTAMP,
  arrived_at          TIMESTAMP
);

-- 8. BOOKINGS (passenger_id is empty for walk-in passengers) -----
CREATE TABLE bookings (
  id              SERIAL PRIMARY KEY,
  trip_id         INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  passenger_id    INTEGER REFERENCES users(id),
  seats           INTEGER NOT NULL CHECK (seats BETWEEN 1 AND 8),
  status          VARCHAR(20) NOT NULL DEFAULT 'locked'
                  CHECK (status IN ('locked', 'confirmed', 'cancelled', 'used', 'no_show')),
  source          VARCHAR(20) NOT NULL DEFAULT 'online'
                  CHECK (source IN ('online', 'walk_in')),
  payment_method  VARCHAR(20) NOT NULL DEFAULT 'on_board'
                  CHECK (payment_method IN ('card', 'on_board')),
  payment_status  VARCHAR(20) NOT NULL DEFAULT 'pending'
                  CHECK (payment_status IN ('pending', 'paid', 'refunded')),
  total_price     NUMERIC(8,2) NOT NULL DEFAULT 0,
  qr_token        VARCHAR(64) NOT NULL UNIQUE DEFAULT gen_random_uuid()::text,
  lock_expires_at TIMESTAMP,
  created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
  CHECK (source = 'walk_in' OR passenger_id IS NOT NULL)
);
-- 8b. PAYMENTS (card payments made through Stripe) ----------------
CREATE TABLE payments (
  id                       SERIAL PRIMARY KEY,
  booking_id               INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  provider                 VARCHAR(20) NOT NULL DEFAULT 'stripe',
  stripe_session_id        VARCHAR(120) UNIQUE,
  stripe_payment_intent_id VARCHAR(120) UNIQUE,
  amount                   NUMERIC(8,2) NOT NULL,
  currency                 CHAR(3) NOT NULL DEFAULT 'TND',
  status                   VARCHAR(20) NOT NULL DEFAULT 'pending'
                           CHECK (status IN ('pending', 'succeeded', 'failed', 'refunded')),
  created_at               TIMESTAMP NOT NULL DEFAULT NOW()
);

-- 8c. WAITLIST (passengers waiting for a seat on a full louage) ---
CREATE TABLE waitlist_entries (
  id         SERIAL PRIMARY KEY,
  trip_id    INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  seats      INTEGER NOT NULL CHECK (seats BETWEEN 1 AND 8),
  status     VARCHAR(20) NOT NULL DEFAULT 'waiting'
             CHECK (status IN ('waiting', 'notified', 'expired')),
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (trip_id, user_id)
);

-- 9. TRIP POSITIONS (GPS points sent by the driver) --------------
CREATE TABLE trip_positions (
  id          BIGSERIAL PRIMARY KEY,
  trip_id     INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  latitude    DOUBLE PRECISION NOT NULL,
  longitude   DOUBLE PRECISION NOT NULL,
  speed_kmh   NUMERIC(5,1),
  heading     INTEGER,
  recorded_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- 10. QUEUE ENTRIES (virtual queue at a station, per destination)
CREATE TABLE queue_entries (
  id                     SERIAL PRIMARY KEY,
  station_id             INTEGER NOT NULL REFERENCES stations(id),
  destination_station_id INTEGER NOT NULL REFERENCES stations(id),
  vehicle_id             INTEGER NOT NULL REFERENCES vehicles(id),
  trip_id                INTEGER REFERENCES trips(id) ON DELETE CASCADE,
  position               INTEGER NOT NULL,
  status                 VARCHAR(20) NOT NULL DEFAULT 'waiting'
                         CHECK (status IN ('waiting', 'called', 'left')),
  joined_at              TIMESTAMP NOT NULL DEFAULT NOW()
);

-- 11. REVIEWS -----------------------------------------------------
CREATE TABLE reviews (
  id           SERIAL PRIMARY KEY,
  trip_id      INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  passenger_id INTEGER NOT NULL REFERENCES users(id),
  rating       INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment      TEXT,
  created_at   TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (trip_id, passenger_id)
);

-- 12. REPORTS (incidents) ----------------------------------------
CREATE TABLE reports (
  id          SERIAL PRIMARY KEY,
  reporter_id INTEGER NOT NULL REFERENCES users(id),
  trip_id     INTEGER REFERENCES trips(id) ON DELETE SET NULL,
  type        VARCHAR(30) NOT NULL
              CHECK (type IN ('overcharging', 'unsafe_driving', 'delay', 'other')),
  description TEXT NOT NULL,
  status      VARCHAR(20) NOT NULL DEFAULT 'open'
              CHECK (status IN ('open', 'in_review', 'resolved')),
  created_at  TIMESTAMP NOT NULL DEFAULT NOW()
);

-- 13. NOTIFICATIONS ------------------------------------------------
CREATE TABLE notifications (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type       VARCHAR(30) NOT NULL
             CHECK (type IN ('booking_confirmed', 'nearly_full', 'departing_soon',
                             'driver_arriving', 'delay', 'arrived')),
  message    VARCHAR(255) NOT NULL,
  is_read    BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);


-- 14. PASSWORD RESETS (one-time tokens, only the hash is stored) ---
CREATE TABLE password_resets (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expires_at TIMESTAMP NOT NULL,
  used_at    TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- INDEXES (make frequent searches faster) -------------------------
CREATE INDEX idx_trips_departure   ON trips (scheduled_departure);
CREATE INDEX idx_trips_route       ON trips (route_id);
CREATE INDEX idx_bookings_trip     ON bookings (trip_id);
CREATE INDEX idx_bookings_user     ON bookings (passenger_id);
CREATE INDEX idx_positions_trip    ON trip_positions (trip_id, recorded_at DESC);
CREATE INDEX idx_notifications_usr ON notifications (user_id, is_read);
CREATE INDEX idx_payments_booking   ON payments (booking_id);
CREATE INDEX idx_waitlist_trip      ON waitlist_entries (trip_id);