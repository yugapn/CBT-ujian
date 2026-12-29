-- Migration: Dashboard Guru RLS Policies & Server Functions (F-033 .. F-051)
-- Menggunakan skema tabel Bahasa Indonesia sesuai database aktif SaksiUjian.
-- Idempoten & aman dijalankan ulang tanpa merusak kebijakan yang sudah ada.

-- ============================================================================
-- 1. HELPER FUNCTION: IDENTITAS GURU DARI AUTH.UID()
-- ============================================================================
CREATE OR REPLACE FUNCTION public.current_guru_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT g.id
  FROM public.guru g
  JOIN public.akun a ON a.id = g.akun_id
  WHERE g.akun_id = (SELECT auth.uid())
    AND a.aktif = true
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.current_guru_id() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_guru_id() TO authenticated;

CREATE OR REPLACE FUNCTION public.is_guru_owner_of_paket(p_paket_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.paket_soal ps
    JOIN public.guru g ON g.id = ps.guru_id
    JOIN public.guru_mapel gm ON gm.guru_id = g.id AND gm.mapel_id = ps.mapel_id
    WHERE ps.id = p_paket_id
      AND g.akun_id = (SELECT auth.uid())
  );
$$;

REVOKE ALL ON FUNCTION public.is_guru_owner_of_paket(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_guru_owner_of_paket(uuid) TO authenticated;

-- ============================================================================
-- 2. RPC SERVER-SIDE HITUNG NILAI PAKET (F-046)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.hitung_nilai_paket(p_paket_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_total_soal integer := 0;
  v_updated integer := 0;
BEGIN
  IF NOT public.is_guru_owner_of_paket(p_paket_id) THEN
    RAISE EXCEPTION 'Akses ditolak: paket soal bukan milik guru ini.';
  END IF;

  SELECT COUNT(*) INTO v_total_soal
  FROM public.soal
  WHERE paket_id = p_paket_id;

  INSERT INTO public.nilai_pengerjaan (
    pengerjaan_id,
    sekolah_id,
    jumlah_benar,
    jumlah_soal,
    nilai,
    dihitung_at
  )
  SELECT
    pg.id,
    pg.sekolah_id,
    COALESCE(COUNT(*) FILTER (WHERE jw.opsi_id IS NOT NULL AND jw.opsi_id = ks.opsi_id), 0)::integer AS jumlah_benar,
    v_total_soal,
    CASE
      WHEN v_total_soal > 0 THEN
        ROUND((COALESCE(COUNT(*) FILTER (WHERE jw.opsi_id IS NOT NULL AND jw.opsi_id = ks.opsi_id), 0)::numeric / v_total_soal::numeric) * 100, 2)
      ELSE 0
    END AS nilai,
    now()
  FROM public.pengerjaan pg
  JOIN public.jadwal jd ON jd.id = pg.jadwal_id
  LEFT JOIN public.jawaban jw ON jw.pengerjaan_id = pg.id
  LEFT JOIN public.kunci_soal ks ON ks.soal_id = jw.soal_id
  WHERE jd.paket_soal_id = p_paket_id
  GROUP BY pg.id, pg.sekolah_id
  ON CONFLICT (pengerjaan_id) DO UPDATE
  SET
    jumlah_benar = EXCLUDED.jumlah_benar,
    jumlah_soal = EXCLUDED.jumlah_soal,
    nilai = EXCLUDED.nilai,
    dihitung_at = now();

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated;
END;
$$;

REVOKE ALL ON FUNCTION public.hitung_nilai_paket(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.hitung_nilai_paket(uuid) TO authenticated;

-- ============================================================================
-- 3. STORAGE BUCKET UNTUK GAMBAR SOAL (F-036)
-- ============================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('soal-images', 'soal-images', true)
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- 4. RLS POLICIES GURU (F-040: GURU HANYA AKSES PAKET & SOAL MAPELNYA SENDIRI)
-- ============================================================================
DO $$
BEGIN
  -- paket_soal: guru hanya kelola paket miliknya
  IF to_regclass('public.paket_soal') IS NOT NULL THEN
    ALTER TABLE public.paket_soal ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "guru manage own paket_soal" ON public.paket_soal;
    CREATE POLICY "guru manage own paket_soal" ON public.paket_soal
      FOR ALL TO authenticated
      USING (
        guru_id = public.current_guru_id()
        AND EXISTS (
          SELECT 1 FROM public.guru_mapel gm
          WHERE gm.guru_id = paket_soal.guru_id AND gm.mapel_id = paket_soal.mapel_id
        )
      )
      WITH CHECK (
        guru_id = public.current_guru_id()
        AND EXISTS (
          SELECT 1 FROM public.guru_mapel gm
          WHERE gm.guru_id = paket_soal.guru_id AND gm.mapel_id = paket_soal.mapel_id
        )
      );
  END IF;

  -- soal: hanya guru pemilik paket (F-040)
  IF to_regclass('public.soal') IS NOT NULL THEN
    ALTER TABLE public.soal ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "guru manage own soal" ON public.soal;
    CREATE POLICY "guru manage own soal" ON public.soal
      FOR ALL TO authenticated
      USING (public.is_guru_owner_of_paket(paket_id))
      WITH CHECK (public.is_guru_owner_of_paket(paket_id));
  END IF;

  -- opsi_soal: hanya guru pemilik paket
  IF to_regclass('public.opsi_soal') IS NOT NULL THEN
    ALTER TABLE public.opsi_soal ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "guru manage own opsi_soal" ON public.opsi_soal;
    CREATE POLICY "guru manage own opsi_soal" ON public.opsi_soal
      FOR ALL TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM public.soal s
          WHERE s.id = opsi_soal.soal_id
            AND public.is_guru_owner_of_paket(s.paket_id)
        )
      )
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM public.soal s
          WHERE s.id = opsi_soal.soal_id
            AND public.is_guru_owner_of_paket(s.paket_id)
        )
      );
  END IF;

  -- kunci_soal: HANYA guru pemilik paket (tidak pernah diekspos ke siswa - F-036, F-040)
  IF to_regclass('public.kunci_soal') IS NOT NULL THEN
    ALTER TABLE public.kunci_soal ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "guru manage own kunci_soal" ON public.kunci_soal;
    CREATE POLICY "guru manage own kunci_soal" ON public.kunci_soal
      FOR ALL TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM public.soal s
          WHERE s.id = kunci_soal.soal_id
            AND public.is_guru_owner_of_paket(s.paket_id)
        )
      )
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM public.soal s
          WHERE s.id = kunci_soal.soal_id
            AND public.is_guru_owner_of_paket(s.paket_id)
        )
      );
  END IF;

  -- riwayat_kunci: guru pemilik paket dapat baca & tambah (F-048)
  IF to_regclass('public.riwayat_kunci') IS NOT NULL THEN
    ALTER TABLE public.riwayat_kunci ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "guru manage own riwayat_kunci" ON public.riwayat_kunci;
    CREATE POLICY "guru manage own riwayat_kunci" ON public.riwayat_kunci
      FOR SELECT TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM public.soal s
          WHERE s.id = riwayat_kunci.soal_id
            AND public.is_guru_owner_of_paket(s.paket_id)
        )
      );
    DROP POLICY IF EXISTS "guru insert own riwayat_kunci" ON public.riwayat_kunci;
    CREATE POLICY "guru insert own riwayat_kunci" ON public.riwayat_kunci
      FOR INSERT TO authenticated
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM public.soal s
          WHERE s.id = riwayat_kunci.soal_id
            AND public.is_guru_owner_of_paket(s.paket_id)
        )
      );
  END IF;

  -- kisi_kisi & kisi_kisi_baris: guru pemilik paket
  IF to_regclass('public.kisi_kisi') IS NOT NULL THEN
    ALTER TABLE public.kisi_kisi ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "guru manage own kisi_kisi" ON public.kisi_kisi;
    CREATE POLICY "guru manage own kisi_kisi" ON public.kisi_kisi
      FOR ALL TO authenticated
      USING (public.is_guru_owner_of_paket(paket_id))
      WITH CHECK (public.is_guru_owner_of_paket(paket_id));
  END IF;

  IF to_regclass('public.kisi_kisi_baris') IS NOT NULL THEN
    ALTER TABLE public.kisi_kisi_baris ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "guru manage own kisi_kisi_baris" ON public.kisi_kisi_baris;
    CREATE POLICY "guru manage own kisi_kisi_baris" ON public.kisi_kisi_baris
      FOR ALL TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM public.kisi_kisi kk
          WHERE kk.id = kisi_kisi_baris.kisi_id
            AND public.is_guru_owner_of_paket(kk.paket_id)
        )
      )
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM public.kisi_kisi kk
          WHERE kk.id = kisi_kisi_baris.kisi_id
            AND public.is_guru_owner_of_paket(kk.paket_id)
        )
      );
  END IF;
END $$;
