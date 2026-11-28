-- ============================================================
--  Louage Tracker : demo data
--  Password of every demo account: Louage123!
-- ============================================================

\set demo_hash '$2b$10$zvfXqg8h3i3rVqYzgBSqj.4o5/m0B8SbxpnUF.VO7amPNfx0.WQSW'

-- STATIONS (9) -------------------------------------------------
INSERT INTO stations (name, city, address, latitude, longitude) VALUES
 ('Station Bab Saadoun',   'Tunis',    'Bab Saadoun, Tunis',            36.8105, 10.1637),
 ('Station Bab Jedid',     'Sousse',   'Avenue Mohamed V, Sousse',      35.8223, 10.6366),
 ('Station Sfax',          'Sfax',     'Route de Gabes, Sfax',          34.7406, 10.7603),
 ('Station Houmt Souk',    'Djerba',   'Houmt Souk, Djerba',            33.8750, 10.8570),
 ('Station Monastir',      'Monastir', 'Avenue de la Republique',       35.7643, 10.8113),
 ('Station Nabeul',        'Nabeul',   'Avenue Habib Thameur, Nabeul',  36.4513, 10.7357),
 ('Station Gabes',         'Gabes',    'Avenue Farhat Hached, Gabes',   33.8815, 10.0982),
 ('Station Kairouan',      'Kairouan', 'Route de Tunis, Kairouan',      35.6781, 10.0963),
 ('Station Bizerte',       'Bizerte',  'Avenue Habib Bourguiba',        37.2744,  9.8739);

-- USERS (23) : 1 admin, 6 managers, 8 drivers, 8 passengers -----
INSERT INTO users (first_name, last_name, email, phone, password_hash, role) VALUES
 ('Admin',    'Louage',    'admin@louage.tn',          '+21670000000', :'demo_hash', 'admin'),
 ('Sami',     'Baccouche', 'sami.baccouche@louage.tn', '+21671100001', :'demo_hash', 'manager'),
 ('Leila',    'Mansouri',  'leila.mansouri@louage.tn', '+21673100002', :'demo_hash', 'manager'),
 ('Youssef',  'Chaabane',  'youssef.chaabane@louage.tn','+21674100003',:'demo_hash', 'manager'),
 ('Hatem',    'Ouali',     'hatem.ouali@louage.tn',    '+21675100004', :'demo_hash', 'manager'),
 ('Imen',     'Gharbi',    'imen.gharbi@louage.tn',    '+21673100005', :'demo_hash', 'manager'),
 ('Raouf',    'Mejri',     'raouf.mejri@louage.tn',    '+21672100006', :'demo_hash', 'manager'),
 ('Mohamed',  'Trabelsi',  'mohamed.trabelsi@mail.tn', '+21620111001', :'demo_hash', 'driver'),
 ('Karim',    'Ben Salah', 'karim.bensalah@mail.tn',   '+21620111002', :'demo_hash', 'driver'),
 ('Slim',     'Jebali',    'slim.jebali@mail.tn',      '+21620111003', :'demo_hash', 'driver'),
 ('Walid',    'Gharbi',    'walid.gharbi@mail.tn',     '+21620111004', :'demo_hash', 'driver'),
 ('Anis',     'Mejri',     'anis.mejri@mail.tn',       '+21620111005', :'demo_hash', 'driver'),
 ('Hichem',   'Khelifi',   'hichem.khelifi@mail.tn',   '+21620111006', :'demo_hash', 'driver'),
 ('Fathi',    'Dridi',     'fathi.dridi@mail.tn',      '+21620111007', :'demo_hash', 'driver'),
 ('Rami',     'Ayari',     'rami.ayari@mail.tn',       '+21620111008', :'demo_hash', 'driver'),
 ('Amel',     'Ben Youssef','amel.benyoussef@mail.tn', '+21650222001', :'demo_hash', 'passenger'),
 ('Yassine',  'Hammami',   'yassine.hammami@mail.tn',  '+21650222002', :'demo_hash', 'passenger'),
 ('Sarra',    'Kefi',      'sarra.kefi@mail.tn',       '+21650222003', :'demo_hash', 'passenger'),
 ('Ahmed',    'Bouazizi',  'ahmed.bouazizi@mail.tn',   '+21650222004', :'demo_hash', 'passenger'),
 ('Nour',     'Ferchichi', 'nour.ferchichi@mail.tn',   '+21650222005', :'demo_hash', 'passenger'),
 ('Oussama',  'Tlili',     'oussama.tlili@mail.tn',    '+21650222006', :'demo_hash', 'passenger'),
 ('Meriem',   'Zouari',    NULL,                       '+21650222007', :'demo_hash', 'passenger'),
 ('Bilel',    'Slimani',   'bilel.slimani@mail.tn',    '+21650222008', :'demo_hash', 'passenger');


