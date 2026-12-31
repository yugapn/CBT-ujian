import { NextResponse } from "next/server";
import { getAuthenticatedAccount } from "@/lib/supabase/admin-client";

/**
 * F-007: Supplies account list + school identity + default password ONLY to verified active admin
 * so the browser can render printable PDF (1 page per class).
 */
export async function GET(request: Request) {
  const auth = await getAuthenticatedAccount();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  if (auth.akun.peran !== "admin") {
    return NextResponse.json(
      { error: "Akses ditolak. Hanya admin aktif yang diizinkan." },
      { status: 403 }
    );
  }

  const defaultPassword = process.env.DEFAULT_ACCOUNT_PASSWORD;
  if (!defaultPassword) {
    return NextResponse.json(
      { error: "DEFAULT_ACCOUNT_PASSWORD belum diatur di web/.env.local." },
      { status: 503 }
    );
  }

  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type");
  if (type !== "siswa" && type !== "guru") {
    return NextResponse.json(
      { error: "Parameter type harus 'siswa' atau 'guru'." },
      { status: 400 }
    );
  }

  const { supabase: adminClient, akun: adminAkun } = auth;

  const [sekolahRes, akunRes] = await Promise.all([
    adminClient
      .from("sekolah")
      .select("nama, alamat, tahun_pelajaran, logo_url")
      .eq("id", adminAkun.sekolah_id)
      .maybeSingle(),
    adminClient
      .from("akun")
      .select("id, email, aktif, wajib_ganti_password")
      .eq("sekolah_id", adminAkun.sekolah_id)
      .eq("peran", type),
  ]);

  if (akunRes.error) {
    return NextResponse.json(
      { error: `Gagal memuat akun: ${akunRes.error.message}` },
      { status: 500 }
    );
  }

  const akunById = new Map((akunRes.data ?? []).map((a) => [a.id, a]));
  const schoolName = sekolahRes.data?.nama ?? "SaksiUjian";
  const schoolAddress = sekolahRes.data?.alamat ?? "";
  const schoolLogoUrl = sekolahRes.data?.logo_url ?? "";
  const academicYear = sekolahRes.data?.tahun_pelajaran ?? "";

  if (type === "siswa") {
    const [kelasRes, siswaRes] = await Promise.all([
      adminClient
        .from("kelas")
        .select("id, nama")
        .eq("sekolah_id", adminAkun.sekolah_id)
        .order("nama"),
      adminClient
        .from("siswa")
        .select("id, nama, nis, kelas_id, akun_id")
        .eq("sekolah_id", adminAkun.sekolah_id)
        .not("akun_id", "is", null)
        .order("nama"),
    ]);

    if (kelasRes.error || siswaRes.error) {
      return NextResponse.json(
        { error: (kelasRes.error || siswaRes.error)?.message ?? "Gagal memuat siswa." },
        { status: 500 }
      );
    }

    const kelasNameById = new Map((kelasRes.data ?? []).map((k) => [k.id, k.nama]));
    const rows = (siswaRes.data ?? [])
      .map((s) => {
        const a = s.akun_id ? akunById.get(s.akun_id) : undefined;
        if (!a) return null;
        return {
          name: s.nama,
          group: kelasNameById.get(s.kelas_id) ?? "Tanpa Kelas",
          email: a.email,
          status: a.aktif ? "Aktif" : "Nonaktif",
          mustChangePassword: Boolean(a.wajib_ganti_password),
        };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null);

    return NextResponse.json({
      type: "siswa",
      schoolName,
      schoolAddress,
      schoolLogoUrl,
      academicYear,
      defaultPassword,
      rows,
    });
  }

  const [guruRes, gmRes, mapelRes] = await Promise.all([
    adminClient
      .from("guru")
      .select("id, nama, nip, akun_id")
      .eq("sekolah_id", adminAkun.sekolah_id)
      .not("akun_id", "is", null)
      .order("nama"),
    adminClient
      .from("guru_mapel")
      .select("guru_id, mapel_id")
      .eq("sekolah_id", adminAkun.sekolah_id),
    adminClient
      .from("mata_pelajaran")
      .select("id, singkatan")
      .eq("sekolah_id", adminAkun.sekolah_id),
  ]);

  if (guruRes.error) {
    return NextResponse.json(
      { error: `Gagal memuat guru: ${guruRes.error.message}` },
      { status: 500 }
    );
  }

  const mapelById = new Map((mapelRes.data ?? []).map((m) => [m.id, m.singkatan]));
  const rows = (guruRes.data ?? [])
    .map((g) => {
      const a = g.akun_id ? akunById.get(g.akun_id) : undefined;
      if (!a) return null;
      const mapelList = (gmRes.data ?? [])
        .filter((gm) => gm.guru_id === g.id)
        .map((gm) => mapelById.get(gm.mapel_id))
        .filter(Boolean)
        .join(", ");
      return {
        name: g.nama,
        group: mapelList || "Guru",
        email: a.email,
        status: a.aktif ? "Aktif" : "Nonaktif",
        mustChangePassword: Boolean(a.wajib_ganti_password),
      };
    })
    .filter((r): r is NonNullable<typeof r> => r !== null);

  return NextResponse.json({
    type: "guru",
    schoolName,
    schoolAddress,
    schoolLogoUrl,
    academicYear,
    defaultPassword,
    rows,
  });
}
