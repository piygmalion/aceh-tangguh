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
  const all = Array.from({ length: 2300 }, (_, i) => ({ jawaban_json: { foto: `kejadian/foto/${i}.jpg` } }));
  const SERVER_MAX_ROWS = 500;
  const calls: Array<[number, number]> = [];
  const rows = await fetchAllJawaban(async (from, to) => {
    calls.push([from, to]);
    return { data: all.slice(from, Math.min(to + 1, from + SERVER_MAX_ROWS)), error: null };
  });
  assert.equal(rows.length, 2300);
  assert.deepEqual(calls.at(-1)?.[0], 2300);
});

test("fetchAllJawaban throws when a page fails, so GC deletes nothing", async () => {
  const { fetchAllJawaban } = await import("./media-gc");
  let n = 0;
  await assert.rejects(
    fetchAllJawaban(async () => {
      n += 1;
      return n === 1
        ? { data: [{ jawaban_json: null }], error: null }
        : { data: null, error: { message: "timeout" } };
    }),
    /timeout/,
  );
});
