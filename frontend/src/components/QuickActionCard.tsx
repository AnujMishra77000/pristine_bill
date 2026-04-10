import { Link } from "react-router-dom";

interface QuickActionCardProps {
  title: string;
  description: string;
  to: string;
}

export function QuickActionCard({ title, description, to }: QuickActionCardProps) {
  return (
    <Link
      to={to}
      className="lux-action-card group relative flex h-full min-h-[122px] flex-col justify-between overflow-hidden rounded-xl border border-[#d46b1f]/75 bg-[#434343] px-4 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_0_0_1px_rgba(212,107,31,0.32),0_14px_24px_rgba(0,0,0,0.38)] transition duration-300 hover:-translate-y-1 hover:border-[#f09a52]"
    >
      <span className="pointer-events-none absolute -right-12 -top-10 h-24 w-24 rounded-full bg-[#f08a42]/20 blur-2xl transition duration-300 group-hover:bg-[#f7a462]/34" />
      <span className="pointer-events-none absolute -bottom-8 left-0 h-14 w-20 rounded-full bg-[#71cdf6]/12 blur-xl" />
      <h3 className="font-heading text-[15px] font-semibold leading-tight text-[#f3ede4]">{title}</h3>
      <p className="mt-1 text-xs leading-5 text-[#e6ddcf]">{description}</p>
      <div className="mt-2 inline-flex w-fit items-center rounded-md border border-[#d46b1f]/50 bg-[#2f2f2f]/70 px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-[#ffd2ad]">
        Open module
      </div>
    </Link>
  );
}
