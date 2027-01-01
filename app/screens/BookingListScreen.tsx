import * as React from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { CalendarCheck, Filter, Search } from "lucide-react";
import { toast } from "sonner";
import { bookingService } from "../services/booking-service";
import { bookingInboxRepository, type WaitingBooking } from "../../src/core/network/booking-inbox-repository";
import type { BookingRecord } from "../domain/models/admin";
import { formatDate } from "../utils/format";
import { StatusBadge } from "../../src/components/shared/Badges";
import { AdminButton } from "../../src/components/shared/AdminButton";
import { Pager, usePaged } from "../../src/features/operations/Pager";
import { PageHeader } from "../../src/components/shared/PageHeader";
import { isPastDay } from "../../src/features/operations/format";

const STATUS_OPTIONS = ["all", "pending", "assigned", "in-progress", "completed", "closed", "cancelled"];
const STATUS_LABELS: Record<string, string> = {
  all: "All statuses",
  pending: "Pending",
  assigned: "Assigned",
  "in-progress": "In progress",
  completed: "Completed",
  closed: "Closed",
  cancelled: "Cancelled",
};

type Tab = "waiting" | "requests";

const matches = (query: string, ...values: string[]) =>
  values.join(" ").toLowerCase().includes(query.trim().toLowerCase());

