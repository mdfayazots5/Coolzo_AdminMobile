/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react"
import { apiClient } from "@/core/network/api-client"
import { isDemoMode } from "@/core/config/api-config"

/** Feedback id to the booking number people see elsewhere. Reads only. */
export function useBookingNumbers() {
  const [numbers, setNumbers] = React.useState<Record<string, string> | null>(isDemoMode() ? {} : null)

  React.useEffect(() => {
    if (isDemoMode()) return
    let cancelled = false

    const load = async () => {
      const reviews = await apiClient.get<{ customerReviewId: number; bookingId?: number | null }[]>("/api/feedback")
      const bookingIds = [...new Set(reviews.data.map((review) => review.bookingId).filter(Boolean))] as number[]
      const references = new Map<number, string>()
      await Promise.all(
        bookingIds.slice(0, 50).map(async (bookingId) => {
          try {
            const booking = await apiClient.get<{ bookingReference?: string }>(`/api/bookings/${bookingId}`)
            if (booking.data.bookingReference) references.set(bookingId, booking.data.bookingReference)
          } catch {
            // No access or removed booking: the row says no booking number.
          }
        }),
      )
      if (!cancelled) {
        setNumbers(
          Object.fromEntries(
            reviews.data.map((review) => [
              String(review.customerReviewId),
              review.bookingId ? references.get(review.bookingId) ?? "Booking number not available" : "No booking linked",
            ]),
          ),
        )
      }
    }

    void load().catch(() => !cancelled && setNumbers({}))

    return () => {
      cancelled = true
    }
  }, [])

  return (feedbackId: string, fallback: string) => {
    if (numbers === null) return "..."
    return numbers[feedbackId] ?? (isDemoMode() ? fallback : "Booking number not available")
  }
}
