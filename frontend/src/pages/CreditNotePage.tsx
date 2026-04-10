import { useMemo, useState } from "react";
import { billingApi } from "../lib/api";

interface CompanyForm {
  name: string;
  address: string;
  email: string;
  phone: string;
  gstin: string;
}

interface CreditNoteLine {
  sr_no: number;
  description: string;
  hsn_sac: string;
  quantity: number;
  unit: string;
  unit_price: number;
  discount: number;
  tax_percent: number;
}

const sanitizeDecimalInput = (rawValue: string): string => {
  const cleaned = rawValue.replace(/[^0-9.]/g, "");
  const firstDotIndex = cleaned.indexOf(".");
  if (firstDotIndex === -1) return cleaned;
  return `${cleaned.slice(0, firstDotIndex + 1)}${cleaned.slice(firstDotIndex + 1).replace(/\./g, "")}`;
};

const parseDecimalInput = (rawValue: string): number => {
  const cleaned = sanitizeDecimalInput(rawValue);
  if (!cleaned || cleaned === ".") return 0;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
};

const emptyLine = (srNo: number): CreditNoteLine => ({
  sr_no: srNo,
  description: "",
  hsn_sac: "",
  quantity: 1,
  unit: "NOS",
  unit_price: 0,
  discount: 0,
  tax_percent: 18,
});

const initialCreditNoteLines: CreditNoteLine[] = [
  {
    sr_no: 1,
    description: "Isomaltitol\nIsomaltitol (PHR1248)",
    hsn_sac: "29400000",
    quantity: 1,
    unit: "500MG",
    unit_price: 9850.75,
    discount: 591.04,
    tax_percent: 18,
  },
];

const defaultCompany: CompanyForm = {
  name: "PRISTINE BIOPHARMA",
  address: "PATALGANGA COMPLEX B8\nRAIGAD,\nMAHARASHTRA",
  email: "sales@pristinebiopharma.com",
  phone: "8691953900",
  gstin: "27BKOPM0025Q2ZO",
};

const lineTaxable = (line: CreditNoteLine) => Math.max(line.quantity * line.unit_price - line.discount, 0);
const lineTax = (line: CreditNoteLine) => lineTaxable(line) * (line.tax_percent / 100);

