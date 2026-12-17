-- Rose Girls Hostel: PostgreSQL invariants, partial unique indexes & Supabase schema hardening
-- Run this after `npx prisma db push` or include in your reviewed migration.

CREATE SCHEMA IF NOT EXISTS hostel;

-- 1. Partial unique indexes: enforce at most one open bed allocation per bed and per admission
CREATE UNIQUE INDEX IF NOT EXISTS uq_bed_allocations_open_bed
  ON hostel.bed_allocations (bed_id)
  WHERE end_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_bed_allocations_open_admission
  ON hostel.bed_allocations (admission_id)
  WHERE end_at IS NULL;

-- 2. Partial unique index: one current approved/active admission per student
CREATE UNIQUE INDEX IF NOT EXISTS uq_admissions_current_student
  ON hostel.admissions (student_id)
  WHERE status IN ('APPROVED', 'ACTIVE');

-- 3. Integrity check constraints
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_visits_range') THEN
    ALTER TABLE hostel.visits ADD CONSTRAINT chk_visits_range CHECK (ends_at > starts_at);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_bed_blocks_range') THEN
    ALTER TABLE hostel.bed_blocks ADD CONSTRAINT chk_bed_blocks_range CHECK (end_at > start_at);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_rooms_capacity_positive') THEN
    ALTER TABLE hostel.rooms ADD CONSTRAINT chk_rooms_capacity_positive CHECK (capacity > 0);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_payment_allocations_positive') THEN
    ALTER TABLE hostel.payment_allocations ADD CONSTRAINT chk_payment_allocations_positive CHECK (amount > 0);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_refunds_positive') THEN
    ALTER TABLE hostel.refunds ADD CONSTRAINT chk_refunds_positive CHECK (amount > 0);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_expenses_positive') THEN
    ALTER TABLE hostel.expenses ADD CONSTRAINT chk_expenses_positive CHECK (amount > 0);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_leave_requests_range') THEN
    ALTER TABLE hostel.leave_requests ADD CONSTRAINT chk_leave_requests_range CHECK (end_at > start_at);
  END IF;
END $$;

-- 4. Keep hostel schema outside Supabase Data API exposure and revoke anon/authenticated direct grants
REVOKE ALL ON SCHEMA hostel FROM anon, authenticated;
REVOKE ALL ON ALL TABLES IN SCHEMA hostel FROM anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA hostel FROM anon, authenticated;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA hostel FROM anon, authenticated;

-- 5. Ensure private storage bucket exists for resident IDs, payment proofs, and complaint attachments
INSERT INTO storage.buckets (id, name, public)
VALUES ('hostel-private', 'hostel-private', false)
ON CONFLICT (id) DO NOTHING;