INSERT INTO station_managers (user_id, station_id) VALUES
 (2, 1), (3, 2), (4, 3), (5, 4), (6, 5), (7, 6);

-- DRIVER PROFILES (users 8 to 15) ----------------------------------
INSERT INTO driver_profiles (user_id, license_number, status, rating_avg, approved_at) VALUES
 (8,  'TN-LIC-100234', 'approved', 4.7, NOW() - INTERVAL '90 days'),
 (9,  'TN-LIC-100871', 'approved', 4.5, NOW() - INTERVAL '80 days'),
 (10, 'TN-LIC-101459', 'approved', 4.8, NOW() - INTERVAL '75 days'),
 (11, 'TN-LIC-102003', 'approved', 4.6, NOW() - INTERVAL '60 days'),
 (12, 'TN-LIC-102788', 'approved', 4.4, NOW() - INTERVAL '45 days'),
 (13, 'TN-LIC-103345', 'approved', 4.9, NOW() - INTERVAL '40 days'),
 (14, 'TN-LIC-103912', 'approved', 4.7, NOW() - INTERVAL '30 days'),
 (15, 'TN-LIC-104420', 'pending',  0,   NULL);

-- VEHICLES (7) --------------------------------------------------------
INSERT INTO vehicles (plate, driver_id, model, capacity, status) VALUES
 ('245 TUN 8812', 8,  'Peugeot 508',    8, 'active'),
 ('198 TUN 4471', 9,  'Kia Cerato',     8, 'active'),
 ('301 TUN 2290', 10, 'Peugeot 508',    8, 'active'),
 ('176 TUN 9034', 11, 'Hyundai Elantra',8, 'active'),
 ('222 TUN 6150', 12, 'Peugeot 301',    8, 'active'),
 ('254 TUN 7713', 13, 'Kia Cerato',     8, 'active'),
 ('263 TUN 5589', 14, 'Peugeot 508',    8, 'active');

-- ROUTES (12) : station ids 1 Tunis, 2 Sousse, 3 Sfax, 4 Djerba,
--               5 Monastir, 6 Nabeul, 7 Gabes, 8 Kairouan, 9 Bizerte
INSERT INTO routes (origin_station_id, destination_station_id, distance_km, base_duration_min, fare) VALUES
 (1, 2, 143.0, 110, 14.00),
 (2, 1, 143.0, 110, 14.00),
 (1, 3, 270.0, 195, 22.00),
 (3, 4, 270.0, 150, 18.00),
 (4, 3, 270.0, 150, 18.00),
 (5, 1, 160.0, 120, 15.00),
 (1, 5, 160.0, 120, 15.00),
 (1, 4, 500.0, 370, 35.00),
 (2, 3, 130.0, 110,  9.00),
 (1, 6,  66.0,  60,  6.00),
 (1, 8, 155.0, 120, 12.00),
 (1, 9,  66.0,  60,  6.00);

