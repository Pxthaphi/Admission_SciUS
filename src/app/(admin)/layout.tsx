import { AdminSidebar } from "@/components/shared/sidebar";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="admin-shell min-h-screen">
      <AdminSidebar />
      {/* Bottom padding clears the floating tab bar on phones and tablets */}
      <main className="min-h-screen pb-24 lg:pb-0 lg:pl-72">
        <div className="mx-auto max-w-[90rem] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</div>
      </main>
    </div>
  );
}
