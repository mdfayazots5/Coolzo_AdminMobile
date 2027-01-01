import * as React from "react"
import { toast } from "sonner"
import { Download, MessageCircle, Plus, Share2, Trash2 } from "lucide-react"
import { AdminButton } from "@/components/shared/AdminButton"
import { useRBAC } from "@/core/auth/RBACProvider"
import { getApiErrorMessage } from "@/core/network/api-error"
import { Invoice, InvoiceEditLine, InvoiceRevision, invoiceRepository } from "@/core/network/invoice-repository"
import { actorName, money, Req } from "@/features/billing/shared"
import { formatDateTime } from "@/lib/utils"
import { UserRole } from "@/store/auth-store"

const fieldClass = "w-full rounded-2xl bg-brand-navy/5 px-4 py-3 text-sm outline-none transition-all focus:ring-2 focus:ring-brand-gold"
const labelClass = "mb-1 ml-4 block text-[10px] font-bold uppercase tracking-widest text-brand-muted"
const round = (value: number) => Math.round(value * 100) / 100

type Dialog = "send" | "edit" | "discount" | "credit"

/** Send, edit, discount and credit note for one invoice. Only the send button is open to every office user. */
export function InvoiceActions({ invoice, onChanged }: { invoice: Invoice; onChanged: (invoice: Invoice) => void }) {
  const { effectiveRole } = useRBAC()
  const [dialog, setDialog] = React.useState<Dialog | null>(null)
  const canAdjust = effectiveRole === UserRole.SUPER_ADMIN || effectiveRole === UserRole.ADMIN
  const canChange = canAdjust && invoice.status !== "paid" && invoice.creditNotes.length === 0
  const creditable = round(invoice.subtotal - invoice.discountTotal - invoice.creditNotes.reduce((sum, note) => sum + note.taxableAmount, 0))
  const close = () => setDialog(null)
  const saved = (updated: Invoice, message: string) => {
    onChanged(updated)
    close()
    toast.success(message)
  }

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <AdminButton variant="outline" icon={<Share2 size={16} />} onClick={() => setDialog("send")}>
          Send
        </AdminButton>
        {canChange && (
          <>
            <AdminButton variant="outline" onClick={() => setDialog("edit")}>
              Edit
            </AdminButton>
            <AdminButton variant="outline" onClick={() => setDialog("discount")}>
              Discount
            </AdminButton>
          </>
        )}
        {canAdjust && creditable > 0 && (
          <AdminButton variant="outline" onClick={() => setDialog("credit")}>
            Credit note
          </AdminButton>
        )}
      </div>

      {dialog === "send" && <SendDialog invoice={invoice} onClose={close} />}
      {dialog === "edit" && <EditDialog invoice={invoice} onClose={close} onSaved={(updated) => saved(updated, "Invoice updated")} />}
      {dialog === "discount" && (
        <AmountDialog
          title="Discount"
          amountLabel="Total discount before GST"
          max={invoice.subtotal}
          initial={invoice.discountTotal}
          allowZero
          preview={(amount) => {
            const total = round((invoice.subtotal - amount) * (1 + (invoice.taxPercentage ?? 0) / 100))
            return `New total with ${invoice.taxPercentage ?? 0}% GST: ${money(total)}`
          }}
          actionLabel="Apply discount"
          onClose={close}
          onSave={(amount, reason) => invoiceRepository.applyDiscount(invoice.id, { amount, reason })}
          onSaved={(updated) => saved(updated, "Discount applied")}
        />
      )}
      {dialog === "credit" && (
        <AmountDialog
          title="Credit note"
          note="A credit note cannot be edited or deleted after it is issued."
          amountLabel={`Amount before GST (up to ${money(creditable)})`}
          max={creditable}
          initial={0}
          preview={(amount) => {
            const tax = round((amount * (invoice.taxPercentage ?? 0)) / 100)
            return `Credit with ${invoice.taxPercentage ?? 0}% GST: ${money(amount + tax)}`
          }}
          actionLabel="Issue credit note"
          onClose={close}
          onSave={(amount, reason) => invoiceRepository.issueCreditNote(invoice.id, { amount, reason })}
          onSaved={(updated) => saved(updated, "Credit note issued")}
        />
      )}
    </>
  )
}

