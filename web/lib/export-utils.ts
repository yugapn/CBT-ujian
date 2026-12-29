import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import QRCode from "qrcode";
import {
  AlignmentType,
  BorderStyle,
  Document,
  ImageRun,
  Packer,
  PageOrientation,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from "docx";
import * as XLSX from "xlsx";
import type {
  ClassItem,
  ExamAttempt,
  ExamBundle,
  ExamCard,
  ExamViolation,
  RoomItem,
  SchoolSettings,
  StudentItem,
  SubjectItem,
  TeacherItem,
  UnlockRequest,
} from "@/lib/types/cbt";

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

interface LoadedLogo {
  dataUrl: string;
  width: number;
  height: number;
  bytes: Uint8Array;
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
    const dataUrl = canvas.toDataURL("image/png");
    const base64 = dataUrl.split(",")[1] ?? "";
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return { dataUrl, width: canvas.width, height: canvas.height, bytes };
  } catch {
    return null;
  }
}

async function addSchoolHeaderPdf(
  doc: jsPDF,
  school: SchoolSettings,
  title: string,
  subtitle: string
): Promise<number> {
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 14;
  const centerX = pageWidth / 2;
  const topY = 12;
  const logo = await loadLogoImage(school.logo_url);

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

  // Keep text symmetric on both left and right across the full page
  const maxTextW = pageWidth - (marginX + logoBox + 4) * 2;
  let textY = topY + 6;

  doc.setTextColor(17, 40, 64);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  const nameLines = doc.splitTextToSize(school.school_name.toUpperCase(), maxTextW);
  doc.text(nameLines, centerX, textY, { align: "center" });
  textY += nameLines.length * 5.2;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  if (school.address) {
    const addrLines = doc.splitTextToSize(school.address, maxTextW);
    doc.text(addrLines, centerX, textY, { align: "center" });
    textY += addrLines.length * 4.1;
  }
  doc.text(`Tahun Pelajaran: ${school.academic_year}`, centerX, textY, { align: "center" });

  // Double horizontal line (kop surat resmi)
  const lineY = Math.max(textY + 3.5, topY + logoBox + 2);
  doc.setDrawColor(17, 40, 64);
  doc.setLineWidth(0.8);
  doc.line(marginX, lineY, pageWidth - marginX, lineY);
  doc.setLineWidth(0.25);
  doc.line(marginX, lineY + 1.2, pageWidth - marginX, lineY + 1.2);

  // Centered document title & subtitle
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(title, centerX, lineY + 8, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.2);
  doc.text(subtitle, centerX, lineY + 13, { align: "center" });

  return lineY + 19;
}

async function buildDocxSchoolHeader(
  school: SchoolSettings,
  title: string,
  subtitle: string
): Promise<(Paragraph | Table)[]> {
  const logo = await loadLogoImage(school.logo_url);
  const noBorder = {
    top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  };
  const doubleBottom = {
    ...noBorder,
    bottom: { style: BorderStyle.DOUBLE, size: 12, color: "112840" },
  };

  let logoCellChildren: Paragraph[] = [new Paragraph({ text: "" })];
  if (logo) {
    const ratio = logo.width / logo.height;
    const maxPx = 68;
    const w = ratio >= 1 ? maxPx : Math.round(maxPx * ratio);
    const h = ratio >= 1 ? Math.round(maxPx / ratio) : maxPx;
    logoCellChildren = [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [
          new ImageRun({
            data: logo.bytes,
            transformation: { width: w, height: h },
            type: "png",
          }),
        ],
      }),
    ];
  }

  const centerLines: Paragraph[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({ text: school.school_name.toUpperCase(), bold: true, size: 28, color: "112840" }),
      ],
    }),
  ];
  if (school.address) {
    centerLines.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [new TextRun({ text: school.address, size: 18, color: "334155" })],
      })
    );
  }
  centerLines.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: `Tahun Pelajaran: ${school.academic_year}`,
          size: 18,
          color: "334155",
        }),
      ],
    })
  );

  const headerTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      bottom: { style: BorderStyle.DOUBLE, size: 12, color: "112840" },
      left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      insideHorizontal: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      insideVertical: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 16, type: WidthType.PERCENTAGE },
            verticalAlign: VerticalAlign.CENTER,
            borders: doubleBottom,
            children: logoCellChildren,
          }),
          new TableCell({
            width: { size: 68, type: WidthType.PERCENTAGE },
            verticalAlign: VerticalAlign.CENTER,
            borders: doubleBottom,
            children: centerLines,
          }),
          new TableCell({
            width: { size: 16, type: WidthType.PERCENTAGE },
            verticalAlign: VerticalAlign.CENTER,
            borders: doubleBottom,
            children: [new Paragraph({ text: "" })],
          }),
        ],
      }),
    ],
  });

  return [
    headerTable,
    new Paragraph({ text: "" }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: title, bold: true, size: 22, color: "112840" })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: subtitle, size: 18, color: "334155" })],
    }),
    new Paragraph({ text: "" }),
  ];
}

export interface ScheduleMatrixRow {
  classId: string;
  className: string;
  colorIndex: number;
  isFirstForClass: boolean;
  classRowSpan: number;
  periodNumber: number;
  timeRange: string;
  cells: (string | null)[];
}

export interface ScheduleMatrixData {
  dates: { iso: string; dayName: string; shortDate: string }[];
  rows: ScheduleMatrixRow[];
}

export const SCHEDULE_CLASS_PALETTE = [
  { bgHex: "FFFF4D", rgb: [255, 255, 77] as [number, number, number] },   // Kuning (XII TKJ)
  { bgHex: "FAD1B0", rgb: [250, 209, 176] as [number, number, number] },  // Peach (XII RPL)
  { bgHex: "92D050", rgb: [146, 208, 80] as [number, number, number] },   // Hijau (XIII KA)
  { bgHex: "B4D7F7", rgb: [180, 215, 247] as [number, number, number] },  // Biru muda
  { bgHex: "E2CCF5", rgb: [226, 204, 245] as [number, number, number] },  // Lavender
  { bgHex: "F9C6D3", rgb: [249, 198, 211] as [number, number, number] },  // Rose
];

const ID_DAYS = ["MINGGU", "SENIN", "SELASA", "RABU", "KAMIS", "JUMAT", "SABTU"];
const ID_MONTHS_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];

function formatDateHeaderId(iso: string): { iso: string; dayName: string; shortDate: string } {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) {
    return { iso, dayName: iso, shortDate: "" };
  }
  const dayName = ID_DAYS[d.getDay()] ?? iso;
  const dd = String(d.getDate()).padStart(2, "0");
  const mon = ID_MONTHS_SHORT[d.getMonth()] ?? "";
  const yy = String(d.getFullYear()).slice(-2);
  return { iso, dayName, shortDate: `${dd}-${mon}-${yy}` };
}

function formatTimeDot(t: string): string {
  return t.slice(0, 5).replace(":", ".");
}

