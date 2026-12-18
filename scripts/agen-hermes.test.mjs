// Penjaga batas agen Pengelola (agen/hermes): daftar tolak perintah dan mode
// tanpa-orang tidak boleh dilonggarkan diam-diam lewat PR.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";

const DIR = join(import.meta.dirname, "..", "agen", "hermes");
const baca = (p) => readFileSync(join(DIR, p), "utf8");

function polaTolak(yaml) {
  const baris = yaml.split("\n");
  const mulai = baris.findIndex((b) => /^\s{2}deny:\s*$/.test(b));
  assert.notEqual(mulai, -1, "approvals.deny tidak ditemukan");
  const pola = [];
  for (const b of baris.slice(mulai + 1)) {
    const m = b.match(/^\s{4}-\s+'(.*)'\s*$/);
    if (!m) break;
    pola.push(m[1]);
  }
  return pola;
}

// fnmatch sederhana, tanpa beda huruf besar/kecil, seperti Hermes.
function cocok(pola, perintah) {
  const re = pola.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".");
  return new RegExp(`^${re}$`, "is").test(perintah);
}
const ditolak = (daftar, cmd) => daftar.some((p) => cocok(p, cmd));

test("config.yaml: jalan tanpa orang menolak perintah berbahaya", () => {
  const yaml = baca("config.yaml");
  for (const kunci of ["cron_mode", "single_query_mode", "unattended_mode"]) {
    assert.match(yaml, new RegExp(`^\\s{2}${kunci}:\\s*deny\\s*$`, "m"), kunci);
  }
  assert.match(yaml, /^\s{2}mode:\s*manual\s*$/m);
});

test("config.yaml: merge, approve, dan tulisan produksi selalu ditolak", () => {
  const daftar = polaTolak(baca("config.yaml"));
  for (const cmd of [
    "gh pr merge 12 --squash",
    "gh pr review 12 --approve",
    "gh pr review 12 -a",
    "gh api -X PUT repos/piygmalion/aceh-tangguh/pulls/3/merge",
    "gh api -X PUT repos/piygmalion/aceh-tangguh/pulls/3/ccr/auto_merge",
    "gh api -X POST repos/piygmalion/aceh-tangguh/rulesets",
    "gh secret set FOO",
    "gh workflow run ci.yml",
    "git push origin main",
    "git push origin HEAD:main",
    "git push --force origin hermes/x",
    "git push -f origin hermes/x",
    "supabase db push",
    "supabase migration repair --status applied 20261201",
    "vercel deploy --prod",
    "vercel env add FOO production",
  ]) {
    assert.ok(ditolak(daftar, cmd), `harus ditolak: ${cmd}`);
  }
});

test("config.yaml: kerja harian agen tidak ikut tertolak", () => {
  const daftar = polaTolak(baca("config.yaml"));
  for (const cmd of [
    "git fetch origin main",
    "git worktree add ../wt/FE-70 -b hermes/FE-70-perbaiki-peta origin/main",
    "git push -u origin hermes/FE-70-perbaiki-peta",
    "gh pr create --base main --title x --body-file b.md",
    "gh pr list --state open",
    "gh pr review 12 --comment -b 'cek baris 4'",
    "gh run list --branch main --limit 20",
    "npm test",
  ]) {
    assert.ok(!ditolak(daftar, cmd), `tidak boleh ditolak: ${cmd}`);
  }
});

test("distribusi: manifes, SOUL, dan empat skill ada", () => {
  assert.match(baca("distribution.yaml"), /^name:\s*pengelola-sik\s*$/m);
  const soul = baca("SOUL.md");
  assert.match(soul, /Merge PR/);
  assert.match(soul, /GO tertulis/);
  const skills = readdirSync(join(DIR, "skills", "sik-aceh")).sort();
  assert.deepEqual(skills, [
    "pengelola-kerjakan-tiket",
    "pengelola-laporan",
    "pengelola-tinjau-pr",
    "pengelola-triase",
  ]);
  for (const s of skills) {
    const isi = baca(join("skills", "sik-aceh", s, "SKILL.md"));
    assert.match(isi, new RegExp(`^name: ${s}$`, "m"), s);
    assert.match(isi, /^description: .+$/m, s);
  }
  for (const rahasia of [".env", "auth.json", "memories", "sessions", "state.db"]) {
    assert.ok(!existsSync(join(DIR, rahasia)), `${rahasia} tidak boleh ada di repo`);
  }
});
