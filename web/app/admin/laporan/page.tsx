import { EmptyMenuPlaceholder } from "@/components/EmptyMenuPlaceholder";

export default function LaporanPage() {
  return (
    <EmptyMenuPlaceholder
      menuKey="laporan"
      title="Laporan & Hasil"
      backlog="F-099–F-103"
      description="Area tab Ringkasan, Nilai (baca-saja), Kehadiran, Pelanggaran, serta unduhan laporan Excel dan PDF."
    />
  );
}
