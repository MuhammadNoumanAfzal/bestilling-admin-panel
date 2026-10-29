export function money(value, currency = "NOK") {
  if (value == null || !Number.isFinite(Number(value))) return "—";
  return new Intl.NumberFormat("nb-NO", {style:"currency",currency,maximumFractionDigits:2}).format(Number(value));
}
export function orderDate(value, language = "en") {
  if (!value) return "—";
  const date = new Date(String(value).slice(0,10) + "T12:00:00");
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString(language === "nb" ? "nb-NO" : "en-GB", {day:"numeric",month:"long",year:"numeric"});
}
