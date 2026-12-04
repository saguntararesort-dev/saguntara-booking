/**
 * Formats an ISO date string (YYYY-MM-DD) into Indian display format DD/MM/YYYY.
 */
export function formatDateDDMMYYYY(isoDate: string | null | undefined): string {
  if (!isoDate) return "—";
  const datePart = isoDate.slice(0, 10);
  const parts = datePart.split("-");
  if (parts.length !== 3) return isoDate;
  const [year, month, day] = parts;
  return `${day}/${month}/${year}`;
}
