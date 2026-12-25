import { NextResponse } from "next/server";
import { isUuid, requireActiveAdmin } from "@/lib/supabase/admin-client";

/**
 * F-005: Reset Sesi (unbind active mobile device from account).
 * Caller MUST be an active admin. Mobile binding enforcement is coordinated with Flutter team.
 */
export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireActiveAdmin();
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const { id } = await context.params;
  if (!isUuid(id)) {
    return NextResponse.json({ error: "ID akun tidak valid." }, { status: 400 });
  }

  const { adminClient, akun: adminAkun, user: adminUser } = guard;

  const { data: targetAkun, error: targetErr } = await adminClient
    .from("akun")
    .select("id, sekolah_id, email, perangkat_id")
    .eq("id", id)
    .maybeSingle();

  if (targetErr) {
    return NextResponse.json(
      { error: `Gagal memuat akun target: ${targetErr.message}` },
      { status: 500 }
    );
  }

  if (!targetAkun || targetAkun.sekolah_id !== adminAkun.sekolah_id) {
    return NextResponse.json({ error: "Akun tidak ditemukan." }, { status: 404 });
  }

  const { error: updateErr } = await adminClient
    .from("akun")
    .update({
      perangkat_id: null,
      perangkat_terikat_at: null,
    })
    .eq("id", id)
    .eq("sekolah_id", adminAkun.sekolah_id);

  if (updateErr) {
    return NextResponse.json(
      { error: `Gagal mereset sesi perangkat: ${updateErr.message}` },
      { status: 500 }
    );
  }

  const actorName =
    typeof adminUser.user_metadata?.full_name === "string" &&
    adminUser.user_metadata.full_name.trim()
      ? adminUser.user_metadata.full_name.trim()
      : adminAkun.email;

  await adminClient.from("riwayat_aktivitas").insert({
    sekolah_id: adminAkun.sekolah_id,
    pelaku_id: adminUser.id,
    pelaku_peran: "admin",
    aksi: "Reset Sesi",
    detail: {
      actor_name: actorName,
      target_type: "akun",
      target_id: id,
      detail: `Mereset ikatan perangkat (${targetAkun.perangkat_id ?? "tidak ada"}) untuk ${targetAkun.email}`,
    },
  });

  return NextResponse.json({ ok: true });
}
