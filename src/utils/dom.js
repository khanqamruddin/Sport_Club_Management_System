const SPORT_IMAGE_MAP = {
  tennis: "/images/tennis.jpg",
  swimming: "/images/swimming.jpg",
  basketball: "/images/basketball.jpg",
  football: "/images/football.jpg",
  badminton: "/images/badminton.jpg",
};

export function getSportImage(sportName) {
  const key = String(sportName || "").trim().toLowerCase();
  for (const [k, img] of Object.entries(SPORT_IMAGE_MAP)) {
    if (key.includes(k)) return img;
  }
  return "/images/club-hero.jpg";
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