-- TRIPS (17) : today, tomorrow and yesterday (dates stay fresh) --------
INSERT INTO trips (vehicle_id, route_id, status, scheduled_departure, departed_at, arrived_at) VALUES
 (1, 1, 'waiting',  CURRENT_DATE + TIME '08:30', NULL, NULL),
 (2, 1, 'waiting',  CURRENT_DATE + TIME '09:15', NULL, NULL),
 (3, 3, 'boarding', CURRENT_DATE + TIME '08:00', NULL, NULL),
 (4, 2, 'departed', CURRENT_DATE + TIME '07:45', CURRENT_DATE + TIME '07:50', NULL),
 (5, 4, 'waiting',  CURRENT_DATE + TIME '10:00', NULL, NULL),
 (6, 5, 'boarding', CURRENT_DATE + TIME '09:30', NULL, NULL),
 (7, 8, 'departed', CURRENT_DATE + TIME '06:30', CURRENT_DATE + TIME '06:40', NULL),
 (1, 1, 'waiting',  CURRENT_DATE + TIME '18:30', NULL, NULL),
 (4, 9, 'waiting',  CURRENT_DATE + TIME '13:00', NULL, NULL),
 (2, 7, 'waiting',  CURRENT_DATE + TIME '16:00', NULL, NULL),
 (2, 6, 'waiting',  CURRENT_DATE + TIME '13:30', NULL, NULL),
 (1, 1, 'waiting',  CURRENT_DATE + INTERVAL '1 day' + TIME '07:00', NULL, NULL),
 (3, 2, 'waiting',  CURRENT_DATE + INTERVAL '1 day' + TIME '08:00', NULL, NULL),
 (1, 1, 'arrived',  CURRENT_DATE - INTERVAL '1 day' + TIME '08:30', CURRENT_DATE - INTERVAL '1 day' + TIME '08:35', CURRENT_DATE - INTERVAL '1 day' + TIME '10:25'),
 (3, 3, 'arrived',  CURRENT_DATE - INTERVAL '1 day' + TIME '08:00', CURRENT_DATE - INTERVAL '1 day' + TIME '08:10', CURRENT_DATE - INTERVAL '1 day' + TIME '11:20'),
 (5, 4, 'arrived',  CURRENT_DATE - INTERVAL '1 day' + TIME '10:00', CURRENT_DATE - INTERVAL '1 day' + TIME '10:05', CURRENT_DATE - INTERVAL '1 day' + TIME '12:40'),
 (6, 12,'cancelled',CURRENT_DATE - INTERVAL '1 day' + TIME '15:00', NULL, NULL);

-- BOOKINGS ----------------------------------------------------------------
INSERT INTO bookings (trip_id, passenger_id, seats, status, source, payment_method, payment_status, lock_expires_at) VALUES
 (1,  16, 2, 'confirmed', 'online',  'card',   'paid',    NULL),
 (1,  17, 1, 'confirmed', 'online',  'on_board', 'pending', NULL),
 (1,  18, 2, 'confirmed', 'online',  'card',   'paid',    NULL),
 (2,  19, 3, 'confirmed', 'online',  'card',   'paid',    NULL),
 (2,  20, 2, 'confirmed', 'online',  'on_board', 'pending', NULL),
 (2,  21, 3, 'confirmed', 'online',  'card',   'paid',    NULL),
 (3,  22, 1, 'confirmed', 'online',  'card',   'paid',    NULL),
 (3,  23, 2, 'confirmed', 'online',  'card',   'paid',    NULL),
 (4,  16, 2, 'used',      'online',  'card',   'paid',    NULL),
 (4,  17, 2, 'used',      'online',  'on_board', 'paid',    NULL),
 (4,  18, 1, 'used',      'online',  'card',   'paid',    NULL),
 (4,  NULL,1,'used',      'walk_in', 'on_board', 'paid',    NULL),
 (5,  19, 2, 'confirmed', 'online',  'card',   'paid',    NULL),
 (5,  20, 2, 'confirmed', 'online',  'on_board', 'pending', NULL),
 (6,  21, 1, 'confirmed', 'online',  'card',   'paid',    NULL),
 (6,  22, 1, 'locked',    'online',  'card',   'pending', NOW() + INTERVAL '5 minutes'),
 (7,  21, 3, 'used',      'online',  'card',   'paid',    NULL),
 (7,  22, 2, 'used',      'online',  'on_board', 'paid',    NULL),
 (7,  23, 2, 'used',      'online',  'card',   'paid',    NULL),
 (8,  16, 3, 'confirmed', 'online',  'card',   'paid',    NULL),
 (14, 16, 2, 'used',      'online',  'card',   'paid',    NULL),
 (14, 17, 1, 'used',      'online',  'on_board', 'paid',    NULL),
 (14, 22, 1, 'used',      'online',  'card',   'paid',    NULL),
 (14, 20, 1, 'cancelled', 'online',  'card',   'refunded',NULL),
 (15, 18, 1, 'used',      'online',  'card',   'paid',    NULL),
 (15, 23, 2, 'used',      'online',  'card',   'paid',    NULL),
 (15, 21, 1, 'no_show',   'online',  'on_board', 'pending', NULL),
 (16, 19, 2, 'used',      'online',  'card',   'paid',    NULL),
 (16, 20, 1, 'used',      'online',  'on_board', 'paid',    NULL);