export function buildScheduleMatrix(
  bundle: ExamBundle,
  classes: ClassItem[],
  subjects: SubjectItem[]
): ScheduleMatrixData {
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));
  const slotMap = new Map(bundle.timeSlots.map((s) => [s.id, s]));

  // All unique dates across slots and exam range
  const dateSet = new Set<string>();
  for (const s of bundle.timeSlots) {
    if (s.slot_date) dateSet.add(s.slot_date);
  }
  if (dateSet.size === 0 && bundle.exam.start_date) {
    dateSet.add(bundle.exam.start_date);
  }
  const dates = Array.from(dateSet)
    .sort((a, b) => a.localeCompare(b))
    .map(formatDateHeaderId);

  const participatingClassIds = Array.from(
    new Set([
      ...bundle.sessions.flatMap((s) => s.class_ids),
      ...bundle.scheduleCells.map((c) => c.class_id),
    ])
  );
  const targetClasses = classes.filter((c) => participatingClassIds.includes(c.id));

  const rows: ScheduleMatrixRow[] = [];

  targetClasses.forEach((cls, classIdx) => {
    // Collect distinct (period_number, timeRange) for this class from its scheduled cells,
    // or fall back to all distinct periods in the exam so empty classes still show neatly.
    const periodTimeMap = new Map<string, { periodNumber: number; timeRange: string }>();

    const classCells = bundle.scheduleCells.filter((c) => c.class_id === cls.id);
    for (const c of classCells) {
      const slot = slotMap.get(c.time_slot_id);
      if (!slot) continue;
      const range = `${formatTimeDot(slot.start_time)} - ${formatTimeDot(slot.end_time)}`;
      const key = `${slot.period_number}|${range}`;
      if (!periodTimeMap.has(key)) {
        periodTimeMap.set(key, { periodNumber: slot.period_number, timeRange: range });
      }
    }

    if (periodTimeMap.size === 0) {
      for (const slot of bundle.timeSlots) {
        const range = `${formatTimeDot(slot.start_time)} - ${formatTimeDot(slot.end_time)}`;
        const key = `${slot.period_number}|${range}`;
        if (!periodTimeMap.has(key)) {
          periodTimeMap.set(key, { periodNumber: slot.period_number, timeRange: range });
        }
      }
    }

    const sortedPeriods = Array.from(periodTimeMap.values()).sort(
      (a, b) => a.periodNumber - b.periodNumber || a.timeRange.localeCompare(b.timeRange)
    );
    if (sortedPeriods.length === 0) {
      sortedPeriods.push({ periodNumber: 1, timeRange: "-" });
    }

    sortedPeriods.forEach((p, pIdx) => {
      const rowCells = dates.map((d) => {
        const match = classCells.find((c) => {
          const slot = slotMap.get(c.time_slot_id);
          if (!slot) return false;
          const range = `${formatTimeDot(slot.start_time)} - ${formatTimeDot(slot.end_time)}`;
          return slot.slot_date === d.iso && slot.period_number === p.periodNumber && range === p.timeRange;
        });
        if (!match) return null;
        const subj = subjectMap.get(match.subject_id);
        return subj ? (subj.name.length <= 18 ? subj.name.toUpperCase() : subj.short_name.toUpperCase()) : "-";
      });

      rows.push({
        classId: cls.id,
        className: cls.name,
        colorIndex: classIdx % SCHEDULE_CLASS_PALETTE.length,
        isFirstForClass: pIdx === 0,
        classRowSpan: sortedPeriods.length,
        periodNumber: p.periodNumber,
        timeRange: p.timeRange,
        cells: rowCells,
      });
    });
  });

  return { dates, rows };
}

/**
 * F-028: Unduh Jadwal Ujian (PDF — Format Matriks Resmi Landscape)
 */
export async function exportExamSchedulePdf(
  bundle: ExamBundle,
  school: SchoolSettings,
  classes: ClassItem[],
  subjects: SubjectItem[]
) {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const matrix = buildScheduleMatrix(bundle, classes, subjects);

  const y = await addSchoolHeaderPdf(
    doc,
    school,
    `JADWAL PELAKSANAAN ${bundle.exam.name.toUpperCase()}`,
    `TAHUN PELAJARAN ${school.academic_year}`
  );

  const dateColCount = Math.max(1, matrix.dates.length);
  const headRows = [
    [
      { content: "KELAS", rowSpan: 2, styles: { halign: "center" as const, valign: "middle" as const } },
      { content: "JAM KE-", rowSpan: 2, styles: { halign: "center" as const, valign: "middle" as const } },
      { content: "PUKUL", rowSpan: 2, styles: { halign: "center" as const, valign: "middle" as const } },
      {
        content: "HARI / TANGGAL",
        colSpan: dateColCount,
        styles: { halign: "center" as const, valign: "middle" as const },
      },
    ],
    matrix.dates.length > 0
      ? matrix.dates.map((d) => ({
          content: `${d.dayName}\n${d.shortDate}`,
          styles: { halign: "center" as const, valign: "middle" as const },
        }))
      : [{ content: "-", styles: { halign: "center" as const } }],
  ];

  const bodyRows = matrix.rows.map((row) => {
    const rgb = SCHEDULE_CLASS_PALETTE[row.colorIndex]?.rgb ?? [255, 255, 255];
    const baseStyle = {
      fillColor: rgb,
      textColor: [17, 24, 39] as [number, number, number],
      halign: "center" as const,
      valign: "middle" as const,
    };

    const cols: unknown[] = [];
    if (row.isFirstForClass) {
      cols.push({
        content: row.className,
        rowSpan: row.classRowSpan,
        styles: { ...baseStyle, fontStyle: "bold" as const },
      });
    }
    cols.push(
      { content: String(row.periodNumber), styles: baseStyle },
      { content: row.timeRange, styles: { ...baseStyle, cellWidth: 26 } }
    );

    if (matrix.dates.length === 0) {
      cols.push({
        content: "",
        styles: { fillColor: [166, 166, 166] as [number, number, number] },
      });
    } else {
      for (const val of row.cells) {
        if (val === null) {
          cols.push({
            content: "",
            styles: { fillColor: [166, 166, 166] as [number, number, number] },
          });
        } else {
          cols.push({
            content: val,
            styles: { ...baseStyle, fontStyle: "bold" as const },
          });
        }
      }
    }
    return cols;
  });

  autoTable(doc, {
    startY: y,
    head: headRows as never,
    body: bodyRows as never,
    theme: "grid",
    headStyles: {
      fillColor: [197, 212, 236],
      textColor: [17, 24, 39],
      fontStyle: "bold",
      lineColor: [30, 41, 59],
      lineWidth: 0.25,
    },
    styles: {
      fontSize: 8.5,
      lineColor: [30, 41, 59],
      lineWidth: 0.25,
      cellPadding: 3,
      valign: "middle",
    },
    margin: { left: 14, right: 14 },
  });

  doc.save(`Jadwal-Ujian-${bundle.exam.name.replace(/\s+/g, "-")}.pdf`);
}

