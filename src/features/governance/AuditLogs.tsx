/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react"
import { AdminCard } from "@/components/shared/Cards"
import { AdminButton } from "@/components/shared/AdminButton"
import { InlineLoader } from "@/components/shared/Layout"
import { governanceRepository, AuditLog } from "@/core/network/governance-repository"
import { userRepository } from "@/core/network/user-repository"
import { Search } from "lucide-react"
import { cn, formatDateTime } from "@/lib/utils"

const FETCH_SIZE = 200
const MAX_FETCHES = 5
const PAGE_SIZE = 25

type Kind = "Sign in" | "Sign out" | "Create" | "Change" | "Delete" | "Export" | "Automatic"

// The server sends "ActionName: Status". This turns the code into words a person understands.
const describe = (log: AuditLog): { kind: Kind; text: string } => {
  const [code = "", status = ""] = log.details.split(":").map((part) => part.trim())
  const result = /fail|denied|invalid|locked/i.test(status) ? " (did not succeed)" : ""

  if (/RefreshToken/i.test(code)) return { kind: "Automatic", text: `Stayed signed in${result}` }
  if (/OtpSend/i.test(code)) return { kind: "Sign in", text: `Sign-in code sent${result}` }
  if (/Logout|SignOut/i.test(code)) return { kind: "Sign out", text: `Signed out${result}` }
  if (/Login|SignIn/i.test(code)) return { kind: "Sign in", text: `Signed in${result}` }

  const words = code.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase()
  const kind: Kind = /^(create|add|register)/i.test(code)
    ? "Create"
    : /^(delete|remove)/i.test(code)
      ? "Delete"
      : /^(export|download)/i.test(code)
        ? "Export"
        : "Change"
  return { kind, text: `${words.charAt(0).toUpperCase()}${words.slice(1)}${result}` }
}

const localDay = (value: string) => new Date(value).toLocaleDateString("en-CA") // yyyy-mm-dd, as date inputs give it

const inputClass = "h-11 w-full rounded-[8px] border border-border bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-brand-gold"

