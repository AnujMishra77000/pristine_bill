import { useCallback, useEffect, useMemo, useState } from "react";
import { billingApi } from "../lib/api";

interface SavedBillRecord {
  id: number;
  bill_type: string;
  document_type: "PURCHASE_ORDER" | "TAX_INVOICE";
  serial_number: string;
  date: string;
  generated_at: string;
  client_name: string;
  client_gst_number: string;
  billing_amount: string;
  download_url: string;
  file_name: string;
}

interface SavedBillsResponse {
  count: number;
  results: SavedBillRecord[];
}

interface SavedBillSummary {
  total_saved: number;
  counts: {
    weekly: number;
    monthly: number;
    quarterly: number;
    sixmonth: number;
    yearly: number;
  };
  by_type: {
    purchase_order: number;
    tax_invoice: number;
  };
}

const emptySummary: SavedBillSummary = {
  total_saved: 0,
  counts: {
    weekly: 0,
    monthly: 0,
    quarterly: 0,
    sixmonth: 0,
    yearly: 0,
  },
  by_type: {
    purchase_order: 0,
    tax_invoice: 0,
  },
};

const formatDate = (isoDate: string): string => {
  if (!isoDate) return "-";
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

const formatAmount = (value: string): string => {
  const amount = Number(value || 0);
  if (!Number.isFinite(amount)) return "0.00";
  return amount.toFixed(2);
};

const mattePanel =
  "rounded-2xl border border-[#d46b1f]/70 bg-[#4a4a4a] shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_16px_28px_rgba(0,0,0,0.38)]";
const darkInput =
  "w-full rounded-lg border border-[#6a6a6a] bg-[#303030] px-3 py-2 text-sm text-[#f4ebdc] placeholder:text-[#cabba9]/80 focus:border-[#d46b1f]/80 focus:outline-none";

export function SavedBillsPage() {
  const [search, setSearch] = useState("");
  const [documentType, setDocumentType] = useState<"ALL" | "PURCHASE_ORDER" | "TAX_INVOICE">("ALL");
  const [period, setPeriod] = useState<"ALL" | "WEEKLY" | "MONTHLY" | "QUARTERLY" | "SIXMONTH" | "YEARLY">("ALL");

  const [summary, setSummary] = useState<SavedBillSummary>(emptySummary);
  const [records, setRecords] = useState<SavedBillRecord[]>([]);

  const [loading, setLoading] = useState(false);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [error, setError] = useState("");
  const [downloadBusyId, setDownloadBusyId] = useState<number | null>(null);
  const [deleteBusyId, setDeleteBusyId] = useState<number | null>(null);

  const fetchSummary = useCallback(async () => {
    setSummaryLoading(true);
    try {
      const response = await billingApi.get<SavedBillSummary>("/billing/saved-bills/summary/");
      setSummary(response.data || emptySummary);
    } catch {
      setSummary(emptySummary);
    } finally {
      setSummaryLoading(false);
    }
  }, []);

  const fetchSavedBills = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await billingApi.get<SavedBillsResponse>("/billing/saved-bills/", {
        params: {
          search: search.trim() || undefined,
          document_type: documentType === "ALL" ? undefined : documentType,
          period: period === "ALL" ? undefined : period,
        },
      });
      setRecords(response.data?.results || []);
    } catch {
      setError("Unable to load saved bills right now. Please check backend server.");
      setRecords([]);
    } finally {
      setLoading(false);
    }
  }, [search, documentType, period]);

  useEffect(() => {
    void fetchSummary();
  }, [fetchSummary]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchSavedBills();
    }, 250);

    return () => window.clearTimeout(timer);
  }, [fetchSavedBills]);

  const handleDownload = async (bill: SavedBillRecord) => {
    setDownloadBusyId(bill.id);

    try {
      const response = await billingApi.get(`/billing/saved-bills/${bill.id}/download/`, {
        responseType: "blob",
      });

      const blob = new Blob([response.data], { type: "application/pdf" });
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = bill.file_name || `${bill.document_type}_${bill.serial_number}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => window.URL.revokeObjectURL(url), 30000);
    } catch {
      setError("Unable to download this bill right now.");
    } finally {
      setDownloadBusyId(null);
    }
  };

  const handleDelete = async (bill: SavedBillRecord) => {
    const confirmed = window.confirm(`Delete saved bill ${bill.serial_number}? This will remove PDF and DB record permanently.`);
    if (!confirmed) return;

    setDeleteBusyId(bill.id);
    setError("");

    try {
      await billingApi.delete(`/billing/saved-bills/${bill.id}/`);
      await Promise.all([fetchSavedBills(), fetchSummary()]);
    } catch {
      setError("Unable to delete this saved bill right now.");
    } finally {
      setDeleteBusyId(null);
    }
  };

  const countCards = useMemo(
    () => [
      { label: "Weekly", value: summary.counts.weekly, period: "WEEKLY" as const },
      { label: "Monthly", value: summary.counts.monthly, period: "MONTHLY" as const },
      { label: "Quarterly", value: summary.counts.quarterly, period: "QUARTERLY" as const },
      { label: "Six Month", value: summary.counts.sixmonth, period: "SIXMONTH" as const },
      { label: "Yearly", value: summary.counts.yearly, period: "YEARLY" as const },
    ],
    [summary]
  );

  return (
    <div className="space-y-5 rounded-2xl bg-[radial-gradient(circle_at_18%_10%,rgba(255,255,255,0.08),transparent_34%),radial-gradient(circle_at_84%_14%,rgba(212,107,31,0.09),transparent_36%),linear-gradient(160deg,#050505_0%,#111111_52%,#161616_100%)] p-4 sm:p-6">
      <section className={`${mattePanel} p-5`}>
        <h1 className="font-heading text-2xl font-bold text-[#f4ebdc]">Saved Bills</h1>
        <p className="mt-2 text-sm text-[#f2dcc6]">
          Search, download, and track all saved Purchase Orders and Tax Invoices by client, GST, and date.
        </p>
        <div className="mt-3 flex flex-wrap gap-4 text-xs text-[#f4ebdc]">
          <span>Total Saved Bills: {summary.total_saved}</span>
          <span>PO: {summary.by_type.purchase_order}</span>
          <span>Invoice: {summary.by_type.tax_invoice}</span>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {countCards.map((card) => {
          const isActive = period === card.period;
          return (
            <button
              key={card.label}
              type="button"
              className={`${mattePanel} p-4 text-left ${isActive ? "ring-2 ring-[#d46b1f]/75" : ""}`}
              onClick={() => setPeriod(card.period)}
            >
              <div className="text-xs uppercase tracking-wide text-[#ffd2ad]">{card.label}</div>
              <div className="mt-1 font-heading text-2xl text-[#f4ebdc]">{summaryLoading ? "..." : card.value}</div>
            </button>
          );
        })}
      </section>

      <section className={`${mattePanel} p-3 text-sm text-[#f2dcc6]`}>
        Active period: <strong className="text-[#f4ebdc]">{period === "ALL" ? "All" : period}</strong>
        <button
          type="button"
          className="ml-3 rounded-md border border-[#d46b1f]/70 bg-[#343434] px-3 py-1 text-xs text-[#f4ebdc]"
          onClick={() => setPeriod("ALL")}
        >
          Show All
        </button>
      </section>

      <section className={`${mattePanel} p-4`}>
        <div className="grid gap-3 md:grid-cols-3">
          <input
            className={`${darkInput} md:col-span-2`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Client Name, GST No., or Serial Number"
          />
          <select className={darkInput} value={documentType} onChange={(e) => setDocumentType(e.target.value as typeof documentType)}>
            <option value="ALL">All Bill Types</option>
            <option value="PURCHASE_ORDER">Purchase Order</option>
            <option value="TAX_INVOICE">Tax Invoice</option>
          </select>
        </div>
      </section>

      {error ? <section className="rounded-2xl border border-[#cc6e5d] bg-[#4e3633] p-4 text-sm text-[#ffd8cd]">{error}</section> : null}

      <section className={`${mattePanel} overflow-x-auto p-4`}>
        <table className="w-full min-w-[980px] text-sm">
          <thead>
            <tr className="text-left text-[#ffd2ad]">
              <th className="pb-2">Bill Type</th>
              <th className="pb-2">Date</th>
              <th className="pb-2">Serial</th>
              <th className="pb-2">Client Name</th>
              <th className="pb-2">GST Number</th>
              <th className="pb-2">Billing Amount (Rs.)</th>
              <th className="pb-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td className="py-4 text-[#f2dcc6]" colSpan={7}>
                  Loading saved bills...
                </td>
              </tr>
            ) : records.length ? (
              records.map((bill) => (
                <tr key={bill.id} className="border-t border-[#666666]">
                  <td className="py-3 text-[#f4ebdc]">{bill.bill_type}</td>
                  <td className="py-3 text-[#f2dcc6]">{formatDate(bill.date)}</td>
                  <td className="py-3 text-[#f2dcc6]">{bill.serial_number}</td>
                  <td className="py-3 text-[#f4ebdc]">{bill.client_name}</td>
                  <td className="py-3 text-[#f2dcc6]">{bill.client_gst_number || "-"}</td>
                  <td className="py-3 text-[#f2dcc6]">{formatAmount(bill.billing_amount)}</td>
                  <td className="py-3">
                    <div className="flex flex-wrap gap-2">
                      <button
                        className="rounded-md border border-[#d46b1f]/70 bg-[#393939] px-3 py-1 text-xs text-[#f4ebdc]"
                        onClick={() => void handleDownload(bill)}
                      >
                        {downloadBusyId === bill.id ? "Downloading..." : "Download PDF"}
                      </button>
                      <button
                        className="rounded-md border border-[#b85d4a]/70 bg-[#4f3733] px-3 py-1 text-xs text-[#ffd8cd]"
                        onClick={() => void handleDelete(bill)}
                      >
                        {deleteBusyId === bill.id ? "Deleting..." : "Delete"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td className="py-4 text-[#f2dcc6]" colSpan={7}>
                  No saved bills found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}
