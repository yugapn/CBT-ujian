import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import QRCode from "qrcode";
import {
  Document,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
  AlignmentType,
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

function addSchoolHeaderPdf(
  doc: jsPDF,
  school: SchoolSettings,
  title: string,
  subtitle: string
): number {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text(school.school_name.toUpperCase(), 14, 15);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  if (school.address) {
    doc.text(school.address, 14, 20);
  }
  doc.text(`Tahun Pelajaran: ${school.academic_year}`, 14, school.address ? 25 : 20);

  doc.setDrawColor(17, 40, 64);
  doc.setLineWidth(0.5);
  const lineY = school.address ? 28 : 23;
  doc.line(14, lineY, 196, lineY);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(title, 14, lineY + 7);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text(subtitle, 14, lineY + 12);

  return lineY + 17;
}

/**
 * F-028: Unduh Jadwal Ujian (PDF)
 */
export function exportExamSchedulePdf(
  bundle: ExamBundle,
  school: SchoolSettings,
  classes: ClassItem[],
  subjects: SubjectItem[]
) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));
  const slotMap = new Map(bundle.timeSlots.map((s) => [s.id, s]));

  let y = addSchoolHeaderPdf(
    doc,
    school,
    `JADWAL UJIAN — ${bundle.exam.name}`,
    `Periode: ${bundle.exam.start_date} s.d. ${bundle.exam.end_date}`
  );

  const participatingClassIds = Array.from(
    new Set(bundle.sessions.flatMap((s) => s.class_ids))
  );
  const targetClasses = classes.filter((c) => participatingClassIds.includes(c.id));

  for (const cls of targetClasses) {
    const classCells = bundle.scheduleCells
      .filter((c) => c.class_id === cls.id)
      .map((c) => {
        const slot = slotMap.get(c.time_slot_id);
        const subj = subjectMap.get(c.subject_id);
        return { slot, subj };
      })
      .filter((x) => x.slot)
      .sort((a, b) => {
        const d = a.slot!.slot_date.localeCompare(b.slot!.slot_date);
        return d !== 0 ? d : a.slot!.period_number - b.slot!.period_number;
      });

    if (y > 245) {
      doc.addPage();
      y = 18;
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text(`Kelas: ${cls.name}`, 14, y);
    y += 3;

    autoTable(doc, {
      startY: y,
      head: [["Hari / Tanggal", "Jam Ke-", "Pukul", "Mata Pelajaran"]],
      body:
        classCells.length > 0
          ? classCells.map(({ slot, subj }) => [
              slot!.slot_date,
              `Jam ${slot!.period_number}`,
              `${slot!.start_time} - ${slot!.end_time}`,
              subj ? `${subj.short_name} (${subj.name})` : "-",
            ])
          : [["-", "-", "-", "Belum ada jadwal mapel"]],
      theme: "grid",
      headStyles: { fillColor: [17, 40, 64] },
      styles: { fontSize: 8.5 },
      margin: { left: 14, right: 14 },
    });

    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  }

  doc.save(`Jadwal-Ujian-${bundle.exam.name.replace(/\s+/g, "-")}.pdf`);
}

/**
 * F-028: Unduh Jadwal Ujian (DOCX)
 */
