// Turns server codes into words: "DocumentsPending" -> "Documents pending",
// "IdentityProof is required." -> "Identity proof is required."
export const plainLabel = (value = "") =>
  value.replace(/\b[A-Z][a-z]+(?:[A-Z][a-z]+)+\b/g, (word) => {
    const spaced = word.replace(/([a-z])([A-Z])/g, "$1 $2")
    return spaced[0] + spaced.slice(1).toLowerCase()
  })

// The server sends 0 when nobody has rated a technician.
export const ratingLabel = (rating: number) => (rating > 0 ? rating.toFixed(1) : "Not rated")

// The technician list has no completed-job count, so 0% with no rating means there is nothing to score yet.
export const slaScore = (sla: number, rating: number) =>
  sla <= 0 && rating <= 0
    ? { text: "No SLA data", tone: "text-brand-muted" }
    : {
        text: `${sla}% SLA`,
        tone: sla >= 90 ? "text-status-completed" : sla >= 75 ? "text-status-pending" : "text-status-emergency",
      }
