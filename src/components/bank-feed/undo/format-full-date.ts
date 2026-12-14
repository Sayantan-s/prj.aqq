/** "Dec 8, 2026". The date has no time, so it is read as UTC to stay on the same day. */
export const formatFullDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
