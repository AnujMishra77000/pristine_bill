import { Link } from "react-router-dom";

const masters = [
  "Company Profile",
  "Buyers / Customers",
  "Products",
  "Description Templates",
  "Numbering Settings",
];

export function MastersPage() {
  return (
    <div className="space-y-4 rounded-2xl bg-[radial-gradient(circle_at_18%_10%,rgba(255,255,255,0.08),transparent_34%),radial-gradient(circle_at_84%_14%,rgba(212,107,31,0.09),transparent_36%),linear-gradient(160deg,#050505_0%,#111111_52%,#161616_100%)] p-4 sm:p-6">
      <div className="panel bg-gradient-to-br from-sky-100 to-emerald-100 p-5">
        <h1 className="font-heading text-2xl font-bold text-black">Masters</h1>
        <p className="mt-2 text-sm text-black/80">
          Configure reusable business entities and templates for faster billing operations.
        </p>

        <div className="mt-4">
          <Link
            to="/masters/item-master"
            className="inline-flex rounded-lg border border-emerald-200/55 bg-gradient-to-r from-sky-100 to-emerald-100 px-4 py-2 text-sm text-black"
          >
            Open Manage Item Master
          </Link>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {masters.map((name) => (
          <div key={name} className="panel bg-gradient-to-br from-sky-100 to-emerald-100 p-4">
            <div className="font-heading text-lg text-black">{name}</div>
            <p className="mt-1 text-sm text-black/70">CRUD module scaffold ready for API integration.</p>
          </div>
        ))}
      </div>
    </div>
  );
}
