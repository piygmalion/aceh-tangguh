/**
 * Ringkasan awam katalog sumber data untuk halaman publik Sumber data
 * (audit desain 2026-12-18 #3). Kolom teknis di `data-sources.ts` tetap
 * menjadi catatan pengembang; ringkasannya ada di
 * `docs/pengembangan/sumber-data-teknis.md`.
 *
 * Setiap kalimat diturunkan dari kolom teknis entri yang sama. Jangan
 * menambah angka, tanggal, atau lembaga yang tidak ada di sana.
 */

/** Pasangan teks [Bahasa Indonesia, English]. */
export type Dwibahasa = readonly [id: string, en: string];

export type RingkasSumber = {
  /** Apa isinya. */
  apa: Dwibahasa;
  /** Dari siapa (pemilik atau penerbit data). */
  dari: Dwibahasa;
  /** Kapan diperbarui atau versi yang dipakai. */
  diperbarui: Dwibahasa;
  /** Dipakai di bagian situs mana. */
  dipakai: Dwibahasa;
};

const LANGSUNG: Dwibahasa = ["Langsung dari sumber setiap kali dibuka", "Live from the source whenever it is opened"];
const TIDAK_DIPAKAI: Dwibahasa = ["Tidak dipakai lagi", "No longer used"];

