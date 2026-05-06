# 🌿 PlateWise — Deploy Guide (Supabase + Vercel)

---

## ✅ Project Structure (upload exactly this to GitHub root)

```
(your GitHub repo root)
├── api/
│   ├── _supabase.js
│   ├── _helpers.js
│   ├── health.js
│   ├── auth/
│   │   ├── login.js
│   │   ├── me.js
│   │   └── change-password.js
│   ├── waste/
│   │   ├── session/
│   │   │   ├── start.js       ← QR scan creates session
│   │   │   ├── weigh.js       ← IoT sensor posts weight
│   │   │   └── confirm.js     ← Student confirms → saves record
│   │   ├── my/
│   │   │   ├── week.js        ← 7-day chart data
│   │   │   ├── stats.js       ← Dashboard stats + rank
│   │   │   └── history.js     ← Paginated history
│   │   └── admin/
│   │       ├── overview.js    ← Campus-wide analytics
│   │       └── students.js    ← All students waste data
│   ├── meetings/
│   │   ├── index.js           ← GET all / POST create
│   │   ├── my.js              ← Student's own meetings
│   │   └── [id].js            ← PATCH / DELETE
│   └── users/
│       ├── index.js           ← GET all / POST create
│       ├── resolve-qr/
│       │   └── [token].js     ← QR token → user lookup
│       └── [id]/
│           └── toggle.js      ← Enable / disable user
├── frontend/
│   └── public/
│       └── index.html         ← Complete single-file frontend
├── supabase/
│   └── schema.sql             ← Run once in Supabase SQL Editor
├── vercel.json                ← Routing config (DO NOT change)
├── package.json               ← Dependencies
└── .env.example               ← Reference only, do not commit real keys
```

---

## STEP 1 — Supabase Setup

1. Go to https://supabase.com → **New Project**
2. Enter a project name and database password → **Create Project** (wait ~2 min)
3. Go to **SQL Editor** (left sidebar) → **New Query**
4. Open `supabase/schema.sql` from this project
5. Paste the **entire file contents** into the editor
6. Click **Run** — you should see "Success. No rows returned"
7. Go to **Settings → API** and copy:
   - **Project URL** → looks like `https://abcdefgh.supabase.co`
   - **service_role** key → under "Project API keys", click Reveal

---

## STEP 2 — Upload to GitHub

1. Go to https://github.com → **New repository** → name it `platewise`
2. **IMPORTANT**: Upload the **contents inside** the unzipped folder, NOT the folder itself
3. Your repo root must show `api/`, `frontend/`, `vercel.json`, `package.json` directly
4. Commit all files

---

## STEP 3 — Deploy on Vercel

1. Go to https://vercel.com → **Add New Project**
2. Click **Import** on your `platewise` GitHub repo
3. On the configure page:
   - **Framework Preset**: Other
   - **Root Directory**: leave blank (empty)
   - **Build Command**: leave blank
   - **Output Directory**: leave blank (vercel.json handles this)
4. Expand **Environment Variables** and add all four:

| Name | Value |
|---|---|
| `SUPABASE_URL` | `https://your-project.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | `eyJ...your service role key` |
| `JWT_SECRET` | Any random 64-character string |
| `SENSOR_API_KEY` | Any secret string for your sensor hardware |

5. Click **Deploy**
6. Wait ~1 minute → visit your URL → PlateWise is live ✅

---

## STEP 4 — Test

Visit: `https://your-app.vercel.app/api/health`
Expected: `{ "status": "ok" }`

Login credentials:
| Role | Username | Password |
|---|---|---|
| Student | `student` | `pass123` |
| Student | `priya` | `pass123` |
| Student | `rahul` | `pass123` |
| Admin | `admin` | `admin123` |

---

## If you see 404 NOT_FOUND on Vercel

This means the files are in a subfolder. Fix:
1. Vercel → Project → **Settings → General**
2. Check **Root Directory** is blank
3. Make sure your GitHub repo shows `api/` and `vercel.json` at the root level (not inside another folder)
4. Go to **Deployments** → click **Redeploy**

---

## IoT Sensor Integration

Your physical sensor device calls this endpoint using an API key (not a user login):

```
POST https://your-app.vercel.app/api/waste/session/weigh
x-sensor-key: your_SENSOR_API_KEY
Content-Type: application/json

{
  "sessionId": "uuid-from-session-start",
  "weightGrams": 185.5,
  "sensorId": "SENSOR-01"
}
```

Full flow:
1. Student scans QR → app calls `/api/waste/session/start` → gets `sessionId`
2. Student places plate → **sensor hardware** calls `/api/waste/session/weigh`
3. Student taps Confirm → app calls `/api/waste/session/confirm` → record saved

Sessions expire after 5 minutes automatically.

---

## Generate QR Codes for Students

Each student has a unique `qr_token` in the database.
After login, the frontend reads it from `/api/auth/me` (field: `qrToken`).

Generate a printable QR image:
```
https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=STUDENT_QR_TOKEN
```

Print and attach to student ID cards or room doors.
