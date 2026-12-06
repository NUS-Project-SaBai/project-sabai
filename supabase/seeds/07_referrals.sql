-- Referrals seed.
--
-- Referrals hang off consults, so this adds consults for more of the seeded
-- visits, then a spread of referrals across bus runs to exercise the referral
-- list and the bus run view:
--   * several runs over three clinic days, one with no referrals
--   * runs with one and with several referrals, including a patient with two
--     referrals on the same run
--   * every referral state, including completed referrals (hidden in the bus
--     run view) on active runs, on a past trip and unscheduled
--   * inactive runs that still hold an outstanding referral, so their
--     "(inactive)" label shows, the longest being "Wed 30 Dec 2026 · 12:00 PM"
--   * unscheduled referrals, with and without a partner
--
-- IDs below assume a fresh `supabase db reset`: 18 visits from 05_visits.sql
-- and 8 consults plus the seed doctor from 06_orders.sql, so the consults
-- inserted here start at id 9 and the runs at id 1.

INSERT INTO "referral_partners" ("name", "remarks", "is_active") VALUES
('Provincial Referral Hospital', 'Main partner for imaging and surgery.', true),
('Children''s Hospital', 'Paediatric cases only.', true),
('Eye Clinic', 'Cataract and vision assessments.', true),
('Old Dental Clinic', 'No longer taking patients.', false);

INSERT INTO "referral_runs" ("date", "time", "is_accepting_new_referrals") VALUES
-- 1-2: Tue 8 Dec 2026
('2026-12-08', '09:00', true),
('2026-12-08', '13:00', true),
-- 3-4: Wed 9 Dec 2026
('2026-12-09', '09:00', true),
('2026-12-09', '13:00', true),
-- 5: Thu 10 Dec 2026, no referrals yet
('2026-12-10', '09:00', true),
-- 6: inactive, with the longest run label
('2026-12-30', '12:00', false),
-- 7: a past trip's run, since deactivated
('2026-05-22', '09:00', false);

INSERT INTO "consults" (
    "date",
    "past_medical_history",
    "consultation",
    "treatment_plan",
    "doctor_id",
    "visit_id"
) VALUES
-- 9: visit 4 (2026-05-21)
('2026-05-21 16:00:00+00', 'Nil', 'Swelling in the groin on lifting.', 'Refer for surgical review.', '00000000-0000-4000-8000-000000000001', 4),
-- 10: visit 7 (2026-05-19)
('2026-05-19 16:35:00+00', 'Hypertension', 'Blurred vision in the left eye.', 'Refer for eye assessment.', '00000000-0000-4000-8000-000000000001', 7),
-- 11: visit 8 (2026-05-19)
('2026-05-19 09:00:00+00', 'Nil', 'Fall onto outstretched hand, wrist pain.', 'Refer for X-ray.', '00000000-0000-4000-8000-000000000001', 8),
-- 12: visit 10 (2026-05-16)
('2026-05-16 10:55:00+00', 'Nil', 'Right upper quadrant pain after meals.', 'Refer for ultrasound.', '00000000-0000-4000-8000-000000000001', 10),
-- 13: visit 11 (2026-05-16)
('2026-05-16 14:20:00+00', 'Nil', 'Painless lump in the neck for 2 months.', 'Refer for ultrasound and review.', '00000000-0000-4000-8000-000000000001', 11),
-- 14: visit 12 (2026-05-16)
('2026-05-16 15:45:00+00', 'Asthma', 'Wheeze despite inhaler use.', 'Refer for chronic management.', '00000000-0000-4000-8000-000000000001', 12),
-- 15: visit 13 (2026-05-14)
('2026-05-14 08:35:00+00', 'Nil', 'Cloudy vision in both eyes.', 'Refer for cataract assessment.', '00000000-0000-4000-8000-000000000001', 13),
-- 16: visit 14 (2026-05-14)
('2026-05-14 12:05:00+00', 'Nil', 'Toothache with facial swelling.', 'Refer for dental extraction.', '00000000-0000-4000-8000-000000000001', 14),
-- 17: visit 15 (2026-05-14)
('2026-05-14 13:30:00+00', 'T2DM', 'Non-healing ulcer on the right foot.', 'Refer for wound care.', '00000000-0000-4000-8000-000000000001', 15),
-- 18: visit 17, child TC002 (2026-05-21)
('2026-05-21 09:45:00+00', 'Nil', 'Recurrent ear discharge.', 'Refer to paediatrics.', '00000000-0000-4000-8000-000000000001', 17);

