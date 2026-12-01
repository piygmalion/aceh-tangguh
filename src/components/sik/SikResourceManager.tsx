"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { GlassPanel } from "@/components/ui/GlassPanel";

const inputClass =
  "w-full rounded-xl border border-[var(--glass-border)] bg-[var(--bg)] px-3 py-2 text-sm outline-none";

export function SikResourceManager({
  resource,
  title,
  fields,
  extra,
  staffOnlyNote,
  parentFilter,
}: {
  resource: string;
  title: string;
  fields: string[];
  extra?: Record<string, string>;
  staffOnlyNote?: string;
  /**
   * Untuk staf kabupaten, API hanya mau menampilkan baris turunan (distribusi, monitoring
   * rehab) bila induknya disebut. Panel ini lalu menampilkan isian ID induk.
   */
  parentFilter?: "kejadian_id" | "kebutuhan_id";
}) {
  const [items, setItems] = useState<Record<string, unknown>[]>([]);
  const [form, setForm] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [parentId, setParentId] = useState("");
  const induk = parentFilter ? parentId.trim() || extra?.[parentFilter] || "" : "";

  async function load() {
    const sp = new URLSearchParams({ resource });
    if (extra?.kejadian_id) sp.set("kejadian_id", extra.kejadian_id);
    if (extra?.kebutuhan_id) sp.set("kebutuhan_id", extra.kebutuhan_id);
    if (parentFilter && induk) sp.set(parentFilter, induk);
    const res = await fetch(`/api/sik/resource?${sp}`, { cache: "no-store" });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      setItems([]);
      if (body?.error === "kejadian_id_required" || body?.error === "kebutuhan_id_required") {
        setError(
          body.error === "kejadian_id_required"
            ? "Isi ID kejadian untuk melihat daftar."
            : "Isi ID kebutuhan rehab untuk melihat daftar.",
        );
        return;
      }
      setError("Gagal memuat");
      return;
    }
    const data = (await res.json()) as { items: Record<string, unknown>[] };
    setItems(data.items);
    setError(null);
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resource, extra?.kejadian_id, extra?.kebutuhan_id, induk]);

  async function create() {
    const payload: Record<string, unknown> = { resource, ...extra };
    if (parentFilter && induk && !form[parentFilter]) payload[parentFilter] = induk;
    for (const field of fields) {
      if (form[field] || payload[field] === undefined) payload[field] = form[field] || null;
    }
    const res = await fetch("/api/sik/resource", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      setError("Gagal menyimpan");
      return;
    }
    setForm({});
    await load();
  }

  async function remove(id: string) {
    await fetch("/api/sik/resource", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resource, id }),
    });
    await load();
  }

  return (
    <GlassPanel className="p-5">
      <h2 className="font-semibold">{title}</h2>
      {staffOnlyNote ? <p className="mt-1 text-xs text-[var(--text-dim)]">{staffOnlyNote}</p> : null}
      {parentFilter ? (
        <label className="mt-3 flex flex-col gap-1 text-xs text-[var(--text-dim)]">
          {parentFilter === "kejadian_id" ? "Tampilkan untuk ID kejadian" : "Tampilkan untuk ID kebutuhan rehab"}
          <input
            className={inputClass}
            value={parentId}
            onChange={(e) => setParentId(e.target.value)}
            placeholder={parentFilter.replaceAll("_", " ")}
          />
        </label>
      ) : null}
      {error ? <p className="mt-2 text-sm text-[var(--danger)]">{error}</p> : null}
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {fields.map((field) => (
          <input
            key={field}
            className={inputClass}
            placeholder={field.replaceAll("_", " ")}
            value={form[field] ?? ""}
            onChange={(e) => setForm((f) => ({ ...f, [field]: e.target.value }))}
          />
        ))}
      </div>
      <Button className="mt-3" size="sm" onClick={() => void create()}>
        Tambah
      </Button>
      <ul className="mt-3 flex flex-col gap-2 text-sm">
        {items.length === 0 ? <li className="text-[var(--text-dim)]">Belum ada data.</li> : null}
        {items.map((row) => (
          <li key={String(row.id)} className="flex justify-between gap-2 border-t border-[var(--border)] py-2">
            <span>{fields.map((f) => String(row[f] ?? "")).filter(Boolean).join(" · ") || String(row.id)}</span>
            <Button size="sm" variant="destructive" onClick={() => void remove(String(row.id))}>
              Hapus
            </Button>
          </li>
        ))}
      </ul>
    </GlassPanel>
  );
}
