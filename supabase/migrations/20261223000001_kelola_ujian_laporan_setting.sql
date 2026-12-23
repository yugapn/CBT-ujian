-- Migration: Kelola Ujian (F-015..F-032) & Laporan & Setting (F-099..F-106)
-- Aligned with SaksiUjian Supabase Postgres Best Practices

-- ============================================================================
-- 1. EXTENSIONS & HELPERS
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ============================================================================
-- 2. MASTER DATA & IDENTITY TABLES (IF NOT EXISTS)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.school_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_name text NOT NULL DEFAULT 'SMK Negeri 1 Nusantara',
  logo_url text,
  address text DEFAULT '',
  academic_year text NOT NULL DEFAULT '2026/2027',
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  email text NOT NULL UNIQUE,
  role text NOT NULL CHECK (role IN ('admin', 'guru', 'siswa')),
  must_change_password boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.classes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  grade_level text NOT NULL DEFAULT 'X',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  short_name text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.teachers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  nip text DEFAULT '',
  full_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.teacher_subjects (
  teacher_id uuid NOT NULL REFERENCES public.teachers(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  PRIMARY KEY (teacher_id, subject_id)
);

CREATE TABLE IF NOT EXISTS public.students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  nis text NOT NULL UNIQUE,
  full_name text NOT NULL,
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_students_class_id ON public.students(class_id);

-- ============================================================================
-- 3. KELOLA UJIAN TABLES (F-015 .. F-032)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.exams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  status text NOT NULL DEFAULT 'Draf' CHECK (status IN ('Draf', 'Siap', 'Berlangsung', 'Selesai')),
  violation_limit integer NOT NULL DEFAULT 3 CHECK (violation_limit >= 1 AND violation_limit <= 20),
  locked_at timestamptz,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_exam_dates CHECK (end_date >= start_date)
);

CREATE INDEX IF NOT EXISTS idx_exams_status ON public.exams(status);

CREATE TABLE IF NOT EXISTS public.exam_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id uuid NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  name text NOT NULL,
  session_date date NOT NULL,
  start_time time NOT NULL,
  end_time time NOT NULL,
  sort_order integer NOT NULL DEFAULT 1,
  CONSTRAINT chk_session_times CHECK (end_time > start_time)
);

CREATE INDEX IF NOT EXISTS idx_exam_sessions_exam_id ON public.exam_sessions(exam_id);

CREATE TABLE IF NOT EXISTS public.exam_session_classes (
  session_id uuid NOT NULL REFERENCES public.exam_sessions(id) ON DELETE CASCADE,
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  PRIMARY KEY (session_id, class_id)
);

CREATE TABLE IF NOT EXISTS public.exam_time_slots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id uuid NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  session_id uuid NOT NULL REFERENCES public.exam_sessions(id) ON DELETE CASCADE,
  slot_date date NOT NULL,
  period_number integer NOT NULL CHECK (period_number >= 1),
  start_time time NOT NULL,
  end_time time NOT NULL,
  CONSTRAINT chk_slot_times CHECK (end_time > start_time),
  UNIQUE (session_id, slot_date, period_number)
);

CREATE INDEX IF NOT EXISTS idx_exam_time_slots_exam_id ON public.exam_time_slots(exam_id);

CREATE TABLE IF NOT EXISTS public.question_packages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id uuid NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE RESTRICT,
  teacher_id uuid NOT NULL REFERENCES public.teachers(id) ON DELETE RESTRICT,
  title text NOT NULL,
  status text NOT NULL DEFAULT 'Belum' CHECK (status IN ('Belum', 'Siap')),
  question_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_question_packages_exam_id ON public.question_packages(exam_id);

CREATE TABLE IF NOT EXISTS public.exam_schedule_cells (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id uuid NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  time_slot_id uuid NOT NULL REFERENCES public.exam_time_slots(id) ON DELETE CASCADE,
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE RESTRICT,
  teacher_id uuid REFERENCES public.teachers(id) ON DELETE SET NULL,
  question_package_id uuid REFERENCES public.question_packages(id) ON DELETE SET NULL,
  UNIQUE (time_slot_id, class_id)
);

CREATE INDEX IF NOT EXISTS idx_exam_schedule_cells_exam_id ON public.exam_schedule_cells(exam_id);

CREATE TABLE IF NOT EXISTS public.exam_room_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id uuid NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  session_id uuid NOT NULL REFERENCES public.exam_sessions(id) ON DELETE CASCADE,
  room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE RESTRICT,
  proctor_teacher_id uuid REFERENCES public.teachers(id) ON DELETE SET NULL,
  UNIQUE (session_id, room_id)
);

CREATE INDEX IF NOT EXISTS idx_exam_room_assignments_exam_id ON public.exam_room_assignments(exam_id);

CREATE TABLE IF NOT EXISTS public.exam_excluded_proctors (
  session_id uuid NOT NULL REFERENCES public.exam_sessions(id) ON DELETE CASCADE,
  teacher_id uuid NOT NULL REFERENCES public.teachers(id) ON DELETE CASCADE,
  PRIMARY KEY (session_id, teacher_id)
);