/**
 * F-028: Unduh Jadwal Ujian (DOCX — Format Matriks Resmi Landscape)
 */
export async function exportExamScheduleDocx(
  bundle: ExamBundle,
  school: SchoolSettings,
  classes: ClassItem[],
  subjects: SubjectItem[]
) {
  const matrix = buildScheduleMatrix(bundle, classes, subjects);
  const children: (Paragraph | Table)[] = await buildDocxSchoolHeader(
    school,
    `JADWAL PELAKSANAAN ${bundle.exam.name.toUpperCase()}`,
    `TAHUN PELAJARAN ${school.academic_year}`
  );

  const cellBorder = {
    top: { style: BorderStyle.SINGLE, size: 6, color: "1E293B" },
    bottom: { style: BorderStyle.SINGLE, size: 6, color: "1E293B" },
    left: { style: BorderStyle.SINGLE, size: 6, color: "1E293B" },
    right: { style: BorderStyle.SINGLE, size: 6, color: "1E293B" },
  };
  const headerShade = { fill: "C5D4EC", type: ShadingType.CLEAR, color: "auto" };
  const grayShade = { fill: "A6A6A6", type: ShadingType.CLEAR, color: "auto" };

  const headerRow1 = new TableRow({
    children: [
      new TableCell({
        rowSpan: 2,
        verticalAlign: VerticalAlign.CENTER,
        shading: headerShade,
        borders: cellBorder,
        children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "KELAS", bold: true, size: 18 })] })],
      }),
      new TableCell({
        rowSpan: 2,
        verticalAlign: VerticalAlign.CENTER,
        shading: headerShade,
        borders: cellBorder,
        children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "JAM KE-", bold: true, size: 18 })] })],
      }),
      new TableCell({
        rowSpan: 2,
        verticalAlign: VerticalAlign.CENTER,
        shading: headerShade,
        borders: cellBorder,
        children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "PUKUL", bold: true, size: 18 })] })],
      }),
      new TableCell({
        columnSpan: Math.max(1, matrix.dates.length),
        verticalAlign: VerticalAlign.CENTER,
        shading: headerShade,
        borders: cellBorder,
        children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "HARI / TANGGAL", bold: true, size: 18 })] })],
      }),
    ],
  });

  const headerRow2 = new TableRow({
    children: (matrix.dates.length > 0 ? matrix.dates : [{ iso: "-", dayName: "-", shortDate: "" }]).map(
      (d) =>
        new TableCell({
          verticalAlign: VerticalAlign.CENTER,
          shading: headerShade,
          borders: cellBorder,
          children: [
            new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: d.dayName, bold: true, size: 16 })] }),
            ...(d.shortDate
              ? [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: d.shortDate, size: 16 })] })]
              : []),
          ],
        })
    ),
  });

  const dataRows = matrix.rows.map((row) => {
    const bgHex = SCHEDULE_CLASS_PALETTE[row.colorIndex]?.bgHex ?? "FFFFFF";
    const rowShade = { fill: bgHex, type: ShadingType.CLEAR, color: "auto" };
    const cells: TableCell[] = [];
    if (row.isFirstForClass) {
      cells.push(
        new TableCell({
          rowSpan: row.classRowSpan,
          verticalAlign: VerticalAlign.CENTER,
          shading: rowShade,
          borders: cellBorder,
          children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: row.className, bold: true, size: 18 })] })],
        })
      );
    }
    cells.push(
      new TableCell({
        verticalAlign: VerticalAlign.CENTER,
        shading: rowShade,
        borders: cellBorder,
        children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: String(row.periodNumber), size: 18 })] })],
      }),
      new TableCell({
        verticalAlign: VerticalAlign.CENTER,
        shading: rowShade,
        borders: cellBorder,
        children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: row.timeRange, size: 16 })] })],
      })
    );

    if (matrix.dates.length === 0) {
      cells.push(
        new TableCell({
          shading: grayShade,
          borders: cellBorder,
          children: [new Paragraph({ text: "" })],
        })
      );
    } else {
      for (const val of row.cells) {
        cells.push(
          val === null
            ? new TableCell({
                shading: grayShade,
                borders: cellBorder,
                children: [new Paragraph({ text: "" })],
              })
            : new TableCell({
                verticalAlign: VerticalAlign.CENTER,
                shading: rowShade,
                borders: cellBorder,
                children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: val, bold: true, size: 16 })] })],
              })
        );
      }
    }
    return new TableRow({ children: cells });
  });

  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [headerRow1, headerRow2, ...dataRows],
    })
  );

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: {
              orientation: PageOrientation.LANDSCAPE,
            },
          },
        },
        children,
      },
    ],
  });
  const blob = await Packer.toBlob(doc);
  downloadBlob(blob, `Jadwal-Ujian-${bundle.exam.name.replace(/\s+/g, "-")}.docx`);
}

function buildProctorMatrix(
  bundle: ExamBundle,
  rooms: RoomItem[],
  teachers: TeacherItem[]
) {
  const roomMap = new Map(rooms.map((r) => [r.id, r]));
  const teacherMap = new Map(teachers.map((t) => [t.id, t]));
  const sessionMap = new Map(bundle.sessions.map((s) => [s.id, s]));

  const dateSet = new Set<string>();
  for (const ra of bundle.roomAssignments) {
    const d = ra.session_date ?? sessionMap.get(ra.session_id)?.session_date;
    if (d) dateSet.add(d);
  }
  const dates = Array.from(dateSet)
    .sort((a, b) => a.localeCompare(b))
    .map(formatDateHeaderId);

  const uniqueRoomIds = Array.from(new Set(bundle.roomAssignments.map((ra) => ra.room_id))).sort(
    (a, b) => (roomMap.get(a)?.code ?? a).localeCompare(roomMap.get(b)?.code ?? b)
  );

  const rows = uniqueRoomIds.map((roomId, idx) => {
    const room = roomMap.get(roomId);
    const studentCount = new Set(
      bundle.studentAssignments.filter((sa) => sa.room_id === roomId).map((sa) => sa.student_id)
    ).size;
    const cells = dates.map((d) => {
      const ra = bundle.roomAssignments.find(
        (a) =>
          a.room_id === roomId &&
          (a.session_date ?? sessionMap.get(a.session_id)?.session_date) === d.iso
      );
      if (!ra) return null;
      const t = ra.proctor_teacher_id ? teacherMap.get(ra.proctor_teacher_id) : null;
      return t?.full_name ?? "Belum ditentukan";
    });
    return {
      roomId,
      roomLabel: room ? `${room.code}\n${room.name}` : roomId,
      studentCount,
      colorIndex: idx % SCHEDULE_CLASS_PALETTE.length,
      cells,
    };
  });

  return { dates, rows, sessionMap, roomMap, teacherMap };
}

/**
 * F-029: Unduh Jadwal Mengawas Guru (PDF — Format Matriks Resmi Landscape + Daftar Tugas per Guru)
 */