/** Loads a list and remembers whether it is still loading or has failed. */
function useList<T>(load: () => Promise<T[]>) {
  const [items, setItems] = React.useState<T[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [hasError, setHasError] = React.useState(false);
  const [attempt, setAttempt] = React.useState(0);

  React.useEffect(() => {
    let active = true;
    setIsLoading(true);
    setHasError(false);
    load()
      .then((data) => {
        if (active) setItems(data);
      })
      .catch(() => {
        if (active) setHasError(true);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [load, attempt]);

  return { items, isLoading, hasError, retry: () => setAttempt((current) => current + 1) };
}

export function BookingListScreen() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab: Tab = searchParams.get("tab") === "requests" ? "requests" : "waiting";
  const [status, setStatus] = React.useState("all");
  const [waitingQuery, setWaitingQuery] = React.useState("");
  const [requestQuery, setRequestQuery] = React.useState("");
  const [creatingId, setCreatingId] = React.useState<number | null>(null);

  const waiting = useList<WaitingBooking>(bookingInboxRepository.listWaiting);
  const loadRequests = React.useCallback(() => bookingService.list(status === "all" ? {} : { status }), [status]);
  const requests = useList<BookingRecord>(loadRequests);

  // oldest visit date first, so the longest overdue booking is on top
  const waitingRows = waiting.items
    .filter((booking) =>
      matches(waitingQuery, booking.bookingReference, booking.customerName, booking.serviceName, booking.mobileNumber),
    )
    .sort((a, b) => a.slotDate.localeCompare(b.slotDate));
  const requestRows = requests.items.filter((booking) =>
    matches(requestQuery, booking.reference, booking.customerName, booking.serviceType, booking.phone),
  );
  const overdueCount = waiting.items.filter((booking) => isPastDay(booking.slotDate)).length;

  const waitingPage = usePaged(waitingRows, waitingQuery);
  const requestPage = usePaged(requestRows, `${status}|${requestQuery}`, 12);

  const createServiceRequest = async (bookingId: number) => {
    setCreatingId(bookingId);
    try {
      const serviceRequestId = await bookingInboxRepository.createServiceRequest(bookingId);
      navigate(`/service-requests/${serviceRequestId}`);
    } catch {
      toast.error("Could not create the service request");
    } finally {
      setCreatingId(null);
    }
  };

  const current = tab === "waiting" ? waiting : requests;
  const count = (list: { items: unknown[]; isLoading: boolean; hasError: boolean }) =>
    list.isLoading || list.hasError ? "" : ` (${list.items.length})`;

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <PageHeader title="Bookings" subtitle="Turn new bookings into service requests and follow them up" />

      <div role="tablist" aria-label="Bookings" className="flex gap-1 rounded-xl border border-border bg-white p-1">
        {(
          [
            ["waiting", `Waiting${count(waiting)}`],
            ["requests", `Requests${count(requests)}`],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={tab === value}
            onClick={() => setSearchParams(value === "requests" ? { tab: value } : {}, { replace: true })}
            className={`flex-1 rounded-lg px-4 py-2 text-sm font-bold transition-colors ${
              tab === value ? "bg-brand-navy text-white" : "text-brand-navy hover:bg-brand-navy/5"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-3 md:flex-row">
        <label className="flex flex-1 items-center gap-3 rounded-xl border border-border bg-white px-4 py-3">
          <Search size={18} className="text-brand-muted" />
          <input
            value={tab === "waiting" ? waitingQuery : requestQuery}
            onChange={(event) => (tab === "waiting" ? setWaitingQuery : setRequestQuery)(event.target.value)}
            aria-label="Search by number, name, service or phone"
            placeholder="Search name or phone"
            className="w-full min-w-0 border-none bg-transparent p-0 text-sm outline-none"
          />
        </label>
        {tab === "requests" && (
          <label className="flex items-center gap-3 rounded-xl border border-border bg-white px-4 py-3">
            <Filter size={18} className="text-brand-muted" />
            <select
              aria-label="Status"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              className="w-full border-none bg-transparent p-0 text-sm outline-none"
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {STATUS_LABELS[option]}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {current.isLoading ? (
        <div role="status" aria-label="Loading bookings" className="space-y-3">
          {[0, 1, 2].map((item) => (
            <div key={item} className="h-28 animate-pulse rounded-xl bg-brand-navy/5" />
          ))}
        </div>
      ) : current.hasError ? (
        <div className="rounded-2xl border border-dashed border-border p-10 text-center">
          <p className="mb-3 text-sm text-brand-muted">Bookings could not be loaded.</p>
          <AdminButton variant="outline" size="sm" onClick={current.retry}>
            Retry
          </AdminButton>
        </div>
      ) : tab === "waiting" ? (
        <>
          <p className="text-sm text-brand-muted">
            {waitingRows.length} waiting for a service request
            {overdueCount > 0 && <span className="font-bold text-status-emergency"> • {overdueCount} overdue</span>}
          </p>
          <div className="space-y-3">
            {waitingPage.rows.map((booking) => (
              <div
                key={booking.bookingId}
                className="flex flex-col gap-3 rounded-xl border border-border bg-white p-4 md:flex-row md:items-center md:justify-between"
              >
                <div className="min-w-0 space-y-1 text-sm text-brand-muted">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="whitespace-nowrap text-xs font-bold text-brand-navy">{booking.bookingReference}</span>
                    {isPastDay(booking.slotDate) && <StatusBadge status="overdue">Overdue</StatusBadge>}
                  </div>
                  <p className="break-words font-bold text-brand-navy">
                    {booking.customerName} · {booking.mobileNumber}
                  </p>
                  <p>
                    Visit {formatDate(booking.slotDate)}, {booking.slotLabel} · {booking.serviceName} · {booking.sourceChannel}
                  </p>
                  <p className="break-words">{booking.addressSummary}</p>
                </div>
                <AdminButton
                  variant="outline"
                  size="sm"
                  className="shrink-0"
                  disabled={creatingId !== null}
                  onClick={() => void createServiceRequest(booking.bookingId)}
                >
                  {creatingId === booking.bookingId ? "Creating..." : "Create service request"}
                </AdminButton>
              </div>
            ))}
          </div>
          {waitingRows.length === 0 && (
            <EmptyState text={waiting.items.length === 0 ? "No bookings are waiting." : "No waiting bookings match your search."} />
          )}
          <Pager {...waitingPage} />
        </>
      ) : (
        <>
          <p className="text-sm text-brand-muted">
            {requestRows.length} request{requestRows.length === 1 ? "" : "s"}
          </p>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {requestPage.rows.map((booking) => (
              <button
                key={booking.id}
                type="button"
                onClick={() => navigate(`/bookings/${booking.id}`)}
                className="min-w-0 rounded-xl border border-border bg-white p-4 text-left hover:border-brand-gold"
              >
                <p className="truncate text-xs font-bold text-brand-navy">{booking.reference}</p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <StatusBadge status={booking.status}>{STATUS_LABELS[booking.status]}</StatusBadge>
                  {booking.priority !== "normal" && <StatusBadge status={booking.priority} />}
                </div>
                <h2 className="mt-2 break-words text-base font-bold text-brand-navy">{booking.customerName}</h2>
                <div className="mt-1 space-y-1 text-sm text-brand-muted">
                  <p>{booking.serviceType}</p>
                  <p className="break-words">{booking.address}</p>
                  <p>
                    Visit {formatDate(booking.requestedDate)}, {booking.requestedSlot}
                  </p>
                </div>
                <p className="mt-3 flex items-center justify-end gap-2 text-sm font-bold text-brand-navy">
                  <CalendarCheck size={14} />
                  Open
                </p>
              </button>
            ))}
          </div>
          {requestRows.length === 0 && (
            <EmptyState text={requests.items.length === 0 ? "No requests with this status." : "No requests match your search."} />
          )}
          <Pager {...requestPage} />
        </>
      )}
    </div>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="rounded-xl border border-dashed border-border px-6 py-10 text-center text-sm text-brand-muted">{text}</div>
  );
}
