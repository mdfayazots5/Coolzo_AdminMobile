/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react";
import { AdminCard } from "@/components/shared/Cards";
import { SectionHeader, InlineLoader } from "@/components/shared/Layout";
import { inventoryRepository, Supplier } from "@/core/network/inventory-repository";
import { Building2, Mail, Phone, Plus, Search } from "lucide-react";
import { AdminButton } from "@/components/shared/AdminButton";
import { toast } from "sonner";
import { EmptyState, Pager, Req, usePaged } from "@/features/billing/shared";
import { PageHeader } from "@/components/shared/PageHeader";

// lead time and payment terms are not stored by the server yet, so they are not asked for
const emptySupplier = {
  name: "",
  contactPerson: "",
  phone: "",
  email: "",
};

export default function SupplierManagement() {
  const [suppliers, setSuppliers] = React.useState<Supplier[]>([]);
  const [draft, setDraft] = React.useState(emptySupplier);
  const [search, setSearch] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(true);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [editingId, setEditingId] = React.useState("");
  const [removingId, setRemovingId] = React.useState("");

  React.useEffect(() => {
    const fetchSuppliers = async () => {
      try {
        const data = await inventoryRepository.getSuppliers();
        setSuppliers(data);
      } catch (error) {
        console.error(error);
      } finally {
        setIsLoading(false);
      }
    };

    void fetchSuppliers();
  }, []);

  const query = search.trim().toLowerCase();
  const filtered = suppliers.filter((supplier) =>
    [supplier.name, supplier.contactPerson, supplier.phone, supplier.email].some((value) => (value ?? "").toLowerCase().includes(query)),
  );
  const paged = usePaged<Supplier>(filtered, 10);

  const closeEdit = () => {
    setEditingId("");
    setDraft(emptySupplier);
  };

  const startEdit = (supplier: Supplier) => {
    setEditingId(supplier.id);
    setRemovingId("");
    setDraft({ name: supplier.name, contactPerson: supplier.contactPerson, phone: supplier.phone, email: supplier.email });
    document.getElementById("supplier-form")?.scrollIntoView({ behavior: "smooth" });
  };

  const handleSave = async () => {
    if (!draft.name.trim() || !draft.contactPerson.trim()) {
      toast.error("Enter the supplier name and contact person");
      return;
    }

    try {
      setIsSubmitting(true);
      if (editingId) {
        const saved = await inventoryRepository.updateSupplier(editingId, draft);
        setSuppliers((current) => current.map((item) => (item.id === editingId ? saved : item)));
        toast.success("Supplier updated");
      } else {
        const saved = await inventoryRepository.addSupplier(draft);
        setSuppliers((current) => [...current, saved]);
        toast.success("Supplier added");
      }
      closeEdit();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || error?.message || "Failed to save supplier");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRemove = async (id: string) => {
    try {
      await inventoryRepository.deleteSupplier(id);
      setSuppliers((current) => current.filter((item) => item.id !== id));
      if (id === editingId) closeEdit();
      toast.success("Supplier removed");
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Failed to remove supplier");
    } finally {
      setRemovingId("");
    }
  };

  if (isLoading) {
    return <InlineLoader className="h-screen" />;
  }

  const field = (label: string, key: keyof typeof emptySupplier, extra?: React.InputHTMLAttributes<HTMLInputElement>) => (
    <label className="block space-y-1">
      <span className="text-[11px] font-semibold uppercase tracking-wider text-brand-muted">
        {label}
        {extra?.required && <Req />}
      </span>
      <input
        {...extra}
        value={draft[key]}
        onChange={(event) => setDraft((current) => ({ ...current, [key]: event.target.value }))}
        className="h-11 w-full rounded-[8px] border border-input bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-brand-gold"
      />
    </label>
  );

  return (
    <div className="space-y-6">
      <PageHeader title="Supplier Management" subtitle="Who you buy parts from and how to reach them" />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1.3fr_0.9fr]">
        <AdminCard className="min-w-0 p-4 sm:p-6">
          <SectionHeader title="Supplier Directory" icon={<Building2 size={18} />} />
          <div className="relative mt-4">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-muted" />
            <input
              type="search"
              aria-label="Search suppliers"
              placeholder="Search by name, contact, phone or email"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                paged.setPage(1);
              }}
              className="h-11 w-full rounded-[8px] border border-input bg-white pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-brand-gold"
            />
          </div>
          <div className="mt-4 divide-y divide-border">
            {filtered.length === 0 && <EmptyState message={suppliers.length === 0 ? "No suppliers yet." : "No supplier matches this search."} />}
            {paged.pageItems.map((supplier) => (
              <div key={supplier.id} className="py-3 [overflow-wrap:anywhere]">
                <p className="line-clamp-2 text-sm font-bold text-brand-navy">{supplier.name?.trim() || "Unnamed supplier"}</p>
                <p className="text-xs text-brand-muted">Contact: {supplier.contactPerson || "Not recorded"}</p>
                <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-brand-muted">
                  {supplier.phone && <span className="flex items-center gap-1"><Phone size={12} /> {supplier.phone}</span>}
                  {supplier.email && <span className="flex min-w-0 items-center gap-1"><Mail size={12} className="shrink-0" /> {supplier.email}</span>}
                </div>
                {removingId === supplier.id ? (
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <span className="text-sm text-brand-navy">Remove this supplier?</span>
                    <AdminButton size="sm" className="min-h-11" onClick={() => void handleRemove(supplier.id)}>Yes, remove</AdminButton>
                    <AdminButton size="sm" className="min-h-11" variant="outline" onClick={() => setRemovingId("")}>Keep</AdminButton>
                  </div>
                ) : (
                  <div className="mt-2 flex gap-2">
                    <AdminButton size="sm" className="min-h-11" variant="outline" onClick={() => startEdit(supplier)}>Edit</AdminButton>
                    <AdminButton size="sm" className="min-h-11" variant="outline" onClick={() => setRemovingId(supplier.id)}>Remove</AdminButton>
                  </div>
                )}
              </div>
            ))}
          </div>
          {filtered.length > 0 && <Pager {...paged} noun="supplier" />}
        </AdminCard>

        <AdminCard id="supplier-form" className="p-4 sm:p-6">
          <SectionHeader title={editingId ? "Edit Supplier" : "Add Supplier"} icon={<Plus size={18} />} />
          <div className="mt-4 space-y-4">
            {field("Supplier name", "name", { maxLength: 128, required: true })}
            {field("Contact person", "contactPerson", { maxLength: 128, required: true })}
            {field("Phone", "phone", { type: "tel" })}
            {field("Email", "email", { type: "email" })}
            <AdminButton className="w-full" onClick={handleSave} disabled={isSubmitting}>
              {isSubmitting ? "Saving..." : editingId ? "Save Changes" : "Save Supplier"}
            </AdminButton>
            {editingId && (
              <AdminButton className="w-full" variant="outline" onClick={closeEdit}>Cancel</AdminButton>
            )}
          </div>
        </AdminCard>
      </div>
    </div>
  );
}
