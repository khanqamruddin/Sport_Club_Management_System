import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = process.cwd();

const JS_FILES = [
  "server.js",
  "vite.config.js",
  "src/main.js",
  "src/config/env.js",
  "src/config/api.js",
  "src/seed/clubSeedData.js",
  "src/services/apiClient.js",
  "src/services/authService.js",
  "src/services/clubService.js",
  "src/services/mockClubService.js",
  "src/utils/dom.js",
  "src/utils/validators.js",
];

for (const rel of JS_FILES) {
  const abs = path.join(ROOT, rel);
  if (!fs.existsSync(abs)) {
    throw new Error(`Missing required file: ${rel}`);
  }
  execFileSync(process.execPath, ["--check", abs], { stdio: "pipe" });
}

const mainJs = fs.readFileSync(path.join(ROOT, "src/main.js"), "utf8");
if (/https?:\/\/localhost/i.test(mainJs) || /fetch\s*\(/.test(mainJs)) {
  throw new Error("src/main.js must not contain hardcoded backend URLs or direct fetch() calls.");
}

const indexHtml = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
if (!indexHtml.includes('id="notfound-view"') || !indexHtml.includes("/src/main.js")) {
  throw new Error("index.html is missing 404 view or Vite module entry.");
}

for (const img of [
  "club-logo.jpg",
  "club-hero.jpg",
  "tennis.jpg",
  "swimming.jpg",
  "basketball.jpg",
  "football.jpg",
  "badminton.jpg",
]) {
  if (!fs.existsSync(path.join(ROOT, "public/images", img))) {
    throw new Error(`Missing image asset: public/images/${img}`);
  }
}

for (const required of [".env.example", ".gitignore", "vercel.json"]) {
  if (!fs.existsSync(path.join(ROOT, required))) {
    throw new Error(`Missing config file: ${required}`);
  }
}

const gitignore = fs.readFileSync(path.join(ROOT, ".gitignore"), "utf8");
if (!gitignore.includes(".env")) {
  throw new Error(".gitignore must exclude .env files.");
}

console.log(`Project check passed (${JS_FILES.length} modules verified, assets & configs intact).`);
