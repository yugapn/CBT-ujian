import { NextResponse } from "next/server";
import crypto from "crypto";
import { requireActiveAdmin } from "@/lib/supabase/admin-client";

interface GenerateBody {
  target?: unknown; // "siswa" | "guru"
}

const TITLE_WORDS = new Set([
  "drs",
  "dra",
  "dr",
  "ir",
  "prof",
  "hj",
  "kh",
  "ust",
  "ustadz",
  "ustadzah",
  "ny",
  "tn",
  "spd",
  "mpd",
  "skom",
  "mkom",
  "sag",
  "mag",
  "ssi",
  "msi",
  "st",
  "mt",
  "se",
  "mm",
  "sh",
  "mh",
  "gr",
]);

function normalizeWord(word: string): string {
  return word
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
}

function buildEmailPrefix(fullName: string): string {
  // Buang gelar akademik di belakang koma (mis. ", S.Pd., M.Pd.")
  const beforeComma = fullName.split(",")[0] ?? fullName;
  const rawTokens = beforeComma.trim().split(/\s+/).filter(Boolean);

  const normalizedAll = rawTokens.map(normalizeWord).filter(Boolean);
  if (normalizedAll.length === 0) return "pengguna";

  // Buang gelar kehormatan/akademik di depan (Drs., Dra., Ir., Hj., H., dsb.)
  const withoutTitles = rawTokens
    .filter((tok) => {
      const clean = normalizeWord(tok);
      if (!clean) return false;
      if (TITLE_WORDS.has(clean)) return false;
      // Huruf tunggal bergelar seperti "H." dilewati
      if (clean === "h" && tok.includes(".")) return false;
      return true;
    })
    .map(normalizeWord)
    .filter(Boolean);

  // Jika ada >=2 kata non-inisial (panjang > 1), utamakan kata nama utuh (mis. "M. Rizky Pratama" -> "rizky.pratama")
  const multiCharWords = withoutTitles.filter((w) => w.length > 1);
  const chosen =
    multiCharWords.length >= 2
      ? multiCharWords
      : withoutTitles.length > 0
        ? withoutTitles
        : normalizedAll;

  if (chosen.length === 1) return chosen[0];
  return `${chosen[0]}.${chosen[1]}`;
}

function randomDigits(len: number): string {
  const min = Math.pow(10, len - 1);
  const max = Math.pow(10, len);
  return String(crypto.randomInt(min, max));
}

function makeUniqueEmail(
  fullName: string,
  domain: string,
  usedEmails: Set<string>
): string {
  const prefix = buildEmailPrefix(fullName);
  for (let i = 0; i < 40; i += 1) {
    const email = `${prefix}${randomDigits(2)}@${domain}`;
    if (!usedEmails.has(email)) return email;
  }
  for (let i = 0; i < 40; i += 1) {
    const email = `${prefix}${randomDigits(3)}@${domain}`;
    if (!usedEmails.has(email)) return email;
  }
  return `${prefix}${Date.now().toString().slice(-5)}@${domain}`;
}

/**
 * F-006: Generate Akun for siswa/guru without an account yet.
 * Email format: word1.word2NN@smk.belajar.id (siswa) / @guru.smk.id (guru), or word1NN@...
 */
export async function POST(request: Request) {
  const guard = await requireActiveAdmin();
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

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

  let body: GenerateBody;
  try {
    body = (await request.json()) as GenerateBody;
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
  }

  const target = body.target;
  if (target !== "siswa" && target !== "guru") {
    return NextResponse.json(
      { error: "Target generate harus 'siswa' atau 'guru'." },
      { status: 400 }
    );
  }

  const { adminClient, akun: adminAkun, user: adminUser } = guard;
  const domain = target === "siswa" ? "smk.belajar.id" : "guru.smk.id";

  const { data: candidates, error: candErr } = await adminClient
    .from(target)
    .select("id, nama, akun_id")
    .eq("sekolah_id", adminAkun.sekolah_id)
    .is("akun_id", null)
    .order("nama");

  if (candErr) {
    return NextResponse.json(
      { error: `Gagal memuat data ${target}: ${candErr.message}` },
      { status: 500 }
    );
  }

  if (!candidates || candidates.length === 0) {
    return NextResponse.json({
      ok: true,
      created: 0,
      failed: 0,
      errors: [],
      message: `Semua ${target} sudah memiliki akun.`,
    });
  }

  const { data: existingEmails } = await adminClient.from("akun").select("email");
  const usedEmails = new Set<string>(
    (existingEmails ?? []).map((row) => String(row.email).toLowerCase())
  );

  let created = 0;
  const errors: string[] = [];

  for (const person of candidates) {
    let createdUserId: string | null = null;
    let finalEmail = "";

    // Retry email collision up to 5 times in case auth.users already holds an email
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const candidateEmail = makeUniqueEmail(person.nama, domain, usedEmails);
      const { data: authRes, error: authErr } = await adminClient.auth.admin.createUser({
        email: candidateEmail,
        password: defaultPassword,
        email_confirm: true,
        user_metadata: {
          full_name: person.nama,
          role: target,
        },
      });

      if (!authErr && authRes.user) {
        createdUserId = authRes.user.id;
        finalEmail = candidateEmail;
        usedEmails.add(candidateEmail);
        break;
      }

      const msg = authErr?.message?.toLowerCase() ?? "";
      if (msg.includes("already") || msg.includes("duplicate") || msg.includes("exists")) {
        usedEmails.add(candidateEmail);
        continue;
      }

      errors.push(`${person.nama}: ${authErr?.message ?? "Gagal membuat user Auth"}`);
      break;
    }

    if (!createdUserId) {
      continue;
    }

    const { error: akunErr } = await adminClient.from("akun").insert({
      id: createdUserId,
      sekolah_id: adminAkun.sekolah_id,
      email: finalEmail,
      peran: target,
      aktif: true,
      wajib_ganti_password: true,
    });

    if (akunErr) {
      await adminClient.auth.admin.deleteUser(createdUserId);
      errors.push(`${person.nama}: gagal simpan akun (${akunErr.message})`);
      continue;
    }

    const { error: linkErr } = await adminClient
      .from(target)
      .update({ akun_id: createdUserId })
      .eq("id", person.id)
      .eq("sekolah_id", adminAkun.sekolah_id);

    if (linkErr) {
      await adminClient.from("akun").delete().eq("id", createdUserId);
      await adminClient.auth.admin.deleteUser(createdUserId);
      errors.push(`${person.nama}: gagal tautkan akun (${linkErr.message})`);
      continue;
    }

    created += 1;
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
    aksi: "Generate Akun",
    detail: {
      actor_name: actorName,
      target_type: target,
      target_id: adminAkun.sekolah_id,
      detail: `Generate ${created} akun ${target} (gagal: ${errors.length})`,
    },
  });

  return NextResponse.json({
    ok: true,
    created,
    failed: errors.length,
    errors,
  });
}