export const RINGKAS_SUMBER: Record<string, RingkasSumber> = {
  "dibi-aceh": {
    apa: [
      "Dampak kejadian bencana di Provinsi Aceh: jumlah kejadian, korban, pengungsi, dan rumah rusak atau terendam.",
      "Impact of disaster events in Aceh province: number of events, casualties, displaced people, and damaged or flooded houses.",
    ],
    dari: ["Data Informasi Bencana Indonesia (DIBI), Badan Nasional Penanggulangan Bencana (BNPB)", "Indonesian Disaster Information Data (DIBI), National Disaster Management Agency (BNPB)"],
    diperbarui: [
      "Diambil langsung dari DIBI; bila DIBI tidak menjawab, dipakai salinan 24 Agustus 2026 (data 2008–2026).",
      "Fetched live from DIBI; when DIBI does not respond, a copy from 24 August 2026 (data 2008–2026) is used.",
    ],
    dipakai: [
      "Angka ringkas dan grafik bencana Aceh di beranda, per jenis bencana, kabupaten/kota, dan tahun.",
      "Aceh disaster figures and charts on the homepage, by hazard type, regency/city, and year.",
    ],
  },
  "kejadian-bencana": {
    apa: ["Daftar 427 kejadian bencana di Aceh beserta lokasinya.", "A list of 427 disaster events in Aceh with their locations."],
    dari: ["Dihimpun dari BPBA, BNPB, BMKG, dan Badan Geologi", "Compiled from BPBA, BNPB, BMKG, and the Geological Agency"],
    diperbarui: ["Kejadian 2021–2026, salinan 23 Agustus 2026", "Events 2021–2026, copy from 23 August 2026"],
    dipakai: [
      "Lapisan Kejadian bencana di peta. Titik yang koordinatnya diragukan diberi tanda perkiraan; angka desimal tidak ditebak.",
      "The Disaster events layer on the map. Points with doubtful coordinates are marked approximate; decimals are never guessed.",
    ],
  },
  "sik-aceh": {
    apa: ["Data kejadian bencana dari basis data induk BPBA, untuk melengkapi daftar kejadian.", "Disaster event records from BPBA's master database, used to enrich the event list."],
    dari: ["Badan Penanggulangan Bencana Aceh (BPBA)", "Aceh Disaster Management Agency (BPBA)"],
    diperbarui: ["Dimasukkan oleh petugas bila ada pembaruan", "Imported by staff when updated"],
    dipakai: [
      "Melengkapi peta kejadian dan Tabel kejadian. Berkas mentahnya tidak dipublikasikan dan lokasi GPS tidak dikarang.",
      "Enriches the event map and Events table. The raw file is not published and GPS locations are never made up.",
    ],
  },
  fasyankes: {
    apa: ["255 fasilitas kesehatan terdampak di 15 kabupaten/kota.", "255 affected health facilities across 15 regencies/cities."],
    dari: ["Inventarisasi fasilitas kesehatan Aceh dari para penyedia data", "Aceh health facility inventory from data providers"],
    diperbarui: ["23 Agustus 2026 (198 titik GPS, 57 titik perkiraan)", "23 August 2026 (198 GPS points, 57 approximate)"],
    dipakai: [
      "Lapisan Fasilitas kesehatan di peta. Tanpa GPS, titik diletakkan di tengah kabupaten dan diberi tanda perkiraan.",
      "The Health facilities layer on the map. Without GPS, the point sits at the regency centre and is marked approximate.",
    ],
  },
  "inarisk-fasyankes": {
    apa: ["Lokasi puskesmas dan rumah sakit di Aceh.", "Locations of community health centres and hospitals in Aceh."],
    dari: ["InaRISK, BNPB", "InaRISK, BNPB"],
    diperbarui: ["9 Agustus 2026 (310 titik baru)", "9 August 2026 (310 new points)"],
    dipakai: [
      "Melengkapi lapisan Fasilitas kesehatan hingga 23 kabupaten/kota. Data ini tidak memuat status operasional atau tingkat kerusakan.",
      "Completes the Health facilities layer to all 23 regencies/cities. It does not include operating status or damage level.",
    ],
  },
  "fasilitas-pendidikan": {
    apa: ["3.072 sekolah terdampak.", "3,072 affected schools."],
    dari: ["Dinas Pendidikan Aceh dan penyedia data lain", "Aceh Education Office and other data providers"],
    diperbarui: ["23 Agustus 2026 (2.470 titik GPS, 602 titik perkiraan)", "23 August 2026 (2,470 GPS points, 602 approximate)"],
    dipakai: [
      "Lapisan Fasilitas pendidikan di peta. Tanpa GPS, titik diletakkan di tengah kabupaten dan diberi tanda perkiraan.",
      "The Education facilities layer on the map. Without GPS, the point sits at the regency centre and is marked approximate.",
    ],
  },
  "kantor-polisi": {
    apa: ["254 kantor polisi terdampak di 23 kabupaten/kota.", "254 affected police offices across 23 regencies/cities."],
    dari: ["Inventarisasi kantor polisi Aceh dari para penyedia data", "Aceh police office inventory from data providers"],
    diperbarui: ["23 Agustus 2026", "23 August 2026"],
    dipakai: [
      "Lapisan Kantor polisi di peta. Banyak koordinat sumber hanya berupa derajat bulat, jadi titiknya diberi tanda perkiraan.",
      "The Police offices layer on the map. Many source coordinates are whole degrees only, so those points are marked approximate.",
    ],
  },
  "fasilitas-pemerintahan": {
    apa: ["273 fasilitas pemerintahan terdampak.", "273 affected government facilities."],
    dari: ["Inventarisasi fasilitas pemerintahan Aceh dari para penyedia data", "Aceh government facility inventory from data providers"],
    diperbarui: ["23 Agustus 2026", "23 August 2026"],
    dipakai: [
      "Lapisan Fasilitas pemerintahan di peta. Baru mencakup 7 kabupaten: Aceh Jaya, Aceh Tengah, Bener Meriah, Bireuen, Gayo Lues, Pidie, Pidie Jaya. Kabupaten lain belum ada datanya.",
      "The Government facilities layer on the map. It covers only 7 regencies so far: Aceh Jaya, Aceh Tengah, Bener Meriah, Bireuen, Gayo Lues, Pidie, Pidie Jaya. Other regencies have no data yet.",
    ],
  },
  "fasilitas-keagamaan": {
    apa: ["313 tempat ibadah terdampak.", "313 affected places of worship."],
    dari: ["Inventarisasi tempat ibadah terdampak dari para penyedia data", "Inventory of affected places of worship from data providers"],
    diperbarui: ["23 Agustus 2026", "23 August 2026"],
    dipakai: [
      "Lapisan Fasilitas keagamaan di peta. Baru mencakup 7 kabupaten: Aceh Tengah, Aceh Tenggara, Bener Meriah, Bireuen, Gayo Lues, Pidie, Pidie Jaya. Kabupaten lain belum ada datanya.",
      "The Religious facilities layer on the map. It covers only 7 regencies so far: Aceh Tengah, Aceh Tenggara, Bener Meriah, Bireuen, Gayo Lues, Pidie, Pidie Jaya. Other regencies have no data yet.",
    ],
  },
  "infra-jalan-jembatan": {
    apa: ["Lokasi jembatan terdampak.", "Locations of affected bridges."],
    dari: ["Para penyedia data operasional", "Operational data providers"],
    diperbarui: ["6 September 2026", "6 September 2026"],
    dipakai: [
      "Lapisan Jembatan di peta (kelompok Infrastruktur). Lapisan ini kosong sampai datanya tersedia; titik tidak dikarang.",
      "The Bridges layer on the map (Infrastructure group). It stays empty until data is available; points are never made up.",
    ],
  },
  "laporan-kejadian": {
    apa: ["Laporan kejadian bencana yang dikirim warga lewat formulir Lapor.", "Disaster incident reports sent by residents through the Report form."],
    dari: ["Warga, diperiksa petugas Pusdalops BPBA; identitas pelapor tidak ditampilkan", "Residents, checked by BPBA Pusdalops staff; reporter identity is not shown"],
    diperbarui: LANGSUNG,
    dipakai: [
      "Lapisan Partisipasi di peta. Laporan baru tampil setelah disetujui petugas.",
      "The Participation layer on the map. A report appears only after staff approve it.",
    ],
  },
  "laporan-penanganan": {
    apa: ["Laporan penanganan bencana yang dikirim warga lewat formulir Lapor.", "Disaster response reports sent by residents through the Report form."],
    dari: ["Warga, diperiksa petugas Pusdalops BPBA; identitas pelapor tidak ditampilkan", "Residents, checked by BPBA Pusdalops staff; reporter identity is not shown"],
    diperbarui: LANGSUNG,
    dipakai: [
      "Lapisan Partisipasi di peta. Laporan baru tampil setelah disetujui petugas.",
      "The Participation layer on the map. A report appears only after staff approve it.",
    ],
  },
  "compiled-r3p": {
    apa: [
      "Rencana induk rehabilitasi dan rekonstruksi pascabencana kewenangan Aceh 2026–2028, termasuk sebaran rumah rusak.",
      "Aceh's 2026–2028 master plan for post-disaster rehabilitation and reconstruction, including the spread of damaged houses.",
    ],
    dari: ["Keputusan Gubernur Aceh Nomor 300.2/666/2026", "Aceh Governor Decree No. 300.2/666/2026"],
    diperbarui: ["Dokumen 2026, berlaku 2026–2028", "2026 document, covering 2026–2028"],
    dipakai: [
      "Lapisan sebaran kerusakan di peta (kabupaten, kecamatan, desa). Ringkasan angkanya hanya di konsol staf.",
      "The damage distribution layer on the map (regency, district, village). Its summary figures are in the staff console only.",
    ],
  },
  "irbi-2025": {
    apa: ["Kelas risiko bencana tiap kabupaten/kota di Aceh.", "Disaster risk class of each regency/city in Aceh."],
    dari: ["Indeks Risiko Bencana Indonesia (IRBI) 2025, BNPB", "Indonesia Disaster Risk Index (IRBI) 2025, BNPB"],
    diperbarui: ["Edisi 2025, terbit Januari 2026", "2025 edition, published January 2026"],
    dipakai: ["Peta kelas risiko per kabupaten dan tab analisis IRBI 2025.", "The regency risk-class map and the IRBI 2025 analysis tab."],
  },
  "krb-aceh": {
    apa: [
      "Katalog kawasan rawan bencana Aceh: 23 kabupaten/kota × 11 jenis ancaman, kawasan bernama (gunung api, sesar, pesisir), dan dokumen sumbernya.",
      "Catalogue of Aceh disaster-prone areas: 23 regencies/cities × 11 hazard types, named areas (volcanoes, faults, coast), and their source documents.",
    ],
    dari: ["BNPB, BPBA, PVMBG/Badan Geologi, dan Pemerintah Aceh", "BNPB, BPBA, PVMBG/Geological Agency, and the Aceh Government"],
    diperbarui: ["Dihimpun 31 Agustus 2026", "Compiled 31 August 2026"],
    dipakai: [
      "Data kawasan rawan bencana. Batas wilayah resminya tetap di InaRISK dan PVMBG; katalog ini tidak menggantikannya.",
      "Disaster-prone area data. The official boundaries stay with InaRISK and PVMBG; this catalogue does not replace them.",
    ],
  },
  "analisis-anggaran-2026": {
    apa: ["Rincian anggaran penanganan bencana dalam APBA 2026.", "Breakdown of the disaster handling budget in the 2026 Aceh budget (APBA)."],
    dari: ["Peraturan Gubernur Penjabaran APBA Nomor 4 Tahun 2026", "Governor Regulation on the APBA breakdown No. 4 of 2026"],
    diperbarui: ["2026", "2026"],
    dipakai: ["Hanya di konsol staf, tidak tampil di halaman publik.", "Staff console only, not shown on public pages."],
  },
  "kegiatan-penanganan-2026": {
    apa: ["Daftar kegiatan penanganan bencana dalam APBA 2026.", "List of disaster handling activities in the 2026 Aceh budget (APBA)."],
    dari: ["Peraturan Gubernur Penjabaran APBA Nomor 4 Tahun 2026", "Governor Regulation on the APBA breakdown No. 4 of 2026"],
    diperbarui: ["2026", "2026"],
    dipakai: ["Hanya di konsol staf, tidak tampil di halaman publik.", "Staff console only, not shown on public pages."],
  },
  "publikasi-btt": {
    apa: ["Artikel analisis Belanja Tidak Terduga (BTT) Pemerintah Aceh.", "Analytical articles on the Aceh Government's unexpected expenditure (BTT)."],
    dari: ["Tanggapi Aceh, Pemerintah Aceh", "Tanggapi Aceh, Aceh Government"],
    diperbarui: ["2026 (9 publikasi)", "2026 (9 publications)"],
    dipakai: ["Bagian Analisis di halaman Publikasi, dengan pencarian dan saring tag.", "The Analysis section of the Publications page, with search and tag filters."],
  },
  "publikasi-kegiatan": {
    apa: ["Berita kegiatan BPBA.", "BPBA activity news."],
    dari: ["Badan Penanggulangan Bencana Aceh (BPBA)", "Aceh Disaster Management Agency (BPBA)"],
    diperbarui: ["2025–2026", "2025–2026"],
    dipakai: ["Tayangan 15 kegiatan terbaru di halaman Publikasi.", "The slideshow of the 15 latest activities on the Publications page."],
  },
  "titik-pengungsian": {
    apa: ["Titik pengungsian per 25 Februari 2025.", "Shelter points as of 25 February 2025."],
    dari: ["Aceh Tanggapi dan para penyedia data", "Aceh Tanggapi and data providers"],
    diperbarui: ["Dihapus dari peta sejak 23 Agustus 2026", "Removed from the map since 23 August 2026"],
    dipakai: ["Tidak lagi tampil di peta. Dicatat di sini agar tautan lama tetap bisa dibuka.", "No longer shown on the map. Listed here so old links still open."],
  },
  "posko-orang-hilang": {
    apa: ["Posko dan data orang hilang versi awal.", "Early version of posts and missing-person data."],
    dari: ["Data contoh operasional lama", "Old operational sample data"],
    diperbarui: ["Dihapus dari peta sejak 23 Agustus 2026", "Removed from the map since 23 August 2026"],
    dipakai: ["Tidak lagi tampil di peta. Dicatat di sini agar tautan lama tetap bisa dibuka.", "No longer shown on the map. Listed here so old links still open."],
  },
  "gadm-kab": {
    apa: ["Batas 23 kabupaten/kota Aceh.", "Boundaries of Aceh's 23 regencies/cities."],
    dari: ["GADM versi 4.1", "GADM version 4.1"],
    diperbarui: ["GADM 4.1", "GADM 4.1"],
    dipakai: ["Batas wilayah dan warna sebaran kerusakan per kabupaten di peta.", "Area boundaries and the regency damage colours on the map."],
  },
  "village-borders": {
    apa: ["Batas 6.508 desa/gampong resmi di Aceh.", "Boundaries of 6,508 official villages (gampong) in Aceh."],
    dari: ["Geoportal Aceh (batas administrasi desa)", "Aceh Geoportal (village administrative boundaries)"],
    diperbarui: ["Peta Agustus 2026; profil desa 23 Agustus 2026", "Map from August 2026; village profiles from 23 August 2026"],
    dipakai: ["Warna sebaran kerusakan per desa di peta.", "Village damage colours on the map."],
  },
  "basemap-carto": {
    apa: ["Peta dasar CARTO.", "CARTO basemap."],
    dari: ["CARTO", "CARTO"],
    diperbarui: TIDAK_DIPAKAI,
    dipakai: [
      "Tidak dipakai karena syaratnya meminta kunci khusus. Peta dasar situs ini milik sendiri.",
      "Not used because its terms require a special key. This site uses its own basemap.",
    ],
  },
  "basemap-openfreemap": {
    apa: ["Peta dasar OpenFreeMap.", "OpenFreeMap basemap."],
    dari: ["OpenFreeMap, data © kontributor OpenStreetMap", "OpenFreeMap, data © OpenStreetMap contributors"],
    diperbarui: TIDAK_DIPAKAI,
    dipakai: ["Tidak dipakai; digantikan peta dasar Aceh milik sendiri.", "Not used; replaced by our own Aceh basemap."],
  },
  "basemap-brand-presets": {
    apa: ["Peta dasar Aceh milik sendiri dalam gaya terang, gelap, dan abu-abu.", "Our own Aceh basemap in light, dark, and grey styles."],
    dari: ["Data © kontributor OpenStreetMap, disusun SIK Aceh", "Data © OpenStreetMap contributors, styled by SIK Aceh"],
    diperbarui: ["Diperbarui saat peta dasar disusun ulang", "Updated whenever the basemap is rebuilt"],
    dipakai: [
      "Peta dasar bawaan di halaman Peta. Bila gagal dimuat, latar tetap polos dan muncul pemberitahuan singkat.",
      "The default basemap on the Map page. If it fails to load, the background stays plain and a short notice appears.",
    ],
  },
  "basemap-esri": {
    apa: ["Citra satelit resolusi tinggi.", "High-resolution satellite imagery."],
    dari: ["Esri World Imagery", "Esri World Imagery"],
    diperbarui: LANGSUNG,
    dipakai: ["Pilihan peta dasar satelit di halaman Peta.", "The satellite basemap option on the Map page."],
  },
  "basemap-sentinel": {
    apa: ["Citra satelit Sentinel-2 bebas awan.", "Cloud-free Sentinel-2 satellite imagery."],
    dari: ["Copernicus (Uni Eropa) melalui EOX", "Copernicus (European Union) via EOX"],
    diperbarui: ["Gabungan tahunan 2024", "2024 annual mosaic"],
    dipakai: [
      "Pilihan peta dasar Sentinel-2. Ini latar tahunan, bukan citra hari ini, karena langit Aceh hampir selalu berawan.",
      "The Sentinel-2 basemap option. It is a yearly background, not today's image, because Aceh is almost always cloudy.",
    ],
  },
  "weather-forecast": {
    apa: ["Prakiraan cuaca untuk 23 kabupaten/kota di Aceh.", "Weather forecast for Aceh's 23 regencies/cities."],
    dari: ["BMKG dan Open-Meteo", "BMKG and Open-Meteo"],
    diperbarui: LANGSUNG,
    dipakai: [
      "Halaman Cuaca, strip cuaca beranda, dan kartu Peringatan Dini cuaca (hanya hujan lebat, badai petir, atau angin kencang). Tidak untuk perairan laut.",
      "The Weather page, the homepage weather strip, and the weather early-warning card (heavy rain, thunderstorms, or strong wind only). Not for sea waters.",
    ],
  },
  "bmkg-maritim": {
    apa: ["Prakiraan cuaca perairan dan pelabuhan Aceh serta peringatan gelombang tinggi.", "Forecasts for Aceh waters and ports, plus high-wave warnings."],
    dari: ["BMKG", "BMKG"],
    diperbarui: ["Diperbarui tiap 3 jam; dianggap lama setelah 6 jam", "Refreshed every 3 hours; considered stale after 6 hours"],
    dipakai: [
      "Lapisan perairan dan pelabuhan di peta, serta kartu Peringatan Dini gelombang tinggi. Tinggi gelombang dan angin tidak dikarang bila data BMKG terlambat.",
      "The waters and ports layers on the map, and the high-wave early-warning card. Wave height and wind are never made up when BMKG data is late.",
    ],
  },
  "ruangkita-static-poi": {
    apa: ["Daftar pelabuhan dan sensor gempa yang ditemukan lewat situs Ruang Kita.", "Ports and earthquake sensors found through the Ruang Kita website."],
    dari: ["Data asli BMKG; Ruang Kita hanya jalur penemuan", "Original BMKG data; Ruang Kita was only the discovery route"],
    diperbarui: ["Salinan 3 September 2026", "Copy from 3 September 2026"],
    dipakai: [
      "Penanda pelabuhan dan sensor gempa di peta. Peta tidak memanggil situs Ruang Kita.",
      "Port and earthquake-sensor markers on the map. The map does not call the Ruang Kita website.",
    ],
  },
  "inarisk-faults": {
    apa: ["Garis patahan Sumatera dan zona megathrust di sekitar Aceh.", "The Sumatran fault line and the megathrust zone around Aceh."],
    dari: ["InaRISK, BNPB", "InaRISK, BNPB"],
    diperbarui: ["Salinan 3 September 2026", "Copy from 3 September 2026"],
    dipakai: ["Lapisan patahan dan megathrust di peta.", "The fault and megathrust layers on the map."],
  },
  "inarisk-bahaya-raster": {
    apa: ["Area bahaya kelas sedang dan tinggi di Aceh.", "Medium and high hazard areas in Aceh."],
    dari: ["InaRISK, BNPB", "InaRISK, BNPB"],
    diperbarui: ["Salinan berkala dari InaRISK", "Periodic copy from InaRISK"],
    dipakai: [
      "Lapisan bahaya di peta. Batas kawasan rawan bencana gunung api yang resmi tidak disimpan di sini.",
      "The hazard layers on the map. Official volcano hazard-zone boundaries are not stored here.",
    ],
  },
  "inarisk-paparan": {
    apa: [
      "Perkiraan paparan risiko per kabupaten/kota: jiwa terpapar, luas risiko, dan potensi kerugian per jenis bencana.",
      "Estimated risk exposure by regency/city: people exposed, area at risk, and potential losses per hazard type.",
    ],
    dari: ["InaRISK, BNPB", "InaRISK, BNPB"],
    diperbarui: ["9 Agustus 2026 (23 kabupaten/kota × 11 jenis bencana)", "9 August 2026 (23 regencies/cities × 11 hazard types)"],
    dipakai: [
      "Halaman Analisis data. Ini angka perkiraan model, bukan korban atau dampak kejadian nyata. Kerugian dalam juta rupiah.",
      "The Data analysis page. These are model estimates, not real casualties or event impacts. Losses are in million rupiah.",
    ],
  },
  "geoportal-wilayah-sungai": {
    apa: ["Batas 8 wilayah sungai di Aceh.", "Boundaries of 8 river basin territories in Aceh."],
    dari: ["Geoportal Aceh", "Aceh Geoportal"],
    diperbarui: ["3 September 2026", "3 September 2026"],
    dipakai: ["Lapisan Hidrologi di peta. Untuk konteks, bukan zona bahaya banjir.", "The Hydrology layer on the map. For context, not a flood hazard zone."],
  },
  "inatews-sensors": {
    apa: ["Lokasi sensor gempa BMKG di Aceh.", "Locations of BMKG earthquake sensors in Aceh."],
    dari: ["BMKG InaTEWS", "BMKG InaTEWS"],
    diperbarui: ["Salinan 3 September 2026", "Copy from 3 September 2026"],
    dipakai: ["Penanda sensor gempa di peta.", "Earthquake sensor markers on the map."],
  },
  "magma-gempa": {
    apa: ["Gempa terbaru di sekitar Aceh dan status gunung api Peut Sague, Seulawah Agam, dan Bur Ni Telong.", "Latest earthquakes around Aceh and the status of Peut Sague, Seulawah Agam, and Bur Ni Telong volcanoes."],
    dari: ["MAGMA Indonesia, PVMBG/Badan Geologi Kementerian ESDM", "MAGMA Indonesia, PVMBG/Geological Agency, Ministry of Energy and Mineral Resources"],
    diperbarui: ["Langsung dari MAGMA, sekitar tiap 10 menit", "Live from MAGMA, about every 10 minutes"],
    dipakai: [
      "Kartu Peringatan Dini gempa dan lapisan gempa serta gunung api di peta. Bila MAGMA tidak terjangkau, kartu kosong dan diberi label tertunda.",
      "The earthquake early-warning card and the earthquake and volcano layers on the map. When MAGMA is unreachable, the card is empty and labelled delayed.",
    ],
  },
  "sipongi-hotspot": {
    apa: ["Titik panas (hotspot) kebakaran hutan dan lahan di Aceh dengan tingkat kepercayaan sedang dan tinggi.", "Forest and land fire hotspots in Aceh with medium and high confidence."],
    dari: ["SiPongi, Kementerian Kehutanan", "SiPongi, Ministry of Forestry"],
    diperbarui: ["Langsung dari SiPongi, sekitar tiap 10 menit; bila gagal, dipakai salinan terakhir", "Live from SiPongi, about every 10 minutes; if it fails, the last copy is used"],
    dipakai: [
      "Kartu Peringatan Dini titik panas dan lapisan titik panas di peta. Titik panas tidak pernah dikarang.",
      "The hotspot early-warning card and the hotspot layer on the map. Hotspots are never made up.",
    ],
  },
  "nasa-gibs": {
    apa: ["Citra satelit harian NASA (warna asli dan anomali panas malam).", "Daily NASA satellite imagery (true colour and night thermal anomalies)."],
    dari: ["NASA GIBS; bukan peringatan resmi BPBA", "NASA GIBS; not an official BPBA warning"],
    diperbarui: ["Harian (bawaan: kemarin)", "Daily (default: yesterday)"],
    dipakai: [
      "Konteks visual di peta saja. Tidak menggantikan SiPongi, BMKG, atau MAGMA. Citra berawan tidak berarti tidak ada kebakaran.",
      "Visual context on the map only. It does not replace SiPongi, BMKG, or MAGMA. Cloudy imagery does not mean there is no fire.",
    ],
  },
  "nasa-firms": {
    apa: ["Titik panas harian dari satelit NASA.", "Daily hotspots from NASA satellites."],
    dari: ["NASA FIRMS; bukan data resmi, perlu dicocokkan dengan SiPongi", "NASA FIRMS; unofficial, to be checked against SiPongi"],
    diperbarui: ["Langsung, disimpan sekitar 10 menit", "Live, kept for about 10 minutes"],
    dipakai: [
      "Pembanding visual titik panas SiPongi di peta. Tidak dipakai untuk kartu Peringatan Dini.",
      "A visual cross-check for SiPongi hotspots on the map. Not used for early-warning cards.",
    ],
  },
  "tatonas-monitoring": {
    apa: ["Bacaan pos hidrologi di Aceh, umumnya proyek BWS Aceh.", "Readings from hydrology stations in Aceh, mostly BWS Aceh projects."],
    dari: ["Dasbor publik Tatonas; bukan layanan resmi pemerintah", "Tatonas public dashboard; not an official government service"],
    diperbarui: ["Langsung, sekitar tiap 10 menit; bacaan lebih dari 15 menit diberi label tertunda", "Live, about every 10 minutes; readings older than 15 minutes are labelled delayed"],
    dipakai: [
      "Kartu Peringatan Dini pos air dan lapisan pos hidrologi di peta. Data lama tidak pernah ditampilkan sebagai \u201cAman\u201d.",
      "The water-station early-warning card and the hydrology station layer on the map. Old data is never shown as \u201cSafe\u201d.",
    ],
  },
  "unsplash-media": {
    apa: ["Foto dan video pendukung tampilan.", "Supporting photos and videos."],
    dari: ["Unsplash dan penyedia video gratis lain", "Unsplash and other free stock video providers"],
    diperbarui: ["Disertakan bersama berkas situs", "Bundled with the site files"],
    dipakai: ["Gambar di beranda dan bagian keterbukaan.", "Images on the homepage and transparency section."],
  },
};