/** Changes made to the invoice after it was issued. Nothing is shown until there is one. */
export function InvoiceRevisions({ invoice }: { invoice: Invoice }) {
  const [revisions, setRevisions] = React.useState<InvoiceRevision[]>([])

  React.useEffect(() => {
    void invoiceRepository
      .getVersionHistory(invoice.id)
      .then(setRevisions)
      .catch(() => setRevisions([]))
  }, [invoice])

  if (revisions.length === 0) return null

  return (
    <div className="rounded-2xl border border-border bg-white p-6">
      <h2 className="text-sm font-bold text-brand-navy">Earlier versions</h2>
      <ul className="mt-3 divide-y divide-border">
        {revisions.map((revision) => (
          <li key={revision.id} className="py-3">
            <p className="text-sm font-bold text-brand-navy">
              Version {revision.versionNumber}: {money(revision.previousTotal)} to {money(revision.newTotal)}
            </p>
            <p className="text-xs text-brand-muted [overflow-wrap:anywhere]">
              {revision.changeType === "Discount" ? "Discount" : "Edit"}: {revision.reason}
            </p>
            <p className="text-xs text-brand-muted">
              {actorName(revision.changedBy)} • {formatDateTime(revision.changedAt)}
            </p>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** The staff member sends the invoice from their own phone or computer; the server sends nothing. */
function SendDialog({ invoice, onClose }: { invoice: Invoice; onClose: () => void }) {
  const [file, setFile] = React.useState<File | null>(null)
  const [failed, setFailed] = React.useState(false)
  const summary = [
    `Coolzo invoice ${invoice.invoiceNumber}`,
    `Total: ${money(invoice.netPayable)}`,
    ...(invoice.creditedAmount ? [`Credit notes: ${money(invoice.creditedAmount)}`] : []),
    `Paid: ${money(invoice.amountPaid)}`,
    `Balance: ${money(invoice.balanceDue)}`,
  ].join("\n")
  const digits = (invoice.mobileNumber ?? "").replace(/\D/g, "")
  const whatsApp = `https://wa.me/${digits.length === 10 ? `91${digits}` : digits}?text=${encodeURIComponent(summary)}`
  const canShareFile = Boolean(file && navigator.canShare?.({ files: [file] }))

  // Fetched when the dialog opens, because sharing must follow the click at once.
  React.useEffect(() => {
    void invoiceRepository
      .downloadInvoicePdf(invoice.id)
      .then(({ blob }) => setFile(new File([blob], `invoice-${invoice.invoiceNumber}.pdf`, { type: "application/pdf" })))
      .catch(() => setFailed(true))
  }, [invoice.id, invoice.invoiceNumber])

  const share = async () => {
    try {
      await navigator.share(canShareFile && file ? { files: [file], text: summary } : { text: summary })
    } catch (error) {
      if ((error as Error).name !== "AbortError") toast.error("Sharing did not work here. Use WhatsApp or download the PDF.")
    }
  }

  const download = () => {
    if (!file) return
    const url = URL.createObjectURL(file)
    const anchor = document.createElement("a")
    anchor.href = url
    anchor.download = file.name
    anchor.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 0)
  }

  return (
    <Frame title="Send invoice" onClose={onClose}>
      <pre className="whitespace-pre-wrap rounded-2xl bg-brand-navy/5 p-4 font-sans text-sm text-brand-navy">{summary}</pre>
      <p className="text-xs text-brand-muted">
        It goes from your own phone or computer. A WhatsApp link carries the text only, so download the PDF and attach it there.
      </p>
      {failed && <p className="text-xs text-status-emergency">The PDF could not be prepared. The text can still be sent.</p>}
      <div className="flex flex-col gap-2">
        {"share" in navigator && (
          <AdminButton icon={<Share2 size={16} />} onClick={() => void share()}>
            {canShareFile ? "Share PDF" : "Share summary"}
          </AdminButton>
        )}
        <a
          href={whatsApp}
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-10 items-center justify-center gap-2 rounded-[8px] border border-border text-sm font-medium text-brand-navy hover:bg-brand-navy/5"
        >
          <MessageCircle size={16} />
          Open WhatsApp{digits ? ` to ${invoice.customerName}` : ""}
        </a>
        <AdminButton variant="outline" icon={<Download size={16} />} disabled={!file} onClick={download}>
          Download PDF
        </AdminButton>
      </div>
    </Frame>
  )
}

function EditDialog({ invoice, onClose, onSaved }: { invoice: Invoice; onClose: () => void; onSaved: (invoice: Invoice) => void }) {
  const [lines, setLines] = React.useState<InvoiceEditLine[]>(() =>
    invoice.items.map((item) => ({
      lineType: item.type === "part" ? "part" : item.type === "visit_charge" ? "visitFee" : "service",
      lineDescription: item.description,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
    })),
  )
  const [reason, setReason] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const subtotal = round(lines.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0))
  const total = round(Math.max(subtotal - invoice.discountTotal, 0) * (1 + (invoice.taxPercentage ?? 0) / 100))
  const valid =
    lines.length > 0 &&
    lines.every((line) => line.lineDescription.trim() && line.quantity > 0 && line.unitPrice >= 0) &&
    subtotal >= invoice.discountTotal &&
    reason.trim()
  const change = (index: number, patch: Partial<InvoiceEditLine>) =>
    setLines((current) => current.map((line, at) => (at === index ? { ...line, ...patch } : line)))

  const save = async () => {
    setBusy(true)
    try {
      onSaved(await invoiceRepository.editInvoice(invoice.id, lines, reason.trim()))
    } catch (error) {
      toast.error(getApiErrorMessage(error, "The invoice could not be updated"))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Frame title="Edit invoice" onClose={onClose}>
      {lines.map((line, index) => (
        <div key={index} className="space-y-2 rounded-2xl border border-border p-3">
          <div className="flex gap-2">
            <input
              aria-label="Description"
              maxLength={256}
              className={fieldClass}
              value={line.lineDescription}
              onChange={(event) => change(index, { lineDescription: event.target.value })}
            />
            <button
              type="button"
              aria-label="Remove line"
              disabled={lines.length === 1}
              className="rounded-xl p-3 text-status-emergency disabled:opacity-30"
              onClick={() => setLines((current) => current.filter((_, at) => at !== index))}
            >
              <Trash2 size={16} />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <label className="col-span-2 sm:col-span-1">
              <span className={labelClass}>Type</span>
              <select
                className={fieldClass}
                value={line.lineType}
                onChange={(event) => change(index, { lineType: event.target.value as InvoiceEditLine["lineType"] })}
              >
                <option value="service">Service</option>
                <option value="part">Part</option>
                <option value="visitFee">Visit fee</option>
              </select>
            </label>
            <label>
              <span className={labelClass}>Qty</span>
              <input type="number" min="0" className={fieldClass} value={line.quantity} onChange={(event) => change(index, { quantity: Number(event.target.value) })} />
            </label>
            <label>
              <span className={labelClass}>Price</span>
              <input type="number" min="0" className={fieldClass} value={line.unitPrice} onChange={(event) => change(index, { unitPrice: Number(event.target.value) })} />
            </label>
          </div>
        </div>
      ))}
      <AdminButton
        variant="outline"
        size="sm"
        icon={<Plus size={14} />}
        onClick={() => setLines((current) => [...current, { lineType: "service", lineDescription: "", quantity: 1, unitPrice: 0 }])}
      >
        Add line
      </AdminButton>
      <ReasonField value={reason} onChange={setReason} />
      <p className="text-sm font-bold text-brand-navy">
        New total with {invoice.taxPercentage ?? 0}% GST: {money(total)}
      </p>
      <Actions label="Save changes" disabled={!valid} busy={busy} onSave={() => void save()} onClose={onClose} />
    </Frame>
  )
}

function AmountDialog(props: {
  title: string
  note?: string
  amountLabel: string
  max: number
  initial: number
  allowZero?: boolean
  preview: (amount: number) => string
  actionLabel: string
  onClose: () => void
  onSave: (amount: number, reason: string) => Promise<Invoice>
  onSaved: (invoice: Invoice) => void
}) {
  const [text, setText] = React.useState(props.initial ? String(props.initial) : "")
  const [reason, setReason] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const amount = Number(text)
  const inRange = text !== "" && amount <= props.max && (amount > 0 || (props.allowZero === true && amount === 0))
  const changed = !props.allowZero || amount !== props.initial

  const save = async () => {
    setBusy(true)
    try {
      props.onSaved(await props.onSave(amount, reason.trim()))
    } catch (error) {
      toast.error(getApiErrorMessage(error, "The change could not be saved"))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Frame title={props.title} onClose={props.onClose}>
      {props.note && <p className="text-xs text-brand-muted">{props.note}</p>}
      <label className="block">
        <span className={labelClass}>
          {props.amountLabel}
          <Req />
        </span>
        <input type="number" min="0" max={props.max} className={fieldClass} value={text} onChange={(event) => setText(event.target.value)} />
      </label>
      {text !== "" && !inRange && <p className="text-xs text-status-emergency">Enter an amount up to {money(props.max)}.</p>}
      <ReasonField value={reason} onChange={setReason} />
      {inRange && <p className="text-sm font-bold text-brand-navy">{props.preview(amount)}</p>}
      <Actions
        label={props.actionLabel}
        disabled={!inRange || !changed || !reason.trim()}
        busy={busy}
        onSave={() => void save()}
        onClose={props.onClose}
      />
    </Frame>
  )
}

function ReasonField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <label className="block">
      <span className={labelClass}>
        Reason
        <Req />
      </span>
      <input maxLength={256} className={fieldClass} value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  )
}

function Actions({ label, disabled, busy, onSave, onClose }: { label: string; disabled: boolean; busy: boolean; onSave: () => void; onClose: () => void }) {
  return (
    <div className="flex gap-3 pt-2">
      <AdminButton variant="outline" className="flex-1" onClick={onClose}>
        Cancel
      </AdminButton>
      <AdminButton className="flex-1" disabled={disabled || busy} isLoading={busy} onClick={onSave}>
        {label}
      </AdminButton>
    </div>
  )
}

function Frame({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand-navy/60 p-4 backdrop-blur-sm" role="dialog" aria-label={title}>
      <div className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-brand-navy">{title}</h2>
          <button type="button" className="text-sm font-bold text-brand-muted underline" onClick={onClose}>
            Close
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
