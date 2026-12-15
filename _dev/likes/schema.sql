-- شذرات: جدول الإعجابات (يُشغَّل مرة واحدة في D1 Console)
CREATE TABLE IF NOT EXISTS likes (
  sid TEXT NOT NULL,          -- رقم الحكمة مثل m123
  dev TEXT NOT NULL,          -- معرّف عشوائي لجهاز الزائر (لا يحمل أي بيانات شخصية)
  ts  INTEGER NOT NULL,       -- وقت الإعجاب (ثوانٍ)
  PRIMARY KEY (sid, dev)
);
CREATE INDEX IF NOT EXISTS likes_ts ON likes (ts);
CREATE INDEX IF NOT EXISTS likes_dev ON likes (dev, ts);

-- admin tables (edits made from the site's admin panel)
CREATE TABLE IF NOT EXISTS edits (id TEXT PRIMARY KEY, op TEXT NOT NULL, data TEXT, ts INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS attempts (ip TEXT NOT NULL, ts INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS attempts_ip ON attempts (ip, ts);

-- 2026-12-14: anonymous visit counts, reader reports, review decisions
CREATE TABLE IF NOT EXISTS hits (day TEXT NOT NULL, vid TEXT NOT NULL, cc TEXT, ref TEXT, dev TEXT, pwa INTEGER DEFAULT 0, views INTEGER DEFAULT 0, secs INTEGER DEFAULT 0, ts INTEGER NOT NULL, PRIMARY KEY (day, vid));
CREATE TABLE IF NOT EXISTS events (day TEXT NOT NULL, k TEXT NOT NULL, v TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, k, v));
CREATE TABLE IF NOT EXISTS reports (id INTEGER PRIMARY KEY AUTOINCREMENT, sid TEXT NOT NULL, kind TEXT NOT NULL, note TEXT, ts INTEGER NOT NULL, st TEXT NOT NULL DEFAULT 'new');
CREATE TABLE IF NOT EXISTS revs (i INTEGER PRIMARY KEY, v TEXT NOT NULL, ts INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS seen (vid TEXT PRIMARY KEY, day TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS log (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER NOT NULL, act TEXT NOT NULL, sid TEXT NOT NULL DEFAULT '', txt TEXT NOT NULL DEFAULT '');
