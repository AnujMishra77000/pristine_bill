interface SummaryCardProps {
  label: string;
  value: string;
  trend: string;
}

export function SummaryCard({ label, value, trend }: SummaryCardProps) {
  return (
    <div className="panel bg-gradient-to-br from-sky-100 to-emerald-100 p-4">
      <div className="label">{label}</div>
      <div className="mt-2 font-heading text-2xl font-bold text-black">{value}</div>
      <div className="mt-1 text-xs text-black">{trend}</div>
    </div>
  );
}