export async function exportExamScheduleDocx(
  bundle: ExamBundle,
  school: SchoolSettings,
  classes: ClassItem[],
  subjects: SubjectItem[]
) {
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));
  const slotMap = new Map(bundle.timeSlots.map((s) => [s.id, s]));
  const participatingClassIds = Array.from(
    new Set(bundle.sessions.flatMap((s) => s.class_ids))
  );
  const targetClasses = classes.filter((c) => participatingClassIds.includes(c.id));

  const children: (Paragraph | Table)[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: school.school_name.toUpperCase(), bold: true, size: 28 })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: `JADWAL UJIAN ${bundle.exam.name} • Tahun Pelajaran ${school.academic_year}`,
          bold: true,
          size: 22,
        }),
      ],
    }),
    new Paragraph({ text: "" }),
  ];

  for (const cls of targetClasses) {
    children.push(
      new Paragraph({
        children: [new TextRun({ text: `Kelas: ${cls.name}`, bold: true, size: 22 })],
      })
    );

    const rows = bundle.scheduleCells
      .filter((c) => c.class_id === cls.id)
      .map((c) => ({ slot: slotMap.get(c.time_slot_id), subj: subjectMap.get(c.subject_id) }))
      .filter((x) => x.slot)
      .sort((a, b) => a.slot!.slot_date.localeCompare(b.slot!.slot_date) || a.slot!.period_number - b.slot!.period_number);

    const tableRows = [
      new TableRow({
        children: ["Tanggal", "Jam Ke-", "Pukul", "Mata Pelajaran"].map(
          (h) => new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: h, bold: true })] })] })
        ),
      }),
      ...rows.map(
        ({ slot, subj }) =>
          new TableRow({
            children: [
              slot!.slot_date,
              `Jam ${slot!.period_number}`,
              `${slot!.start_time} - ${slot!.end_time}`,
              subj ? `${subj.short_name} — ${subj.name}` : "-",
            ].map((val) => new TableCell({ children: [new Paragraph(val)] })),
          })
      ),
    ];

    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: tableRows,
      }),
      new Paragraph({ text: "" })
    );
  }

  const doc = new Document({ sections: [{ children }] });
  const blob = await Packer.toBlob(doc);
  downloadBlob(blob, `Jadwal-Ujian-${bundle.exam.name.replace(/\s+/g, "-")}.docx`);
}

/**
 * F-029: Unduh Jadwal Mengawas Guru (PDF)
 */
export function exportProctorSchedulePdf(
  bundle: ExamBundle,
  school: SchoolSettings,
  rooms: RoomItem[],
  teachers: TeacherItem[]
) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const roomMap = new Map(rooms.map((r) => [r.id, r]));
  const teacherMap = new Map(teachers.map((t) => [t.id, t]));
  const sessionMap = new Map(bundle.sessions.map((s) => [s.id, s]));

  let y = addSchoolHeaderPdf(
    doc,
    school,
    `JADWAL MENGAWAS GURU — ${bundle.exam.name}`,
    `Periode: ${bundle.exam.start_date} s.d. ${bundle.exam.end_date}`
  );

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("Rekap Per Hari & Sesi", 14, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    head: [["Tanggal", "Sesi", "Pukul", "Ruangan", "Pengawas"]],
    body: bundle.roomAssignments.map((ra) => {
      const s = sessionMap.get(ra.session_id);
      const r = roomMap.get(ra.room_id);
      const t = ra.proctor_teacher_id ? teacherMap.get(ra.proctor_teacher_id) : null;
      return [
        s?.session_date ?? "-",
        s?.name ?? "-",
        s ? `${s.start_time} - ${s.end_time}` : "-",
        r ? `${r.code} (${r.name})` : "-",
        t?.full_name ?? "Belum ditentukan",
      ];
    }),
    theme: "grid",
    headStyles: { fillColor: [17, 40, 64] },
    styles: { fontSize: 8.5 },
    margin: { left: 14, right: 14 },
  });

  doc.save(`Jadwal-Mengawas-${bundle.exam.name.replace(/\s+/g, "-")}.pdf`);
}

/**
 * F-029: Unduh Jadwal Mengawas Guru (DOCX)
 */
