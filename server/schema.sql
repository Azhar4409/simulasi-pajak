-- Skema server untuk Simulasi Pembukuan Pajak. Aman dijalankan berulang; tidak menghapus apa pun.
-- Memakai skema tersendiri dan RLS tanpa aturan, supaya API otomatis penyedia database (misalnya Supabase) tidak bisa membacanya.
CREATE SCHEMA IF NOT EXISTS akpajak;

CREATE TABLE IF NOT EXISTS akpajak.users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username text NOT NULL UNIQUE CHECK (username = lower(username)),
  display_name text NOT NULL,
  role text NOT NULL CHECK (role IN ('DIREKTUR', 'ADMIN', 'MANAGER_FINANCE', 'STAFF_FINANCE', 'PIHAK_LAIN')),
  password_hash text NOT NULL,
  must_change boolean NOT NULL DEFAULT true,
  active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES akpajak.users (id),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- token asli hanya ada di cookie; di sini sidik SHA-256-nya
CREATE TABLE IF NOT EXISTS akpajak.sessions (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES akpajak.users (id),
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user ON akpajak.sessions (user_id);

CREATE TABLE IF NOT EXISTS akpajak.companies (
  id text PRIMARY KEY,
  data json NOT NULL,
  deleted_at timestamptz,
  deleted_by uuid REFERENCES akpajak.users (id)
);
-- kunci samaran nama dan identitas untuk peran yang tidak boleh melihatnya (server/samaran.mjs)
ALTER TABLE akpajak.companies ADD COLUMN IF NOT EXISTS mask_key text NOT NULL DEFAULT gen_random_uuid()::text;

CREATE TABLE IF NOT EXISTS akpajak.company_access (
  company_id text NOT NULL REFERENCES akpajak.companies (id),
  user_id uuid NOT NULL REFERENCES akpajak.users (id),
  PRIMARY KEY (company_id, user_id)
);
CREATE INDEX IF NOT EXISTS company_access_user ON akpajak.company_access (user_id);

-- Satu buku per perusahaan: transaksi, draf, akun, master, saldo awal, persediaan, bank, SPT, bukti potong, kunci periode.
-- Jurnal, buku besar, dan laporan dihitung dari transaksi oleh mesin yang sudah ada, jadi tidak disimpan dua kali.
-- Tipe json (bukan jsonb) menyimpan teks apa adanya, supaya isi hasil pemindahan bisa dibandingkan persis.
CREATE TABLE IF NOT EXISTS akpajak.books (
  company_id text PRIMARY KEY REFERENCES akpajak.companies (id),
  rev integer NOT NULL,
  book json NOT NULL,
  tax_history json NOT NULL DEFAULT '[]',
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES akpajak.users (id)
);

-- salinan buku sebelum diganti oleh pemulihan cadangan
CREATE TABLE IF NOT EXISTS akpajak.book_copies (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  company_id text NOT NULL REFERENCES akpajak.companies (id),
  rev integer NOT NULL,
  company json NOT NULL,
  book json NOT NULL,
  tax_history json NOT NULL,
  reason text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES akpajak.users (id)
);

-- foto nota, faktur, dan PDF; satu baris per berkas, dikenali dari sidik isinya
CREATE TABLE IF NOT EXISTS akpajak.attachments (
  company_id text NOT NULL REFERENCES akpajak.companies (id),
  sha256 text NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
  mime text NOT NULL CHECK (mime IN ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')),
  size integer NOT NULL,
  data bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES akpajak.users (id),
  PRIMARY KEY (company_id, sha256)
);
-- daftar jenis berkas dipasang ulang supaya database lama ikut menerima Excel
ALTER TABLE akpajak.attachments DROP CONSTRAINT IF EXISTS attachments_mime_check;
ALTER TABLE akpajak.attachments ADD CONSTRAINT attachments_mime_check CHECK (mime IN ('image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'));

CREATE TABLE IF NOT EXISTS akpajak.audit_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  at timestamptz NOT NULL DEFAULT now(),
  user_id uuid REFERENCES akpajak.users (id),
  company_id text,
  action text NOT NULL,
  detail jsonb NOT NULL DEFAULT '{}'
);
CREATE INDEX IF NOT EXISTS audit_company ON akpajak.audit_log (company_id, id DESC);

-- hitungan percobaan login dan pemakaian AI, berlaku lintas proses server
CREATE TABLE IF NOT EXISTS akpajak.counters (
  key text PRIMARY KEY,
  count integer NOT NULL,
  resets_at timestamptz NOT NULL
);

ALTER TABLE akpajak.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE akpajak.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE akpajak.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE akpajak.company_access ENABLE ROW LEVEL SECURITY;
ALTER TABLE akpajak.books ENABLE ROW LEVEL SECURITY;
ALTER TABLE akpajak.book_copies ENABLE ROW LEVEL SECURITY;
ALTER TABLE akpajak.attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE akpajak.audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE akpajak.counters ENABLE ROW LEVEL SECURITY;
