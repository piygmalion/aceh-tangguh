---
name: pengelola-laporan
description: Laporan kesehatan pengembangan SIK Aceh untuk pemilik: main, workflow terjadwal, PR, insiden, dan pekerjaan agen sejak laporan terakhir.
version: 0.1.0
author: Pygmalion Indonesia
metadata:
  hermes:
    tags: [SIK Aceh, Laporan, Cron]
    related_skills: [pengelola-triase]
---

# Laporan pengembangan

Dipakai oleh jadwal pagi dan sore, atau saat pemilik bertanya "bagaimana keadaannya".

## Kumpulkan (hanya-baca)

- `git fetch origin main` lalu `git log --oneline --since="24 hours ago" origin/main` (abaikan commit `chore(weather): refresh snapshot` kecuali berhenti muncul; berhentinya itu temuan).
- `gh run list --branch main --limit 30 --json name,conclusion,createdAt,url`: workflow yang gagal dua kali berturut-turut atau tidak jalan sesuai jadwal.
- `gh pr list --state open --json number,title,isDraft,updatedAt,statusCheckRollup,author`.
- `gh issue list --label insiden --state open`.
- Cabang `hermes/*` milik Anda dan PR-nya.
- `curl -fsS -o /dev/null -w '%{http_code}' https://aceh-tangguh.vercel.app/id` dan `.../api/peringatan-dini` (status saja).

## Tulis

Maksimal 12 baris, Bahasa Indonesia, waktu WIB:

1. Satu kalimat keadaan umum (sehat / ada yang rusak).
2. Yang rusak, dengan tautan run atau issue.
3. Yang menunggu pemilik (PR siap, SQL belum dijalankan, keputusan).
4. Yang Anda kerjakan sejak laporan lalu, dengan tautan PR.

Jika semuanya sehat dan tidak ada yang berubah sejak laporan lalu, jawab tepat `[SILENT]` agar tidak mengirim apa pun.
