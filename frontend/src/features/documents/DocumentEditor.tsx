import { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { useParams } from "react-router-dom";
import { billingApi } from "../../lib/api";
import { LineItem } from "./types";

const STORAGE_KEY = "pristinebio-doc-draft";
const UNIT_OPTIONS = ["KG", "Grams", "Liter", "Quintal", "Ton", "Nos"];

interface ItemMasterEntry {
  item_description: string;
  hsn_code: string;
  rate: number;
  unit: string;
}

const defaultItemMaster: ItemMasterEntry[] = [
  { item_description: "Ceftriaxone Injection 1g", hsn_code: "3004", rate: 380, unit: "Nos" },
  { item_description: "Amoxicillin 500mg", hsn_code: "3003", rate: 210, unit: "Nos" },
  { item_description: "Paracetamol Syrup", hsn_code: "3004", rate: 95, unit: "Liter" },
  { item_description: "Vitamin C Powder", hsn_code: "2936", rate: 650, unit: "KG" },
];


type DocumentType = "PURCHASE_ORDER" | "TAX_INVOICE" | "QUOTATION";
type TaxMode = "INTRA_STATE" | "INTER_STATE";
type DiscountType = "FLAT" | "PERCENT";
type ShipToType = "CONSIGNEE" | "BILLER";
type DiscountApplyScope = "BUSINESS_VALUE" | "RATE";

interface PartyForm {
  name: string;
  company_name: string;
  address: string;
  gst_number: string;
  city: string;
  phone: string;
  email: string;
  state: string;
  state_code: string;
  pincode: string;
}

interface CompanyForm {
  name: string;
  address: string;
  city: string;
  state: string;
  contact: string;
  email: string;
  emails: string[];
  gst_number: string;
  bank_name: string;
  account_number: string;
  ifsc_code: string;
}

interface MetadataForm {
  po_no: string;
  po_date: string;
  amendment_date: string;
  payment_terms: string;
  eway_bill_no: string;
  vehicle_no: string;
  buyer_order_no: string;
  delivery_note_date: string;
  destination: string;
  terms_of_delivery: string;
}

interface PreviewTotals {
  subtotal: string;
  item_discount_total: string;
  document_discount_total: string;
  document_discount_label: string;
  total_discount: string;
  net_after_discount: string;
  taxable_total: string;
  cgst_total: string;
  sgst_total: string;
  igst_total: string;
  tax_total: string;
  grand_total: string;
  round_off: string;
  rounded_total: string;
}

interface PreviewLine extends LineItem {
  base_value: string;
  discount_amount: string;
  taxable_value: string;
  tax_amount: string;
  line_total: string;
}

interface CalculationBreakdownRow {
  step: number;
  label: string;
  expression: string;
  value: string;
}

interface PreviewResponse {
  document_type: DocumentType;
  document_title?: string;
  serial_number: string;
  ship_to_type?: ShipToType;
  ship_to_label?: string;
  has_buyer?: boolean;
  has_consignee?: boolean;
  gst_percent?: string;
  company: CompanyForm;
  buyer: PartyForm;
  consignee: PartyForm | null;
  metadata: MetadataForm;
  lines: PreviewLine[];
  totals: PreviewTotals;
  amount_in_words: string;
  notes: string;
  terms_and_conditions: string;
  logo_uri: string;
  logo_url: string;
  calculation_breakdown?: CalculationBreakdownRow[];
}

interface DraftState {
  serialNumber: string;
  taxMode: TaxMode;
  gstPercent: number;
  documentDiscountType: DiscountType;
  documentDiscountValue: number;
  company: CompanyForm;
  buyer: PartyForm;
  consignee: PartyForm;
  shipToType: ShipToType;
  sameAsBuyer?: boolean;
  metadata: MetadataForm;
  lines: LineItem[];
  notes: string;
  termsAndConditions: string;
  saveClientName: string;
  revenueProductCost: string;
  revenueActualCost: string;
  revenueOtherExpenses: string;
  discountPercentInput?: string;
  appliedDiscountPercent?: number;
  discountApplyScope?: DiscountApplyScope;
}

const defaultParty: PartyForm = {
  name: "",
  company_name: "",
  address: "",
  gst_number: "",
  city: "",
  phone: "",
  email: "",
  state: "",
  state_code: "",
  pincode: "",
};

const defaultCompany: CompanyForm = {
  name: "Pristine Biopharma",
  address: "",
  city: "",
  state: "",
  contact: "",
  email: "billing@pristinebio.com",
  emails: ["billing@pristinebio.com"],
  gst_number: "",
  bank_name: "",
  account_number: "",
  ifsc_code: "",
};

const defaultMeta: MetadataForm = {
  po_no: "",
  po_date: "",
  amendment_date: "",
  payment_terms: "",
  eway_bill_no: "",
  vehicle_no: "",
  buyer_order_no: "",
  delivery_note_date: "",
  destination: "",
  terms_of_delivery: "",
};

const emptyLine = (srNo: number, taxPercent: number = 18): LineItem => ({
  sr_no: srNo,
  item_description: "",
  quantity: 1,
  hsn_code: "",
  rate: 0,
  unit: "Nos",
  discount_type: "FLAT",
  discount_value: 0,
  tax_percent: taxPercent,
});

const normalizeItemKey = (value: string) => value.trim().toLowerCase();

const parseManualNumber = (rawValue: string): number => {
  const sanitized = rawValue.replace(/[^0-9.]/g, "");
  if (!sanitized) return 0;
  const parsed = Number(sanitized);
  return Number.isFinite(parsed) ? parsed : 0;
};

const parseBusinessAmount = (rawValue: string): number => {
  const normalized = rawValue.trim().toLowerCase().replace(/,/g, "").replace(/\s+/g, "");
  if (!normalized) return 0;

  const match = normalized.match(/^(-?\d+(?:\.\d+)?)([a-z]+)?$/);
  if (!match) return parseManualNumber(rawValue);

  const numeric = Number(match[1]);
  if (!Number.isFinite(numeric)) return 0;

  const suffix = match[2] || "";
  const multipliers: Record<string, number> = {
    k: 1000,
    thousand: 1000,
    l: 100000,
    lac: 100000,
    lakh: 100000,
    cr: 10000000,
    crore: 10000000,
  };

  return numeric * (multipliers[suffix] || 1);
};

export function DocumentEditor() {
  const { type = "TAX_INVOICE" } = useParams();
  const documentType: DocumentType =
    type === "PURCHASE_ORDER" || type === "QUOTATION" || type === "TAX_INVOICE" ? type : "TAX_INVOICE";

  const [serialNumber, setSerialNumber] = useState("DRAFT-001");
  const [taxMode, setTaxMode] = useState<TaxMode>("INTRA_STATE");
  const [documentDiscountType, setDocumentDiscountType] = useState<DiscountType>("FLAT");
  const [documentDiscountValue, setDocumentDiscountValue] = useState(0);
  const [discountPercentInput, setDiscountPercentInput] = useState("");
  const [appliedDiscountPercent, setAppliedDiscountPercent] = useState(0);
  const [discountApplyScope, setDiscountApplyScope] = useState<DiscountApplyScope>("BUSINESS_VALUE");
  const [gstPercent, setGstPercent] = useState(18);

  const [company, setCompany] = useState<CompanyForm>(defaultCompany);
  const [buyer, setBuyer] = useState<PartyForm>(defaultParty);
  const [consignee, setConsignee] = useState<PartyForm>(defaultParty);
  const [shipToType, setShipToType] = useState<ShipToType>("CONSIGNEE");
  const [metadata, setMetadata] = useState<MetadataForm>(defaultMeta);
  const [notes, setNotes] = useState("");
  const [termsAndConditions, setTermsAndConditions] = useState("Goods once sold will not be taken back.");
  const [saveClientName, setSaveClientName] = useState("");
  const [revenueProductCost, setRevenueProductCost] = useState("");
  const [revenueActualCost, setRevenueActualCost] = useState("");
  const [revenueOtherExpenses, setRevenueOtherExpenses] = useState("");

  const [lines, setLines] = useState<LineItem[]>([emptyLine(1)]);
  const [itemMaster, setItemMaster] = useState<ItemMasterEntry[]>(defaultItemMaster);
  const [itemMasterHint, setItemMasterHint] = useState("");
  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [itemMasterLoading, setItemMasterLoading] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [saveBillLoading, setSaveBillLoading] = useState(false);
  const [previewError, setPreviewError] = useState("");
  const [actionMessage, setActionMessage] = useState("");

  const draftKey = `${STORAGE_KEY}-${documentType}`;

  useEffect(() => {
    const raw = localStorage.getItem(draftKey);
    if (!raw) return;

    try {
      const parsed = JSON.parse(raw) as DraftState;
      setSerialNumber(parsed.serialNumber || "DRAFT-001");
      setTaxMode(parsed.taxMode || "INTRA_STATE");
      setDocumentDiscountType("FLAT");
      setDocumentDiscountValue(parsed.documentDiscountValue || 0);
      setGstPercent(Number(parsed.gstPercent || parsed.lines?.[0]?.tax_percent || 18));
      const parsedCompany = parsed.company || defaultCompany;
      const parsedEmails = Array.isArray(parsedCompany.emails)
        ? parsedCompany.emails
        : parsedCompany.email
          ? String(parsedCompany.email)
              .split(",")
              .map((entry) => entry.trim())
              .filter(Boolean)
          : defaultCompany.emails;
      setCompany({
        ...defaultCompany,
        ...parsedCompany,
        emails: parsedEmails.length ? parsedEmails : [""],
        email: parsedEmails[0] || "",
      });
      const parsedBuyer = parsed.buyer || defaultParty;
      setBuyer(parsedBuyer);
      setConsignee(parsed.sameAsBuyer ? parsedBuyer : parsed.consignee || defaultParty);
      setShipToType(parsed.shipToType === "BILLER" ? "BILLER" : "CONSIGNEE");
      setMetadata(parsed.metadata || defaultMeta);
      setLines(parsed.lines?.length ? parsed.lines : [emptyLine(1)]);
      setNotes(parsed.notes || "");
      setTermsAndConditions(parsed.termsAndConditions || "");
      setSaveClientName(parsed.saveClientName || "");
      setRevenueProductCost(parsed.revenueProductCost || "");
      setRevenueActualCost(parsed.revenueActualCost || "");
      setRevenueOtherExpenses(parsed.revenueOtherExpenses || "");
      setDiscountPercentInput(parsed.discountPercentInput || "");
      setAppliedDiscountPercent(Number(parsed.appliedDiscountPercent || 0));
      setDiscountApplyScope(parsed.discountApplyScope === "RATE" ? "RATE" : "BUSINESS_VALUE");
    } catch {
      // Ignore corrupt drafts.
    }
  }, [draftKey]);


  const loadItemMaster = useCallback(async () => {
    setItemMasterLoading(true);

    try {
      const response = await billingApi.get<ItemMasterEntry[]>("/billing/item-master/");
      const normalized = (response.data || [])
        .map((item) => ({
          item_description: String(item.item_description || "").trim(),
          hsn_code: String(item.hsn_code || "").trim(),
          rate: Number(item.rate || 0),
          unit: String(item.unit || "Nos").trim() || "Nos",
        }))
        .filter((item) => item.item_description);

      setItemMaster(normalized);
      setItemMasterHint("");
    } catch {
      setItemMasterHint("Could not load shared item list from server. Using local defaults.");
    } finally {
      setItemMasterLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadItemMaster();
  }, [loadItemMaster]);

  useEffect(() => {
    setLines((current) => current.map((line) => ({ ...line, tax_percent: gstPercent })));
  }, [gstPercent]);
  useEffect(() => {
    const normalizedDiscountPercent = Math.max(0, Math.min(appliedDiscountPercent, 100));
    if (discountApplyScope === "BUSINESS_VALUE") {
      setDocumentDiscountType("PERCENT");
      setDocumentDiscountValue(normalizedDiscountPercent);
      return;
    }

    setDocumentDiscountType("FLAT");
    setDocumentDiscountValue(0);
  }, [appliedDiscountPercent, discountApplyScope]);

  useEffect(() => {
    const payload: DraftState = {
      serialNumber,
      taxMode,
      gstPercent,
      documentDiscountType,
      documentDiscountValue,
      company,
      buyer,
      consignee,
      shipToType,
      metadata,
      lines: lines.map((line) => ({ ...line, tax_percent: gstPercent })),
      notes,
      termsAndConditions,
      saveClientName,
      revenueProductCost,
      revenueActualCost,
      revenueOtherExpenses,
      discountPercentInput,
      appliedDiscountPercent,
      discountApplyScope,
    };
    localStorage.setItem(draftKey, JSON.stringify(payload));
  }, [
    draftKey,
    serialNumber,
    taxMode,
    gstPercent,
    documentDiscountType,
    documentDiscountValue,
    company,
    buyer,
    consignee,
    shipToType,
    metadata,
    lines,
    notes,
    termsAndConditions,
    saveClientName,
    revenueProductCost,
    revenueActualCost,
    revenueOtherExpenses,
    discountPercentInput,
    appliedDiscountPercent,
    discountApplyScope,
  ]);

  const payload = useMemo(() => {
    const normalizedLines = lines.map((line) => ({
      ...line,
      tax_percent: gstPercent,
      discount_type: line.discount_type || "PERCENT",
      discount_value: Number(line.discount_value || 0),
    }));

    const businessValuation = lines.reduce((acc, line) => acc + Number(line.quantity || 0) * Number(line.rate || 0), 0);

    return {
      document_type: documentType,
      serial_number: serialNumber || "DRAFT-001",
      tax_mode: taxMode,
      ship_to_type: shipToType,
      gst_percent: gstPercent,
      document_discount_type: "FLAT",
      document_discount_value: 0,
      company: {
        ...company,
        emails: company.emails.map((email) => email.trim()).filter(Boolean),
        email: company.emails.map((email) => email.trim()).filter(Boolean)[0] || "",
      },
      buyer,
      consignee,
      metadata,
      lines: normalizedLines,
      notes,
      terms_and_conditions: termsAndConditions,
      revenue_product_cost: businessValuation > 0 ? businessValuation : null,
      revenue_actual_cost: parseBusinessAmount(revenueActualCost),
      revenue_other_expenses: parseBusinessAmount(revenueOtherExpenses),
    };
  }, [
    documentType,
    serialNumber,
    taxMode,
    shipToType,
    gstPercent,
    company,
    buyer,
    consignee,
    metadata,
    lines,
    notes,
    termsAndConditions,
    revenueActualCost,
    revenueOtherExpenses,
  ]);

  const getApiErrorMessage = useCallback(async (error: unknown, fallback: string) => {
    if (!axios.isAxiosError(error)) return fallback;

    const responseData = error.response?.data;

    if (responseData instanceof Blob) {
      try {
        const text = await responseData.text();
        const parsed = JSON.parse(text) as { detail?: unknown };
        if (typeof parsed.detail === "string" && parsed.detail.trim()) return parsed.detail;
        if (text.trim()) return text;
      } catch {
        // Ignore blob parsing failures and fall back to generic error.
      }
    }

    if (typeof responseData === "string" && responseData.trim()) return responseData;

    if (responseData && typeof responseData === "object") {
      const detail = (responseData as { detail?: unknown }).detail;
      if (typeof detail === "string" && detail.trim()) return detail;
    }

    return fallback;
  }, []);

  const runPreview = useCallback(async () => {
    setPreviewLoading(true);
    setPreviewError("");

    try {
      const response = await billingApi.post<PreviewResponse>("/billing/preview/", payload);
      setPreview(response.data);
    } catch (error) {
      setPreviewError(await getApiErrorMessage(error, "Unable to load preview. Ensure Django server is running on port 8000."));
    } finally {
      setPreviewLoading(false);
    }
  }, [payload, getApiErrorMessage]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void runPreview();
    }, 450);

    return () => window.clearTimeout(timer);
  }, [runPreview]);

  const openPdfPreview = async () => {
    setPdfLoading(true);
    setPreviewError("");
    setActionMessage("");

    try {
      const response = await billingApi.post("/billing/generate-pdf/", {
        ...payload,
        save_bill: false,
        save_client_name: "",
      }, {
        responseType: "blob",
      });
      const file = new Blob([response.data], { type: "application/pdf" });
      const url = window.URL.createObjectURL(file);
      window.open(url, "_blank", "noopener,noreferrer");
      window.setTimeout(() => window.URL.revokeObjectURL(url), 30000);
    } catch (error) {
      setPreviewError(await getApiErrorMessage(error, "Unable to generate PDF."));
    } finally {
      setPdfLoading(false);
    }
  };

  const saveBillPdf = async () => {
    if (documentType === "QUOTATION") {
      setPreviewError("Save Bill is available only for Purchase Order and Tax Invoice.");
      return;
    }

    const normalizedClientName = saveClientName.trim();
    if (!normalizedClientName) {
      setPreviewError("Client Name is required for saving bill record.");
      return;
    }

    setSaveBillLoading(true);
    setPreviewError("");
    setActionMessage("");

    try {
      const response = await billingApi.post(
        "/billing/generate-pdf/",
        {
          ...payload,
          save_bill: true,
          save_client_name: normalizedClientName,
        },
        { responseType: "blob" }
      );

      const file = new Blob([response.data], { type: "application/pdf" });
      const url = window.URL.createObjectURL(file);
      window.open(url, "_blank", "noopener,noreferrer");
      window.setTimeout(() => window.URL.revokeObjectURL(url), 30000);

      setActionMessage("Bill saved successfully. Check the Saved Bills section.");
    } catch (error) {
      setPreviewError(await getApiErrorMessage(error, "Unable to save bill PDF."));
    } finally {
      setSaveBillLoading(false);
    }
  };


  const updateLine = <K extends keyof LineItem>(index: number, key: K, value: LineItem[K]) => {
    setLines((current) => current.map((line, idx) => (idx === index ? { ...line, [key]: value } : line)));
  };

  const updateLineRateFromInput = (index: number, rawValue: string) => {
    const parsedRate = parseManualNumber(rawValue);
    updateLine(index, "rate", parsedRate);
  };

  const updateLineDiscountFromInput = (index: number, rawValue: string) => {
    const parsedPercent = Math.max(0, Math.min(parseManualNumber(rawValue), 100));
    setLines((current) =>
      current.map((line, idx) =>
        idx === index
          ? {
              ...line,
              discount_type: "PERCENT",
              discount_value: parsedPercent,
            }
          : line
      )
    );
  };

  const handleItemDescriptionChange = (index: number, value: string) => {
    const matchingItem = itemMaster.find((item) => normalizeItemKey(item.item_description) === normalizeItemKey(value));

    setLines((current) =>
      current.map((line, idx) => {
        if (idx !== index) return line;
        if (!matchingItem) {
          return { ...line, item_description: value };
        }

        return {
          ...line,
          item_description: matchingItem.item_description,
          hsn_code: matchingItem.hsn_code || line.hsn_code,
          rate: matchingItem.rate,
          unit: matchingItem.unit || line.unit,
        };
      })
    );
  };

  const saveItemToMasterFromLine = async (index: number) => {
    const line = lines[index];
    const itemName = line.item_description.trim();

    if (!itemName) {
      setItemMasterHint("Enter item description first.");
      return;
    }

    const entry: ItemMasterEntry = {
      item_description: itemName,
      hsn_code: line.hsn_code.trim(),
      rate: Number(line.rate || 0),
      unit: (line.unit || "Nos").trim() || "Nos",
    };

    setItemMasterLoading(true);
    try {
      const response = await billingApi.post<ItemMasterEntry>("/billing/item-master/", {
        ...entry,
        tax_percent: Number(gstPercent || 18),
      });

      const saved: ItemMasterEntry = {
        item_description: String(response.data.item_description || entry.item_description).trim(),
        hsn_code: String(response.data.hsn_code || entry.hsn_code).trim(),
        rate: Number(response.data.rate || entry.rate || 0),
        unit: String(response.data.unit || entry.unit || "Nos").trim() || "Nos",
      };

      setItemMaster((current) => {
        const existingIndex = current.findIndex(
          (item) => normalizeItemKey(item.item_description) === normalizeItemKey(saved.item_description)
        );
        if (existingIndex === -1) {
          return [...current, saved];
        }

        const updated = [...current];
        updated[existingIndex] = saved;
        return updated;
      });

      setItemMasterHint(`Saved "${saved.item_description}" to shared item list.`);
    } catch {
      setItemMasterHint("Unable to save item to server right now.");
    } finally {
      setItemMasterLoading(false);
      window.setTimeout(() => setItemMasterHint(""), 2200);
    }
  };

  const addLine = () => {
    setLines((current) => [...current, emptyLine(current.length + 1, gstPercent)]);
  };

  const removeLine = (index: number) => {
    setLines((current) => current.filter((_, idx) => idx !== index).map((line, idx) => ({ ...line, sr_no: idx + 1 })));
  };

  const updateBuyer = <K extends keyof PartyForm>(key: K, value: PartyForm[K]) => {
    setBuyer((current) => ({ ...current, [key]: value }));
  };

  const updateConsignee = <K extends keyof PartyForm>(key: K, value: PartyForm[K]) => {
    setConsignee((current) => ({ ...current, [key]: value }));
  };

  const updateCompany = <K extends keyof CompanyForm>(key: K, value: CompanyForm[K]) => {
    setCompany((current) => ({ ...current, [key]: value }));
  };

  const updateCompanyEmail = (index: number, value: string) => {
    setCompany((current) => {
      const emails = [...current.emails];
      emails[index] = value;
      return { ...current, emails, email: emails[0] || "" };
    });
  };

  const addCompanyEmail = () => {
    setCompany((current) => ({ ...current, emails: [...current.emails, ""] }));
  };

  const removeCompanyEmail = (index: number) => {
    setCompany((current) => {
      const emails = current.emails.filter((_, idx) => idx !== index);
      const normalized = emails.length ? emails : [""];
      return { ...current, emails: normalized, email: normalized[0] || "" };
    });
  };

  const updateMetadata = <K extends keyof MetadataForm>(key: K, value: MetadataForm[K]) => {
    setMetadata((current) => ({ ...current, [key]: value }));
  };

  const copyBillToToShipTo = () => {
    setConsignee({ ...buyer });
  };

  const liveSubtotal = useMemo(() => lines.reduce((acc, line) => acc + Number(line.quantity || 0) * Number(line.rate || 0), 0), [lines]);
  const liveDiscountAmount = useMemo(
    () =>
      lines.reduce((acc, line) => {
        const qty = Number(line.quantity || 0);
        const rate = Number(line.rate || 0);
        const base = qty * rate;
        const rawDiscount = Math.max(Number(line.discount_value || 0), 0);
        const perUnitDiscount =
          line.discount_type === "PERCENT"
            ? (rate * Math.min(rawDiscount, 100)) / 100
            : Math.min(rawDiscount, rate);
        const discountAmount = perUnitDiscount * qty;
        return acc + Math.min(discountAmount, Math.max(base, 0));
      }, 0),
    [lines]
  );
  const liveTaxableAmount = useMemo(() => Math.max(liveSubtotal - liveDiscountAmount, 0), [liveSubtotal, liveDiscountAmount]);
  const liveGstAmount = useMemo(() => (liveTaxableAmount * gstPercent) / 100, [liveTaxableAmount, gstPercent]);
  const liveGrandAmount = useMemo(() => liveTaxableAmount + liveGstAmount, [liveTaxableAmount, liveGstAmount]);
  const liveRoundedAmount = useMemo(() => Math.round(liveGrandAmount), [liveGrandAmount]);
  const liveRoundOff = useMemo(() => liveRoundedAmount - liveGrandAmount, [liveRoundedAmount, liveGrandAmount]);

  const logoHost = import.meta.env.VITE_DJANGO_URL || "http://localhost:8000";
  const previewLogo = preview?.logo_url?.startsWith("http")
    ? preview.logo_url
    : `${logoHost}${preview?.logo_url || "/static/assets/logo.png"}`;
  const previewShipToLabel =
    preview?.ship_to_label || (preview?.ship_to_type === "BILLER" ? "Biller" : "Consignee");
  const hasPreviewBuyer = Boolean(preview?.has_buyer);
  const hasPreviewConsignee = Boolean(preview?.has_consignee);
  const hasPreviewDiscount = Number(preview?.totals.total_discount || "0") > 0;

  return (
    <div className="space-y-5 rounded-2xl bg-[radial-gradient(circle_at_18%_10%,rgba(255,255,255,0.08),transparent_34%),radial-gradient(circle_at_84%_14%,rgba(212,107,31,0.09),transparent_36%),linear-gradient(160deg,#050505_0%,#111111_52%,#161616_100%)] p-4 sm:p-6">
      <section className="panel bg-gradient-to-br from-sky-100 to-emerald-100 p-5">
        <h1 className="font-heading text-2xl font-bold text-black">{documentType.replace(/_/g, " ")}</h1>
        <p className="mt-2 text-sm text-black/80">
          This editor now uses Django REST preview + PDF generation. Whatever you fill here is reflected in preview/PDF.
        </p>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="panel bg-gradient-to-br from-sky-100 to-emerald-100 p-4">
          <div className="label">Document Setup</div>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <input className="input" value={serialNumber} onChange={(e) => setSerialNumber(e.target.value)} placeholder="Serial Number" />
            <select className="input" value={taxMode} onChange={(e) => setTaxMode(e.target.value as TaxMode)}>
              <option value="INTRA_STATE">Intra State (CGST + SGST)</option>
              <option value="INTER_STATE">Inter State (IGST)</option>
            </select>
            <input
              className="input"
              type="text"
              inputMode="decimal"
              value={gstPercent ? String(gstPercent) : ""}
              onChange={(e) => setGstPercent(parseManualNumber(e.target.value))}
              placeholder="GST % (applies to full bill)"
            />
            <div className="input bg-white/70 md:col-span-2">Live Business Valuation (Current): Rs. {liveSubtotal.toFixed(2)}</div>
            <div className="text-xs text-black/70 md:col-span-2">GST is auto-calculated on current business valuation amount.</div>
            <input
              className="input md:col-span-2"
              value={saveClientName}
              onChange={(e) => setSaveClientName(e.target.value)}
              placeholder="Client Name (for Saved Bills only)"
            />
            <div className="grid gap-3 md:col-span-2 md:grid-cols-3">
              <input
                className="input bg-white/70"
                type="text"
                value={liveSubtotal.toFixed(2)}
                readOnly
                placeholder="Business Valuation"
              />
              <input
                className="input"
                type="text"
                inputMode="decimal"
                value={revenueActualCost}
                onChange={(e) => setRevenueActualCost(e.target.value)}
                placeholder="Actual Cost (e.g. 80k)"
              />
              <input
                className="input"
                type="text"
                inputMode="decimal"
                value={revenueOtherExpenses}
                onChange={(e) => setRevenueOtherExpenses(e.target.value)}
                placeholder="Other Expenses (e.g. 10k, 1lac)"
              />
            </div>
            <div className="text-xs text-black/70 md:col-span-2">These revenue/profit fields are saved for analytics only and are never printed on generated PDFs. Supports 1k, 10k, 1lac, 10lac, 1cr, 10cr input format.</div>
          </div>
        </div>

        <div className="panel bg-gradient-to-br from-sky-100 to-emerald-100 p-4">
          <div className="label">Company</div>
          <div className="mt-3 grid gap-3">
            <input className="input" value={company.name} onChange={(e) => updateCompany("name", e.target.value)} placeholder="Company Name" />
            <input className="input" value={company.address} onChange={(e) => updateCompany("address", e.target.value)} placeholder="Address" />
            <input className="input" value={company.gst_number} onChange={(e) => updateCompany("gst_number", e.target.value)} placeholder="GST No." />
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <input className="input" value={company.city} onChange={(e) => updateCompany("city", e.target.value)} placeholder="City" />
              <input className="input" value={company.state} onChange={(e) => updateCompany("state", e.target.value)} placeholder="State" />
              <input className="input" value={company.contact} onChange={(e) => updateCompany("contact", e.target.value)} placeholder="Contact" />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-black/80">Email IDs</span>
                <button
                  type="button"
                  className="rounded-md bg-emerald-100/80 px-3 py-1 text-xs text-black"
                  onClick={addCompanyEmail}
                >
                  Add Email
                </button>
              </div>
              {company.emails.map((email, index) => (
                <div key={`company-email-${index}`} className="flex items-center gap-2">
                  <input
                    className="input flex-1"
                    value={email}
                    onChange={(e) => updateCompanyEmail(index, e.target.value)}
                    placeholder={`Email ${index + 1}`}
                  />
                  {company.emails.length > 1 ? (
                    <button
                      type="button"
                      className="rounded-md bg-rose-500/20 px-2 py-1 text-xs text-black"
                      onClick={() => removeCompanyEmail(index)}
                    >
                      Remove
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="panel bg-gradient-to-br from-sky-100 to-emerald-100 p-4">
          <div className="label">Bill To</div>
          <div className="mt-3 grid gap-3">
            <input className="input" value={buyer.name} onChange={(e) => updateBuyer("name", e.target.value)} placeholder="Buyer Name" />
            <input className="input" value={buyer.company_name} onChange={(e) => updateBuyer("company_name", e.target.value)} placeholder="Company Name" />
            <textarea className="input" value={buyer.address} onChange={(e) => updateBuyer("address", e.target.value)} placeholder="Address" rows={3} />
            <div className="grid grid-cols-2 gap-3">
              <input className="input" value={buyer.gst_number} onChange={(e) => updateBuyer("gst_number", e.target.value)} placeholder="GST No." />
              <input className="input" value={buyer.phone} onChange={(e) => updateBuyer("phone", e.target.value)} placeholder="Phone" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input className="input" value={buyer.email} onChange={(e) => updateBuyer("email", e.target.value)} placeholder="Email" />
              <input className="input" value={buyer.city} onChange={(e) => updateBuyer("city", e.target.value)} placeholder="City" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input className="input" value={buyer.state} onChange={(e) => updateBuyer("state", e.target.value)} placeholder="State" />
              <input className="input" value={buyer.state_code} onChange={(e) => updateBuyer("state_code", e.target.value)} placeholder="State Code" />
            </div>
            <div className="grid grid-cols-1 gap-3">
              <input className="input" value={buyer.pincode} onChange={(e) => updateBuyer("pincode", e.target.value)} placeholder="Pincode" />
            </div>
          </div>
        </div>

        <div className="panel bg-gradient-to-br from-sky-100 to-emerald-100 p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="label">Ship To</div>
            <button
              type="button"
              className="rounded-md border border-sky-200/50 bg-sky-100/80 px-3 py-1 text-xs text-black"
              onClick={copyBillToToShipTo}
            >
              Copy Bill To Details
            </button>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {(["CONSIGNEE", "BILLER"] as const).map((option) => (
              <button
                key={option}
                type="button"
                className={
                  "rounded-md border px-3 py-1 text-xs " +
                  (shipToType === option
                    ? "border-emerald-300/70 bg-emerald-100/80 text-black"
                    : "border-sky-200/35 bg-white/80 text-black/80")
                }
                onClick={() => setShipToType(option)}
              >
                {option === "BILLER" ? "Biller" : "Consignee"}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-black/80">
            Selected label in preview/PDF: {shipToType === "BILLER" ? "Biller (Ship To)" : "Consignee (Ship To)"}
          </p>

          <div className="mt-3 grid gap-3">
            <input
              className="input"
              value={consignee.name}
              onChange={(e) => updateConsignee("name", e.target.value)}
              placeholder={shipToType === "BILLER" ? "Biller Name" : "Consignee Name"}
            />
            <input
              className="input"
              value={consignee.company_name}
              onChange={(e) => updateConsignee("company_name", e.target.value)}
              placeholder="Company Name"
            />
            <textarea
              className="input"
              value={consignee.address}
              onChange={(e) => updateConsignee("address", e.target.value)}
              placeholder="Shipping Address"
              rows={3}
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                className="input"
                value={consignee.gst_number}
                onChange={(e) => updateConsignee("gst_number", e.target.value)}
                placeholder="GST No."
              />
              <input className="input" value={consignee.phone} onChange={(e) => updateConsignee("phone", e.target.value)} placeholder="Phone" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input className="input" value={consignee.email} onChange={(e) => updateConsignee("email", e.target.value)} placeholder="Email" />
              <input className="input" value={consignee.city} onChange={(e) => updateConsignee("city", e.target.value)} placeholder="City" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input className="input" value={consignee.state} onChange={(e) => updateConsignee("state", e.target.value)} placeholder="State" />
              <input className="input" value={consignee.state_code} onChange={(e) => updateConsignee("state_code", e.target.value)} placeholder="State Code" />
            </div>
            <div className="grid grid-cols-1 gap-3">
              <input className="input" value={consignee.pincode} onChange={(e) => updateConsignee("pincode", e.target.value)} placeholder="Pincode" />
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="panel bg-gradient-to-br from-sky-100 to-emerald-100 p-4">
          <div className="label">Metadata</div>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <input className="input" value={metadata.po_no} onChange={(e) => updateMetadata("po_no", e.target.value)} placeholder="PO No." />
            <input className="input" value={metadata.po_date} onChange={(e) => updateMetadata("po_date", e.target.value)} placeholder="PO Date" />
            <input
              className="input"
              value={metadata.amendment_date}
              onChange={(e) => updateMetadata("amendment_date", e.target.value)}
              placeholder="Amendment Date"
            />
            <input
              className="input"
              value={metadata.payment_terms}
              onChange={(e) => updateMetadata("payment_terms", e.target.value)}
              placeholder="Payment Terms"
            />
            <input
              className="input"
              value={metadata.eway_bill_no}
              onChange={(e) => updateMetadata("eway_bill_no", e.target.value)}
              placeholder="E-Way Bill Number"
            />
            <input
              className="input"
              value={metadata.vehicle_no}
              onChange={(e) => updateMetadata("vehicle_no", e.target.value)}
              placeholder="Vehicle No."
            />
            <input
              className="input"
              value={metadata.buyer_order_no}
              onChange={(e) => updateMetadata("buyer_order_no", e.target.value)}
              placeholder="Buyer Order Number"
            />
            <input
              className="input"
              value={metadata.delivery_note_date}
              onChange={(e) => updateMetadata("delivery_note_date", e.target.value)}
              placeholder="Delivery Note Date"
            />
            <input
              className="input md:col-span-2"
              value={metadata.destination}
              onChange={(e) => updateMetadata("destination", e.target.value)}
              placeholder="Destination"
            />
            <textarea
              className="input md:col-span-2"
              rows={2}
              value={metadata.terms_of_delivery}
              onChange={(e) => updateMetadata("terms_of_delivery", e.target.value)}
              placeholder="Terms Of Delivery"
            />
          </div>
        </div>

        <div className="panel bg-gradient-to-br from-sky-100 to-emerald-100 p-4">
          <div className="label">Notes & Terms</div>
          <div className="mt-3 grid gap-3">
            <textarea className="input" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes" />
            <textarea
              className="input"
              rows={3}
              value={termsAndConditions}
              onChange={(e) => setTermsAndConditions(e.target.value)}
              placeholder="Terms and Conditions"
            />
          </div>
        </div>
      </section>

      <section className="panel overflow-x-auto bg-gradient-to-br from-sky-100 to-emerald-100 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-black/80">
          <span>
            {itemMasterLoading
              ? "Syncing item list from server..."
              : "Item list ready: " + itemMaster.length + " saved items. Select item in description or save a new one from Action."}
          </span>
          {itemMasterHint ? <span className="text-black">{itemMasterHint}</span> : null}
        </div>

        <table className="w-full min-w-[1040px] text-sm">
          <thead>
            <tr className="text-left text-black/70">
              <th className="pb-3">Sr. No.</th>
              <th className="pb-3">Item Description</th>
              <th className="pb-3">Qty</th>
              <th className="pb-3">HSN</th>
              <th className="pb-3">Rate</th>
              <th className="pb-3">Per</th>
              <th className="pb-3">GST %</th>
              <th className="pb-3">Discount %</th>
              <th className="pb-3">Amount</th>
              <th className="pb-3">Action</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((line, index) => {
              const qty = Number(line.quantity || 0);
              const rate = Number(line.rate || 0);
              const lineBase = qty * rate;
              const rawDiscount = Math.max(Number(line.discount_value || 0), 0);
              const perUnitDiscount =
                line.discount_type === "PERCENT"
                  ? (rate * Math.min(rawDiscount, 100)) / 100
                  : Math.min(rawDiscount, rate);
              const lineDiscountAmount = perUnitDiscount * qty;
              const lineNetAmount = Math.max(lineBase - lineDiscountAmount, 0);
              const lineItemSaved = Boolean(line.item_description.trim())
                ? itemMaster.some((item) => normalizeItemKey(item.item_description) === normalizeItemKey(line.item_description))
                : false;

              return (
                <tr key={line.sr_no} className="border-t border-sky-200/25">
                  <td className="py-2">{line.sr_no}</td>
                  <td className="py-2">
                    <input
                      className="input"
                      list="item-master-options"
                      value={line.item_description}
                      onChange={(e) => handleItemDescriptionChange(index, e.target.value)}
                      placeholder="Select or type item"
                    />
                  </td>
                  <td className="py-2">
                    <input
                      className="input"
                      type="number"
                      value={line.quantity}
                      onChange={(e) => updateLine(index, "quantity", Number(e.target.value || 0))}
                    />
                  </td>
                  <td className="py-2">
                    <input className="input" value={line.hsn_code} onChange={(e) => updateLine(index, "hsn_code", e.target.value)} />
                  </td>
                  <td className="py-2">
                    <input
                      className="input"
                      type="text"
                      inputMode="decimal"
                      value={line.rate ? String(line.rate) : ""}
                      onChange={(e) => updateLineRateFromInput(index, e.target.value)}
                      placeholder="Rate"
                    />
                  </td>
                  <td className="py-2">
                    <input
                      className="input"
                      list="unit-options"
                      value={line.unit}
                      onChange={(e) => updateLine(index, "unit", e.target.value)}
                      placeholder="KG / Grams / Liter / Quintal / Ton"
                    />
                  </td>
                  <td className="py-2">
                    <div className="input bg-white/70 text-black/80">{gstPercent.toFixed(2)}</div>
                  </td>
                  <td className="py-2">
                    <input
                      className="input"
                      type="text"
                      inputMode="decimal"
                      value={line.discount_value ? String(line.discount_value) : ""}
                      onChange={(e) => updateLineDiscountFromInput(index, e.target.value)}
                      placeholder="0-100"
                    />
                  </td>
                  <td className="py-2">
                    <div className="input bg-white/70 text-black/80">{lineNetAmount.toFixed(2)}</div>
                  </td>
                  <td className="py-2">
                    <div className="flex flex-col gap-2">
                      {line.item_description.trim() && !lineItemSaved ? (
                        <button
                          className="rounded-md bg-emerald-100/80 px-3 py-2 text-xs text-black"
                          onClick={() => void saveItemToMasterFromLine(index)}
                        >
                          Save Item
                        </button>
                      ) : line.item_description.trim() ? (
                        <span className="rounded-md bg-sky-100/80 px-3 py-2 text-center text-xs text-black">Saved</span>
                      ) : null}
                      <button className="rounded-md bg-rose-500/20 px-3 py-2 text-xs text-black" onClick={() => removeLine(index)}>
                        Remove
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <datalist id="item-master-options">
          {itemMaster.map((item, optionIndex) => (
            <option key={`item-option-${optionIndex}`} value={item.item_description} />
          ))}
        </datalist>

        <datalist id="unit-options">
          {UNIT_OPTIONS.map((unit) => (
            <option key={unit} value={unit} />
          ))}
        </datalist>

        <div className="mt-4 flex flex-wrap gap-3">
          <button className="rounded-lg border border-emerald-200/55 bg-emerald-100/80 px-4 py-2 text-sm text-black" onClick={addLine}>
            Add Row
          </button>
          <button className="rounded-lg border border-sky-200/30 bg-white/80 px-4 py-2 text-sm text-black" onClick={() => void runPreview()}>
            {previewLoading ? "Refreshing Preview..." : "Refresh Preview"}
          </button>
          <button className="rounded-lg border border-sky-200/45 bg-sky-100/80 px-4 py-2 text-sm text-black" onClick={openPdfPreview}>
            {pdfLoading ? "Generating PDF..." : "Open PDF Preview"}
          </button>
          {documentType !== "QUOTATION" ? (
            <button
              className="rounded-lg border border-emerald-300/65 bg-emerald-100/90 px-4 py-2 text-sm font-semibold text-black"
              onClick={saveBillPdf}
            >
              {saveBillLoading ? "Saving Bill..." : "Generate & Save Bill"}
            </button>
          ) : (
            <span className="inline-flex items-center rounded-lg border border-sky-200/40 bg-white/80 px-3 py-2 text-xs text-black/80">
              Save Bill applies to Purchase Order and Tax Invoice only.
            </span>
          )}
        </div>
      </section>

      <section className="panel bg-gradient-to-br from-sky-100 to-emerald-100 p-4">
        <div className="flex items-center justify-between">
          <span className="label">Live Business Valuation (Current)</span>
          <span className="font-heading text-xl text-black">Rs. {liveSubtotal.toFixed(2)}</span>
        </div>
        <div className="mt-2 flex items-center justify-between">
          <span className="label">Live Discount (Line-wise)</span>
          <span className="font-heading text-xl text-black">Rs. {liveDiscountAmount.toFixed(2)}</span>
        </div>
        <div className="mt-2 flex items-center justify-between">
          <span className="label">Live Net Amount</span>
          <span className="font-heading text-xl text-black">Rs. {liveTaxableAmount.toFixed(2)}</span>
        </div>
        <div className="mt-2 flex items-center justify-between">
          <span className="label">Live GST ({gstPercent.toFixed(2)}%)</span>
          <span className="font-heading text-xl text-black">Rs. {liveGstAmount.toFixed(2)}</span>
        </div>
        <div className="mt-2 flex items-center justify-between">
          <span className="label">Live Round Off</span>
          <span className="font-heading text-xl text-black">Rs. {liveRoundOff.toFixed(2)}</span>
        </div>
        <div className="mt-2 flex items-center justify-between">
          <span className="label">Live Total Amount</span>
          <span className="font-heading text-xl text-black">Rs. {liveRoundedAmount.toFixed(2)}</span>
        </div>
        <div className="mt-3 rounded-md border border-sky-200/45 bg-white/75 p-3 text-xs text-black/85">
          <div className="font-semibold">Rounding Policy (Fintech Standard)</div>
          <div className="mt-1">Line calculations keep 2 decimal places and use ROUND_HALF_UP.</div>
          <div>Final payable amount is rounded to nearest rupee using ROUND_HALF_UP, and the difference is shown as Round Off.</div>
        </div>
      </section>

      {actionMessage ? (
        <section className="panel border border-emerald-300/50 bg-emerald-100/80 p-4 text-sm text-black">{actionMessage}</section>
      ) : null}

      {previewError ? (
        <section className="panel border border-rose-400/40 p-4 text-sm text-black">{previewError}</section>
      ) : null}

      {preview ? (
        <section className="panel bg-gradient-to-br from-sky-100 to-emerald-100 p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-4 border-b border-sky-200/30 pb-3">
            <div className="flex items-center gap-4">
              <img src={previewLogo} alt="Logo" className="h-12 w-auto rounded bg-white p-1" />
              <div>
                <div className="font-heading text-lg">{preview.company.name}</div>
                <div className="text-xs text-black/80">{preview.company.address}</div>
              </div>
            </div>
            <div className="text-right">
              <div className="font-heading text-xl">{preview.document_title || preview.document_type.replace(/_/g, " ")}</div>
              <div className="text-sm text-black/80">{preview.serial_number}</div>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-4">
              {hasPreviewBuyer || !hasPreviewConsignee ? (
                <div>
                  <div className="label">Bill To</div>
                  <div className="mt-2 text-sm">{preview.buyer.name || "Not provided"}</div>
                  {preview.buyer.company_name ? <div className="text-sm text-black/80">{preview.buyer.company_name}</div> : null}
                  <div className="text-sm text-black/80">{preview.buyer.address}</div>
                  {hasPreviewBuyer ? (
                    <>
                      <div className="text-xs text-black/70">GST: {preview.buyer.gst_number || "-"}</div>
                      <div className="text-xs text-black/70">CITY: {preview.buyer.city || "-"}</div>
                      <div className="text-xs text-black/70">PIN: {preview.buyer.pincode || "-"}</div>
                    </>
                  ) : null}
                </div>
              ) : null}

              {hasPreviewConsignee ? (
                <div>
                  <div className="label">{previewShipToLabel} (Ship To)</div>
                  <div className="mt-2 text-sm">{preview.consignee?.name || "Not provided"}</div>
                  {preview.consignee?.company_name ? <div className="text-sm text-black/80">{preview.consignee.company_name}</div> : null}
                  <div className="text-sm text-black/80">{preview.consignee?.address}</div>
                  <div className="text-xs text-black/70">GST: {preview.consignee?.gst_number || "-"}</div>
                  <div className="text-xs text-black/70">CITY: {preview.consignee?.city || "-"}</div>
                  <div className="text-xs text-black/70">PIN: {preview.consignee?.pincode || "-"}</div>
                </div>
              ) : null}
            </div>

            <div>
              <div className="label">Totals</div>
              <div className="mt-2 space-y-1 text-sm">
                <div>Subtotal: Rs. {preview.totals.subtotal}</div>
                {hasPreviewDiscount ? <div>Discount: {preview.totals.document_discount_label || "0%"}</div> : null}
                <div>Net Amount: Rs. {preview.totals.net_after_discount}</div>
                <div>Tax: Rs. {preview.totals.tax_total}</div>
                <div>Round Off: Rs. {preview.totals.round_off}</div>
                <div className="font-semibold">Total Amount: Rs. {preview.totals.rounded_total}</div>
              </div>
              {preview.calculation_breakdown?.length ? (
                <div className="mt-3 rounded-lg border border-sky-200/40 bg-white/70 p-3">
                  <div className="text-xs font-semibold uppercase tracking-wide text-black/80">Calculation Breakdown</div>
                  <div className="mt-2 space-y-1 text-[11px] text-black/85">
                    {preview.calculation_breakdown.map((row) => (
                      <div key={`calc-${row.step}`} className="grid grid-cols-[24px_1fr_auto] gap-2">
                        <span className="font-semibold">{row.step}.</span>
                        <span>{row.label}: {row.expression}</span>
                        <span className="font-semibold">{row.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
              <div className="mt-2 text-xs text-black">{preview.amount_in_words}</div>
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
}
