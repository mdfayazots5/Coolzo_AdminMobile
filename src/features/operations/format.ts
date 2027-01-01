/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { format } from "date-fns"

/** "09:00" or "18:30:00" -> "9:00 AM" / "6:30 PM". Anything else is returned unchanged. */
export const formatTime = (value?: string) => {
  const match = value?.match(/^(\d{1,2}):(\d{2})/)
  if (!match) {
    return value || ""
  }

  const hours = Number(match[1])
  return `${hours % 12 || 12}:${match[2]} ${hours >= 12 ? "PM" : "AM"}`
}

/** "2026-04-12" -> "12 Apr 2026", read as a local date. */
export const formatDay = (value?: string) => {
  const match = value?.match(/^(\d{4})-(\d{2})-(\d{2})/)
  return match ? format(new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])), "dd MMM yyyy") : value || ""
}

export const isPastDay = (value?: string) => Boolean(value) && value!.slice(0, 10) < format(new Date(), "yyyy-MM-dd")