export function CreditNotePage() {
  const [company, setCompany] = useState<CompanyForm>(defaultCompany);
  const [creditNoteNo, setCreditNoteNo] = useState("13-25/26");
  const [creditNoteDate, setCreditNoteDate] = useState("04-03-2026");
  const [invoiceNo, setInvoiceNo] = useState("4501117918");
  const [invoiceDate, setInvoiceDate] = useState("24-02-2026");
  const [dispatchedThrough, setDispatchedThrough] = useState("");
  const [destination, setDestination] = useState("");
  const [remarkReason, setRemarkReason] = useState("ITEM MISMATCH");
  const [noteType, setNoteType] = useState<"credit_note" | "debit_note">("credit_note");

  const [billToName, setBillToName] = useState("ALIVUS LIFE SCIENCES LIMITED");
  const [billToAddress, setBillToAddress] = useState("ALIVUS LIFE SCIENCE LTD R&D MAHAPE TTC INDUSTRIAL AREA MIDC\nNAVI MUMBAI Maharashtra 400705");
  const [billToCity, setBillToCity] = useState("");
  const [billToGstin, setBillToGstin] = useState("27AAACZ5212E1ZL");

  const [lines, setLines] = useState<CreditNoteLine[]>(initialCreditNoteLines);
  const [quantityInputs, setQuantityInputs] = useState<string[]>(() =>
    initialCreditNoteLines.map((line) => (line.quantity ? String(line.quantity) : ""))
  );
  const [unitPriceInputs, setUnitPriceInputs] = useState<string[]>(() =>
    initialCreditNoteLines.map((line) => (line.unit_price ? String(line.unit_price) : ""))
  );
  const [discountInputs, setDiscountInputs] = useState<string[]>(() =>
    initialCreditNoteLines.map((line) => (line.discount ? String(line.discount) : ""))
  );

  const [pdfLoading, setPdfLoading] = useState(false);
  const [error, setError] = useState("");

  const subtotal = useMemo(() => lines.reduce((sum, line) => sum + line.quantity * line.unit_price, 0), [lines]);
  const discountTotal = useMemo(() => lines.reduce((sum, line) => sum + line.discount, 0), [lines]);
  const taxableTotal = useMemo(() => lines.reduce((sum, line) => sum + lineTaxable(line), 0), [lines]);
  const taxTotal = useMemo(() => lines.reduce((sum, line) => sum + lineTax(line), 0), [lines]);
  const grandTotal = useMemo(() => taxableTotal + taxTotal, [taxableTotal, taxTotal]);

  const noteHeading = noteType === "debit_note" ? "Debit Note" : "Credit Note";
  const noteNumberLabel = noteType === "debit_note" ? "Debit Note No." : "Credit Note No.";
  const noteDateLabel = noteType === "debit_note" ? "Debit Note Date" : "Credit Note Date";

  const updateCompany = <K extends keyof CompanyForm>(key: K, value: CompanyForm[K]) => {
    setCompany((current) => ({ ...current, [key]: value }));
  };

  const updateLineText = (index: number, key: "description" | "hsn_sac" | "unit", value: string) => {
    setLines((current) => current.map((line, idx) => (idx === index ? { ...line, [key]: value } : line)));
  };

  const updateLineNumber = (index: number, key: "tax_percent", rawValue: string) => {
    const numeric = parseDecimalInput(rawValue);
    setLines((current) => current.map((line, idx) => (idx === index ? { ...line, [key]: numeric } : line)));
  };

  const updateQuantity = (index: number, rawValue: string) => {
    const sanitizedInput = sanitizeDecimalInput(rawValue);
    setQuantityInputs((current) => current.map((value, idx) => (idx === index ? sanitizedInput : value)));

    const numeric = parseDecimalInput(sanitizedInput);
    setLines((current) => current.map((line, idx) => (idx === index ? { ...line, quantity: numeric } : line)));
  };

  const updateUnitPrice = (index: number, rawValue: string) => {
    const sanitizedInput = sanitizeDecimalInput(rawValue);
    setUnitPriceInputs((current) => current.map((value, idx) => (idx === index ? sanitizedInput : value)));

    const numeric = parseDecimalInput(sanitizedInput);
    setLines((current) => current.map((line, idx) => (idx === index ? { ...line, unit_price: numeric } : line)));
  };

  const updateDiscount = (index: number, rawValue: string) => {
    const sanitizedInput = sanitizeDecimalInput(rawValue);
    setDiscountInputs((current) => current.map((value, idx) => (idx === index ? sanitizedInput : value)));

    const numeric = parseDecimalInput(sanitizedInput);
    setLines((current) => current.map((line, idx) => (idx === index ? { ...line, discount: numeric } : line)));
  };

  const addLine = () => {
    setLines((current) => [...current, emptyLine(current.length + 1)]);
    setQuantityInputs((current) => [...current, ""]);
    setUnitPriceInputs((current) => [...current, ""]);
    setDiscountInputs((current) => [...current, ""]);
  };

  const removeLine = (index: number) => {
    setLines((current) => {
      const filtered = current.filter((_, idx) => idx !== index);
      if (!filtered.length) return [emptyLine(1)];
      return filtered.map((line, idx) => ({ ...line, sr_no: idx + 1 }));
    });

    setQuantityInputs((current) => {
      const filtered = current.filter((_, idx) => idx !== index);
      if (!filtered.length) return [""];
      return filtered;
    });

    setUnitPriceInputs((current) => {
      const filtered = current.filter((_, idx) => idx !== index);
      if (!filtered.length) return [""];
      return filtered;
    });

    setDiscountInputs((current) => {
      const filtered = current.filter((_, idx) => idx !== index);
      if (!filtered.length) return [""];
      return filtered;
    });
  };

  const generateCreditNotePdf = async () => {
    setError("");

    const normalizedLines = lines
      .map((line, index) => ({
        ...line,
        sr_no: index + 1,
        description: line.description.trim(),
      }))
      .filter((line) => line.description || line.quantity > 0 || line.unit_price > 0 || line.discount > 0);

    if (!normalizedLines.length) {
      setError(`Add at least one item before generating ${noteHeading} PDF.`);
      return;
    }

    if (normalizedLines.some((line) => !line.description)) {
      setError("Each entered item row must include Description of Goods.");
      return;
    }

    setPdfLoading(true);

    try {
      const payload = {
        company,
        note_type: noteType,
        credit_note_no: creditNoteNo,
        credit_note_date: creditNoteDate,
        invoice_no: invoiceNo,
        invoice_date: invoiceDate,
        dispatched_through: dispatchedThrough,
        destination,
        remark_reason: remarkReason,
        bill_to_name: billToName,
        bill_to_address: billToAddress,
        bill_to_city: billToCity,
        bill_to_gstin: billToGstin,
        lines: normalizedLines,
      };

      const response = await billingApi.post("/billing/generate-credit-note-pdf/", payload, {
        responseType: "blob",
      });

      const file = new Blob([response.data], { type: "application/pdf" });
      const url = window.URL.createObjectURL(file);
      window.open(url, "_blank", "noopener,noreferrer");
      window.setTimeout(() => window.URL.revokeObjectURL(url), 30000);
    } catch {
      setError(`Unable to generate ${noteHeading} PDF. Check Django server logs.`);
    } finally {
      setPdfLoading(false);
    }
  };

  return (
    <div className="space-y-5 rounded-2xl bg-[radial-gradient(circle_at_18%_10%,rgba(255,255,255,0.08),transparent_34%),radial-gradient(circle_at_84%_14%,rgba(212,107,31,0.09),transparent_36%),linear-gradient(160deg,#050505_0%,#111111_52%,#161616_100%)] p-4 sm:p-6">
      <section className="panel bg-gradient-to-br from-sky-100 to-emerald-100 p-5">
        <h1 className="font-heading text-2xl font-bold text-black">{noteHeading}</h1>
        <p className="mt-2 text-sm text-black/80">
          Fill the details below and generate a {noteHeading} PDF in your approved reference format.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-4 text-sm text-black">
          <span className="font-semibold">Note Type:</span>
          <label className="inline-flex items-center gap-2">
            <input
              type="radio"
              name="note_type"
              checked={noteType === "credit_note"}
              onChange={() => setNoteType("credit_note")}
            />
            <span>Credit Note</span>
          </label>
          <label className="inline-flex items-center gap-2">
            <input
              type="radio"
              name="note_type"
              checked={noteType === "debit_note"}
              onChange={() => setNoteType("debit_note")}
            />
            <span>Debit Note</span>
          </label>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="panel bg-gradient-to-br from-sky-100 to-emerald-100 p-4">
          <div className="label">Company Details</div>
          <div className="mt-3 grid gap-3">
            <input className="input" value={company.name} onChange={(e) => updateCompany("name", e.target.value)} placeholder="Company Name" />
            <textarea
              className="input"
              rows={4}
              value={company.address}
              onChange={(e) => updateCompany("address", e.target.value)}
              placeholder="Address"
            />
            <div className="grid gap-3 md:grid-cols-2">
              <input className="input" value={company.email} onChange={(e) => updateCompany("email", e.target.value)} placeholder="Email" />
              <input className="input" value={company.phone} onChange={(e) => updateCompany("phone", e.target.value)} placeholder="Phone" />
            </div>
            <input className="input" value={company.gstin} onChange={(e) => updateCompany("gstin", e.target.value)} placeholder="GSTIN/UIN" />
          </div>
        </div>

        <div className="panel bg-gradient-to-br from-sky-100 to-emerald-100 p-4">
          <div className="label">{noteHeading} Header</div>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <input className="input" value={creditNoteNo} onChange={(e) => setCreditNoteNo(e.target.value)} placeholder={noteNumberLabel} />
            <input className="input" value={creditNoteDate} onChange={(e) => setCreditNoteDate(e.target.value)} placeholder={noteDateLabel} />
            <input className="input" value={invoiceNo} onChange={(e) => setInvoiceNo(e.target.value)} placeholder="Invoice No." />
            <input className="input" value={invoiceDate} onChange={(e) => setInvoiceDate(e.target.value)} placeholder="Invoice Date" />
            <input
              className="input"
              value={dispatchedThrough}
              onChange={(e) => setDispatchedThrough(e.target.value)}
              placeholder="Dispatched through"
            />
            <input className="input" value={destination} onChange={(e) => setDestination(e.target.value)} placeholder="Destination" />
            <textarea
              className="input md:col-span-2"
              rows={3}
              value={remarkReason}
              onChange={(e) => setRemarkReason(e.target.value)}
              placeholder="Remark / Reason"
            />
          </div>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="panel bg-gradient-to-br from-sky-100 to-emerald-100 p-4">
          <div className="label">Bill To</div>
          <div className="mt-3 grid gap-3">
            <input className="input" value={billToName} onChange={(e) => setBillToName(e.target.value)} placeholder="Buyer Name" />
            <textarea className="input" rows={4} value={billToAddress} onChange={(e) => setBillToAddress(e.target.value)} placeholder="Address" />
            <input className="input" value={billToCity} onChange={(e) => setBillToCity(e.target.value)} placeholder="City / State" />
            <input className="input" value={billToGstin} onChange={(e) => setBillToGstin(e.target.value)} placeholder="GSTIN/UIN" />
          </div>
        </div>

        <div className="panel bg-gradient-to-br from-sky-100 to-emerald-100 p-4">
          <div className="label">Live Totals</div>
          <div className="mt-3 space-y-2 text-sm text-black">
            <div>Subtotal: Rs. {subtotal.toFixed(2)}</div>
            <div>Less Discount: Rs. {discountTotal.toFixed(2)}</div>
            <div>Taxable Value: Rs. {taxableTotal.toFixed(2)}</div>
            <div>Tax (GST): Rs. {taxTotal.toFixed(2)}</div>
            <div className="font-semibold">Total: Rs. {Math.round(grandTotal).toFixed(2)}</div>
          </div>
        </div>
      </section>

      <section className="panel overflow-x-auto bg-gradient-to-br from-sky-100 to-emerald-100 p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="label">Item Details</div>
          <button className="rounded-md border border-emerald-200/60 bg-emerald-100/80 px-3 py-1 text-xs text-black" onClick={addLine}>
            Add Item
          </button>
        </div>

        <table className="w-full min-w-[980px] text-sm">
          <thead>
            <tr className="text-left text-black/80">
              <th className="pb-2">S.No</th>
              <th className="pb-2">Description of Goods</th>
              <th className="pb-2">HSN/SAC</th>
              <th className="pb-2">Qty</th>
              <th className="pb-2">Unit</th>
              <th className="pb-2">Unit Price</th>
              <th className="pb-2">Discount</th>
              <th className="pb-2">Tax %</th>
              <th className="pb-2">Amount</th>
              <th className="pb-2">Action</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((line, index) => {
              const gross = line.quantity * line.unit_price;
              const amount = Math.max(gross - line.discount, 0) + lineTax(line);

              return (
                <tr key={line.sr_no} className="border-t border-sky-200/30">
                  <td className="py-2">{index + 1}</td>
                  <td className="py-2">
                    <textarea
                      className="input"
                      rows={2}
                      value={line.description}
                      onChange={(e) => updateLineText(index, "description", e.target.value)}
                      placeholder="Description"
                    />
                  </td>
                  <td className="py-2">
                    <input className="input" value={line.hsn_sac} onChange={(e) => updateLineText(index, "hsn_sac", e.target.value)} />
                  </td>
                  <td className="py-2">
                    <input
                      className="input"
                      type="text"
                      inputMode="decimal"
                      value={quantityInputs[index] ?? ""}
                      onChange={(e) => updateQuantity(index, e.target.value)}
                    />
                  </td>
                  <td className="py-2">
                    <input className="input" value={line.unit} onChange={(e) => updateLineText(index, "unit", e.target.value)} />
                  </td>
                  <td className="py-2">
                    <input
                      className="input"
                      type="text"
                      inputMode="decimal"
                      value={unitPriceInputs[index] ?? ""}
                      onChange={(e) => updateUnitPrice(index, e.target.value)}
                    />
                  </td>
                  <td className="py-2">
                    <input
                      className="input"
                      type="text"
                      inputMode="decimal"
                      value={discountInputs[index] ?? ""}
                      onChange={(e) => updateDiscount(index, e.target.value)}
                    />
                  </td>
                  <td className="py-2">
                    <input
                      className="input"
                      type="text"
                      inputMode="decimal"
                      value={line.tax_percent ? String(line.tax_percent) : ""}
                      onChange={(e) => updateLineNumber(index, "tax_percent", e.target.value)}
                    />
                  </td>
                  <td className="py-2 text-right">Rs. {amount.toFixed(2)}</td>
                  <td className="py-2">
                    <button className="rounded-md bg-rose-500/20 px-3 py-2 text-xs text-black" onClick={() => removeLine(index)}>
                      Remove
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div className="mt-4 flex flex-wrap gap-3">
          <button
            className="rounded-lg border border-sky-200/45 bg-sky-100/80 px-4 py-2 text-sm text-black"
            onClick={generateCreditNotePdf}
          >
            {pdfLoading ? `Generating ${noteHeading} PDF...` : `Generate ${noteHeading} PDF`}
          </button>
        </div>
      </section>

      {error ? <section className="panel border border-rose-400/40 p-4 text-sm text-black">{error}</section> : null}
    </div>
  );
}
