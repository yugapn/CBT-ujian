import { createClient as createSupabaseClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { createClient as createServerClient } from "@/lib/supabase/server";

export type AkunPeran = "admin" | "guru" | "siswa";

export interface AkunRow {
  id: string;
  sekolah_id: string;
  email: string;
  peran: AkunPeran;
  aktif: boolean;
  wajib_ganti_password: boolean;
  perangkat_id: string | null;
  perangkat_terikat_at: string | null;
  created_at: string;
}

export function isUuid(value?: string | null): value is string {
  return Boolean(
    value &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
  );
}

export function getInitials(name: string, fallback = "AD"): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return fallback;
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export class MissingSecretKeyError extends Error {
  constructor() {
    super(
      "SUPABASE_SECRET_KEY belum diatur di web/.env.local. Operasi server membutuhkan secret key tersebut."
    );
    this.name = "MissingSecretKeyError";
  }
}

/**
 * Server-only Supabase client using SUPABASE_SECRET_KEY (bypasses RLS).
 * MUST ONLY be called from Route Handlers / Server Actions after verifying caller identity.
 */
export function createAdminClient(): SupabaseClient {
  if (typeof window !== "undefined") {
    throw new Error("createAdminClient hanya boleh dipanggil di server.");
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey =
    process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL belum diatur di environment.");
  }
  if (!secretKey) {
    throw new MissingSecretKeyError();
  }

  return createSupabaseClient(url, secretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

export type AuthAccountResult =
  | { ok: true; user: User; akun: AkunRow; supabase: SupabaseClient }
  | { ok: false; status: number; error: string };

/**
 * Reads the currently signed-in user from SSR cookies and fetches their `akun` row.
 * Fails closed if unauthenticated, row missing, or account inactive.
 */
export async function getAuthenticatedAccount(): Promise<AuthAccountResult> {
  const supabase = await createServerClient();
  const { data: userData, error: userError } = await supabase.auth.getUser();

  if (userError || !userData.user) {
    return {
      ok: false,
      status: 401,
      error: "Sesi tidak valid atau sudah berakhir. Silakan masuk kembali.",
    };
  }

  const { data: akun, error: akunError } = await supabase
    .from("akun")
    .select(
      "id, sekolah_id, email, peran, aktif, wajib_ganti_password, perangkat_id, perangkat_terikat_at, created_at"
    )
    .eq("id", userData.user.id)
    .maybeSingle();

  if (akunError) {
    return {
      ok: false,
      status: 500,
      error: `Gagal membaca data akun: ${akunError.message}`,
    };
  }

  if (!akun) {
    return {
      ok: false,
      status: 403,
      error: "Data akun tidak ditemukan di sistem. Hubungi admin sekolah.",
    };
  }

  if (!akun.aktif) {
    return {
      ok: false,
      status: 403,
      error: "Akun Anda dinonaktifkan. Hubungi admin sekolah.",
    };
  }

  return {
    ok: true,
    user: userData.user,
    akun: akun as AkunRow,
    supabase,
  };
}

export type AdminGuardResult =
  | { ok: true; user: User; akun: AkunRow; adminClient: SupabaseClient }
  | { ok: false; status: number; error: string };

/**
 * Strict guard for all `/api/admin/*` Route Handlers.
 * Verifies caller has a valid Supabase session AND is an active admin in `akun`.
 */
export async function requireActiveAdmin(): Promise<AdminGuardResult> {
  const auth = await getAuthenticatedAccount();
  if (!auth.ok) {
    return auth;
  }

  if (auth.akun.peran !== "admin") {
    return {
      ok: false,
      status: 403,
      error: "Akses ditolak. Hanya admin aktif yang dapat mengakses fitur ini.",
    };
  }

  try {
    const adminClient = createAdminClient();
    // Re-verify against authoritative DB row (defense in depth)
    const { data: freshAkun, error: freshErr } = await adminClient
      .from("akun")
      .select(
        "id, sekolah_id, email, peran, aktif, wajib_ganti_password, perangkat_id, perangkat_terikat_at, created_at"
      )
      .eq("id", auth.user.id)
      .maybeSingle();

    if (freshErr || !freshAkun || freshAkun.peran !== "admin" || !freshAkun.aktif) {
      return {
        ok: false,
        status: 403,
        error: "Akses ditolak. Status admin tidak valid atau sudah dinonaktifkan.",
      };
    }

    return {
      ok: true,
      user: auth.user,
      akun: freshAkun as AkunRow,
      adminClient,
    };
  } catch (err) {
    if (err instanceof MissingSecretKeyError) {
      return { ok: false, status: 503, error: err.message };
    }
    return {
      ok: false,
      status: 500,
      error: err instanceof Error ? err.message : "Gagal menginisialisasi klien server.",
    };
  }
}
