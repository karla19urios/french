-- Base de la plataforma. Fase 1 : qui est qui.
--
-- À créer une seule fois, puis coller l'identifiant dans wrangler.toml :
--   npx wrangler d1 create french
--   npx wrangler d1 execute french --remote --file=ia-proxy/schema.sql
--
-- Le code et le PIN restent : ils servent à relier un compte Google à une
-- élève qui existe déjà, et de secours tant que tout le monde n'est pas passé.

CREATE TABLE IF NOT EXISTS alumno (
  id            INTEGER PRIMARY KEY,
  nombre        TEXT    NOT NULL,
  codigo        TEXT    NOT NULL UNIQUE,
  pin           TEXT    NOT NULL,
  google_sub    TEXT             UNIQUE,   -- identifiant Google, rempli au premier lien
  email         TEXT             UNIQUE,
  estado        TEXT    NOT NULL DEFAULT 'activo',   -- activo | pausa | baja
  plan          TEXT    NOT NULL DEFAULT '',         -- mobilite | nclc7 | tef-express | tcf-express | general
  alta          TEXT    NOT NULL DEFAULT (datetime('now')),
  ultimo_acceso TEXT
);

-- Le jeton de session n'est jamais stocké en clair : seulement son empreinte.
CREATE TABLE IF NOT EXISTS sesion (
  hash      TEXT PRIMARY KEY,
  alumno_id INTEGER NOT NULL REFERENCES alumno(id) ON DELETE CASCADE,
  creada    TEXT NOT NULL DEFAULT (datetime('now')),
  expira    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS sesion_alumno ON sesion(alumno_id);
CREATE INDEX IF NOT EXISTS sesion_expira ON sesion(expira);

-- ---------------------------------------------------------------------------
-- L'avancement. Phase 1b : il vit ici, plus seulement dans le navigateur.
--
-- Deux tables, deux usages :
--   progreso : l'état, une ligne par leçon. C'est la forme exacte que
--              localStorage gardait déjà, pour que rien d'autre ne change.
--   intento  : l'histoire, une ligne par exercice coché, jamais effacée.
--              C'est elle qui permettra de dire « tu as eu 60 % ici, revois-le ».
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS progreso (
  alumno_id INTEGER NOT NULL REFERENCES alumno(id) ON DELETE CASCADE,
  via       TEXT    NOT NULL,                      -- le chemin de la leçon, décodé
  titulo    TEXT    NOT NULL DEFAULT '',
  total     INTEGER NOT NULL DEFAULT 0,            -- exercices que porte la page
  hechos    TEXT    NOT NULL DEFAULT '{}',         -- { "ex-3": true, ... }
  fallos    TEXT    NOT NULL DEFAULT '{}',         -- { "ex-3": ["sa", "ses"], ... }
  visto     TEXT    NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (alumno_id, via)
);
CREATE INDEX IF NOT EXISTS progreso_visto ON progreso(alumno_id, visto);

CREATE TABLE IF NOT EXISTS intento (
  id        INTEGER PRIMARY KEY,
  alumno_id INTEGER NOT NULL REFERENCES alumno(id) ON DELETE CASCADE,
  via       TEXT    NOT NULL,
  ejercicio TEXT    NOT NULL,
  fallos    INTEGER NOT NULL DEFAULT 0,            -- combien de réponses fausses
  errores   TEXT,                                  -- lesquelles, en JSON
  cuando    TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS intento_alumno ON intento(alumno_id, cuando);
CREATE INDEX IF NOT EXISTS intento_leccion ON intento(alumno_id, via);

-- Les 63 élèves d'aujourd'hui, telles qu'elles sont dans estudiantes.html.
INSERT OR IGNORE INTO alumno (nombre, codigo, pin) VALUES
  ('Abdulaziz G.', 'H4KTNR', '7392'),
  ('Abhisbek', 'GSP1A6', '1402'),
  ('Adrian C.', 'MX72QB', '4815'),
  ('Alba L.', 'P9RZKD', '2637'),
  ('Ana Luisa', 'M4RNJG', '2407'),
  ('Andrei', 'D6HWJM', '2630'),
  ('Anna D.', 'T3NHXQ', '9184'),
  ('Anna M.', 'K6WYPZ', '5723'),
  ('Anthony H.', 'D8MRTX', '3946'),
  ('Antonia K.', 'Q2VNHB', '6258'),
  ('Bernadetta A.', 'Z7XKPM', '8471'),
  ('Denis F.', 'R5TQWN', '2963'),
  ('Efren R.', 'B4HXZK', '7154'),
  ('Elena B.', 'N9QMRT', '3827'),
  ('Ella D.', 'W3ZKVH', '6492'),
  ('Elvina', 'X8PNQD', '1758'),
  ('Ernesto C.', 'K5TRZM', '4926'),
  ('Fiorella G.', 'F3RGXK', '4521'),
  ('Gillian R.', 'H7WQXB', '8317'),
  ('Grace B.', 'M2VNKT', '5749'),
  ('Guilherme S.', 'G8VNKR', '6284'),
  ('Hannah R.', 'Q9ZRHX', '2681'),
  ('Helena', 'P7BMRZ', '7547'),
  ('Irina L.', 'V6XPTM', '3097'),
  ('Ivan T.', 'T4KPMB', '9375'),
  ('Jagjit S.', 'D6XQNZ', '3164'),
  ('Jaime', 'R8HWKT', '7852'),
  ('Jaiveer G.', 'N3PZMQ', '4297'),
  ('Janice A.', 'K7VXRT', '6538'),
  ('Joa L.', 'Z2QHNB', '9146'),
  ('Joëlle', 'P9TXXP', '9537'),
  ('Karen Daliana R.', 'X5TMWK', '2879'),
  ('Karla G.', 'B9RNZQ', '5327'),
  ('KOMALDEEP K.', 'K3WXNQ', '5716'),
  ('Laura B.', 'H3PKXT', '8654'),
  ('Louis', 'N4TVXK', '8420'),
  ('Madelina R.', 'M8QWZH', '1739'),
  ('Marcela Isabel M.', 'T6NRVK', '4285'),
  ('Maria Jose R.', 'D9ZXHQ', '7913'),
  ('Martina H.', 'K4WMTB', '3568'),
  ('Mateo Emilio P.', 'P7RNQZ', '9284'),
  ('Mon A.', 'X9HKVT', '6417'),
  ('Muskan S.', 'FZDDUX', '8764'),
  ('Natalie G.', 'Q3TZMB', '2795'),
  ('Nausica', 'P4WKBG', '7254'),
  ('Orvill A.', 'N7WPKR', '8462'),
  ('Parambir Singh A.', 'H2VXQT', '5931'),
  ('Pueblo', 'P2MZGZ', '5426'),
  ('Rajni S.', 'Z6RNHK', '3748'),
  ('Raye M.', 'M9TXPQ', '6285'),
  ('Rubén', 'J51PHH', '6607'),
  ('Sam', 'K8ZWNR', '4172'),
  ('Sam H.', 'B5QHTX', '9536'),
  ('Sandria', '7SVS5C', '3510'),
  ('Sherat', 'F4DNJZ', '5082'),
  ('Silke D.', 'R3PVKZ', '1864'),
  ('Sophia B.', 'T9NWMH', '7295'),
  ('Srinath W.', 'X4RQBK', '3612'),
  ('Stephen P.', 'H6ZTVN', '8457'),
  ('Surya', 'Q8MKRX', '2748'),
  ('UB', 'D2WNHZ', '9163'),
  ('Valeria C.', 'K9TXBQ', '5827'),
  ('Vipul', 'N6RVMZ', '4739');