INSERT INTO "referrals" (
    "referred_for",
    "referred_to_id",
    "referral_notes",
    "referral_state",
    "consult_id",
    "referral_run_id",
    "class_of_service"
) VALUES
-- Run 1, Tue 8 Dec 9:00 AM: several referrals, one patient (visit 1) twice
('Chest X-ray', (SELECT id FROM referral_partners WHERE name = 'Provincial Referral Hospital'), NULL, 'New', 1, 1, 'ImagingDiagnostics'),
('Blood tests for dehydration', (SELECT id FROM referral_partners WHERE name = 'Provincial Referral Hospital'), 'Same trip as the X-ray.', 'New', 8, 1, 'ImagingDiagnostics'),
('Hernia review', (SELECT id FROM referral_partners WHERE name = 'Provincial Referral Hospital'), NULL, 'Seen', 9, 1, 'DefinitiveTreatment'),
('Throat swab culture', (SELECT id FROM referral_partners WHERE name = 'Provincial Referral Hospital'), NULL, 'Completed', 2, 1, 'ImagingDiagnostics'),
-- Run 2, Tue 8 Dec 1:00 PM
('Eye assessment', (SELECT id FROM referral_partners WHERE name = 'Eye Clinic'), NULL, 'New', 10, 2, 'ImagingDiagnostics'),
('Wrist X-ray', (SELECT id FROM referral_partners WHERE name = 'Provincial Referral Hospital'), 'Suspected scaphoid fracture.', 'Seen', 11, 2, 'ImagingDiagnostics'),
-- Run 3, Wed 9 Dec 9:00 AM: includes a long reason to check wrapping
('Abdominal ultrasound for right upper quadrant pain after fatty meals, query gallstones; patient also asks about ongoing heartburn', (SELECT id FROM referral_partners WHERE name = 'Provincial Referral Hospital'), NULL, 'New', 12, 3, 'ImagingDiagnostics'),
('Neck ultrasound', (SELECT id FROM referral_partners WHERE name = 'Provincial Referral Hospital'), NULL, 'New', 13, 3, 'ImagingDiagnostics'),
('Asthma review', (SELECT id FROM referral_partners WHERE name = 'Provincial Referral Hospital'), NULL, 'Seen', 14, 3, 'ChronicManagement'),
-- Run 4, Wed 9 Dec 1:00 PM: a child
('Ear discharge review', (SELECT id FROM referral_partners WHERE name = 'Children''s Hospital'), 'Guardian to accompany.', 'New', 18, 4, 'SymptomaticTreatment'),
-- Run 6, Wed 30 Dec 12:00 PM (inactive): still outstanding
('Cataract assessment', (SELECT id FROM referral_partners WHERE name = 'Eye Clinic'), NULL, 'Seen', 15, 6, 'DefinitiveTreatment'),
-- Run 7, past trip (inactive): mostly completed, one outstanding
('Diabetes review', (SELECT id FROM referral_partners WHERE name = 'Provincial Referral Hospital'), NULL, 'Completed', 3, 7, 'ChronicManagement'),
('Lipid panel', (SELECT id FROM referral_partners WHERE name = 'Provincial Referral Hospital'), NULL, 'Completed', 4, 7, 'ChronicManagement'),
('Chest X-ray for persistent cough', (SELECT id FROM referral_partners WHERE name = 'Provincial Referral Hospital'), 'Missed the run; rebook.', 'Seen', 5, 7, 'ImagingDiagnostics'),
-- Unscheduled
('Lumbar spine X-ray', (SELECT id FROM referral_partners WHERE name = 'Provincial Referral Hospital'), NULL, 'New', 6, NULL, 'ImagingDiagnostics'),
('Dental extraction', NULL, 'Partner to be confirmed.', 'New', 16, NULL, 'DefinitiveTreatment'),
('Wound care for foot ulcer', (SELECT id FROM referral_partners WHERE name = 'Provincial Referral Hospital'), NULL, 'Seen', 17, NULL, 'ChronicManagement'),
('Fever follow-up', (SELECT id FROM referral_partners WHERE name = 'Children''s Hospital'), NULL, 'Completed', 7, NULL, 'SymptomaticTreatment');