export default function AuditLogs() {
  const [logs, setLogs] = React.useState<AuditLog[]>([])
  const [names, setNames] = React.useState<Record<string, string>>({})
  const [isLoading, setIsLoading] = React.useState(true)
  const [failed, setFailed] = React.useState(false)
  const [hasMore, setHasMore] = React.useState(false)
  const [search, setSearch] = React.useState("")
  const [kindFilter, setKindFilter] = React.useState("all")
  const [userFilter, setUserFilter] = React.useState("all")
  const [from, setFrom] = React.useState("")
  const [to, setTo] = React.useState("")
  const [showAutomatic, setShowAutomatic] = React.useState(false)
  const [page, setPage] = React.useState(1)

  React.useEffect(() => {
    const load = async () => {
      try {
        const all: AuditLog[] = []
        let full = true
        for (let pageNumber = 1; full && pageNumber <= MAX_FETCHES; pageNumber++) {
          const batch = await governanceRepository.getAuditLogs({ pageNumber, pageSize: FETCH_SIZE })
          all.push(...batch)
          full = batch.length === FETCH_SIZE
        }
        setLogs(all)
        setHasMore(full)
      } catch (error) {
        console.error(error)
        setFailed(true)
      } finally {
        setIsLoading(false)
      }
    }
    void load()
    userRepository
      .getUsers({ pageNumber: 1, pageSize: 200 })
      .then((users) => setNames(Object.fromEntries(users.map((user) => [user.id, user.name]))))
      .catch(() => {}) // the log still reads with user names if this list is not allowed
  }, [])

  const rows = React.useMemo(
    () =>
      logs.map((log) => {
        const person = names[log.userId] || (log.userId ? log.userName : "System")
        const subject =
          log.entityType === "User" && names[log.entityId]
            ? `User: ${names[log.entityId]}`
            : /token|otp|session/i.test(log.entityType)
              ? "Sign-in"
              : `${log.entityType.replace(/([a-z0-9])([A-Z])/g, "$1 $2")} ${log.entityId}`.trim()
        return { log, person, subject, ...describe(log) }
      }),
    [logs, names]
  )

  const people = React.useMemo(() => Array.from(new Set(rows.map((row) => row.person))).sort(), [rows])

  const query = search.trim().toLowerCase()
  const filtered = rows.filter(
    (row) =>
      (showAutomatic || row.kind !== "Automatic") &&
      (kindFilter === "all" || row.kind === kindFilter) &&
      (userFilter === "all" || row.person === userFilter) &&
      (!from || localDay(row.log.timestamp) >= from) &&
      (!to || localDay(row.log.timestamp) <= to) &&
      (!query || `${row.person} ${row.text} ${row.subject}`.toLowerCase().includes(query))
  )

  React.useEffect(() => setPage(1), [search, kindFilter, userFilter, from, to, showAutomatic])

  if (isLoading) return <InlineLoader className="h-screen" />

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const first = (page - 1) * PAGE_SIZE
  const shown = filtered.slice(first, first + PAGE_SIZE)

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-brand-navy">Audit Log</h1>
        <p className="text-sm text-brand-muted">Who did what, newest first.</p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <label className="relative col-span-2 lg:col-span-1 text-xs font-medium text-brand-muted">
          Search
          <Search size={16} className="absolute left-3 bottom-3.5 text-brand-muted" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Person or action" className={cn(inputClass, "pl-9 mt-1")} />
        </label>
        <label className="text-xs font-medium text-brand-muted">
          From
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className={cn(inputClass, "mt-1")} />
        </label>
        <label className="text-xs font-medium text-brand-muted">
          To
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className={cn(inputClass, "mt-1")} />
        </label>
        <label className="text-xs font-medium text-brand-muted">
          Person
          <select value={userFilter} onChange={(e) => setUserFilter(e.target.value)} className={cn(inputClass, "mt-1")}>
            <option value="all">Everyone</option>
            {people.map((person) => <option key={person} value={person}>{person}</option>)}
          </select>
        </label>
        <label className="text-xs font-medium text-brand-muted">
          Action
          <select value={kindFilter} onChange={(e) => setKindFilter(e.target.value)} className={cn(inputClass, "mt-1")}>
            <option value="all">All actions</option>
            {["Create", "Change", "Delete", "Sign in", "Sign out", "Export"].map((kind) => <option key={kind} value={kind}>{kind}</option>)}
          </select>
        </label>
      </div>
      <label className="flex min-h-11 items-center gap-2 text-sm text-brand-navy">
        <input type="checkbox" className="size-4" checked={showAutomatic} onChange={(e) => setShowAutomatic(e.target.checked)} />
        Show automatic sign-in renewals
      </label>

      <AdminCard className="overflow-hidden">
        <div className="max-h-[70vh] overflow-auto">
          <table className="w-full">
            <thead className="sticky top-0 bg-white">
              <tr className="text-left border-b border-border">
                {["When", "Who", "Action", "What happened", "On"].map((head) => (
                  <th key={head} className="px-4 py-3 text-xs font-bold text-brand-navy">{head}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {shown.map((row) => (
                <tr key={row.log.id} className="text-sm text-brand-navy">
                  <td className="px-4 py-3 whitespace-nowrap">{formatDateTime(row.log.timestamp)}</td>
                  <td className="px-4 py-3 font-bold">{row.person}</td>
                  <td className="px-4 py-3">
                    <span className={cn("rounded-full px-2 py-0.5 text-xs font-bold", row.kind === "Delete" ? "bg-status-emergency/10 text-status-emergency" : "bg-brand-navy/5")}>
                      {row.kind}
                    </span>
                  </td>
                  <td className="px-4 py-3">{row.text}</td>
                  <td className="px-4 py-3">{row.subject}</td>
                </tr>
              ))}
              {shown.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-sm text-brand-muted">
                    {failed ? "The log could not be loaded. Reload the page to try again." : "Nothing matches these filters."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </AdminCard>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-brand-muted">
          Showing {filtered.length ? first + 1 : 0}-{first + shown.length} of {filtered.length}
          {hasMore && ` (from the newest ${logs.length.toLocaleString("en-IN")} records)`}
        </p>
        <div className="flex gap-2">
          <AdminButton variant="outline" size="lg" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</AdminButton>
          <AdminButton variant="outline" size="lg" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</AdminButton>
        </div>
      </div>
    </div>
  )
}