export async function exportProctorSchedulePdf(
  bundle: ExamBundle,
  school: SchoolSettings,
  rooms: RoomItem[],
  teachers: TeacherItem[]
) {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const { dates, rows } = buildProctorMatrix(
    bundle,
    rooms,
    teachers
  );

  let y = await addSchoolHeaderPdf(
    doc,
    school,
    `JADWAL PENGAWAS UJIAN — ${bundle.exam.name.toUpperCase()}`,
    `TAHUN PELAJARAN ${school.academic_year}`
  );

  const headRows = [
    [
      { content: "RUANGAN", rowSpan: 2, styles: { halign: "center" as const, valign: "middle" as const } },
      {
        content: "HARI / TANGGAL",
        colSpan: Math.max(1, dates.length),
        styles: { halign: "center" as const, valign: "middle" as const },
      },
    ],
    dates.length > 0
      ? dates.map((d) => ({
          content: `${d.dayName}\n${d.shortDate}`,
          styles: { halign: "center" as const, valign: "middle" as const },
        }))
      : [{ content: "-", styles: { halign: "center" as const } }],
  ];

  const bodyRows = rows.map((row) => {
    const rgb = SCHEDULE_CLASS_PALETTE[row.colorIndex]?.rgb ?? [255, 255, 255];
    const baseStyle = {
      fillColor: rgb,
      textColor: [17, 24, 39] as [number, number, number],
      halign: "center" as const,
      valign: "middle" as const,
    };
    return [
      { content: row.roomLabel, styles: { ...baseStyle, fontStyle: "bold" as const } },
      ...(dates.length === 0
        ? [{ content: "", styles: { fillColor: [166, 166, 166] as [number, number, number] } }]
        : row.cells.map((val) =>
            val === null
              ? { content: "", styles: { fillColor: [166, 166, 166] as [number, number, number] } }
              : { content: val, styles: { ...baseStyle, fontStyle: "bold" as const } }
          )),
    ];
  });

  autoTable(doc, {
    startY: y,
    head: headRows as never,
    body: bodyRows as never,
    theme: "grid",
    headStyles: {
      fillColor: [197, 212, 236],
      textColor: [17, 24, 39],
      fontStyle: "bold",
      lineColor: [30, 41, 59],
      lineWidth: 0.25,
    },
    styles: {
      fontSize: 8.5,
      lineColor: [30, 41, 59],
      lineWidth: 0.25,
      cellPadding: 3,
      valign: "middle",
    },
    margin: { left: 14, right: 14 },
  });

  doc.save(`Jadwal-Pengawas-${bundle.exam.name.replace(/\s+/g, "-")}.pdf`);
}

/**
 * F-029: Unduh Jadwal Mengawas Guru (DOCX — Format Matriks Resmi Landscape + Daftar Tugas per Guru)
 */
export async function exportProctorScheduleDocx(
  bundle: ExamBundle,
  school: SchoolSettings,
  rooms: RoomItem[],
  teachers: TeacherItem[]
) {
  const { dates, rows } = buildProctorMatrix(
    bundle,
    rooms,
    teachers
  );

  const cellBorder = {
    top: { style: BorderStyle.SINGLE, size: 6, color: "1E293B" },
    bottom: { style: BorderStyle.SINGLE, size: 6, color: "1E293B" },
    left: { style: BorderStyle.SINGLE, size: 6, color: "1E293B" },
    right: { style: BorderStyle.SINGLE, size: 6, color: "1E293B" },
  };
  const headerShade = { fill: "C5D4EC", type: ShadingType.CLEAR, color: "auto" };
  const grayShade = { fill: "A6A6A6", type: ShadingType.CLEAR, color: "auto" };

  const matrixTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            rowSpan: 2,
            verticalAlign: VerticalAlign.CENTER,
            shading: headerShade,
            borders: cellBorder,
            children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "RUANGAN", bold: true, size: 18 })] })],
          }),
          new TableCell({
            columnSpan: Math.max(1, dates.length),
            verticalAlign: VerticalAlign.CENTER,
            shading: headerShade,
            borders: cellBorder,
            children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "HARI / TANGGAL", bold: true, size: 18 })] })],
          }),
        ],
      }),
      new TableRow({
        children: (dates.length > 0 ? dates : [{ iso: "-", dayName: "-", shortDate: "" }]).map(
          (d) =>
            new TableCell({
              verticalAlign: VerticalAlign.CENTER,
              shading: headerShade,
              borders: cellBorder,
              children: [
                new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: d.dayName, bold: true, size: 16 })] }),
                ...(d.shortDate
                  ? [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: d.shortDate, size: 16 })] })]
                  : []),
              ],
            })
        ),
      }),
      ...rows.map((row) => {
        const bgHex = SCHEDULE_CLASS_PALETTE[row.colorIndex]?.bgHex ?? "FFFFFF";
        const rowShade = { fill: bgHex, type: ShadingType.CLEAR, color: "auto" };
        return new TableRow({
          children: [
            new TableCell({
              verticalAlign: VerticalAlign.CENTER,
              shading: rowShade,
              borders: cellBorder,
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [new TextRun({ text: row.roomLabel.replace("\n", " — "), bold: true, size: 16 })],
                }),
              ],
            }),
            ...(dates.length === 0
              ? [new TableCell({ shading: grayShade, borders: cellBorder, children: [new Paragraph({ text: "" })] })]
              : row.cells.map((val) =>
                  val === null
                    ? new TableCell({ shading: grayShade, borders: cellBorder, children: [new Paragraph({ text: "" })] })
                    : new TableCell({
                        verticalAlign: VerticalAlign.CENTER,
                        shading: rowShade,
                        borders: cellBorder,
                        children: [
                          new Paragraph({
                            alignment: AlignmentType.CENTER,
                            children: [new TextRun({ text: val, bold: true, size: 16 })],
                          }),
                        ],
                      })
                )),
          ],
        });
      }),
    ],
  });

  const headerChildren = await buildDocxSchoolHeader(
    school,
    `JADWAL PENGAWAS UJIAN — ${bundle.exam.name.toUpperCase()}`,
    `TAHUN PELAJARAN ${school.academic_year}`
  );

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: {
              orientation: PageOrientation.LANDSCAPE,
            },
          },
        },
        children: [...headerChildren, matrixTable],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  downloadBlob(blob, `Jadwal-Pengawas-${bundle.exam.name.replace(/\s+/g, "-")}.docx`);
}

function formatExamDateRangeId(startIso: string, endIso: string): string {
  const fmt = (iso: string) => {
    const d = new Date(`${iso}T00:00:00`);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
  };
  if (!startIso) return "-";
  if (!endIso || startIso === endIso) return fmt(startIso);
  const s = new Date(`${startIso}T00:00:00`);
  const e = new Date(`${endIso}T00:00:00`);
  if (!Number.isNaN(s.getTime()) && !Number.isNaN(e.getTime())) {
    if (s.getFullYear() === e.getFullYear() && s.getMonth() === e.getMonth()) {
      const monthYear = e.toLocaleDateString("id-ID", { month: "long", year: "numeric" });
      return `${s.getDate()} - ${e.getDate()} ${monthYear}`;
    }
  }
  return `${fmt(startIso)} - ${fmt(endIso)}`;
}

