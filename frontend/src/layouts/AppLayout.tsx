import { Link, NavLink, Outlet } from "react-router-dom";

const navItems = [
  { to: "/", label: "Dashboard" },
  { to: "/documents/TAX_INVOICE", label: "Create Invoice" },
  { to: "/documents/PURCHASE_ORDER", label: "Create PO" },
  { to: "/documents/QUOTATION", label: "Create Quotation" },
  { to: "/credit-note", label: "Credit Note" },
  { to: "/saved-bills", label: "Saved Bills" },
  { to: "/total-revenue", label: "Total Revenue" },
  { to: "/masters", label: "Masters" },
];

export function AppLayout() {
  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_18%_10%,rgba(255,255,255,0.08),transparent_34%),radial-gradient(circle_at_84%_14%,rgba(212,107,31,0.09),transparent_36%),linear-gradient(160deg,#050505_0%,#0f0f0f_48%,#151515_100%)] px-4 py-6 sm:px-8">
      <header className="mx-auto mb-6 flex max-w-7xl flex-col gap-4 rounded-2xl border border-[#6d6d6d] bg-[#2f2f2f]/85 px-4 py-4 shadow-[0_14px_28px_rgba(0,0,0,0.42)] sm:flex-row sm:items-center sm:justify-between">
        <Link to="/" className="inline-flex items-center gap-4 self-start">
          <span className="inline-flex h-20 w-20 items-center justify-center rounded-2xl border border-[#9b7b45] bg-[#f4e7cc] p-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.72)] sm:h-24 sm:w-24">
            <img src="/logo.png" alt="Pristine Bio logo" className="h-full w-full object-contain" />
          </span>
          <span className="font-heading text-2xl font-bold leading-tight text-[#f3ede4] sm:text-3xl">PristineBio Billing</span>
        </Link>

        <nav className="flex w-full flex-wrap gap-2 sm:w-auto sm:justify-end">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `rounded-lg border px-3 py-2 text-sm transition ${
                  isActive
                    ? "border-[#d46b1f]/85 bg-[#4d4d4d] text-[#f3ede4]"
                    : "border-[#616161] bg-[#3c3c3c] text-[#e7ddce] hover:border-[#d46b1f]/70"
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-7xl">
        <Outlet />
      </main>
    </div>
  );
}
