#!/usr/bin/env node
// Gabungkan hasil cek pagi ke kondisi.json: node tools/kondisi.js tambalan.json [--now 2026-12-24T06:05]
// Tambalan: {"ut":{"2026-12-28":{"c":{"at":"2026-12-24T06:04","t":["..."]}}},"gb":{...}}
// "at" adalah waktu data sumber diambil (jam UK). Bagian yang gagal dicek tidak ditulis, jadi tanggal lamanya tetap.
const fs = require("fs"), path = require("path");
const FILE = path.join(__dirname, "..", "kondisi.json");
const DAYS = ["26", "27", "28", "29", "30", "31"].map(x => "2026-12-" + x);
const MAXH = {c: 12, p: 6, j: 6, t: 12}; // umur data paling tua, dalam jam
const i = process.argv.indexOf("--now");
const now = i > 0 ? process.argv[i + 1] : new Date().toLocaleString("sv-SE", {timeZone: "Europe/London"}).slice(0, 16).replace(" ", "T");
const ms = s => Date.parse(s + ":00Z");
const cur = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, "utf8")) : {days: {}};
const patch = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const err = [], done = [];
for (const [r, days] of Object.entries(patch)) {
  if (!["ut", "gb", "pp"].includes(r)) { err.push(`rute tidak dikenal: ${r}`); continue; }
  for (const [d, parts] of Object.entries(days)) {
    if (!DAYS.includes(d)) { err.push(`tanggal tidak dikenal: ${d}`); continue; }
    if (d < now.slice(0, 10)) { err.push(`${r} ${d}: hari sudah lewat`); continue; }
    for (const [k, x] of Object.entries(parts)) {
      const id = `${r} ${d} ${k}`, old = cur.days[r]?.[d]?.[k];
      if (!(k in MAXH)) { err.push(`${id}: bagian tidak dikenal`); continue; }
      if (!/^2026-12-\d\dT\d\d:\d\d$/.test(x.at || "")) { err.push(`${id}: "at" salah`); continue; }
      const age = (ms(now) - ms(x.at)) / 36e5;
      if (age < -0.05) err.push(`${id}: "at" di masa depan`);
      else if (age > MAXH[k]) err.push(`${id}: data berumur ${age.toFixed(1)} jam, batasnya ${MAXH[k]}`);
      else if (old && x.at < old.at) err.push(`${id}: lebih tua dari yang sudah ada`);
      else if (!Array.isArray(x.t) || !x.t.length || x.t.length > 5 || x.t.some(v => typeof v !== "string" || !v.trim() || v.length > 260)) err.push(`${id}: teks harus 1 sampai 5 baris, maksimal 260 huruf`);
      else { ((cur.days[r] ||= {})[d] ||= {})[k] = {at: x.at, t: x.t}; done.push(id); }
    }
  }
}
if (err.length) { console.error("DITOLAK, tidak ada yang ditulis:\n" + err.join("\n")); process.exit(1); }
if (!done.length) { console.log("Tidak ada bagian baru."); process.exit(0); }
fs.writeFileSync(FILE, JSON.stringify(cur, null, 1) + "\n");
console.log(`${done.length} bagian diperbarui`);
