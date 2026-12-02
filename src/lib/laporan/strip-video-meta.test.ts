import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { bersihkanMetadataVideo } from "./strip-video-meta";

function kotak(tipe: string, isi: Buffer = Buffer.alloc(0)): Buffer {
  const h = Buffer.alloc(8);
  h.writeUInt32BE(8 + isi.length, 0);
  h.write(tipe, 4, "latin1");
  return Buffer.concat([h, isi]);
}

function kotak64(tipe: string, isi: Buffer): Buffer {
  const h = Buffer.alloc(16);
  h.writeUInt32BE(1, 0);
  h.write(tipe, 4, "latin1");
  h.writeBigUInt64BE(BigInt(16 + isi.length), 8);
  return Buffer.concat([h, isi]);
}

const GPS = Buffer.from("+05.5483+095.3238/", "latin1");
const MODEL = Buffer.from("iPhone 15 Pro", "latin1");

/** Susunan khas rekaman ponsel: ftyp, mdat besar di depan, moov di akhir. */
function videoPonsel(): Buffer {
  const ftyp = kotak("ftyp", Buffer.from("qt  \0\0\0\0qt  ", "latin1"));
  const mdat = kotak("mdat", Buffer.from("DATA-VIDEO-JANGAN-BERUBAH", "latin1"));
  const trak = kotak(
    "trak",
    Buffer.concat([kotak("tkhd", Buffer.alloc(84)), kotak("udta", kotak("©xyz", GPS))]),
  );
  const meta = kotak("meta", Buffer.concat([kotak("keys", MODEL), kotak("ilst", GPS)]));
  const moov = kotak(
    "moov",
    Buffer.concat([kotak("mvhd", Buffer.alloc(100)), trak, kotak("udta", kotak("©mod", MODEL)), meta]),
  );
  const xmp = kotak("uuid", Buffer.concat([Buffer.alloc(16, 0xbe), Buffer.from("<x:xmpmeta>", "latin1")]));
  return Buffer.concat([ftyp, mdat, moov, xmp]);
}

describe("bersihkanMetadataVideo (P4-06)", () => {
  it("GPS, model perangkat, dan XMP hilang; ukuran dan mdat tetap", () => {
    const asli = videoPonsel();
    const hasil = bersihkanMetadataVideo(asli);
    assert.equal(hasil.ok, true);
    if (!hasil.ok) return;
    const keluar = Buffer.from(hasil.buffer);
    assert.equal(keluar.length, asli.length);
    assert.equal(keluar.includes(GPS), false);
    assert.equal(keluar.includes(MODEL), false);
    assert.equal(keluar.includes(Buffer.from("xmpmeta")), false);
    assert.equal(keluar.includes(Buffer.from("DATA-VIDEO-JANGAN-BERUBAH")), true);
    // udta di trak, udta + meta di moov, uuid di tingkat teratas.
    assert.equal(hasil.dikosongkan, 4);
    // Masukan tidak diubah di tempat.
    assert.equal(asli.includes(GPS), true);
  });

  it("offset mdat tidak bergeser, jadi stco/co64 tetap menunjuk sampel yang sama", () => {
    const asli = videoPonsel();
    const hasil = bersihkanMetadataVideo(asli);
    assert.ok(hasil.ok);
    const penanda = Buffer.from("DATA-VIDEO");
    assert.equal(Buffer.from(hasil.buffer).indexOf(penanda), asli.indexOf(penanda));
  });

  it("video tanpa metadata dikembalikan apa adanya", () => {
    const asli = Buffer.concat([
      kotak("ftyp", Buffer.from("isom\0\0\0\0isom", "latin1")),
      kotak("moov", kotak("mvhd", Buffer.alloc(100))),
      kotak("mdat", Buffer.alloc(32, 7)),
    ]);
    const hasil = bersihkanMetadataVideo(asli);
    assert.ok(hasil.ok);
    assert.equal(hasil.dikosongkan, 0);
    assert.deepEqual(Buffer.from(hasil.buffer), asli);
  });

  it("kotak berukuran 64-bit tetap terbaca", () => {
    const asli = Buffer.concat([
      kotak("ftyp", Buffer.from("isom\0\0\0\0isom", "latin1")),
      kotak64("mdat", Buffer.alloc(24, 1)),
      kotak("moov", kotak64("udta", GPS)),
    ]);
    const hasil = bersihkanMetadataVideo(asli);
    assert.ok(hasil.ok);
    assert.equal(Buffer.from(hasil.buffer).includes(GPS), false);
  });

  it("sampah beberapa byte setelah moov diabaikan", () => {
    const asli = Buffer.concat([videoPonsel(), Buffer.from([0, 0, 0xff, 0xff, 1, 2, 3, 4, 5])]);
    const hasil = bersihkanMetadataVideo(asli);
    assert.ok(hasil.ok);
    assert.equal(Buffer.from(hasil.buffer).includes(GPS), false);
  });

  it("ukuran kotak keluar batas sebelum moov terbaca → ditolak", () => {
    const rusak = Buffer.concat([kotak("ftyp", Buffer.alloc(8)), Buffer.from([0, 0, 0xff, 0xff]), Buffer.from("moov")]);
    assert.equal(bersihkanMetadataVideo(rusak).ok, false);
  });

  it("tanpa moov → ditolak", () => {
    const tanpaMoov = Buffer.concat([kotak("ftyp", Buffer.alloc(8)), kotak("mdat", Buffer.alloc(8))]);
    assert.equal(bersihkanMetadataVideo(tanpaMoov).ok, false);
  });
});
