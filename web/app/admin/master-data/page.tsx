import { EmptyMenuPlaceholder } from "@/components/EmptyMenuPlaceholder";

export default function MasterDataPage() {
  return (
    <EmptyMenuPlaceholder
      menuKey="master-data"
      title="Master Data"
      backlog="F-009–F-014"
      description="Area pengelolaan Kelas, Mata Pelajaran, Ruangan, Data Guru, Data Siswa, serta Import Excel & Generate Akun."
    />
  );
}