CREATE TABLE IF NOT EXISTS public.exam_student_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id uuid NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  session_id uuid NOT NULL REFERENCES public.exam_sessions(id) ON DELETE CASCADE,
  room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE RESTRICT,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  UNIQUE (session_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_exam_student_assignments_exam_id ON public.exam_student_assignments(exam_id);
CREATE INDEX IF NOT EXISTS idx_exam_student_assignments_room_id ON public.exam_student_assignments(room_id);

CREATE TABLE IF NOT EXISTS public.exam_cards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id uuid NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  qr_token text NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(16), 'hex'),
  is_active boolean NOT NULL DEFAULT true,
  reprint_count integer NOT NULL DEFAULT 0,
  issued_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_exam_cards_exam_student ON public.exam_cards(exam_id, student_id) WHERE is_active = true;

-- ============================================================================
-- 4. LAPORAN, PELANGGARAN & RIWAYAT AKTIVITAS (F-099 .. F-106)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.exam_student_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id uuid NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  session_id uuid NOT NULL REFERENCES public.exam_sessions(id) ON DELETE CASCADE,
  schedule_cell_id uuid REFERENCES public.exam_schedule_cells(id) ON DELETE SET NULL,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  room_id uuid REFERENCES public.rooms(id) ON DELETE SET NULL,
  attendance_status text NOT NULL DEFAULT 'Belum masuk' CHECK (
    attendance_status IN ('Belum masuk', 'Hadir', 'Mengerjakan', 'Terkunci', 'Terputus', 'Menunggu scan', 'Selesai')
  ),
  entered_at timestamptz,
  submitted_at timestamptz,
  verification_status text NOT NULL DEFAULT 'Normal' CHECK (
    verification_status IN ('Normal', 'Tanpa verif', 'Verif admin')
  ),
  correct_count integer NOT NULL DEFAULT 0,
  total_questions integer NOT NULL DEFAULT 0,
  score numeric(5,2) NOT NULL DEFAULT 0,
  is_published boolean NOT NULL DEFAULT false,
  violation_count integer NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_attempts_exam_id ON public.exam_student_attempts(exam_id);
CREATE INDEX IF NOT EXISTS idx_attempts_student_id ON public.exam_student_attempts(student_id);

CREATE TABLE IF NOT EXISTS public.exam_violations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id uuid NOT NULL REFERENCES public.exam_student_attempts(id) ON DELETE CASCADE,
  exam_id uuid NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  violation_type text NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  duration_seconds integer NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_violations_exam_id ON public.exam_violations(exam_id);

CREATE TABLE IF NOT EXISTS public.unlock_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id uuid REFERENCES public.exam_student_attempts(id) ON DELETE CASCADE,
  exam_id uuid NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  proctor_teacher_id uuid REFERENCES public.teachers(id) ON DELETE SET NULL,
  reason_category text NOT NULL,
  status text NOT NULL DEFAULT 'Menunggu' CHECK (status IN ('Menunggu', 'Dibuka', 'Ditolak')),
  admin_note text DEFAULT '',
  requested_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_unlock_requests_exam_id ON public.unlock_requests(exam_id);

