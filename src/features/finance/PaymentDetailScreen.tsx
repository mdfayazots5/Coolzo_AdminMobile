/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react"
import { useNavigate, useParams } from "react-router-dom"
import { toast } from "sonner"
import {
  CreditCard,
  Download,
  FileText,
  RefreshCcw,
  ShieldCheck,
} from "lucide-react"
import { AdminCard } from "@/components/shared/Cards"
import { PageHeader } from "@/components/shared/PageHeader"
import { InlineLoader, SectionHeader } from "@/components/shared/Layout"
import { AdminButton } from "@/components/shared/AdminButton"
import { Payment, paymentRepository } from "@/core/network/payment-repository"
import { money, paymentMethodLabel } from "@/features/billing/shared"
import { formatDateTime } from "@/lib/utils"

export default function PaymentDetailScreen() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [payment, setPayment] = React.useState<Payment | null>(null)
  const [isLoading, setIsLoading] = React.useState(true)

  React.useEffect(() => {
    const loadPayment = async () => {
      if (!id) {
        return
      }

      try {
        const data = await paymentRepository.getPaymentById(id)
        setPayment(data)
      } catch (error) {
        console.error(error)
        toast.error("Unable to load payment")
      } finally {
        setIsLoading(false)
      }
    }

    void loadPayment()
  }, [id])

  if (isLoading) {
    return <InlineLoader className="h-screen" />
  }

  if (!payment) {
    return <div className="p-8 text-center">Payment not found</div>
  }

  return (
    <div className="space-y-6">
      <PageHeader
        onBack={() => navigate(-1)}
        title={<>Payment for {payment.invoiceNumber}</>}
        subtitle={payment.customerName}
        actions={
          <AdminButton variant="outline" icon={<Download size={18} />} onClick={() => navigate("/finance/receipts")}>
            View Receipts
          </AdminButton>
        }
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <AdminCard className="p-6">
          <SectionHeader title="Payment Summary" icon={<CreditCard size={18} />} />
          <div className="mt-6 space-y-4">
            <InfoRow label="Amount" value={money(payment.amount)} />
            <InfoRow label="Method" value={paymentMethodLabel(payment.method)} />
            <InfoRow label="Status" value={payment.status.replace("_", " ")} />
            <InfoRow label="Date" value={formatDateTime(payment.date)} />
            {payment.referenceNumber && <InfoRow label="Reference" value={payment.referenceNumber} />}
          </div>
        </AdminCard>

        <AdminCard className="p-6">
          <SectionHeader title="Gateway & Verification" icon={<ShieldCheck size={18} />} />
          <div className="mt-6 space-y-4">
            <InfoRow label="Gateway" value={payment.gatewayName ?? "Not recorded"} />
            <InfoRow label="Gateway Txn" value={payment.gatewayTransactionId || "Not recorded"} />
            <InfoRow label="Verified By" value={payment.verifiedBy ?? "Not recorded"} />
            <InfoRow label="Verification Date" value={payment.verificationDate ? formatDateTime(payment.verificationDate) : "Not recorded"} />
          </div>
        </AdminCard>

        <AdminCard className="p-6">
          <SectionHeader title="Actions" icon={<RefreshCcw size={18} />} />
          <div className="mt-6 space-y-3">
            <AdminButton variant="outline" className="w-full" onClick={() => navigate(`/billing/invoices/${payment.invoiceId}`)}>
              Open Invoice
            </AdminButton>
            <AdminButton variant="outline" className="w-full" onClick={() => navigate("/finance/receipts")}>
              <FileText size={16} className="mr-2" /> Receipt Management
            </AdminButton>
          </div>
        </AdminCard>
      </div>
    </div>
  )
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-xs font-bold uppercase tracking-widest text-brand-muted">{label}</span>
      <span className="text-right text-sm font-bold capitalize text-brand-navy">{value}</span>
    </div>
  )
}
