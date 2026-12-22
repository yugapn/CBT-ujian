import { EmptyMenuPlaceholder } from "@/components/EmptyMenuPlaceholder";

export default function ProfilePage() {
  return (
    <EmptyMenuPlaceholder
      menuKey="profile"
      title="Profile"
      backlog="F-106"
      description="Area informasi akun administrator (nama, email) dan penggantian password."
    />
  );
}