/** Kelompok daftar isi berjangkar di halaman Sumber data. */
export const KELOMPOK_SUMBER: ReadonlyArray<{ kunci: string; label: Dwibahasa; ids: readonly string[] }> = [
  {
    kunci: "kejadian",
    label: ["Kejadian dan dampak bencana", "Disaster events and impact"],
    ids: ["dibi-aceh", "kejadian-bencana", "sik-aceh", "compiled-r3p"],
  },
  {
    kunci: "fasilitas",
    label: ["Fasilitas terdampak", "Affected facilities"],
    ids: ["fasyankes", "inarisk-fasyankes", "fasilitas-pendidikan", "kantor-polisi", "fasilitas-pemerintahan", "fasilitas-keagamaan", "infra-jalan-jembatan"],
  },
  {
    kunci: "partisipasi",
    label: ["Laporan warga", "Resident reports"],
    ids: ["laporan-kejadian", "laporan-penanganan"],
  },
  {
    kunci: "risiko",
    label: ["Risiko dan bahaya", "Risk and hazards"],
    ids: ["irbi-2025", "krb-aceh", "inarisk-faults", "inarisk-bahaya-raster", "inarisk-paparan", "geoportal-wilayah-sungai"],
  },
  {
    kunci: "peringatan",
    label: ["Cuaca dan peringatan dini", "Weather and early warning"],
    ids: ["weather-forecast", "bmkg-maritim", "magma-gempa", "sipongi-hotspot", "tatonas-monitoring", "inatews-sensors", "ruangkita-static-poi", "nasa-gibs", "nasa-firms"],
  },
  {
    kunci: "peta-dasar",
    label: ["Peta dasar dan batas wilayah", "Basemaps and boundaries"],
    ids: ["basemap-brand-presets", "basemap-esri", "basemap-sentinel", "gadm-kab", "village-borders"],
  },
  {
    kunci: "publikasi",
    label: ["Publikasi, anggaran, dan media", "Publications, budget, and media"],
    ids: ["publikasi-kegiatan", "publikasi-btt", "analisis-anggaran-2026", "kegiatan-penanganan-2026", "unsplash-media"],
  },
  {
    kunci: "arsip",
    label: ["Tidak dipakai lagi", "No longer used"],
    ids: ["titik-pengungsian", "posko-orang-hilang", "basemap-carto", "basemap-openfreemap"],
  },
];

/** Teks untuk locale aktif; `en` hanya untuk locale en. */
export function teks(pasangan: Dwibahasa, locale: string): string {
  return locale === "en" ? pasangan[1] : pasangan[0];
}

/** Nama host untuk label tautan sumber, agar alamat panjang tidak memenuhi kartu. */
export function labelTautan(href: string): string {
  if (href.startsWith("/")) return "PDF";
  try {
    return new URL(href).hostname.replace(/^www\./, "");
  } catch {
    return href;
  }
}
