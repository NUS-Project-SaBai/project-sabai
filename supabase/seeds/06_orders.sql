-- Orders seed.
--
-- Orders hang off consults, which need a doctor in public.users. Auth accounts
-- are created later by `pnpm seed:users`, so the doctor here is an app user
-- with no login (auth_user_id NULL).
--
-- IDs below assume a fresh `supabase db reset`: 18 visits from 05_visits.sql
-- and 7 medication_stock rows from 04_medication_stock.sql, so the stock rows
-- inserted here start at id 8.
--
-- Each order's stock is inserted directly with the status the orders router
-- would leave it in (reserved / dispensed / active), rather than replaying the
-- split logic of orders.create.

INSERT INTO "users" ("id", "name", "year", "team", "role") VALUES
('00000000-0000-4000-8000-000000000001', 'Dr Seed Doctor', 'dr', 'PL', 'Doctor');

INSERT INTO "consults" (
    "date",
    "past_medical_history",
    "consultation",
    "treatment_plan",
    "doctor_id",
    "visit_id"
) VALUES
-- 1: visit 1 (2026-05-21)
('2026-05-21 09:45:00+00', 'Nil', 'Sore throat, runny nose and fever for 3 days.', 'Symptomatic relief.', '00000000-0000-4000-8000-000000000001', 1),
-- 2: visit 2 (2026-05-21)
('2026-05-21 10:30:00+00', 'Nil', 'Painful swallowing, tonsillar exudate, fever 38.5C.', 'Course of antibiotics.', '00000000-0000-4000-8000-000000000001', 2),
-- 3: visit 3 (2026-05-21)
('2026-05-21 14:35:00+00', 'T2DM, hyperlipidaemia', 'Routine chronic disease review.', 'Continue metformin and statin.', '00000000-0000-4000-8000-000000000001', 3),
-- 4: visit 5 (2026-05-19)
('2026-05-19 11:25:00+00', 'T2DM, hyperlipidaemia', 'Routine chronic disease review.', 'Continue metformin and statin.', '00000000-0000-4000-8000-000000000001', 5),
-- 5: visit 6 (2026-05-19)
('2026-05-19 13:45:00+00', 'Nil', 'Cough for 1 week, no fever.', 'Antibiotics not indicated after review.', '00000000-0000-4000-8000-000000000001', 6),
-- 6: visit 9 (2026-05-16)
('2026-05-16 09:15:00+00', 'Nil', 'Lower back pain after lifting.', 'Analgesia and rest.', '00000000-0000-4000-8000-000000000001', 9),
-- 7: visit 16, child TC001 (2026-05-21)
('2026-05-21 09:10:00+00', 'Nil', 'Fever since yesterday, eating and drinking well.', 'Antipyretics.', '00000000-0000-4000-8000-000000000001', 16),
-- 8: visit 1, second consult (diagnosis only, no orders)
('2026-05-21 10:00:00+00', 'Nil', 'Review: mild dehydration.', 'Oral fluids.', '00000000-0000-4000-8000-000000000001', 1);

INSERT INTO "diagnosis" ("details", "category", "consult_id") VALUES
('Upper respiratory tract infection', 'Acute', 1),
('Bacterial pharyngitis', 'Acute', 2),
('Type 2 diabetes mellitus', 'Chronic', 3),
('Hyperlipidaemia', 'Chronic', 3),
('Type 2 diabetes mellitus', 'Chronic', 4),
('Hyperlipidaemia', 'Chronic', 4),
('Viral bronchitis', 'Acute', 5),
('Mechanical lower back pain', 'Acute', 6),
('Viral fever', 'Acute', 7),
('Mild dehydration', 'Acute', 8);

SELECT set_config('app.bypass_triggers', 'true', false);

-- Brands: 1 Panadol, 2 Tylenol (Paracetamol), 3 Amoxil (Amoxicillin),
-- 4 Brufen (Ibuprofen), 5 Glucophage (Metformin), 6 Lipitor (Atorvastatin)
INSERT INTO medication_stock (
    medication_brand_id,
    quantity,
    expiry,
    location,
    stock_status
) VALUES
-- Reserved by PENDING orders
(1, 20, '2026-06-30 00:00:00', 'Main Pharmacy Shelf A2', 'reserved'),   -- 8:  order 1
(2, 10, '2026-12-31 00:00:00', 'Ward 3 Cabinet', 'reserved'),           -- 9:  order 1
(4, 15, '2026-03-20 00:00:00', 'Emergency Room Storage', 'reserved'),   -- 10: order 2
(3, 21, '2025-09-01 00:00:00', 'Ward 5 Cabinet', 'reserved'),           -- 11: order 3
(5, 60, '2027-01-10 00:00:00', 'Diabetes Clinic Storage', 'reserved'),  -- 12: order 4
(6, 30, '2026-08-18 00:00:00', 'Cardiology Unit Cabinet', 'reserved'),  -- 13: order 5
(1, 10, '2026-12-31 00:00:00', 'Main Pharmacy Shelf A1', 'reserved'),   -- 14: order 6
-- Dispensed by APPROVED orders
(5, 60, '2027-01-10 00:00:00', 'Diabetes Clinic Storage', 'dispensed'), -- 15: order 7
(6, 30, '2026-08-18 00:00:00', 'Cardiology Unit Cabinet', 'dispensed'), -- 16: order 8
-- Returned to the shelf by a CANCELLED order
(3, 21, '2025-09-01 00:00:00', 'Ward 5 Cabinet', 'active'),             -- 17: order 9
-- Dispensed by an APPROVED order
(4, 20, '2026-03-20 00:00:00', 'Emergency Room Storage', 'dispensed'),  -- 18: order 10
-- Reserved by a PENDING order
(1, 20, '2026-12-31 00:00:00', 'Main Pharmacy Shelf A1', 'reserved');   -- 19: order 11

SELECT set_config('app.bypass_triggers', 'false', false);

INSERT INTO "orders" (
    "consult_id",
    "dosage_instructions",
    "status",
    "quantity"
) VALUES
(1, '2 tablets every 6 hours as needed for fever. Max 8 tablets a day.', 'PENDING', 30),  -- 1: two stock rows, two brands
(1, '1 tablet 3 times a day after food for 5 days.', 'PENDING', 15),                     -- 2
(2, '1 capsule 3 times a day for 7 days. Finish the course.', 'PENDING', 21),            -- 3
(3, '1 tablet twice a day with meals.', 'PENDING', 60),                                  -- 4
(3, '1 tablet at night.', 'PENDING', 30),                                                -- 5
(7, '5ml every 6 hours as needed for fever.', 'PENDING', 10),                            -- 6: child patient
(4, '1 tablet twice a day with meals.', 'APPROVED', 60),                                 -- 7
(4, '1 tablet at night.', 'APPROVED', 30),                                               -- 8
(5, '1 capsule 3 times a day for 7 days.', 'CANCELLED', 21),                             -- 9
(6, '1 tablet 3 times a day after food for 5 days.', 'APPROVED', 20),                    -- 10
(6, '2 tablets every 6 hours as needed for pain.', 'PENDING', 20);                       -- 11: visit with mixed statuses

INSERT INTO "order_items" ("order_id", "stock_id") VALUES
(1, 8),
(1, 9),
(2, 10),
(3, 11),
(4, 12),
(5, 13),
(6, 14),
(7, 15),
(8, 16),
(9, 17),
(10, 18),
(11, 19);
