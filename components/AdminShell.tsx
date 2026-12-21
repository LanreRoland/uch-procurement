import AdminBreadcrumbs from "@/components/AdminBreadcrumbs";
import AdminSidebar from "@/components/AdminSidebar";
import { query } from "@/lib/cms/db";

export default async function AdminShell({ username, children }: { username: string; children: React.ReactNode }) {
  const unreadResult = await query<{ count: number }>("SELECT count(*)::int AS count FROM bid_messages WHERE sender_type = 'contractor' AND read_by_admin_at IS NULL");
  const unreadMessages = unreadResult.rows[0]?.count || 0;
  return <div className="portal-shell flex min-h-screen bg-uch-sage/70">
    <AdminSidebar username={username} unreadMessages={unreadMessages} />
    <div className="min-w-0 flex-1">
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8"><AdminBreadcrumbs />{children}</main>
    </div>
  </div>;
}
