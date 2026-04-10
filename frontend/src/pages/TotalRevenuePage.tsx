import { useCallback, useEffect, useState } from "react";

import { billingApi } from "../lib/api";

type RevenueViewMode = "REVENUE" | "PROFIT";

interface RevenueSummary {
  total_product_cost: string;
  total_gst_amount: string;
  total_other_expenses: string;
  total_profit: string;
}

interface RevenueRecord {
  id: number;
  bill_type: string;
  document_type: "PURCHASE_ORDER" | "TAX_INVOICE";
  serial_number: string;
  client_name: string;
  client_gst_number: string;
  product_cost: string;
  gst_amount: string;
  other_expenses: string;
  actual_cost: string;
  profit_amount: string;
  date: string;
  created_at: string;
}

interface RevenueResponse {
  count: number;
  summary: RevenueSummary;
  results: RevenueRecord[];
}

interface ProfitSummary {
  total_product_cost: string;
  total_actual_cost: string;
  total_profit: string;
}

interface ProfitRecord {
  id: number;
  client_name: string;
  product_cost: string;
  actual_cost: string;
  profit_amount: string;
  date: string;
  created_at: string;
}

interface ProfitResponse {
  count: number;
  summary: ProfitSummary;
  results: ProfitRecord[];
}

const emptyRevenueSummary: RevenueSummary = {
  total_product_cost: "0.00",
  total_gst_amount: "0.00",
  total_other_expenses: "0.00",
  total_profit: "0.00",
};

const emptyProfitSummary: ProfitSummary = {
  total_product_cost: "0.00",
  total_actual_cost: "0.00",
  total_profit: "0.00",
};

const formatAmount = (value: string): string => {
  const parsed = Number(value || 0);
  if (!Number.isFinite(parsed)) return "0.00";
  return parsed.toFixed(2);
};

const formatBusinessAmount = (value: string): string => {
  const amount = Number(value || 0);
  if (!Number.isFinite(amount)) return "0.00";

  const absAmount = Math.abs(amount);
  const sign = amount < 0 ? "-" : "";

  if (absAmount >= 10000000) return `${sign}${(absAmount / 10000000).toFixed(2)} Cr`;
  if (absAmount >= 100000) return `${sign}${(absAmount / 100000).toFixed(2)} Lac`;
  if (absAmount >= 1000) return `${sign}${(absAmount / 1000).toFixed(2)} K`;
  return `${sign}${absAmount.toFixed(2)}`;
};

