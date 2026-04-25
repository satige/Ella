# Supabase Setup für Ella CMS

Diese Datei ist die praktische Schritt-für-Schritt-Anleitung für das aktuelle Projekt-Setup.

## 1) Projekt anlegen

1. Neues Supabase-Projekt erstellen.
2. Region nahe Deutschland wählen (z. B. `eu-central-1`), damit die Ladezeiten gut bleiben.

## 2) Auth korrekt konfigurieren

1. `Authentication > URL Configuration`
2. `Site URL` setzen auf:
   `https://ella-griechische-produkte.de`
3. `Redirect URLs` ergänzen:
   `https://ella-griechische-produkte.de/admin/`
4. Für lokale Entwicklung zusätzlich:
   `http://localhost:4173/admin/`
   `http://localhost:5173/admin/`

## 3) Datenbank + RLS + Storage in einem Schritt

1. `SQL Editor` öffnen.
2. Inhalt aus [setup.sql](/Users/sascha/Projects/ella/supabase/setup.sql) komplett ausführen.

Was dadurch automatisch entsteht:

- Tabellen: `daily_menu`, `site_content`, `admin_emails`
- Default-Inhalte für Menü und Website
- RLS-Policies für öffentlichen Read-Zugriff auf Website-Inhalte
- Admin-Schreibrechte nur über `admin_emails`
- Public Storage Bucket `site-media` für Menü- und Galeriebilder

## 4) Admin-Zugriff freischalten

Im SQL Editor einmal pro Admin-Mail:

```sql
insert into public.admin_emails (email)
values ('kundin@beispiel.de')
on conflict do nothing;
```

Hinweis: Ohne Eintrag in `admin_emails` kann man sich zwar eventuell anmelden, aber nicht schreiben.

## 5) Admin-User in Supabase Auth anlegen

Fuer den Passwort-Login braucht die Admin-Mail zusaetzlich einen echten Auth-User.

1. `Authentication > Users`
2. `Add user`
3. Admin-Mail eintragen
4. Ein sicheres Passwort vergeben
5. `Auto Confirm User` aktivieren, falls Supabase danach fragt

Danach muss dieselbe E-Mail sowohl in `Authentication > Users` als auch in `public.admin_emails` vorhanden sein.

## 6) Website-Umgebungsvariablen setzen

In `.env` (lokal) und in Vercel (Production) setzen:

```env
VITE_SUPABASE_URL=...
VITE_SUPABASE_ANON_KEY=...
VITE_SITE_URL=https://ella-griechische-produkte.de
VITE_SUPABASE_STORAGE_BUCKET=site-media
VITE_ADMIN_EMAILS=kundin@beispiel.de
```

`VITE_ADMIN_EMAILS` ist optional und nur eine zusätzliche UI-Whitelist. Sicherheit passiert serverseitig über RLS + `admin_emails`.

## 7) Funktionstest

1. Website lokal starten:
   `npm run dev -- --host 0.0.0.0 --port 4173`
2. Öffnen:
   `http://localhost:4173/`
   `http://localhost:4173/admin/`
3. Im Admin mit E-Mail und Passwort anmelden.
4. Menü, Bilder und Galerie speichern und prüfen, ob die Startseite nach Reload aktualisiert ist.

## 8) Empfohlene Stellschrauben für später

- Zweite Admin-Mail als Backup in `admin_emails` hinterlegen.
- Regelmäßig Datenbank-Backups in Supabase aktivieren.
- Optional später:
  - eigenes `profiles`-Modell
  - Rollen (z. B. `owner`, `editor`)
  - Audit-Log für CMS-Änderungen