/**
 * F-030 & F-031: Unduh Kartu Ujian QR (PDF Landscape, ukuran standar KTP/ID card CR80: 85.6 × 54 mm, 3x3 = 9 kartu/halaman A4)
 */
export async function exportExamCardsPdf(
  bundle: ExamBundle,
  school: SchoolSettings,
  cards: ExamCard[],
  students: StudentItem[],
  classes: ClassItem[],
  filenameSuffix = "Semua-Siswa",
  rooms: RoomItem[] = []
) {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const studentMap = new Map(students.map((s) => [s.id, s]));
  const classMap = new Map(classes.map((c) => [c.id, c]));
  const roomMap = new Map(rooms.map((r) => [r.id, r]));
  const assignmentByStudent = new Map(
    bundle.studentAssignments.map((sa) => [sa.student_id, sa])
  );

  const [schoolLogo, signatureImg] = await Promise.all([
    loadLogoImage(school.logo_url),
    loadLogoImage(school.principal_signature_url),
  ]);

  const sortedCards = [...cards]
    .filter((c) => c.is_active)
    .sort((a, b) => {
      const sa = studentMap.get(a.student_id);
      const sb = studentMap.get(b.student_id);
      const ca = sa ? classMap.get(sa.class_id)?.name ?? "" : "";
      const cb = sb ? classMap.get(sb.class_id)?.name ?? "" : "";
      return ca.localeCompare(cb) || (sa?.full_name ?? "").localeCompare(sb?.full_name ?? "");
    });

  // Ukuran standar ID card / KTP (CR80): 85.6 × 54 mm — 3 kolom × 3 baris = 9 kartu per halaman A4 Landscape (297 × 210 mm)
  const cardW = 85.6;
  const cardH = 54;
  const baseW = 132;
  const baseH = 83;
  const sx = cardW / baseW;
  const sy = cardH / baseH;
  const sf = (sx + sy) / 2;

  const colsPerPage = 3;
  const rowsPerPage = 3;
  const gapX = 7;
  const gapY = 7;
  const marginX = (297 - (colsPerPage * cardW + (colsPerPage - 1) * gapX)) / 2;
  const marginY = (210 - (rowsPerPage * cardH + (rowsPerPage - 1) * gapY)) / 2;

  const dateRangeLabel = formatExamDateRangeId(bundle.exam.start_date, bundle.exam.end_date);
  const todayLabel = new Date().toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const cityLabel = school.city?.trim() || "Kota";
  const principalName = school.principal_name?.trim() || "Kepala Sekolah";
  const principalNip = school.principal_nip?.trim() || "";

  for (let i = 0; i < sortedCards.length; i++) {
    const card = sortedCards[i];
    const student = studentMap.get(card.student_id);
    if (!student) continue;
    const cls = classMap.get(student.class_id);
    const assignment = assignmentByStudent.get(student.id);
    const room = assignment ? roomMap.get(assignment.room_id) : undefined;
    const roomLabel = room ? `${room.code} (${room.name})` : assignment ? assignment.room_id : "-";

    const posOnPage = i % (colsPerPage * rowsPerPage);
    if (i > 0 && posOnPage === 0) {
      doc.addPage();
    }

    const col = posOnPage % colsPerPage;
    const row = Math.floor(posOnPage / colsPerPage);
    const x = marginX + col * (cardW + gapX);
    const y = marginY + row * (cardH + gapY);

    const px = (dx: number) => x + dx * sx;
    const py = (dy: number) => y + dy * sy;
    const r = 3 * sf;

    // Base card background
    doc.setFillColor(249, 251, 251);
    doc.roundedRect(x, y, cardW, cardH, r, r, "F");

    // Clip all decorative ribbons & waves to the card's rounded corners
    doc.saveGraphicsState();
    doc.roundedRect(x, y, cardW, cardH, r, r, null);
    doc.clip();
    doc.discardPath();

    // Top-right decorative teal & deep green ribbon
    doc.setFillColor(45, 138, 123);
    doc.triangle(px(71), y, px(94), y, px(82), py(17), "F");
    doc.setFillColor(11, 58, 51);
    doc.rect(px(79), y, (baseW - 79) * sx, 17 * sy, "F");
    doc.triangle(px(74), y, px(80), y, px(79), py(17), "F");

    // Bottom-left layered wave accents (forest green, teal, gold)
    doc.setFillColor(45, 138, 123);
    doc.triangle(x, py(baseH - 22), x, y + cardH, px(38), y + cardH, "F");
    doc.setFillColor(217, 182, 91);
    doc.triangle(x, py(baseH - 15), x, y + cardH, px(30), y + cardH, "F");
    doc.setFillColor(11, 58, 51);
    doc.triangle(x, py(baseH - 10.5), x, y + cardH, px(23), y + cardH, "F");

    // Bottom-right thin gold/green accent bar
    doc.setFillColor(11, 58, 51);
    doc.triangle(x + cardW, py(baseH - 14), x + cardW, y + cardH, px(baseW - 14), y + cardH, "F");
    doc.setFillColor(217, 182, 91);
    doc.triangle(x + cardW, py(baseH - 7), x + cardW, y + cardH, px(baseW - 8), y + cardH, "F");

    doc.restoreGraphicsState();

    // Header text drawn cleanly above clipped ribbon
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12 * sf);
    doc.text("KARTU UJIAN", px(baseW - 6), py(8.5), { align: "right" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.8 * sf);
    doc.text(bundle.exam.name.toUpperCase().slice(0, 34), px(baseW - 6), py(13.3), {
      align: "right",
    });

    // Subtle crisp outer border on top of accents
    doc.setDrawColor(11, 58, 51);
    doc.setLineWidth(0.25);
    doc.roundedRect(x, y, cardW, cardH, r, r, "S");

    // Top-left school logo + divider + name
    let nameStartX = px(6);
    if (schoolLogo) {
      const box = 12 * sf;
      const ratio = schoolLogo.width / schoolLogo.height;
      const w = ratio >= 1 ? box : box * ratio;
      const h = ratio >= 1 ? box / ratio : box;
      doc.addImage(
        schoolLogo.dataUrl,
        "PNG",
        px(5) + (box - w) / 2,
        py(3) + (box - h) / 2,
        w,
        h
      );
      doc.setDrawColor(11, 58, 51);
      doc.setLineWidth(0.25);
      doc.line(px(19), py(4.5), px(19), py(14.5));
      nameStartX = px(21.5);
    }
    doc.setTextColor(11, 58, 51);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5 * sf);
    doc.text(school.school_name.toUpperCase().slice(0, 28), nameStartX, py(8.6));
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.5 * sf);
    doc.setTextColor(59, 95, 88);
    doc.text(`Tahun Pelajaran ${school.academic_year}`, nameStartX, py(13));

    // Left student photo frame (proportional 2×3 portrait)
    const photoX = px(5.5);
    const photoY = py(21);
    const photoW = 27 * sx;
    const photoH = 34 * sy;

    const studentPhoto = await loadLogoImage(student.photo_url);
    if (studentPhoto) {
      doc.addImage(studentPhoto.dataUrl, "PNG", photoX, photoY, photoW, photoH);
    } else {
      doc.setFillColor(219, 232, 240);
      doc.roundedRect(photoX, photoY, photoW, photoH, 2 * sf, 2 * sf, "F");
      doc.setFillColor(122, 152, 168);
      doc.circle(photoX + photoW / 2, photoY + 11.5 * sy, 5.2 * sf, "F");
      doc.roundedRect(
        photoX + 5.5 * sx,
        photoY + 18.2 * sy,
        (27 - 11) * sx,
        11.5 * sy,
        5 * sf,
        5 * sf,
        "F"
      );
      const initials = student.full_name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0] ?? "")
        .join("")
        .toUpperCase();
      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5 * sf);
      doc.text(initials || "SW", photoX + photoW / 2, photoY + 32.5 * sy, { align: "center" });
    }
    doc.setDrawColor(11, 58, 51);
    doc.setLineWidth(0.22);
    doc.roundedRect(photoX, photoY, photoW, photoH, 2 * sf, 2 * sf, "S");

    // Center student detail rows
    const rows: [string, string, boolean][] = [
      ["Nama", student.full_name, true],
      ["NIS", student.nis, false],
      ["Kelas", cls?.name ?? "-", false],
      ["Ruangan", roomLabel, false],
      ["Tanggal", dateRangeLabel, false],
      ["Tempat", school.school_name, false],
    ];
    let infoDy = 23.2;
    const labelX = px(40);
    const colonX = px(56.5);
    const valX = px(59);

    for (const [label, value, isBold] of rows) {
      doc.setFillColor(11, 58, 51);
      doc.roundedRect(px(35.5), py(infoDy - 2.6), 3.2 * sx, 3.2 * sy, 0.7 * sf, 0.7 * sf, "F");
      doc.setFillColor(255, 255, 255);
      doc.circle(px(37.1), py(infoDy - 1), 0.7 * sf, "F");

      doc.setTextColor(30, 41, 59);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.2 * sf);
      doc.text(label, labelX, py(infoDy));
      doc.text(":", colonX, py(infoDy));

      doc.setFont("helvetica", isBold ? "bold" : "normal");
      doc.setTextColor(11, 58, 51);
      doc.text(String(value).slice(0, 34), valX, py(infoDy));
      infoDy += 5.1;
    }

    // Bottom-center QR code with corner brackets
    const qrSize = 21.5 * sf;
    const qrX = px(49);
    const qrY = py(55.5);
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(qrX - 1.5 * sf, qrY - 1.5 * sf, qrSize + 3 * sf, qrSize + 3 * sf, 1.5 * sf, 1.5 * sf, "F");
    const qrDataUrl = await QRCode.toDataURL(card.qr_token, { width: 200, margin: 1 });
    doc.addImage(qrDataUrl, "PNG", qrX, qrY, qrSize, qrSize);

    doc.setDrawColor(11, 58, 51);
    doc.setLineWidth(0.25);
    const bl = 3 * sf;
    const bx1 = qrX - 2 * sf;
    const by1 = qrY - 2 * sf;
    const bx2 = qrX + qrSize + 2 * sf;
    const by2 = qrY + qrSize + 2 * sf;
    doc.line(bx1, by1, bx1 + bl, by1);
    doc.line(bx1, by1, bx1, by1 + bl);
    doc.line(bx2, by1, bx2 - bl, by1);
    doc.line(bx2, by1, bx2, by1 + bl);
    doc.line(bx1, by2, bx1 + bl, by2);
    doc.line(bx1, by2, bx1, by2 - bl);
    doc.line(bx2, by2, bx2 - bl, by2);
    doc.line(bx2, by2, bx2, by2 - bl);

    // Bottom-right Principal Signature block
    const sigCx = px(104);
    doc.setTextColor(30, 41, 59);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.2 * sf);
    doc.text(`${cityLabel}, ${todayLabel}`, sigCx, py(56.5), { align: "center" });
    doc.setFont("helvetica", "bold");
    doc.text("Kepala Sekolah,", sigCx, py(59.5), { align: "center" });

    if (signatureImg) {
      const maxW = 25 * sx;
      const maxH = 10.5 * sy;
      const ratio = signatureImg.width / signatureImg.height;
      const w = ratio >= maxW / maxH ? maxW : maxH * ratio;
      const h = ratio >= maxW / maxH ? maxW / ratio : maxH;
      doc.addImage(signatureImg.dataUrl, "PNG", sigCx - w / 2, py(60.5) + (maxH - h) / 2, w, h);
    }

    doc.setTextColor(11, 58, 51);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.8 * sf);
    doc.text(principalName.slice(0, 32), sigCx, py(73.8), { align: "center" });
    const nameW = Math.min(44 * sx, doc.getTextWidth(principalName.slice(0, 32)));
    doc.setDrawColor(11, 58, 51);
    doc.setLineWidth(0.2);
    doc.line(sigCx - nameW / 2, py(74.6), sigCx + nameW / 2, py(74.6));

    if (principalNip) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(5.7 * sf);
      doc.setTextColor(71, 85, 105);
      doc.text(`NIP. ${principalNip}`, sigCx, py(77.6), { align: "center" });
    }
  }

  doc.save(`Kartu-Ujian-${bundle.exam.name.replace(/\s+/g, "-")}-${filenameSuffix}.pdf`);
}

