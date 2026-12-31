import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export interface AccountPdfRow {
  name: string;
  group: string; // nama kelas (siswa) atau mapel (guru)
  email: string;
  status: string;
  mustChangePassword?: boolean;
}

export interface AccountPdfPayload {
  type: "siswa" | "guru";
  schoolName: string;
  schoolAddress?: string;
  schoolLogoUrl?: string;
  academicYear: string;
  defaultPassword: string;
  rows: AccountPdfRow[];
}

interface LoadedLogo {
  dataUrl: string;
  width: number;
  height: number;
}

async function loadLogoImage(logoUrl?: string | null): Promise<LoadedLogo | null> {
  const src = logoUrl?.trim();
  if (!src || typeof document === "undefined") return null;
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      if (!src.startsWith("data:")) {
        el.crossOrigin = "anonymous";
      }
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Gagal memuat logo"));
      el.src = src;
    });
    const natW = img.naturalWidth || 120;
    const natH = img.naturalHeight || 120;
    const canvas = document.createElement("canvas");
    const maxDim = 240;
    const scale = Math.min(1, maxDim / Math.max(natW, natH));
    canvas.width = Math.max(1, Math.round(natW * scale));
    canvas.height = Math.max(1, Math.round(natH * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return {
      dataUrl: canvas.toDataURL("image/png"),
      width: canvas.width,
      height: canvas.height,
    };
  } catch {
    return null;
  }
}

function drawOfficialHeader(
  doc: jsPDF,
  payload: AccountPdfPayload,
  logo: LoadedLogo | null,
  title: string,
  subtitle: string
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 14;
  const centerX = pageWidth / 2;
  const topY = 12;
  const logoBox = 20;

  if (logo) {
    const ratio = logo.width / logo.height;
    let drawW = logoBox;
    let drawH = logoBox;
    if (ratio > 1) {
      drawH = logoBox / ratio;
    } else {
      drawW = logoBox * ratio;
    }
    doc.addImage(
      logo.dataUrl,
      "PNG",
      marginX + (logoBox - drawW) / 2,
      topY + (logoBox - drawH) / 2,
      drawW,
      drawH
    );
  }

  const maxTextW = pageWidth - (marginX + logoBox + 4) * 2;
  let textY = topY + 6;

  doc.setTextColor(17, 40, 64);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  const nameLines = doc.splitTextToSize(
    (payload.schoolName || "SAKSIUJIAN").toUpperCase(),
    maxTextW
  );
  doc.text(nameLines, centerX, textY, { align: "center" });
  textY += nameLines.length * 5.2;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  if (payload.schoolAddress) {
    const addrLines = doc.splitTextToSize(payload.schoolAddress, maxTextW);
    doc.text(addrLines, centerX, textY, { align: "center" });
    textY += addrLines.length * 4.1;
  }
  if (payload.academicYear) {
    doc.text(`Tahun Pelajaran: ${payload.academicYear}`, centerX, textY, {
      align: "center",
    });
  }

  // Garis ganda kop surat resmi
  const lineY = Math.max(textY + 3.5, topY + logoBox + 2);
  doc.setDrawColor(17, 40, 64);
  doc.setLineWidth(0.8);
  doc.line(marginX, lineY, pageWidth - marginX, lineY);
  doc.setLineWidth(0.25);
  doc.line(marginX, lineY + 1.2, pageWidth - marginX, lineY + 1.2);

  // Judul dokumen & subjudul kelas (opsional)
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(17, 40, 64);
  doc.text(title, centerX, lineY + 8, { align: "center" });

  if (subtitle) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(30, 67, 88);
    doc.text(subtitle, centerX, lineY + 13.5, { align: "center" });
    return lineY + 18.5;
  }

  return lineY + 13.5;
}

/**
 * F-007: Exports accounts PDF with official school kop surat.
 * - For `siswa`: strictly 1 page (section start) per class.
 * - For `guru`: 1 clean document.
 */
export async function downloadAccountsPdf(payload: AccountPdfPayload): Promise<void> {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const isSiswa = payload.type === "siswa";
  const logo = await loadLogoImage(payload.schoolLogoUrl);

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
    const sorted = [...payload.rows].sort((a, b) =>
      a.name.localeCompare(b.name, "id")
    );
    groups.push({
      title: "",
      items: sorted,
    });
  }

  const docTitle = isSiswa
    ? "DAFTAR AKUN LOGIN PESERTA UJIAN (SISWA)"
    : "DAFTAR AKUN LOGIN GURU & PENGAWAS";

  groups.forEach((grp, idx) => {
    if (idx > 0) doc.addPage();

    const startY = drawOfficialHeader(doc, payload, logo, docTitle, grp.title);

    autoTable(doc, {
      startY,
      head: [["No", "Nama Lengkap", "Email", "Password"]],
      body: grp.items.map((item, i) => [
        String(i + 1),
        item.name,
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