const formatDateTime = (isoValue: string): string => {
  const date = new Date(isoValue);
  if (Number.isNaN(date.getTime())) return isoValue || "-";
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const mattePanel =
  "rounded-2xl border border-[#d46b1f]/70 bg-[#4a4a4a] shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_16px_28px_rgba(0,0,0,0.38)]";
const darkInput =
  "w-full rounded-lg border border-[#6a6a6a] bg-[#303030] px-3 py-2 text-sm text-[#f4ebdc] placeholder:text-[#cabba9]/80 focus:border-[#d46b1f]/80 focus:outline-none";

export function TotalRevenuePage() {
  const [viewMode, setViewMode] = useState<RevenueViewMode>("REVENUE");
  const [search, setSearch] = useState("");
  const [documentType, setDocumentType] = useState<"ALL" | "PURCHASE_ORDER" | "TAX_INVOICE">("ALL");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [revenueRows, setRevenueRows] = useState<RevenueRecord[]>([]);
  const [revenueSummary, setRevenueSummary] = useState<RevenueSummary>(emptyRevenueSummary);
  const [revenueCount, setRevenueCount] = useState(0);

  const [profitRows, setProfitRows] = useState<ProfitRecord[]>([]);
  const [profitSummary, setProfitSummary] = useState<ProfitSummary>(emptyProfitSummary);
  const [profitCount, setProfitCount] = useState(0);

  const loadRevenue = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await billingApi.get<RevenueResponse>("/billing/revenue/", {
        params: {
          search: search.trim() || undefined,
          document_type: documentType === "ALL" ? undefined : documentType,
        },
      });

      setRevenueRows(response.data?.results || []);
      setRevenueSummary(response.data?.summary || emptyRevenueSummary);
      setRevenueCount(Number(response.data?.count || 0));
    } catch {
      setError("Unable to load total revenue data right now.");
      setRevenueRows([]);
      setRevenueSummary(emptyRevenueSummary);
      setRevenueCount(0);
    } finally {
      setLoading(false);
    }
  }, [search, documentType]);

  const loadProfit = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await billingApi.get<ProfitResponse>("/billing/revenue/profit/", {
        params: { search: search.trim() || undefined },
      });

      setProfitRows(response.data?.results || []);
      setProfitSummary(response.data?.summary || emptyProfitSummary);
      setProfitCount(Number(response.data?.count || 0));
    } catch {
      setError("Unable to load profit report right now.");
      setProfitRows([]);
      setProfitSummary(emptyProfitSummary);
      setProfitCount(0);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (viewMode === "REVENUE") {
        void loadRevenue();
      } else {
        void loadProfit();
      }
    }, 250);

    return () => window.clearTimeout(timer);
  }, [viewMode, loadRevenue, loadProfit]);

  return (
    <div className="space-y-5 rounded-2xl bg-[radial-gradient(circle_at_18%_10%,rgba(255,255,255,0.08),transparent_34%),radial-gradient(circle_at_84%_14%,rgba(212,107,31,0.09),transparent_36%),linear-gradient(160deg,#050505_0%,#111111_52%,#161616_100%)] p-4 sm:p-6">
      <section className={`${mattePanel} p-5`}>
        <h1 className="font-heading text-2xl font-bold text-[#f4ebdc]">Total Revenue</h1>
        <p className="mt-2 text-sm text-[#f2dcc6]">
          This page tracks date-wise revenue generated from saved Purchase Orders and Tax Invoices.
        </p>
      </section>

      <section className={`${mattePanel} p-4`}>
        <div className="grid gap-3 md:grid-cols-3">
          <input
            className={`${darkInput} md:col-span-2`}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by client name, GST, or serial"
          />
          <select
            className={darkInput}
            value={documentType}
            onChange={(event) => setDocumentType(event.target.value as typeof documentType)}
            disabled={viewMode === "PROFIT"}
          >
            <option value="ALL">All Bill Types</option>
            <option value="PURCHASE_ORDER">Purchase Order</option>
            <option value="TAX_INVOICE">Tax Invoice</option>
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            className={
              "rounded-lg border px-4 py-2 text-sm " +
              (viewMode === "REVENUE"
                ? "border-[#d46b1f]/85 bg-[#3a3a3a] text-[#f4ebdc]"
                : "border-[#666666] bg-[#323232] text-[#f2dcc6]")
            }
            onClick={() => setViewMode("REVENUE")}
          >
            Total Revenue
          </button>
          <button
            type="button"
            className={
              "rounded-lg border px-4 py-2 text-sm " +
              (viewMode === "PROFIT"
                ? "border-[#d46b1f]/85 bg-[#3a3a3a] text-[#f4ebdc]"
                : "border-[#666666] bg-[#323232] text-[#f2dcc6]")
            }
            onClick={() => setViewMode("PROFIT")}
          >
            Profit
          </button>
        </div>
      </section>

      {error ? <section className="rounded-2xl border border-[#cc6e5d] bg-[#4e3633] p-4 text-sm text-[#ffd8cd]">{error}</section> : null}

      {viewMode === "REVENUE" ? (
        <>
          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className={`${mattePanel} p-4`}>
              <div className="text-xs uppercase tracking-wide text-[#ffd2ad]">Records</div>
              <div className="mt-1 font-heading text-2xl text-[#f4ebdc]">{loading ? "..." : revenueCount}</div>
            </div>
            <div className={`${mattePanel} p-4`}>
              <div className="text-xs uppercase tracking-wide text-[#ffd2ad]">Total Business Valuation</div>
              <div className="mt-1 font-heading text-2xl text-[#f4ebdc]">Rs. {formatBusinessAmount(revenueSummary.total_product_cost)}</div>
            </div>
            <div className={`${mattePanel} p-4`}>
              <div className="text-xs uppercase tracking-wide text-[#ffd2ad]">Total GST</div>
              <div className="mt-1 font-heading text-2xl text-[#f4ebdc]">Rs. {formatAmount(revenueSummary.total_gst_amount)}</div>
            </div>
            <div className={`${mattePanel} p-4`}>
              <div className="text-xs uppercase tracking-wide text-[#ffd2ad]">Other Expenses</div>
              <div className="mt-1 font-heading text-2xl text-[#f4ebdc]">Rs. {formatBusinessAmount(revenueSummary.total_other_expenses)}</div>
            </div>
          </section>

          <section className={`${mattePanel} overflow-x-auto p-4`}>
            <table className="w-full min-w-[1100px] text-sm">
              <thead>
                <tr className="text-left text-[#ffd2ad]">
                  <th className="pb-2">Client Name</th>
                  <th className="pb-2">Business Valuation</th>
                  <th className="pb-2">GST</th>
                  <th className="pb-2">Other Expenses</th>
                  <th className="pb-2">Actual Cost</th>
                  <th className="pb-2">Profit</th>
                  <th className="pb-2">Bill Type</th>
                  <th className="pb-2">Created At</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td className="py-4 text-[#f2dcc6]" colSpan={8}>
                      Loading total revenue...
                    </td>
                  </tr>
                ) : revenueRows.length ? (
                  revenueRows.map((row) => (
                    <tr key={row.id} className="border-t border-[#666666]">
                      <td className="py-3 text-[#f4ebdc]">{row.client_name}</td>
                      <td className="py-3 text-[#f2dcc6]">{formatBusinessAmount(row.product_cost)}</td>
                      <td className="py-3 text-[#f2dcc6]">{formatAmount(row.gst_amount)}</td>
                      <td className="py-3 text-[#f2dcc6]">{formatBusinessAmount(row.other_expenses)}</td>
                      <td className="py-3 text-[#f2dcc6]">{formatAmount(row.actual_cost)}</td>
                      <td className="py-3 text-[#f4ebdc]">{formatAmount(row.profit_amount)}</td>
                      <td className="py-3 text-[#f2dcc6]">{row.bill_type}</td>
                      <td className="py-3 text-[#f2dcc6]">{formatDateTime(row.created_at)}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td className="py-4 text-[#f2dcc6]" colSpan={8}>
                      No revenue records found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </section>
        </>
      ) : (
        <>
          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div className={`${mattePanel} p-4`}>
              <div className="text-xs uppercase tracking-wide text-[#ffd2ad]">Records</div>
              <div className="mt-1 font-heading text-2xl text-[#f4ebdc]">{loading ? "..." : profitCount}</div>
            </div>
            <div className={`${mattePanel} p-4`}>
              <div className="text-xs uppercase tracking-wide text-[#ffd2ad]">Total Business Valuation</div>
              <div className="mt-1 font-heading text-2xl text-[#f4ebdc]">Rs. {formatBusinessAmount(profitSummary.total_product_cost)}</div>
            </div>
            <div className={`${mattePanel} p-4`}>
              <div className="text-xs uppercase tracking-wide text-[#ffd2ad]">Total Profit</div>
              <div className="mt-1 font-heading text-2xl text-[#f4ebdc]">Rs. {formatAmount(profitSummary.total_profit)}</div>
            </div>
          </section>

          <section className={`${mattePanel} overflow-x-auto p-4`}>
            <table className="w-full min-w-[900px] text-sm">
              <thead>
                <tr className="text-left text-[#ffd2ad]">
                  <th className="pb-2">Client Name</th>
                  <th className="pb-2">Business Valuation</th>
                  <th className="pb-2">Actual Cost</th>
                  <th className="pb-2">Profit</th>
                  <th className="pb-2">Created At</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td className="py-4 text-[#f2dcc6]" colSpan={5}>
                      Loading profit report...
                    </td>
                  </tr>
                ) : profitRows.length ? (
                  profitRows.map((row) => (
                    <tr key={row.id} className="border-t border-[#666666]">
                      <td className="py-3 text-[#f4ebdc]">{row.client_name}</td>
                      <td className="py-3 text-[#f2dcc6]">{formatBusinessAmount(row.product_cost)}</td>
                      <td className="py-3 text-[#f2dcc6]">{formatAmount(row.actual_cost)}</td>
                      <td className="py-3 text-[#f4ebdc]">{formatAmount(row.profit_amount)}</td>
                      <td className="py-3 text-[#f2dcc6]">{formatDateTime(row.created_at)}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td className="py-4 text-[#f2dcc6]" colSpan={5}>
                      No profit records found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </section>
        </>
      )}
    </div>
  );
}