/**
 * F-103: Unduh Laporan Ringkasan & Pelanggaran (PDF)
 */
export async function exportSummaryAndViolationsPdf(params: {
  mode: "ringkasan" | "pelanggaran";
  bundle: ExamBundle;
  school: SchoolSettings;
  attempts: ExamAttempt[];
  violations: ExamViolation[];
  unlockRequests: UnlockRequest[];
  students: StudentItem[];
  classes: ClassItem[];
  subjects: SubjectItem[];
}) {
  const { mode, bundle, school, attempts, violations, unlockRequests, students, classes, subjects } = params;
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const studentMap = new Map(students.map((s) => [s.id, s]));
  const classMap = new Map(classes.map((c) => [c.id, c]));
  const schoolLogo = await loadLogoImage(school.logo_url);
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));

  const y = await addSchoolHeaderPdf(
    doc,
    school,
    mode === "ringkasan"
      ? `LAPORAN RINGKASAN UJIAN — ${bundle.exam.name}`
      : `LAPORAN PELANGGARAN UJIAN — ${bundle.exam.name}`,
    `Periode: ${bundle.exam.start_date} s.d. ${bundle.exam.end_date}`
  );

  if (mode === "ringkasan") {
    const totalStudents = new Set(bundle.studentAssignments.map((s) => s.student_id)).size;
    const hadir = attempts.filter((a) => a.attendance_status !== "Belum masuk").length;
    const tidakHadir = Math.max(0, totalStudents - hadir);
    const selesaiNormal = attempts.filter((a) => a.attendance_status === "Selesai" && a.verification_status === "Normal").length;
    const selesaiTanpaVerif = attempts.filter((a) => a.attendance_status === "Selesai" && a.verification_status === "Tanpa verif").length;
    const selesaiVerifAdmin = attempts.filter((a) => a.attendance_status === "Selesai" && a.verification_status === "Verif admin").length;
    const dibuka = unlockRequests.filter((u) => u.status === "Dibuka").length;
    const ditolak = unlockRequests.filter((u) => u.status === "Ditolak").length;

    autoTable(doc, {
      startY: y,
      head: [["Indikator Ringkasan", "Jumlah"]],
      body: [
        ["Total Peserta Terdaftar", String(totalStudents)],
        ["Hadir", String(hadir)],
        ["Tidak Hadir", String(tidakHadir)],
        ["Selesai (Normal)", String(selesaiNormal)],
        ["Selesai (Tanpa verif)", String(selesaiTanpaVerif)],
        ["Selesai (Verif admin)", String(selesaiVerifAdmin)],
        ["Total Pelanggaran Tercatat", String(violations.length)],
        ["Permintaan Buka Kunci — Dibuka", String(dibuka)],
        ["Permintaan Buka Kunci — Ditolak", String(ditolak)],
      ],
      theme: "grid",
      headStyles: { fillColor: [17, 40, 64] },
      margin: { left: 14, right: 14 },
    });
    doc.save(`Laporan-Ringkasan-${bundle.exam.name.replace(/\s+/g, "-")}.pdf`);
    return;
  }

  autoTable(doc, {
    startY: y,
    head: [["Nama Siswa", "Kelas", "Mapel", "Jenis Pelanggaran", "Durasi", "Waktu"]],
    body: violations.map((v) => {
      const st = studentMap.get(v.student_id);
      const cls = st ? classMap.get(st.class_id) : undefined;
      const subj = subjectMap.get(v.subject_id);
      return [
        st?.full_name ?? v.student_id,
        cls?.name ?? "-",
        subj?.short_name ?? "-",
        v.violation_type,
        `${v.duration_seconds} dtk`,
        new Date(v.occurred_at).toLocaleString("id-ID"),
      ];
    }),
    theme: "grid",
    headStyles: { fillColor: [17, 40, 64] },
    styles: { fontSize: 8 },
    margin: { left: 14, right: 14 },
  });
  doc.save(`Laporan-Pelanggaran-${bundle.exam.name.replace(/\s+/g, "-")}.pdf`);
}

