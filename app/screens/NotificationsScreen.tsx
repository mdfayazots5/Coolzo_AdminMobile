import * as React from "react";
import { BellRing, Mail, MessageSquareText, Smartphone } from "lucide-react";
import { notificationService } from "../services/notification-service";
import type { NotificationActivity } from "../domain/models/admin";
import { formatDateTime } from "../utils/format";

const channelIcon: Record<string, React.ReactNode> = {
  email: <Mail size={16} />,
  whatsapp: <MessageSquareText size={16} />,
  sms: <MessageSquareText size={16} />,
  push: <Smartphone size={16} />,
};

const FILTERS = [
  { id: "all", label: "All" },
  { id: "delivered", label: "Delivered" },
  { id: "failed", label: "Failed" },
] as const;

export function NotificationsScreen() {
  const [items, setItems] = React.useState<NotificationActivity[]>([]);
  const [state, setState] = React.useState<"loading" | "ready" | "failed">("loading");
  const [filter, setFilter] = React.useState<(typeof FILTERS)[number]["id"]>("all");
  const [openId, setOpenId] = React.useState<string | null>(null);

  const load = React.useCallback(() => {
    setState("loading");
    notificationService
      .list()
      .then((data) => {
        setItems(data);
        setState("ready");
      })
      .catch(() => setState("failed"));
  }, []);

  React.useEffect(load, [load]);

  const count = (id: string) => (id === "all" ? items.length : items.filter((item) => item.status === id).length);
  const shown = filter === "all" ? items : items.filter((item) => item.status === filter);

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-brand-navy">Notifications</h1>
        <p className="text-sm text-brand-muted">Messages sent to customers and staff.</p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={filter === item.id}
            onClick={() => setFilter(item.id)}
            className={`rounded-2xl border p-3 text-left ${filter === item.id ? "border-brand-navy bg-brand-navy/5" : "border-border bg-brand-surface"}`}
          >
            <span className="block text-xs font-medium text-brand-muted">{item.label}</span>
            <span className="block text-2xl font-bold text-brand-navy">{state === "ready" ? count(item.id) : "--"}</span>
          </button>
        ))}
      </div>

      {state === "loading" && <p className="p-6 text-center text-sm text-brand-muted">Loading notifications...</p>}
      {state === "failed" && (
        <div className="rounded-2xl border border-border bg-brand-surface p-6 text-center text-sm text-brand-navy">
          Notifications could not be loaded.{" "}
          <button type="button" onClick={load} className="min-h-11 font-bold underline">Try again</button>
        </div>
      )}
      {state === "ready" && shown.length === 0 && (
        <div className="rounded-2xl border border-dashed border-border bg-brand-surface p-8 text-center text-sm text-brand-muted">
          {filter === "all" ? "No notifications yet." : `No ${filter} notifications.`}
        </div>
      )}

      <div className="space-y-3">
        {shown.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setOpenId(openId === item.id ? null : item.id)}
            aria-expanded={openId === item.id}
            className="flex w-full items-start justify-between gap-3 rounded-2xl border border-border bg-brand-surface p-4 text-left"
          >
            <span className="flex min-w-0 items-start gap-3">
              <span className="rounded-xl bg-brand-navy/5 p-2 text-brand-navy">{channelIcon[item.channel] || <BellRing size={16} />}</span>
              <span className="min-w-0 break-words">
                <span className="block text-sm font-bold text-brand-navy">{item.triggerEvent}</span>
                <span className="block text-sm text-brand-muted">{item.recipient}</span>
                <span className="block text-xs text-brand-muted">{formatDateTime(item.sentAt)}</span>
                {openId === item.id && (
                  <span className="mt-2 block text-sm text-brand-navy">
                    Sent by {item.channel}. {item.status === "failed" ? "It did not reach the recipient. Check the contact details, then send it again." : `Status: ${item.status}.`}
                  </span>
                )}
              </span>
            </span>
            <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold capitalize ${item.status === "failed" ? "bg-status-emergency/10 text-status-emergency" : "bg-brand-navy/5 text-brand-navy"}`}>
              {item.status}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
