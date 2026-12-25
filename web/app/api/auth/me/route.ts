import { NextResponse } from "next/server";
import { getAuthenticatedAccount, getInitials } from "@/lib/supabase/admin-client";

export async function GET() {
  const auth = await getAuthenticatedAccount();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { user, akun, supabase } = auth;
  const metaName =
    typeof user.user_metadata?.full_name === "string"
      ? user.user_metadata.full_name.trim()
      : "";

  let fullName = metaName || akun.email.split("@")[0] || "Pengguna";
  let guruId: string | null = null;
  let subjects: string[] = [];

  if (akun.peran === "guru") {
    const { data: guru } = await supabase
      .from("guru")
      .select("id, nama")
      .eq("akun_id", user.id)
      .maybeSingle();

    if (guru) {
      guruId = guru.id;
      fullName = guru.nama || fullName;

      const { data: guruMapel } = await supabase
        .from("guru_mapel")
        .select("mapel_id")
        .eq("guru_id", guru.id);

      const mapelIds = (guruMapel ?? []).map((gm) => gm.mapel_id).filter(Boolean);
      if (mapelIds.length > 0) {
        const { data: mapelList } = await supabase
          .from("mata_pelajaran")
          .select("singkatan")
          .in("id", mapelIds)
          .order("singkatan");

        subjects = (mapelList ?? [])
          .map((m) => String(m.singkatan || "").trim())
          .filter(Boolean);
      }
    }
  } else if (akun.peran === "admin") {
    const { data: guru } = await supabase
      .from("guru")
      .select("nama")
      .eq("akun_id", user.id)
      .maybeSingle();
    if (!metaName && guru?.nama) {
      fullName = guru.nama;
    }
  }

  return NextResponse.json({
    id: akun.id,
    sekolahId: akun.sekolah_id,
    email: akun.email,
    peran: akun.peran,
    aktif: akun.aktif,
    wajibGantiPassword: Boolean(akun.wajib_ganti_password),
    perangkatId: akun.perangkat_id,
    fullName,
    initials: getInitials(fullName, akun.peran === "guru" ? "GR" : "AD"),
    guruId,
    subjects,
  });
}
