/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { StockMovement } from "@/core/network/inventory-repository"
import { formatDate, formatDateTime } from "@/lib/utils"

const LABELS: Record<string, string> = { IN: "Stock received", OUT: "Stock issued", ADJ: "Adjustment", RET: "Return" }

export const movementLabel = (type: string) => LABELS[type] ?? type

// The server sends adjustments without their direction, so no sign is shown for them.
export const movementQuantity = (move: StockMovement) =>
  move.type === "IN" || move.type === "RET" ? `+${move.quantity}` : move.type === "OUT" ? `-${move.quantity}` : String(move.quantity)

/** A purchase order or job number. Adjustment and transaction codes are internal, so they are left out. */
export const movementReference = (move: StockMovement) => (/^(ADJ|TXN)-/i.test(move.referenceId) ? "" : move.referenceId)

/** A stored date with no time shows as a date, not as 12:00 am. */
export const movementTime = (value: string) => {
  const date = new Date(value)
  return date.getHours() === 0 && date.getMinutes() === 0 ? formatDate(value) : formatDateTime(value)
}