export async function exportProctorScheduleDocx(
  bundle: ExamBundle,
  school: SchoolSettings,
  rooms: RoomItem[],
  teachers: TeacherItem[]
) {
  const roomMap = new Map(rooms.map((r) => [r.id, r]));
  const teacherMap = new Map(teachers.map((t) => [t.id, t]));
  const sessionMap = new Map(bundle.sessions.map((s) => [s.id, s]));

  const rows = [
    new TableRow({
      children: ["Tanggal", "Sesi", "Jam", "Ruangan", "Pengawas"].map(
        (h) => new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: h, bold: true })] })] })
      ),
    }),
    ...bundle.roomAssignments.map((ra) => {
      const s = sessionMap.get(ra.session_id);
      const r = roomMap.get(ra.room_id);
      const t = ra.proctor_teacher_id ? teacherMap.get(ra.proctor_teacher_id) : null;
      return new TableRow({
        children: [
          s?.session_date ?? "-",
          s?.name ?? "-",
          s ? `${s.start_time} - ${s.end_time}` : "-",
          r ? `${r.code} (${r.name})` : "-",
          t?.full_name ?? "Belum ditentukan",
        ].map((val) => new TableCell({ children: [new Paragraph(val)] })),
      });
    }),
  ];

  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ text: `${school.school_name} — Jadwal Mengawas ${bundle.exam.name}`, bold: true, size: 24 })],
          }),
          new Paragraph({ text: "" }),
          new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  downloadBlob(blob, `Jadwal-Mengawas-${bundle.exam.name.replace(/\s+/g, "-")}.docx`);
}

/**
 * F-030 & F-031: Unduh Kartu Ujian QR (PDF, multi-kartu per halaman, urut per kelas)
 */
export async function exportExamCardsPdf(
  bundle: ExamBundle,
  school: SchoolSettings,
  cards: ExamCard[],
  students: StudentItem[],
  classes: ClassItem[],
  filenameSuffix = "Semua-Siswa"
) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const studentMap = new Map(students.map((s) => [s.id, s]));
  const classMap = new Map(classes.map((c) => [c.id, c]));

  const sortedCards = [...cards]
    .filter((c) => c.is_active)
    .sort((a, b) => {
      const sa = studentMap.get(a.student_id);
      const sb = studentMap.get(b.student_id);
      const ca = sa ? classMap.get(sa.class_id)?.name ?? "" : "";
      const cb = sb ? classMap.get(sb.class_id)?.name ?? "" : "";
      return ca.localeCompare(cb) || (sa?.full_name ?? "").localeCompare(sb?.full_name ?? "");
    });

  const cardW = 88;
  const cardH = 52;
  const marginX = 14;
  const marginY = 14;
  const gapX = 6;
  const gapY = 6;

  for (let i = 0; i < sortedCards.length; i++) {
    const card = sortedCards[i];
    const student = studentMap.get(card.student_id);
    if (!student) continue;
    const cls = classMap.get(student.class_id);

    const posOnPage = i % 8; // 2 cols x 4 rows per A4 page
    if (i > 0 && posOnPage === 0) {
      doc.addPage();
    }

    const col = posOnPage % 2;
    const row = Math.floor(posOnPage / 2);
    const x = marginX + col * (cardW + gapX);
    const y = marginY + row * (cardH + gapY);

    doc.setDrawColor(30, 67, 88);
    doc.setLineWidth(0.35);
    doc.roundedRect(x, y, cardW, cardH, 2.5, 2.5);

    doc.setFillColor(17, 40, 64);
    doc.rect(x, y, cardW, 10, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.text(school.school_name.slice(0, 36), x + 3, y + 4.3);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.text(`KARTU PESERTA • ${bundle.exam.name}`.slice(0, 42), x + 3, y + 8.2);

    doc.setTextColor(17, 40, 64);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.text(student.full_name.slice(0, 26), x + 3, y + 17);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.text(`NIS   : ${student.nis}`, x + 3, y + 23);
    doc.text(`Kelas : ${cls?.name ?? "-"}`, x + 3, y + 28);
    doc.setFontSize(7);
    doc.setTextColor(86, 112, 124);
    doc.text(`Token: ${card.qr_token.slice(0, 12)}...`, x + 3, y + 46);

    const qrDataUrl = await QRCode.toDataURL(card.qr_token, { width: 160, margin: 1 });
    doc.addImage(qrDataUrl, "PNG", x + cardW - 31, y + 13, 27, 27);
  }

  doc.save(`Kartu-Ujian-${bundle.exam.name.replace(/\s+/g, "-")}-${filenameSuffix}.pdf`);
}

/**
 * F-103: Unduh Laporan Ringkasan & Pelanggaran (PDF)
 */
export function exportSummaryAndViolationsPdf(params: {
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
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));

  const y = addSchoolHeaderPdf(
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