-- Total price of each booking = seats x fare of the route
UPDATE bookings b
SET total_price = b.seats * r.fare
FROM trips t
JOIN routes r ON r.id = t.route_id
WHERE t.id = b.trip_id;

-- PAYMENTS : one Stripe payment for every booking paid by card
--            (ids starting with pi_demo / cs_test_demo are fake demo values)
INSERT INTO payments (booking_id, provider, stripe_session_id, stripe_payment_intent_id, amount, currency, status)
SELECT id, 'stripe', 'cs_test_demo_' || id, 'pi_demo_' || id, total_price, 'TND',
       CASE payment_status
         WHEN 'paid'     THEN 'succeeded'
         WHEN 'refunded' THEN 'refunded'
         ELSE 'pending'
       END
FROM bookings
WHERE payment_method = 'card';

-- WAITLIST (7) : trip 2 is full
INSERT INTO waitlist_entries (trip_id, user_id, seats, status) VALUES
 (2, 22, 1, 'waiting'),
 (2, 23, 2, 'waiting'),
 (2, 17, 1, 'waiting'),
 (2, 18, 1, 'notified'),
 (2, 16, 1, 'waiting'),
 (7, 16, 2, 'expired'),
 (7, 19, 1, 'expired');
-- TRIP POSITIONS : GPS history of the two trips on the road (4 and 7) ----
INSERT INTO trip_positions (trip_id, latitude, longitude, speed_kmh, heading, recorded_at) VALUES
 (4, 35.8300, 10.6200, 62.0, 340, NOW() - INTERVAL '40 minutes'),
 (4, 36.0000, 10.5500, 95.5, 345, NOW() - INTERVAL '30 minutes'),
 (4, 36.1500, 10.4500, 101.0, 340, NOW() - INTERVAL '20 minutes'),
 (4, 36.3000, 10.3800, 98.0, 335, NOW() - INTERVAL '10 minutes'),
 (7, 36.5000, 10.4000, 88.0, 170, NOW() - INTERVAL '60 minutes'),
 (7, 35.8200, 10.6300, 100.0, 175, NOW() - INTERVAL '40 minutes'),
 (7, 35.2000, 10.7000, 105.0, 180, NOW() - INTERVAL '20 minutes'),
 (7, 34.9500, 10.7000, 92.0, 182, NOW() - INTERVAL '5 minutes');

