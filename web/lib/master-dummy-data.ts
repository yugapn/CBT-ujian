export interface DummyAkunSummary {
  id: string;
  email: string;
  aktif: boolean;
  wajib_ganti_password: boolean;
  perangkat_id: string | null;
}

export interface DummyKelasRow {
  id: string;
  nama: string;
}

export interface DummyMapelRow {
  id: string;
  nama: string;
  singkatan: string | null;
}

export interface DummyRuanganRow {
  id: string;
  kode: string;
  nama: string;
}

export interface DummyGuruRow {
  id: string;
  nama: string;
  nip: string | null;
  akun_id: string | null;
  guru_mapel: Array<{ mapel_id: string }> | null;
}

export interface DummySiswaRow {
  id: string;
  nama: string;
  nis: string;
  kelas_id: string | null;
  akun_id: string | null;
}

export function buildMasterDummyDataset(): {
  kelas: DummyKelasRow[];
  mapel: DummyMapelRow[];
  ruangan: DummyRuanganRow[];
  guru: DummyGuruRow[];
  siswa: DummySiswaRow[];
  akunMap: Record<string, DummyAkunSummary>;
} {
  const kelas: DummyKelasRow[] = [
    { id: "dm-kls-01", nama: "X RPL 1" },
    { id: "dm-kls-02", nama: "X RPL 2" },
    { id: "dm-kls-03", nama: "X TKJ 1" },
    { id: "dm-kls-04", nama: "X KA 1" },
    { id: "dm-kls-05", nama: "XI RPL 1" },
    { id: "dm-kls-06", nama: "XI RPL 2" },
    { id: "dm-kls-07", nama: "XI TKJ 1" },
    { id: "dm-kls-08", nama: "XI KA 1" },
    { id: "dm-kls-09", nama: "XII RPL 1" },
    { id: "dm-kls-10", nama: "XII RPL 2" },
    { id: "dm-kls-11", nama: "XII TKJ 1" },
    { id: "dm-kls-12", nama: "XIII KA 1" },
  ];

  const mapel: DummyMapelRow[] = [
    { id: "dm-mpl-01", nama: "Matematika", singkatan: "MTK" },
    { id: "dm-mpl-02", nama: "Bahasa Indonesia", singkatan: "BIN" },
    { id: "dm-mpl-03", nama: "Bahasa Inggris", singkatan: "BING" },
    { id: "dm-mpl-04", nama: "Pendidikan Agama dan Budi Pekerti", singkatan: "PABP" },
    { id: "dm-mpl-05", nama: "Pendidikan Pancasila", singkatan: "PPKN" },
    { id: "dm-mpl-06", nama: "Sejarah", singkatan: "SEJ" },
    { id: "dm-mpl-07", nama: "Informatika", singkatan: "INF" },
    { id: "dm-mpl-08", nama: "Pendidikan Jasmani, Olahraga & Kesehatan", singkatan: "PJOK" },
    { id: "dm-mpl-09", nama: "Seni Budaya", singkatan: "SENI" },
    { id: "dm-mpl-10", nama: "Kimia Analisis", singkatan: "KA" },
    { id: "dm-mpl-11", nama: "Fisika Terapan", singkatan: "FIS" },
    { id: "dm-mpl-12", nama: "Dasar Program Keahlian RPL", singkatan: "DPK-RPL" },
    { id: "dm-mpl-13", nama: "Dasar Program Keahlian TKJ", singkatan: "DPK-TKJ" },
    { id: "dm-mpl-14", nama: "Konsentrasi Keahlian RPL", singkatan: "KK-RPL" },
    { id: "dm-mpl-15", nama: "Konsentrasi Keahlian TKJ", singkatan: "KK-TKJ" },
    { id: "dm-mpl-16", nama: "Projek Kreatif dan Kewirausahaan", singkatan: "PKK" },
    { id: "dm-mpl-17", nama: "Bahasa Sunda", singkatan: "BSUN" },
    { id: "dm-mpl-18", nama: "Muatan Lokal Industri", singkatan: "MULOK" },
  ];

  const ruangan: DummyRuanganRow[] = [
    { id: "dm-rng-01", kode: "R-01", nama: "Lab Komputer 1" },
    { id: "dm-rng-02", kode: "R-02", nama: "Lab Komputer 2" },
    { id: "dm-rng-03", kode: "R-03", nama: "Lab Komputer 3" },
    { id: "dm-rng-04", kode: "R-04", nama: "Lab Jaringan TKJ" },
    { id: "dm-rng-05", kode: "R-05", nama: "Lab Kimia Analisis" },
    { id: "dm-rng-06", kode: "R-06", nama: "Ruang Teori 1" },
    { id: "dm-rng-07", kode: "R-07", nama: "Ruang Teori 2" },
    { id: "dm-rng-08", kode: "R-08", nama: "Ruang Multimedia" },
  ];

  const akunMap: Record<string, DummyAkunSummary> = {};
  const addAkun = (
    id: string,
    email: string,
    aktif = true,
    wajib_ganti_password = false,
    perangkat_id: string | null = null
  ) => {
    akunMap[id] = { id, email, aktif, wajib_ganti_password, perangkat_id };
    return id;
  };

  const guru: DummyGuruRow[] = [
    {
      id: "dm-gru-01",
      nama: "Drs. H. Ahmad Suryadi, M.Pd.",
      nip: "196812311995121001",
      akun_id: addAkun("dm-ak-g01", "ahmad.suryadi12@guru.smk.id", true, false, "android-samsung-a54"),
      guru_mapel: [{ mapel_id: "dm-mpl-01" }, { mapel_id: "dm-mpl-11" }],
    },
    {
      id: "dm-gru-02",
      nama: "Nirmala Kaeri, S.Pd.",
      nip: "198904152014022003",
      akun_id: addAkun("dm-ak-g02", "nirmala.kaeri27@guru.smk.id", true, false, null),
      guru_mapel: [{ mapel_id: "dm-mpl-10" }],
    },
    {
      id: "dm-gru-03",
      nama: "Budi Santoso, S.Kom.",
      nip: "198506212011011008",
      akun_id: addAkun("dm-ak-g03", "budi.santoso41@guru.smk.id", true, false, "android-redmi-note12"),
      guru_mapel: [{ mapel_id: "dm-mpl-12" }, { mapel_id: "dm-mpl-14" }],
    },
    {
      id: "dm-gru-04",
      nama: "Siti Aminah, S.Kom.",
      nip: "199108102019032011",
      akun_id: addAkun("dm-ak-g04", "siti.aminah19@guru.smk.id", true, true, null),
      guru_mapel: [{ mapel_id: "dm-mpl-07" }, { mapel_id: "dm-mpl-14" }],
    },
    {
      id: "dm-gru-05",
      nama: "Rizky Pratama, M.Kom.",
      nip: "199302182020121004",
      akun_id: addAkun("dm-ak-g05", "rizky.pratama63@guru.smk.id", true, false, null),
      guru_mapel: [{ mapel_id: "dm-mpl-13" }, { mapel_id: "dm-mpl-15" }],
    },
    {
      id: "dm-gru-06",
      nama: "Dewi Lestari, S.Pd.",
      nip: "198711032015042002",
      akun_id: addAkun("dm-ak-g06", "dewi.lestari55@guru.smk.id", true, false, null),
      guru_mapel: [{ mapel_id: "dm-mpl-02" }, { mapel_id: "dm-mpl-17" }],
    },
    {
      id: "dm-gru-07",
      nama: "Hendra Kusuma, M.Pd.",
      nip: "198203092009021005",
      akun_id: addAkun("dm-ak-g07", "hendra.kusuma38@guru.smk.id", true, false, null),
      guru_mapel: [{ mapel_id: "dm-mpl-03" }],
    },
    {
      id: "dm-gru-08",
      nama: "Hj. Rina Marlina, S.Ag.",
      nip: "197905242007012009",
      akun_id: addAkun("dm-ak-g08", "rina.marlina72@guru.smk.id", true, true, null),
      guru_mapel: [{ mapel_id: "dm-mpl-04" }],
    },
    {
      id: "dm-gru-09",
      nama: "Dedi Kurniawan, S.Pd.",
      nip: "198607142012121002",
      akun_id: addAkun("dm-ak-g09", "dedi.kurniawan84@guru.smk.id", false, false, null),
      guru_mapel: [{ mapel_id: "dm-mpl-05" }, { mapel_id: "dm-mpl-06" }],
    },
    {
      id: "dm-gru-10",
      nama: "Taufik Hidayat, S.Or.",
      nip: null,
      akun_id: addAkun("dm-ak-g10", "taufik.hidayat21@guru.smk.id", true, false, null),
      guru_mapel: [{ mapel_id: "dm-mpl-08" }],
    },
    {
      id: "dm-gru-11",
      nama: "Larasati Putri, S.Sn.",
      nip: null,
      akun_id: null,
      guru_mapel: [{ mapel_id: "dm-mpl-09" }, { mapel_id: "dm-mpl-16" }],
    },
    {
      id: "dm-gru-12",
      nama: "Fajar Nugraha, S.Si.",
      nip: "199509282022211003",
      akun_id: null,
      guru_mapel: [{ mapel_id: "dm-mpl-01" }, { mapel_id: "dm-mpl-10" }],
    },
    {
      id: "dm-gru-13",
      nama: "Yuniar Rahmawati, S.Pd.",
      nip: "199201172018012006",
      akun_id: addAkun("dm-ak-g13", "yuniar.rahmawati90@guru.smk.id", true, false, null),
      guru_mapel: [{ mapel_id: "dm-mpl-01" }, { mapel_id: "dm-mpl-16" }],
    },
    {
      id: "dm-gru-14",
      nama: "Bagas Prakoso, S.T.",
      nip: null,
      akun_id: null,
      guru_mapel: [{ mapel_id: "dm-mpl-12" }, { mapel_id: "dm-mpl-07" }],
    },
  ];

  const rawSiswa: Array<{
    nama: string;
    nis: string;
    kelasIdx: number;
    state: "active_bound" | "active" | "initial_pw" | "inactive" | "none";
  }> = [
    { nama: "Alya Putri Ramadhani", nis: "2025001", kelasIdx: 0, state: "active_bound" },
    { nama: "Bagus Pratama Wijaya", nis: "2025002", kelasIdx: 0, state: "active" },
    { nama: "Citra Kirana Lestari", nis: "2025003", kelasIdx: 0, state: "initial_pw" },
    { nama: "Dimas Arya Saputra", nis: "2025004", kelasIdx: 0, state: "none" },
    { nama: "Eka Surya Permana", nis: "2025005", kelasIdx: 1, state: "active_bound" },
    { nama: "Farhan Maulana Yusuf", nis: "2025006", kelasIdx: 1, state: "active" },
    { nama: "Gita Nabila Azzahra", nis: "2025007", kelasIdx: 1, state: "none" },
    { nama: "Hafiz Rizky Fadillah", nis: "2025008", kelasIdx: 2, state: "active" },
    { nama: "Intan Permata Sari", nis: "2025009", kelasIdx: 2, state: "initial_pw" },
    { nama: "Jihan Aulia Rahma", nis: "2025010", kelasIdx: 2, state: "inactive" },
    { nama: "Kevin Alvaro Nugroho", nis: "2025011", kelasIdx: 3, state: "active_bound" },
    { nama: "Luthfi Hakim Ramadhan", nis: "2025012", kelasIdx: 3, state: "active" },
    { nama: "Maya Sari Dewi", nis: "2024013", kelasIdx: 4, state: "active" },
    { nama: "Naufal Dzaky Firmansyah", nis: "2024014", kelasIdx: 4, state: "active_bound" },
    { nama: "Olivia Natasya Putri", nis: "2024015", kelasIdx: 4, state: "initial_pw" },
    { nama: "Putra Aditya Pratama", nis: "2024016", kelasIdx: 5, state: "active" },
    { nama: "Qoriatul Hasanah", nis: "2024017", kelasIdx: 5, state: "none" },
    { nama: "Rafi Ahmad Fauzan", nis: "2024018", kelasIdx: 6, state: "active_bound" },
    { nama: "Salma Khairunnisa", nis: "2024019", kelasIdx: 6, state: "active" },
    { nama: "Tegar Satria Wibowo", nis: "2024020", kelasIdx: 7, state: "inactive" },
    { nama: "Umar Al-Farizi", nis: "2023021", kelasIdx: 8, state: "active_bound" },
    { nama: "Vina Melati Kusuma", nis: "2023022", kelasIdx: 8, state: "active" },
    { nama: "Wahyu Hidayatullah", nis: "2023023", kelasIdx: 9, state: "initial_pw" },
    { nama: "Yasmin Nurul Huda", nis: "2023024", kelasIdx: 10, state: "active" },
    { nama: "Zaki Muhammad Ridwan", nis: "2023025", kelasIdx: 10, state: "none" },
    { nama: "Nadira Shafira Salsabila", nis: "2022026", kelasIdx: 11, state: "active_bound" },
  ];

  const siswa: DummySiswaRow[] = rawSiswa.map((item, i) => {
    const num = String(i + 1).padStart(2, "0");
    const words = item.nama.toLowerCase().replace(/[^a-z\s]/g, "").trim().split(/\s+/);
    const prefix = words.length >= 2 ? `${words[0]}.${words[1]}` : words[0];
    const email = `${prefix}${10 + ((i * 7) % 89)}@smk.belajar.id`;

    let akunId: string | null = null;
    if (item.state !== "none") {
      akunId = addAkun(
        `dm-ak-s${num}`,
        email,
        item.state !== "inactive",
        item.state === "initial_pw",
        item.state === "active_bound" ? `android-device-${num}` : null
      );
    }

    return {
      id: `dm-sw-${num}`,
      nama: item.nama,
      nis: item.nis,
      kelas_id: kelas[item.kelasIdx]?.id ?? null,
      akun_id: akunId,
    };
  });

  return { kelas, mapel, ruangan, guru, siswa, akunMap };
}
