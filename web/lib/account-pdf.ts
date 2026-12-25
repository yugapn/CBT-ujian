import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export interface AccountPdfRow {
  name: string;
  group: string; // nama kelas (siswa) atau mapel (guru)
  email: string;
  status: string;
}

export interface AccountPdfPayload {
  type: "siswa" | "guru";
  schoolName: string;
  academicYear: string;
  defaultPassword: string;
  rows: AccountPdfRow[];
}

/**
 * F-007: Exports accounts PDF.
 * - For `siswa`: strictly 1 page per class.
 * - For `guru`: 1 clean sheet (auto-paginated if long).
 */
export function downloadAccountsPdf(payload: AccountPdfPayload): void {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const isSiswa = payload.type === "siswa";
  const subtitle = payload.academicYear
    ? `Tahun Pelajaran ${payload.academicYear}`
    : "";

  const groups: Array<{ title: string; items: AccountPdfRow[] }> = [];
  if (isSiswa) {
    const byClass = new Map<string, AccountPdfRow[]>();
    for (const row of payload.rows) {
      const list = byClass.get(row.group) ?? [];
      list.push(row);
      byClass.set(row.group, list);
    }
    Array.from(byClass.keys())
      .sort((a, b) => a.localeCompare(b, "id"))
      .forEach((cls) => {
        const items = (byClass.get(cls) ?? []).sort((a, b) =>
          a.name.localeCompare(b.name, "id")
        );
        groups.push({ title: `Kelas: ${cls}`, items });
      });
  } else {
    groups.push({
      title: "Daftar Akun Guru",
      items: [...payload.rows].sort((a, b) => a.name.localeCompare(b.name, "id")),
    });
  }

  groups.forEach((grp, idx) => {
    if (idx > 0) doc.addPage();

    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.setTextColor(17, 40, 64);
    doc.text(payload.schoolName, 14, 18);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(86, 112, 124);
    doc.text(
      `Daftar Akun Login ${isSiswa ? "Siswa" : "Guru"} ${subtitle ? `• ${subtitle}` : ""}`,
      14,
      24
    );

    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(30, 67, 88);
    doc.text(grp.title, 14, 32);

    autoTable(doc, {
      startY: 36,
      head: [[
        "No",
        "Nama",
        isSiswa ? "Kelas" : "Mapel",
        "Email Login",
        "Password Bawaan",
      ]],
      body: grp.items.map((item, i) => [
        String(i + 1),
        item.name,
        item.group,
        item.email,
        payload.defaultPassword,
      ]),
      styles: {
        fontSize: 9,
        cellPadding: 2.5,
      },
      headStyles: {
        fillColor: [17, 40, 64],
        textColor: [255, 255, 255],
        fontStyle: "bold",
      },
      alternateRowStyles: {
        fillColor: [241, 247, 248],
      },
      columnStyles: {
        0: { halign: "center", cellWidth: 10 },
      },
      margin: { left: 14, right: 14 },
    });

    const pageHeight = doc.internal.pageSize.getHeight();
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8);
    doc.setTextColor(110, 125, 132);
    doc.text(
      "Catatan: Pengguna wajib mengganti password bawaan saat login pertama.",
      14,
      pageHeight - 10
    );
  });

  const fileName = isSiswa ? "akun-siswa-per-kelas.pdf" : "akun-guru.pdf";
  doc.save(fileName);
}