-- QUEUE ENTRIES (7) -----------------------------------------------------------
INSERT INTO queue_entries (station_id, destination_station_id, vehicle_id, position, status, joined_at) VALUES
 (1, 2, 1, 1, 'waiting', NOW() - INTERVAL '50 minutes'),
 (1, 2, 2, 2, 'waiting', NOW() - INTERVAL '35 minutes'),
 (1, 3, 3, 1, 'called',  NOW() - INTERVAL '70 minutes'),
 (3, 4, 5, 1, 'waiting', NOW() - INTERVAL '25 minutes'),
 (4, 3, 6, 1, 'called',  NOW() - INTERVAL '45 minutes'),
 (2, 3, 4, 1, 'waiting', NOW() - INTERVAL '15 minutes'),
 (1, 4, 7, 1, 'left',    NOW() - INTERVAL '3 hours');

-- REVIEWS (7) -------------------------------------------------------------------
INSERT INTO reviews (trip_id, passenger_id, rating, comment) VALUES
 (14, 16, 5, 'Chauffeur ponctuel et voiture très propre.'),
 (14, 17, 4, 'Bon trajet, un peu de retard au départ.'),
 (14, 22, 5, 'Conduite calme et prix respecté.'),
 (15, 18, 5, 'Excellent voyage, merci.'),
 (15, 23, 5, 'Très bon service, je recommande.'),
 (16, 19, 4, 'Trajet agréable.'),
 (16, 20, 5, 'Chauffeur aimable et prudent.');

-- REPORTS (7) ----------------------------------------------------------------------
INSERT INTO reports (reporter_id, trip_id, type, description, status) VALUES
 (16, 14, 'delay',          'Le départ a eu 40 minutes de retard.',                   'resolved'),
 (17, 14, 'overcharging',   'Le chauffeur a demandé un supplément pour les bagages.', 'in_review'),
 (18, 15, 'unsafe_driving', 'Vitesse excessive sur l''autoroute.',                     'open'),
 (19, 16, 'delay',          'Arrêt trop long avant le départ.',                       'open'),
 (22, 14, 'other',          'Climatisation en panne pendant le trajet.',              'resolved'),
 (23, 15, 'overcharging',   'Prix demandé supérieur au tarif affiché.',               'resolved'),
 (20, 16, 'delay',          'Louage parti avec 25 minutes de retard.',                'open');

-- NOTIFICATIONS (10) ---------------------------------------------------------------
INSERT INTO notifications (user_id, type, message, is_read) VALUES
 (16, 'booking_confirmed', 'Votre réservation Tunis vers Sousse de 08:30 est confirmée.', TRUE),
 (17, 'booking_confirmed', 'Votre réservation Tunis vers Sousse de 08:30 est confirmée.', TRUE),
 (18, 'departing_soon',    'Votre louage part dans 15 minutes.',                          FALSE),
 (19, 'nearly_full',       'Le louage Tunis vers Sousse de 09:15 est presque complet.',    FALSE),
 (20, 'delay',             'Retard détecté : arrivée estimée décalée de 10 minutes.',      FALSE),
 (21, 'driver_arriving',   'Le chauffeur arrive au point de départ.',                      FALSE),
 (22, 'arrived',           'Votre louage est arrivé à destination.',                       TRUE),
 (23, 'arrived',           'Votre louage est arrivé à destination. Pensez à noter le trajet.', FALSE),
 (16, 'departing_soon',    'Votre louage de 18:30 part dans 30 minutes.',                  FALSE),
 (17, 'delay',             'Le louage de Sousse vers Tunis a un léger retard.',            FALSE);

-- Update each driver rating from the real reviews -------------------------------------
UPDATE driver_profiles dp
SET rating_avg = sub.avg_rating
FROM (
  SELECT v.driver_id, ROUND(AVG(r.rating), 1) AS avg_rating
  FROM reviews r
  JOIN trips t    ON t.id = r.trip_id
  JOIN vehicles v ON v.id = t.vehicle_id
  GROUP BY v.driver_id
) sub
WHERE dp.user_id = sub.driver_id;