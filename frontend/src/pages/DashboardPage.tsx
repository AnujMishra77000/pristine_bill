import { useCallback, useEffect, useMemo, useState } from "react";
import { QuickActionCard } from "../components/QuickActionCard";
import { RealtimeTrendChart } from "../components/RealtimeTrendChart";
import { billingApi } from "../lib/api";

interface SavedBillRecord {
  id: number;
  bill_type: string;
  document_type: "PURCHASE_ORDER" | "TAX_INVOICE";
  serial_number: string;
  date: string;
  generated_at?: string;
  client_name: string;
  client_gst_number: string;
  billing_amount: string;
}

interface SavedBillsResponse {
  count: number;
  results: SavedBillRecord[];
}

interface MonthlyChartMetrics {
  months: string[];
  purchaseCount: number[];
  invoiceCount: number[];
  purchaseCountScaled: number[];
  invoiceCountScaled: number[];
  purchaseAmount: number[];
  invoiceAmount: number[];
  purchaseAmountIndex: number[];
  invoiceAmountIndex: number[];
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const CHART_Y_MAX = 20;

const emptyMetrics: MonthlyChartMetrics = {
  months: MONTHS,
  purchaseCount: Array(12).fill(0),
  invoiceCount: Array(12).fill(0),
  purchaseCountScaled: Array(12).fill(0),
  invoiceCountScaled: Array(12).fill(0),
  purchaseAmount: Array(12).fill(0),
  invoiceAmount: Array(12).fill(0),
  purchaseAmountIndex: Array(12).fill(0),
  invoiceAmountIndex: Array(12).fill(0),
};

const safeNumber = (value: string): number => {
  const parsed = Number(value || 0);
  return Number.isFinite(parsed) ? parsed : 0;
};

const toChartScale = (value: number): number => {
  if (value <= 0) return 0;
  return Math.min(CHART_Y_MAX, value);
};

const buildMonthlyMetrics = (records: SavedBillRecord[]): MonthlyChartMetrics => {
  if (!records.length) return emptyMetrics;

  const purchaseCount = Array(12).fill(0);
  const invoiceCount = Array(12).fill(0);
  const purchaseAmount = Array(12).fill(0);
  const invoiceAmount = Array(12).fill(0);
  const currentYear = new Date().getFullYear();

  for (const record of records) {
    const rawDate = record.date || record.generated_at || "";
    const parsedDate = new Date(rawDate);
    if (Number.isNaN(parsedDate.getTime()) || parsedDate.getFullYear() !== currentYear) {
      continue;
    }

    const monthIndex = parsedDate.getMonth();
    const billingAmount = safeNumber(record.billing_amount);

    if (record.document_type === "PURCHASE_ORDER") {
      purchaseCount[monthIndex] += 1;
      purchaseAmount[monthIndex] += billingAmount;
      continue;
    }

    if (record.document_type === "TAX_INVOICE") {
      invoiceCount[monthIndex] += 1;
      invoiceAmount[monthIndex] += billingAmount;
    }
  }

  const maxAmount = Math.max(...purchaseAmount, ...invoiceAmount, 0);
  const toIndex = (value: number): number => {
    if (value <= 0 || maxAmount <= 0) return 0;
    const normalized = (value / maxAmount) * CHART_Y_MAX;
    return Math.max(1, Math.min(CHART_Y_MAX, Number(normalized.toFixed(2))));
  };

  return {
    months: MONTHS,
    purchaseCount,
    invoiceCount,
    purchaseCountScaled: purchaseCount.map(toChartScale),
    invoiceCountScaled: invoiceCount.map(toChartScale),
    purchaseAmount,
    invoiceAmount,
    purchaseAmountIndex: purchaseAmount.map(toIndex),
    invoiceAmountIndex: invoiceAmount.map(toIndex),
  };
};

const formatDate = (isoDate: string): string => {
  if (!isoDate) return "-";
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

const formatAmount = (value: string): string => {
  const amount = safeNumber(value);
  return amount.toFixed(2);
};

export function DashboardPage() {
  const [recentDocuments, setRecentDocuments] = useState<SavedBillRecord[]>([]);
  const [yearlyDocuments, setYearlyDocuments] = useState<SavedBillRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchDashboardData = useCallback(async () => {
    try {
      const response = await billingApi.get<SavedBillsResponse>("/billing/saved-bills/", {
        params: { period: "YEARLY" },
      });
      const records = response.data?.results || [];
      setYearlyDocuments(records);
      setRecentDocuments(records.slice(0, 8));
      setError("");
    } catch {
      setError("Unable to load dashboard analytics right now.");
      setRecentDocuments([]);
      setYearlyDocuments([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchDashboardData();
    const intervalId = window.setInterval(() => {
      void fetchDashboardData();
    }, 20000);

    return () => window.clearInterval(intervalId);
  }, [fetchDashboardData]);

  const metrics = useMemo(() => buildMonthlyMetrics(yearlyDocuments), [yearlyDocuments]);

  return (
    <div className="dashboard-surface space-y-6 rounded-2xl p-4 sm:p-6">
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <QuickActionCard
          title="Create Purchase Order"
          description="Draft and finalize purchase orders."
          to="/documents/PURCHASE_ORDER"
        />
        <QuickActionCard
          title="Create Tax Invoice"
          description="Generate GST invoices in one flow."
          to="/documents/TAX_INVOICE"
        />
        <QuickActionCard
          title="Create Quotation"
          description="Prepare quotations for clients quickly."
          to="/documents/QUOTATION"
        />
        <QuickActionCard
          title="Create Credit Note"
          description="Issue credit or debit notes instantly."
          to="/credit-note"
        />
        <QuickActionCard
          title="Saved Bills"
          description="Search, download, and manage bills."
          to="/saved-bills"
        />
        <QuickActionCard
          title="Total Revenue"
          description="Track valuation, GST, and profit."
          to="/total-revenue"
        />
      </section>

      <section className="grid gap-4 xl:grid-cols-2">
        <RealtimeTrendChart
          title="Purchase vs Invoice Volume"
          subtitle="X-axis: Jan to Dec, Y-axis: 1 to 20 documents. Lines refresh in real time from saved bills."
          months={metrics.months}
          yMax={CHART_Y_MAX}
          series={[
            {
              key: "purchase-count",
              label: "Purchase",
              color: "#f08a42",
              data: metrics.purchaseCountScaled,
              rawData: metrics.purchaseCount,
            },
            {
              key: "invoice-count",
              label: "Invoice",
              color: "#6dd3ff",
              data: metrics.invoiceCountScaled,
              rawData: metrics.invoiceCount,
            },
          ]}
        />

        <RealtimeTrendChart
          title="Purchase vs Invoice Value Growth"
          subtitle="X-axis: Jan to Dec, Y-axis: 1 to 20 value index. Higher monthly billing value means higher growth line."
          months={metrics.months}
          yMax={CHART_Y_MAX}
          series={[
            {
              key: "purchase-value",
              label: "Purchase",
              color: "#ffbe7a",
              data: metrics.purchaseAmountIndex,
              rawData: metrics.purchaseAmount,
            },
            {
              key: "invoice-value",
              label: "Invoice",
              color: "#9fe0ff",
              data: metrics.invoiceAmountIndex,
              rawData: metrics.invoiceAmount,
            },
          ]}
        />
      </section>

      <section className="rounded-2xl border border-[#d46b1f]/75 bg-[#4a4a4a] shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_16px_28px_rgba(0,0,0,0.38)]">
        <div className="border-b border-[#d46b1f]/40 px-4 py-3 font-heading text-lg font-semibold text-[#ffd2ad]">Recent Documents</div>
        <div className="overflow-x-auto px-4 pb-4 pt-3">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="text-left text-[#ffd2ad]">
              <tr>
                <th className="pb-2">Serial</th>
                <th className="pb-2">Bill Type</th>
                <th className="pb-2">Client Name</th>
                <th className="pb-2">GST Number</th>
                <th className="pb-2">Billing Amount (Rs.)</th>
                <th className="pb-2">Date</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td className="py-3 text-[#f3ede4]/90" colSpan={6}>
                    Loading real-time dashboard data...
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td className="py-3 text-[#ffd3b3]" colSpan={6}>
                    {error}
                  </td>
                </tr>
              ) : recentDocuments.length ? (
                recentDocuments.map((doc) => (
                  <tr key={doc.id} className="border-t border-[#6b6b6b]">
                    <td className="py-3 text-[#f4ebdc]">{doc.serial_number}</td>
                    <td className="py-3 text-[#f2dcc6]">{doc.bill_type}</td>
                    <td className="py-3 text-[#f4ebdc]">{doc.client_name || "-"}</td>
                    <td className="py-3 text-[#f2dcc6]">{doc.client_gst_number || "-"}</td>
                    <td className="py-3 text-[#f4ebdc]">{formatAmount(doc.billing_amount)}</td>
                    <td className="py-3 text-[#f2dcc6]">{formatDate(doc.date)}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td className="py-3 text-[#f3ede4]/90" colSpan={6}>
                    No saved bills yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
