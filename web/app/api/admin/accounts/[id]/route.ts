import { NextResponse } from "next/server";
import { isUuid, requireActiveAdmin } from "@/lib/supabase/admin-client";

interface PatchAccountBody {
  action?: unknown; // "toggle_active" | "reset_password"
  aktif?: unknown;
}

/**
 * F-008: Activate/deactivate account & reset password to DEFAULT_ACCOUNT_PASSWORD.
 * Caller MUST be an active admin from the same school.
 */
export async function PATCH(
  request: Request,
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

  let body: PatchAccountBody;
  try {
    body = (await request.json()) as PatchAccountBody;
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
  }

  const { adminClient, akun: adminAkun, user: adminUser } = guard;

  const { data: targetAkun, error: targetErr } = await adminClient
    .from("akun")
    .select("id, sekolah_id, email, peran, aktif")
    .eq("id", id)
    .maybeSingle();

  if (targetErr) {
    return NextResponse.json(
      { error: `Gagal memuat akun: ${targetErr.message}` },
      { status: 500 }
    );
  }

  if (!targetAkun || targetAkun.sekolah_id !== adminAkun.sekolah_id) {
    return NextResponse.json({ error: "Akun tidak ditemukan." }, { status: 404 });
  }

  const actorName =
    typeof adminUser.user_metadata?.full_name === "string" &&
    adminUser.user_metadata.full_name.trim()
      ? adminUser.user_metadata.full_name.trim()
      : adminAkun.email;

  if (body.action === "toggle_active") {
    if (typeof body.aktif !== "boolean") {
      return NextResponse.json(
        { error: "Parameter 'aktif' wajib boolean." },
        { status: 400 }
      );
    }

    if (id === adminUser.id && body.aktif === false) {
      return NextResponse.json(
        { error: "Anda tidak dapat menonaktifkan akun admin sendiri." },
        { status: 400 }
      );
    }

    const { error: authErr } = await adminClient.auth.admin.updateUserById(id, {
      ban_duration: body.aktif ? "none" : "876000h",
    });
    if (authErr) {
      return NextResponse.json(
        { error: `Gagal mengubah status Auth: ${authErr.message}` },
        { status: 500 }
      );
    }

    const { error: dbErr } = await adminClient
      .from("akun")
      .update({ aktif: body.aktif })
      .eq("id", id)
      .eq("sekolah_id", adminAkun.sekolah_id);
    if (dbErr) {
      return NextResponse.json(
        { error: `Gagal mengubah status akun: ${dbErr.message}` },
        { status: 500 }
      );
    }

    await adminClient.from("riwayat_aktivitas").insert({
      sekolah_id: adminAkun.sekolah_id,
      pelaku_id: adminUser.id,
      pelaku_peran: "admin",
      aksi: body.aktif ? "Aktifkan Akun" : "Nonaktifkan Akun",
      detail: {
        actor_name: actorName,
        target_type: "akun",
        target_id: id,
        detail: `${body.aktif ? "Mengaktifkan" : "Menonaktifkan"} akun ${targetAkun.email}`,
      },
    });

    return NextResponse.json({ ok: true, aktif: body.aktif });
  }

  if (body.action === "reset_password") {
    const defaultPassword = process.env.DEFAULT_ACCOUNT_PASSWORD;
    if (!defaultPassword || defaultPassword.length < 6) {
      return NextResponse.json(
        {
          error:
            "DEFAULT_ACCOUNT_PASSWORD belum diatur di web/.env.local (minimal 6 karakter).",
        },
        { status: 503 }
      );
    }

    const { error: authErr } = await adminClient.auth.admin.updateUserById(id, {
      password: defaultPassword,
    });
    if (authErr) {
      return NextResponse.json(
        { error: `Gagal mereset password Auth: ${authErr.message}` },
        { status: 500 }
      );
    }

    const { error: dbErr } = await adminClient
      .from("akun")
      .update({ wajib_ganti_password: true })
      .eq("id", id)
      .eq("sekolah_id", adminAkun.sekolah_id);
    if (dbErr) {
      return NextResponse.json(
        { error: `Gagal menandai wajib ganti password: ${dbErr.message}` },
        { status: 500 }
      );
    }

    await adminClient.from("riwayat_aktivitas").insert({
      sekolah_id: adminAkun.sekolah_id,
      pelaku_id: adminUser.id,
      pelaku_peran: "admin",
      aksi: "Reset Password",
      detail: {
        actor_name: actorName,
        target_type: "akun",
        target_id: id,
        detail: `Mereset password ke password bawaan untuk ${targetAkun.email}`,
      },
    });

    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Aksi tidak dikenali." }, { status: 400 });
}

/**
 * Deletes an orphan/linked Auth + `public.akun` account from the admin's school.
 * `public.akun.id` has `ON DELETE CASCADE` to `auth.users(id)`.
 */
export async function DELETE(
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

  if (id === adminUser.id) {
    return NextResponse.json(
      { error: "Anda tidak dapat menghapus akun admin sendiri." },
      { status: 400 }
    );
  }

  const { data: targetAkun, error: targetErr } = await adminClient
    .from("akun")
    .select("id, sekolah_id, email, peran")
    .eq("id", id)
    .maybeSingle();

  if (targetErr) {
    return NextResponse.json(
      { error: `Gagal memuat akun: ${targetErr.message}` },
      { status: 500 }
    );
  }

  if (!targetAkun || targetAkun.sekolah_id !== adminAkun.sekolah_id) {
    return NextResponse.json({ error: "Akun tidak ditemukan." }, { status: 404 });
  }

  const { error: delAuthErr } = await adminClient.auth.admin.deleteUser(id);
  if (delAuthErr) {
    return NextResponse.json(
      { error: `Gagal menghapus user Auth: ${delAuthErr.message}` },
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
    aksi: "Hapus Akun",
    detail: {
      actor_name: actorName,
      target_type: "akun",
      target_id: id,
      detail: `Menghapus akun ${targetAkun.peran} (${targetAkun.email})`,
    },
  });

  return NextResponse.json({ ok: true });
}
