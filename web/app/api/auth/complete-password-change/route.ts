import { NextResponse } from "next/server";
import {
  MissingSecretKeyError,
  createAdminClient,
  getAuthenticatedAccount,
} from "@/lib/supabase/admin-client";

interface BodyPayload {
  newPassword?: unknown;
  confirmPassword?: unknown;
}

export async function POST(request: Request) {
  const auth = await getAuthenticatedAccount();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: BodyPayload;
  try {
    body = (await request.json()) as BodyPayload;
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
  }

  const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";
  const confirmPassword =
    typeof body.confirmPassword === "string" ? body.confirmPassword : "";

  if (newPassword.length < 6) {
    return NextResponse.json(
      { error: "Password baru minimal 6 karakter." },
      { status: 400 }
    );
  }

  if (newPassword !== confirmPassword) {
    return NextResponse.json(
      { error: "Konfirmasi password baru tidak sama." },
      { status: 400 }
    );
  }

  try {
    const adminClient = createAdminClient();

    // Update password in Supabase Auth using server secret key
    const { error: authErr } = await adminClient.auth.admin.updateUserById(auth.user.id, {
      password: newPassword,
    });
    if (authErr) {
      return NextResponse.json(
        { error: `Gagal memperbarui password: ${authErr.message}` },
        { status: 500 }
      );
    }

    // Clear mandatory password-change flag ONLY on the server
    const { error: akunErr } = await adminClient
      .from("akun")
      .update({ wajib_ganti_password: false })
      .eq("id", auth.user.id);
    if (akunErr) {
      return NextResponse.json(
        { error: `Password diperbarui, namun gagal memperbarui status akun: ${akunErr.message}` },
        { status: 500 }
      );
    }

    const metaName =
      typeof auth.user.user_metadata?.full_name === "string"
        ? auth.user.user_metadata.full_name.trim()
        : "";

    await adminClient.from("riwayat_aktivitas").insert({
      sekolah_id: auth.akun.sekolah_id,
      pelaku_id: auth.user.id,
      pelaku_peran: auth.akun.peran,
      aksi: "Ganti Password",
      detail: {
        actor_name: metaName || auth.akun.email,
        target_type: "akun",
        target_id: auth.user.id,
        detail: `Mengganti password wajib untuk ${auth.akun.email}`,
      },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof MissingSecretKeyError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Terjadi kesalahan server." },
      { status: 500 }
    );
  }
}