/**
 * F-103: Unduh Laporan Nilai & Kehadiran (Excel .xlsx)
 */
export function exportReportExcel(params: {
  mode: "nilai" | "kehadiran";
  bundle: ExamBundle;
  school: SchoolSettings;
  attempts: ExamAttempt[];
  students: StudentItem[];
  classes: ClassItem[];
  subjects: SubjectItem[];
  rooms: RoomItem[];
  teachers: TeacherItem[];
}) {
  const { mode, bundle, school, attempts, students, classes, subjects, rooms, teachers } = params;
  const studentMap = new Map(students.map((s) => [s.id, s]));
  const classMap = new Map(classes.map((c) => [c.id, c]));
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));
  const roomMap = new Map(rooms.map((r) => [r.id, r]));
  const teacherMap = new Map(teachers.map((t) => [t.id, t]));

  const rows =
    mode === "nilai"
      ? attempts.map((a, idx) => {
          const st = studentMap.get(a.student_id);
          const cls = st ? classMap.get(st.class_id) : undefined;
          const subj = subjectMap.get(a.subject_id);
          const tch = a.teacher_id ? teacherMap.get(a.teacher_id) : undefined;
          return {
            No: idx + 1,
            Sekolah: school.school_name,
            Ujian: bundle.exam.name,
            NIS: st?.nis ?? "-",
            Nama: st?.full_name ?? "-",
            Kelas: cls?.name ?? "-",
            Mapel: subj?.name ?? "-",
            Guru: tch?.full_name ?? "-",
            Benar: a.correct_count,
            TotalSoal: a.total_questions,
            Nilai: a.score,
            StatusNilai: a.is_published ? "Diumumkan" : "Ditahan",
          };
        })
      : attempts.map((a, idx) => {
          const st = studentMap.get(a.student_id);
          const cls = st ? classMap.get(st.class_id) : undefined;
          const rm = a.room_id ? roomMap.get(a.room_id) : undefined;
          return {
            No: idx + 1,
            Sekolah: school.school_name,
            Ujian: bundle.exam.name,
            NIS: st?.nis ?? "-",
            Nama: st?.full_name ?? "-",
            Kelas: cls?.name ?? "-",
            Ruangan: rm ? `${rm.code} (${rm.name})` : "-",
            Kehadiran: a.attendance_status === "Belum masuk" ? "Tidak hadir" : "Hadir",
            JamMasuk: a.entered_at ? new Date(a.entered_at).toLocaleTimeString("id-ID") : "-",
            StatusAkhir: a.attendance_status,
          };
        });

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, mode === "nilai" ? "Nilai" : "Kehadiran");
  XLSX.writeFile(
    wb,
    `Laporan-${mode === "nilai" ? "Nilai" : "Kehadiran"}-${bundle.exam.name.replace(/\s+/g, "-")}.xlsx`
  );
}

function buildRoomListPerClass(
  bundle: ExamBundle,
  students: StudentItem[],
  classes: ClassItem[],
  rooms: RoomItem[]
) {
  const roomMap = new Map(rooms.map((r) => [r.id, r]));
  const assignmentByStudent = new Map(
    bundle.studentAssignments.map((sa) => [sa.student_id, sa])
  );

  const participatingClassIds = Array.from(
    new Set([
      ...bundle.sessions.flatMap((s) => s.class_ids),
      ...students
        .filter((s) => assignmentByStudent.has(s.id))
        .map((s) => s.class_id),
    ])
  );

  return classes
    .filter((c) => participatingClassIds.includes(c.id))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((cls) => {
      const items = students
        .filter((s) => s.class_id === cls.id)
        .sort((a, b) => a.full_name.localeCompare(b.full_name))
        .map((st, idx) => {
          const sa = assignmentByStudent.get(st.id);
          const rm = sa ? roomMap.get(sa.room_id) : undefined;
          return {
            no: String(idx + 1),
            name: st.full_name,
            room: rm ? `${rm.code} (${rm.name})` : "-",
          };
        });
      return { classId: cls.id, className: cls.name, items };
    })
    .filter((g) => g.items.length > 0);
}

/**
 * Unduh Daftar Ruangan Selama Ujian per Kelas (PDF)
 */