CREATE TABLE IF NOT EXISTS public.activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  occurred_at timestamptz NOT NULL DEFAULT now(),
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_name text NOT NULL,
  action_type text NOT NULL,
  target_type text DEFAULT '',
  target_id text DEFAULT '',
  detail text NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_activity_logs_occurred_at ON public.activity_logs(occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_logs_action_type ON public.activity_logs(action_type);

-- ============================================================================
-- 5. SERVER FUNCTIONS (F-016 AUTOMATIC EXAM STATUS)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.sync_exam_statuses()
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
BEGIN
  -- Siap -> Berlangsung saat sesi pertama dimulai
  UPDATE public.exams e
  SET status = 'Berlangsung', updated_at = now()
  WHERE e.status = 'Siap'
    AND EXISTS (
      SELECT 1 FROM public.exam_sessions s
      WHERE s.exam_id = e.id
        AND (s.session_date + s.start_time) <= now()
    );

  -- Siap/Berlangsung -> Selesai setelah sesi terakhir berakhir
  UPDATE public.exams e
  SET status = 'Selesai', updated_at = now()
  WHERE e.status IN ('Siap', 'Berlangsung')
    AND EXISTS (SELECT 1 FROM public.exam_sessions s WHERE s.exam_id = e.id)
    AND NOT EXISTS (
      SELECT 1 FROM public.exam_sessions s
      WHERE s.exam_id = e.id
        AND (s.session_date + s.end_time) > now()
    );
END;
$$;

-- ============================================================================
-- 6. ROW LEVEL SECURITY (RLS) & GRANTS
-- ============================================================================

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = (select auth.uid())
      AND role = 'admin'
      AND is_active = true
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

-- Enable RLS on all tables
ALTER TABLE public.school_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teachers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teacher_subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_session_classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_time_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_schedule_cells ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_room_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_excluded_proctors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_student_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_student_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_violations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.unlock_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

-- Grants for authenticated users
GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.school_settings,
  public.classes,
  public.subjects,
  public.rooms,
  public.teachers,
  public.teacher_subjects,
  public.students,
  public.exams,
  public.exam_sessions,
  public.exam_session_classes,
  public.exam_time_slots,
  public.question_packages,
  public.exam_schedule_cells,
  public.exam_room_assignments,
  public.exam_excluded_proctors,
  public.exam_student_assignments,
  public.exam_cards,
  public.exam_student_attempts,
  public.exam_violations,
  public.unlock_requests
TO authenticated;

GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, INSERT ON public.activity_logs TO authenticated;

-- Policies: school_settings (all authenticated can read for print headers, admin can update)
CREATE POLICY "authenticated read school_settings" ON public.school_settings
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "admin manage school_settings" ON public.school_settings
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Policies: profiles (users read/update own profile; admin manages all)
CREATE POLICY "users read own profile" ON public.profiles
  FOR SELECT TO authenticated USING ((select auth.uid()) = id OR public.is_admin());
CREATE POLICY "users update own profile" ON public.profiles
  FOR UPDATE TO authenticated USING ((select auth.uid()) = id OR public.is_admin())
  WITH CHECK ((select auth.uid()) = id OR public.is_admin());

-- Policies: Master data & Kelola Ujian (authenticated read, admin write)
CREATE POLICY "read classes" ON public.classes FOR SELECT TO authenticated USING (true);
CREATE POLICY "admin write classes" ON public.classes FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "read subjects" ON public.subjects FOR SELECT TO authenticated USING (true);
CREATE POLICY "admin write subjects" ON public.subjects FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "read rooms" ON public.rooms FOR SELECT TO authenticated USING (true);
CREATE POLICY "admin write rooms" ON public.rooms FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "read teachers" ON public.teachers FOR SELECT TO authenticated USING (true);
CREATE POLICY "admin write teachers" ON public.teachers FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "read teacher_subjects" ON public.teacher_subjects FOR SELECT TO authenticated USING (true);
CREATE POLICY "admin write teacher_subjects" ON public.teacher_subjects FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "read students" ON public.students FOR SELECT TO authenticated USING (true);
CREATE POLICY "admin write students" ON public.students FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "read exams" ON public.exams FOR SELECT TO authenticated USING (true);
CREATE POLICY "admin write exams" ON public.exams FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "read exam_sessions" ON public.exam_sessions FOR SELECT TO authenticated USING (true);
CREATE POLICY "admin write exam_sessions" ON public.exam_sessions FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "read exam_session_classes" ON public.exam_session_classes FOR SELECT TO authenticated USING (true);
CREATE POLICY "admin write exam_session_classes" ON public.exam_session_classes FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "read exam_time_slots" ON public.exam_time_slots FOR SELECT TO authenticated USING (true);
CREATE POLICY "admin write exam_time_slots" ON public.exam_time_slots FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "read question_packages" ON public.question_packages FOR SELECT TO authenticated USING (true);
CREATE POLICY "admin write question_packages" ON public.question_packages FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "read exam_schedule_cells" ON public.exam_schedule_cells FOR SELECT TO authenticated USING (true);
CREATE POLICY "admin write exam_schedule_cells" ON public.exam_schedule_cells FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "read exam_room_assignments" ON public.exam_room_assignments FOR SELECT TO authenticated USING (true);
CREATE POLICY "admin write exam_room_assignments" ON public.exam_room_assignments FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "read exam_excluded_proctors" ON public.exam_excluded_proctors FOR SELECT TO authenticated USING (true);
CREATE POLICY "admin write exam_excluded_proctors" ON public.exam_excluded_proctors FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "read exam_student_assignments" ON public.exam_student_assignments FOR SELECT TO authenticated USING (true);
CREATE POLICY "admin write exam_student_assignments" ON public.exam_student_assignments FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "read exam_cards" ON public.exam_cards FOR SELECT TO authenticated USING (true);
CREATE POLICY "admin write exam_cards" ON public.exam_cards FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "read attempts" ON public.exam_student_attempts FOR SELECT TO authenticated USING (true);
CREATE POLICY "admin write attempts" ON public.exam_student_attempts FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "read violations" ON public.exam_violations FOR SELECT TO authenticated USING (true);
CREATE POLICY "admin write violations" ON public.exam_violations FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "read unlock_requests" ON public.unlock_requests FOR SELECT TO authenticated USING (true);
CREATE POLICY "admin write unlock_requests" ON public.unlock_requests FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Activity logs: read-only for admins, insertable by authenticated, NEVER update/delete (F-105)
CREATE POLICY "admin read activity_logs" ON public.activity_logs
  FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY "authenticated insert activity_logs" ON public.activity_logs
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = actor_id OR public.is_admin());

-- ============================================================================
-- 7. DEFAULT SEED DATA (IDEMPOTENT)
-- ============================================================================
INSERT INTO public.school_settings (school_name, address, academic_year)
SELECT 'SMK Negeri 1 Nusantara', 'Jl. Pendidikan No. 1, Kota Nusantara', '2026/2027'
WHERE NOT EXISTS (SELECT 1 FROM public.school_settings);
