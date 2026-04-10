import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { billingApi } from "../lib/api";

interface ItemMasterEntry {
  id: number;
  item_description: string;
  hsn_code: string;
  rate: number;
  unit: string;
  tax_percent: number;
}

interface ItemForm {
  item_description: string;
  hsn_code: string;
  rate: string;
  unit: string;
  tax_percent: string;
}

const emptyForm: ItemForm = {
  item_description: "",
  hsn_code: "",
  rate: "",
  unit: "Nos",
  tax_percent: "18",
};

const toForm = (item: ItemMasterEntry): ItemForm => ({
  item_description: item.item_description,
  hsn_code: item.hsn_code,
  rate: String(item.rate ?? ""),
  unit: item.unit || "Nos",
  tax_percent: String(item.tax_percent ?? 18),
});

const toNumber = (value: string, fallback: number): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

export function ManageItemMasterPage() {
  const [items, setItems] = useState<ItemMasterEntry[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [createForm, setCreateForm] = useState<ItemForm>(emptyForm);
  const [createBusy, setCreateBusy] = useState(false);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingForm, setEditingForm] = useState<ItemForm>(emptyForm);
  const [saveBusyId, setSaveBusyId] = useState<number | null>(null);
  const [deleteBusyId, setDeleteBusyId] = useState<number | null>(null);

  const loadItems = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await billingApi.get<ItemMasterEntry[]>("/billing/item-master/");
      const normalized = (response.data || []).map((item) => ({
        id: Number(item.id),
        item_description: String(item.item_description || "").trim(),
        hsn_code: String(item.hsn_code || "").trim(),
        rate: Number(item.rate || 0),
        unit: String(item.unit || "Nos").trim() || "Nos",
        tax_percent: Number(item.tax_percent || 18),
      }));
      setItems(normalized);
    } catch {
      setError("Unable to load item master from server.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  const filteredItems = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return items;
    return items.filter((item) => {
      return (
        item.item_description.toLowerCase().includes(term) ||
        item.hsn_code.toLowerCase().includes(term) ||
        item.unit.toLowerCase().includes(term)
      );
    });
  }, [items, query]);

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!createForm.item_description.trim()) {
      setError("Item description is required.");
      return;
    }

    setCreateBusy(true);
    setError("");
    try {
      await billingApi.post("/billing/item-master/", {
        item_description: createForm.item_description.trim(),
        hsn_code: createForm.hsn_code.trim(),
        rate: toNumber(createForm.rate, 0),
        unit: createForm.unit.trim() || "Nos",
        tax_percent: toNumber(createForm.tax_percent, 18),
      });
      setCreateForm(emptyForm);
      await loadItems();
    } catch {
      setError("Unable to create item.");
    } finally {
      setCreateBusy(false);
    }
  };

  const startEdit = (item: ItemMasterEntry) => {
    setEditingId(item.id);
    setEditingForm(toForm(item));
    setError("");
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditingForm(emptyForm);
  };

  const saveEdit = async (itemId: number) => {
    if (!editingForm.item_description.trim()) {
      setError("Item description is required.");
      return;
    }

    setSaveBusyId(itemId);
    setError("");
    try {
      await billingApi.patch(`/billing/item-master/${itemId}/`, {
        item_description: editingForm.item_description.trim(),
        hsn_code: editingForm.hsn_code.trim(),
        rate: toNumber(editingForm.rate, 0),
        unit: editingForm.unit.trim() || "Nos",
        tax_percent: toNumber(editingForm.tax_percent, 18),
      });
      setEditingId(null);
      setEditingForm(emptyForm);
      await loadItems();
    } catch {
      setError("Unable to update item.");
    } finally {
      setSaveBusyId(null);
    }
  };

  const deleteItem = async (itemId: number, itemName: string) => {
    if (!window.confirm(`Delete item "${itemName}"?`)) return;

    setDeleteBusyId(itemId);
    setError("");
    try {
      await billingApi.delete(`/billing/item-master/${itemId}/`);
      if (editingId === itemId) {
        setEditingId(null);
        setEditingForm(emptyForm);
      }
      await loadItems();
    } catch {
      setError("Unable to delete item.");
    } finally {
      setDeleteBusyId(null);
    }
  };

  return (
    <div className="space-y-5 rounded-2xl bg-[radial-gradient(circle_at_18%_10%,rgba(255,255,255,0.08),transparent_34%),radial-gradient(circle_at_84%_14%,rgba(212,107,31,0.09),transparent_36%),linear-gradient(160deg,#050505_0%,#111111_52%,#161616_100%)] p-4 sm:p-6">
      <section className="panel bg-gradient-to-br from-sky-100 to-emerald-100 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-heading text-2xl font-bold text-black">Manage Item Master</h1>
            <p className="mt-2 text-sm text-black/80">
              Shared across users and devices. Search, edit, and delete items used in bill creation.
            </p>
          </div>
          <Link to="/masters" className="rounded-lg border border-emerald-200/55 bg-gradient-to-r from-sky-100 to-emerald-100 px-3 py-2 text-sm text-black">
            Back to Masters
          </Link>
        </div>
      </section>

      <section className="panel bg-gradient-to-br from-sky-100 to-emerald-100 p-4">
        <form className="grid gap-3 md:grid-cols-6" onSubmit={handleCreate}>
          <input
            className="input md:col-span-2"
            value={createForm.item_description}
            onChange={(e) => setCreateForm((current) => ({ ...current, item_description: e.target.value }))}
            placeholder="Item Description"
          />
          <input
            className="input"
            value={createForm.hsn_code}
            onChange={(e) => setCreateForm((current) => ({ ...current, hsn_code: e.target.value }))}
            placeholder="HSN"
          />
          <input
            className="input"
            value={createForm.rate}
            onChange={(e) => setCreateForm((current) => ({ ...current, rate: e.target.value }))}
            placeholder="Rate"
          />
          <input
            className="input"
            value={createForm.unit}
            onChange={(e) => setCreateForm((current) => ({ ...current, unit: e.target.value }))}
            placeholder="Unit"
          />
          <div className="flex gap-2">
            <input
              className="input"
              value={createForm.tax_percent}
              onChange={(e) => setCreateForm((current) => ({ ...current, tax_percent: e.target.value }))}
              placeholder="Tax %"
            />
            <button className="rounded-lg border border-emerald-200/50 bg-emerald-100/80 px-4 py-2 text-sm text-black" type="submit" disabled={createBusy}>
              {createBusy ? "Saving..." : "Add"}
            </button>
          </div>
        </form>
      </section>

      <section className="panel bg-gradient-to-br from-sky-100 to-emerald-100 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <input
            className="input max-w-md"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by item, HSN, unit"
          />
          <button className="rounded-lg border border-sky-200/30 bg-white/80 px-4 py-2 text-sm text-black" onClick={() => void loadItems()}>
            {loading ? "Refreshing..." : "Refresh"}
          </button>
        </div>

        {error ? <div className="mb-3 rounded-lg border border-rose-300/40 bg-rose-500/10 p-3 text-sm text-black">{error}</div> : null}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-sm">
            <thead>
              <tr className="text-left text-black/70">
                <th className="pb-2">Item</th>
                <th className="pb-2">HSN</th>
                <th className="pb-2">Rate</th>
                <th className="pb-2">Unit</th>
                <th className="pb-2">Tax %</th>
                <th className="pb-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.map((item) => {
                const isEditing = editingId === item.id;
                return (
                  <tr key={item.id} className="border-t border-sky-200/25">
                    <td className="py-2">
                      {isEditing ? (
                        <input
                          className="input"
                          value={editingForm.item_description}
                          onChange={(e) => setEditingForm((current) => ({ ...current, item_description: e.target.value }))}
                        />
                      ) : (
                        item.item_description
                      )}
                    </td>
                    <td className="py-2">
                      {isEditing ? (
                        <input
                          className="input"
                          value={editingForm.hsn_code}
                          onChange={(e) => setEditingForm((current) => ({ ...current, hsn_code: e.target.value }))}
                        />
                      ) : (
                        item.hsn_code
                      )}
                    </td>
                    <td className="py-2">
                      {isEditing ? (
                        <input
                          className="input"
                          value={editingForm.rate}
                          onChange={(e) => setEditingForm((current) => ({ ...current, rate: e.target.value }))}
                        />
                      ) : (
                        item.rate
                      )}
                    </td>
                    <td className="py-2">
                      {isEditing ? (
                        <input
                          className="input"
                          value={editingForm.unit}
                          onChange={(e) => setEditingForm((current) => ({ ...current, unit: e.target.value }))}
                        />
                      ) : (
                        item.unit
                      )}
                    </td>
                    <td className="py-2">
                      {isEditing ? (
                        <input
                          className="input"
                          value={editingForm.tax_percent}
                          onChange={(e) => setEditingForm((current) => ({ ...current, tax_percent: e.target.value }))}
                        />
                      ) : (
                        item.tax_percent
                      )}
                    </td>
                    <td className="py-2">
                      <div className="flex flex-wrap gap-2">
                        {isEditing ? (
                          <>
                            <button
                              className="rounded-md bg-emerald-100/80 px-3 py-2 text-xs text-black"
                              onClick={() => void saveEdit(item.id)}
                              disabled={saveBusyId === item.id}
                            >
                              {saveBusyId === item.id ? "Saving..." : "Save"}
                            </button>
                            <button className="rounded-md border border-sky-200/30 bg-white/80 px-3 py-2 text-xs text-black" onClick={cancelEdit}>
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button className="rounded-md border border-sky-200/50 bg-sky-100/80 px-3 py-2 text-xs text-black" onClick={() => startEdit(item)}>
                            Edit
                          </button>
                        )}
                        <button
                          className="rounded-md bg-rose-500/20 px-3 py-2 text-xs text-black"
                          onClick={() => void deleteItem(item.id, item.item_description)}
                          disabled={deleteBusyId === item.id}
                        >
                          {deleteBusyId === item.id ? "Deleting..." : "Delete"}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {!loading && filteredItems.length === 0 ? (
                <tr>
                  <td className="py-4 text-black/70" colSpan={6}>
                    No items found.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