export async function exportRoomListPerClassPdf(
  bundle: ExamBundle,
  school: SchoolSettings,
  students: StudentItem[],
  classes: ClassItem[],
  rooms: RoomItem[]
) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const groups = buildRoomListPerClass(bundle, students, classes, rooms);

  for (let i = 0; i < groups.length; i++) {
    const group = groups[i];
    if (i > 0) doc.addPage();

    const y = await addSchoolHeaderPdf(
      doc,
      school,
      `DAFTAR RUANGAN PESERTA — ${bundle.exam.name.toUpperCase()}`,
      `TAHUN PELAJARAN ${school.academic_year}`
    );

    doc.setTextColor(17, 40, 64);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.text(`KELAS ${group.className.toUpperCase()}`, 14, y);

    autoTable(doc, {
      startY: y + 3,
      head: [["No", "Nama Siswa", "Ruangan"]],
      body: group.items.map((it) => [it.no, it.name, it.room]),
      theme: "grid",
      headStyles: { fillColor: [17, 40, 64], textColor: [255, 255, 255], fontStyle: "bold" },
      columnStyles: {
        0: { cellWidth: 14, halign: "center" },
        2: { cellWidth: 52, halign: "center" },
      },
      styles: { fontSize: 9, cellPadding: 2.6, valign: "middle" },
      margin: { left: 14, right: 14 },
    });
  }

  doc.save(`Ruangan-Selama-Ujian-${bundle.exam.name.replace(/\s+/g, "-")}.pdf`);
}

/**
 * Unduh Daftar Ruangan Selama Ujian per Kelas (DOCX)
 */
export async function exportRoomListPerClassDocx(
  bundle: ExamBundle,
  school: SchoolSettings,
  students: StudentItem[],
  classes: ClassItem[],
  rooms: RoomItem[]
) {
  const groups = buildRoomListPerClass(bundle, students, classes, rooms);
  const cellBorder = {
    top: { style: BorderStyle.SINGLE, size: 6, color: "1E293B" },
    bottom: { style: BorderStyle.SINGLE, size: 6, color: "1E293B" },
    left: { style: BorderStyle.SINGLE, size: 6, color: "1E293B" },
    right: { style: BorderStyle.SINGLE, size: 6, color: "1E293B" },
  };
  const headShade = { fill: "C5D4EC", type: ShadingType.CLEAR, color: "auto" };

  const headerChildren = await buildDocxSchoolHeader(
    school,
    `DAFTAR RUANGAN PESERTA — ${bundle.exam.name.toUpperCase()}`,
    `TAHUN PELAJARAN ${school.academic_year}`
  );

  const sections = groups.map((group) => ({
    children: [
      ...headerChildren,
      new Paragraph({
        children: [
          new TextRun({
            text: `KELAS ${group.className.toUpperCase()}`,
            bold: true,
            size: 22,
            color: "112840",
          }),
        ],
      }),
      new Paragraph({ text: "" }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: [
              { label: "No", w: 10 },
              { label: "Nama Siswa", w: 60 },
              { label: "Ruangan", w: 30 },
            ].map(
              (col) =>
                new TableCell({
                  width: { size: col.w, type: WidthType.PERCENTAGE },
                  shading: headShade,
                  borders: cellBorder,
                  children: [
                    new Paragraph({
                      alignment: col.label === "Nama Siswa" ? AlignmentType.LEFT : AlignmentType.CENTER,
                      children: [new TextRun({ text: col.label, bold: true, size: 18 })],
                    }),
                  ],
                })
            ),
          }),
          ...group.items.map(
            (it) =>
              new TableRow({
                children: [
                  new TableCell({
                    borders: cellBorder,
                    children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: it.no, size: 18 })] })],
                  }),
                  new TableCell({
                    borders: cellBorder,
                    children: [new Paragraph({ children: [new TextRun({ text: it.name, size: 18 })] })],
                  }),
                  new TableCell({
                    borders: cellBorder,
                    children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: it.room, size: 18 })] })],
                  }),
                ],
              })
          ),
        ],
      }),
    ],
  }));

  const doc = new Document({
    sections: sections.length > 0 ? sections : [{ children: headerChildren }],
  });
  const blob = await Packer.toBlob(doc);
  downloadBlob(blob, `Ruangan-Selama-Ujian-${bundle.exam.name.replace(/\s+/g, "-")}.docx`);
}

/**
 * F-044: Unduh PDF Kisi-kisi satu halaman berisi identitas sekolah (logo, nama, tahun pelajaran),
 * ujian, mapel, kelas, nama guru, dan tabel kisi-kisi (tanpa soal, kunci, dan nomor soal).
 */
export async function exportKisiKisiPdf(params: {
  school: SchoolSettings;
  examName: string;
  subjectName: string;
  classNames: string[];
  teacherName: string;
  rows: { nomor: number; materi: string; indikator: string; jumlahSoal: number }[];
}) {
  const { school, examName, subjectName, classNames, teacherName, rows } = params;
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

  let y = await addSchoolHeaderPdf(
    doc,
    school,
    `KISI-KISI PENULISAN SOAL — ${examName.toUpperCase()}`,
    `TAHUN PELAJARAN ${school.academic_year || "-"}`
  );

  const metaLines: [string, string][] = [
    ["Nama Ujian", examName],
    ["Mata Pelajaran", subjectName],
    ["Kelas Peserta", classNames.length > 0 ? classNames.join(", ") : "-"],
    ["Guru Pengampu", teacherName],
  ];

  doc.setFontSize(9.5);
  for (const [label, val] of metaLines) {
    doc.setFont("helvetica", "bold");
    doc.setTextColor(30, 67, 88);
    doc.text(label, 14, y);
    doc.text(":", 48, y);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(17, 40, 64);
    const wrapped = doc.splitTextToSize(val, 142);
    doc.text(wrapped, 52, y);
    y += Math.max(1, wrapped.length) * 4.8;
  }

  y += 2;
  const totalSoal = rows.reduce((sum, r) => sum + r.jumlahSoal, 0);

  autoTable(doc, {
    startY: y,
    head: [["No", "Materi", "Indikator", "Jumlah Soal"]],
    body: [
      ...rows.map((r) => [String(r.nomor), r.materi, r.indikator, String(r.jumlahSoal)]),
      ["", "Total Keseluruhan Soal", "", String(totalSoal)],
    ],
    theme: "grid",
    headStyles: {
      fillColor: [17, 40, 64],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      halign: "center",
    },
    columnStyles: {
      0: { cellWidth: 12, halign: "center" },
      1: { cellWidth: 50 },
      2: { cellWidth: 96 },
      3: { cellWidth: 24, halign: "center", fontStyle: "bold" },
    },
    styles: {
      fontSize: 8.8,
      cellPadding: 2.5,
      valign: "middle",
      textColor: [17, 40, 64],
    },
    didParseCell: (data) => {
      if (data.row.index === rows.length && data.section === "body") {
        data.cell.styles.fillColor = [225, 245, 245];
        data.cell.styles.fontStyle = "bold";
      }
    },
    margin: { left: 14, right: 14 },
  });

  const safeExam = examName.replace(/\s+/g, "-");
  const safeSubj = subjectName.replace(/\s+/g, "-");
  doc.save(`Kisi-kisi-${safeSubj}-${safeExam}.pdf`);
}
