import assert from "node:assert/strict";
import { test } from "node:test";
import {
  collectReferencedMediaPaths,
  findOrphanMediaPaths,
} from "./media-gc";

test("collectReferencedMediaPaths walks nested jawaban_json", () => {
  const paths = collectReferencedMediaPaths({
    foto: ["kejadian/foto/a.jpg", "not-a-path"],
    nested: { video: ["penanganan/video/b.mp4"] },
    ignore: "kejadian/foto/",
  });
  assert.deepEqual(Array.from(paths).sort(), [
    "kejadian/foto/a.jpg",
    "penanganan/video/b.mp4",
  ]);
});

test("findOrphanMediaPaths skips young and referenced objects", () => {
  const now = Date.parse("2026-08-26T12:00:00.000Z");
  const referenced = new Set(["kejadian/foto/keep.jpg"]);
  const orphans = findOrphanMediaPaths(
    [
      {
        prefix: "kejadian/foto",
        items: [
          { name: "keep.jpg", created_at: "2026-08-20T00:00:00.000Z" },
          { name: "old.jpg", created_at: "2026-08-20T00:00:00.000Z" },
          { name: "fresh.jpg", created_at: "2026-08-26T10:00:00.000Z" },
          { name: "nodate.jpg", created_at: null },
        ],
      },
    ],
    referenced,
    now,
    48 * 60 * 60 * 1000
  );
  assert.deepEqual(orphans, [
    { path: "kejadian/foto/old.jpg", createdAt: "2026-08-20T00:00:00.000Z" },
  ]);
});

test("fetchAllJawaban reads past a server max_rows cap smaller than the page size", async () => {
  const { fetchAllJawaban } = await import("./media-gc");
  const all = Array.from({ length: 2300 }, (_, i) => ({
    id: String(i).padStart(5, "0"),
    jawaban_json: { foto: `kejadian/foto/${i}.jpg` },
  }));
  const SERVER_MAX_ROWS = 500;
  const rows = await fetchAllJawaban(async (afterId, limit) => {
    const sisa = all.filter((r) => afterId === null || r.id > afterId);
    return { data: sisa.slice(0, Math.min(limit, SERVER_MAX_ROWS)), error: null };
  });
  assert.equal(rows.length, 2300);
});

test("fetchAllJawaban (keyset) does not skip rows when an earlier row is deleted mid-run", async () => {
  const { fetchAllJawaban } = await import("./media-gc");
  const all = Array.from({ length: 6 }, (_, i) => ({
    id: `id${i}`,
    jawaban_json: { foto: `kejadian/foto/${i}.jpg` },
  }));
  let calls = 0;
  const rows = await fetchAllJawaban(async (afterId, limit) => {
    calls += 1;
    // Setelah halaman pertama, baris id0 dihapus. Offset akan melewatkan id3.
    if (calls === 2) all.splice(0, 1);
    const sisa = all.filter((r) => afterId === null || r.id > afterId);
    return { data: sisa.slice(0, limit), error: null };
  }, 3);
  assert.deepEqual(
    rows.map((r) => (r.jawaban_json as { foto: string }).foto),
    [0, 1, 2, 3, 4, 5].map((i) => `kejadian/foto/${i}.jpg`),
  );
});

test("fetchAllJawaban throws when a page fails, so GC deletes nothing", async () => {
  const { fetchAllJawaban } = await import("./media-gc");
  let n = 0;
  await assert.rejects(
    fetchAllJawaban(async () => {
      n += 1;
      return n === 1
        ? { data: [{ id: "a", jawaban_json: null }], error: null }
        : { data: null, error: { message: "timeout" } };
    }),
    /timeout/,
  );
});
