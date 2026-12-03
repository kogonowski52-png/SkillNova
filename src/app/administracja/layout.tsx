import { cookies } from "next/headers";
import { AdminShell } from "@/components/admin/shell";
import { getAdmin } from "@/lib/admin/data";
import "../admin.css";

export const metadata = {
  title: "Centrum zarządzania",
  robots: { index: false, follow: false },
};
export default async function AdministrationLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [{ account, mfa }, store] = await Promise.all([getAdmin(), cookies()]);
  return (
    <AdminShell
      role={account.role}
      name={account.profile.first_name}
      mfa={mfa}
      initialDark={store.get("kursavio-admin-theme")?.value === "dark"}
    >
      {children}
    </AdminShell>
  );
}
