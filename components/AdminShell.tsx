import AdminBreadcrumbs from "@/components/AdminBreadcrumbs";
import AdminSidebar from "@/components/AdminSidebar";

export default function AdminShell({ username, children }: { username: string; children: React.ReactNode }) {
  return <div className="portal-shell flex min-h-screen bg-slate-50/90">
    <AdminSidebar username={username} />
    <div className="min-w-0 flex-1">
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8"><AdminBreadcrumbs />{children}</main>
    </div>
  </div>;
}
