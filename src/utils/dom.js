const SPORT_KEYS = ["tennis", "swimming", "basketball", "football", "badminton"];

const SPORT_VARIANT_SUFFIX = {
  venue: "-venue.jpg",
  inset: "-inset.jpg",
  coach: "-coach.jpg",
};

export function getSportImage(sportName, variant = "default") {
  const key = String(sportName || "").trim().toLowerCase();
  const matched = SPORT_KEYS.find((k) => key.includes(k));
  if (!matched) return "/images/club-hero.jpg";
  const suffix = SPORT_VARIANT_SUFFIX[variant] || ".jpg";
  return `/images/${matched}${suffix}`;
}

export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function formatColumnTitle(name) {
  return String(name || "")
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function buildCsvContent(columns, rows) {
  return [
    columns.join(","),
    ...rows.map((row) =>
      columns.map((col) => `"${String(row[col] ?? "").replace(/"/g, '""')}"`).join(",")
    ),
  ].join("\n");
}
