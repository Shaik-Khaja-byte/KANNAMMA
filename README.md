# Kannamma — Maternal Healthcare Operating System

**Kannamma** is an end-to-end, database-backed maternal healthcare platform connecting **Expectant Mothers**, **ASHA Field Workers**, **ANC (Antenatal Care) Centers**, **Obstetricians / Doctors**, and **System Administrators** in one unified ecosystem.

It includes a marketing landing experience and a full-stack **Next.js 14** clinical & companion web application backed by **MySQL 8.0**, **OpenStreetMap / Overpass** nearby hospital discovery, role-based access control, and **multi-language neural translation** across English, Kannada, Hindi, Tamil, and Telugu.

---

## Tech Stack

- **Frontend Framework:** Next.js 14 (App Router), React 18, TypeScript
- **Styling & Motion:** Tailwind CSS, Framer Motion, Lucide React
- **Data Visualization & Maps:** Recharts, Leaflet + OpenStreetMap (Nominatim & Overpass API)
- **Database:** MySQL 8.0 (`mysql2/promise` connection pool & transactions)
- **Authentication & Security:** `bcryptjs` password hashing, HMAC-SHA256 signed `HttpOnly` session cookies (`kannamma_session`), Next.js `middleware.ts` route guards, brute-force login rate limiting
- **Emotional Support & Clinical RAG:** Gemini (`gemini-3.1-flash-lite`) powering both the Mother Emotional Support Companion and the **Obstetric Textbook RAG** (*DC Dutta*, *Williams Obstetrics*, *WHO*, *MoHFW RMNCH+A*) with deterministic clinical fallbacks
- **Hybrid Maternal Risk Engine:** Non-overridable RMNCH+A hard safety guardrails + longitudinal trajectory velocity (`ΔBP`, `ΔHb`, `ΔWeight/week`, missed ANC count)
- **Regional Translation:** Batch `/api/translate` pipeline with persistent MySQL caching (`translation_cache`), sentence-boundary chunking via MyMemory Neural MT (with optional self-hosted `TRANSLATOR_URL` support)
- **Testing:** Node.js built-in test runner (`node --test test/*.test.mjs`)

---

## Platform Modules

### 1. Role Selection & Authentication (`/login`, `/admin/dashboard`)
- Unified role portal supporting:
  - **I'm a Mother** → Direct entry to the Mothers Directory (`/mothers`)
  - **ASHA Worker** → Authenticated field workspace (`/asha/dashboard`)
  - **Doctor / Specialist** → Dropdown doctor login (`/doctor/login` → `/doctor/dashboard`)
  - **ANC Coordinator** → Direct entry to the ANC Operations Desk (`/anc/dashboard`)
  - **System Administrator** → Staff account creation, role management & status controls (`/admin/dashboard`)

### 2. Mother's Companion Module (`/mothers`, `/mothers/[id]`)
- **Mothers Directory (`/mothers`):** Live database listing of all registered mothers with search and filters by trimester, village/area, and risk level.
- **Official Companion Portal (`/mothers/[id]`):** Organized with a clean left sidebar across dedicated views:
  - **My Sanctuary:** Personalized hero banner, rotating trimester quotes, gestational progress & EDD countdown, next ANC reminder, assigned ASHA & Doctor/Hospital card.
  - **Daily Care & Streak:** 3 daily core habits (*Iron & Folic Acid tablet*, *8–10 glasses hydration*, *20–30 min walk*) + optional custom habit paired with a persistent multi-month calendar marking `🔥` whenever all 3 core tasks are completed (`mother_daily_habits`).
  - **Health & ANC Profile:** Live BP, Hemoglobin, weight, blood group, IFA/Td doses, trimester milestones, danger signs checklist, ANC checkups, doctor prescriptions, and lab reports.
  - **Smart Ring Companion:** Interactive BLE scan & wearable simulation (*Demo Simulation* for resting HR, sleep quality, daily steps, and skin temperature).
  - **Doctor's Corner:** Doctor-authored editorial pregnancy guides with a full-article reader modal and curated external resources (WHO, MoHFW/PMSMA, ACOG, Mayo Clinic).
  - **Journal & Support:** Private pregnancy journal (`journal_entries`) with mood/comfort tags and an empathetic emotional support chatbot (`/api/mothers/[id]/companion`) supporting optional `GEMINI_API_KEY` / `OPENAI_API_KEY` or a built-in safety-aware fallback engine.
- **Full-Page Regional Translation:** Switch seamlessly between **English**, **ಕನ್ನಡ (Kannada)**, **हिंदी (Hindi)**, **தமிழ் (Tamil)**, and **తెలుగు (Telugu)** across headings, articles, checklists, danger signs, clinical notes, and companion chat.

### 3. ASHA Worker Command Center (`/asha/*`)
- Register mothers with GPS/Nominatim address resolution and automatic **real-time OpenStreetMap Overpass discovery** of nearby maternity hospitals & nursing homes within 5 km (`mother_nearby_hospitals`).
- Track live `ANC X/4` milestone counts, priority queues, home visits, doctor appointment & referral handoff (`/asha/appoint-doctor`), SOS alerts, and reminders.

### 4. ANC Operations Center (`/anc/*`)
- Bidirectional sync with the ASHA and Doctor portals.
- Log structured RMNCH+A antenatal checkups (`ANC-1` through `ANC-4` + follow-ups) capturing vitals, BMI, pallor, pedal edema, SFH, fetal heart rate, Hb, urine protein/sugar, glucose, HIV/VDRL/HBsAg screenings, Td doses, and IFA/Calcium dispensing (`/anc/dashboard`, `/anc/mothers`).
- Manage high-risk triage (`/anc/high-risk`), appointments (`/anc/appointments`), lab report verification (`/anc/reports`), SOS ambulance referrals (`/anc/referrals`), epidemiological analytics (`/anc/analytics`), ASHA messaging (`/anc/messages`), and live MySQL table inspection (`/anc/records`).

### 5. Clinical Doctor OS (`/doctor/login`, `/doctor/dashboard`)
- Registered doctor dropdown login with strict per-doctor patient isolation (each doctor only sees mothers explicitly appointed/referred to them).
- Longitudinal vitals charts, patient triage queue, digital prescriptions (`prescriptions` & `prescription_medicines`), lab report review, emergency SOS ward, consultations, and liaison communications.

---

## Database Schema & Scripts

The full relational schema is defined in [`nextjs-app/database/schema.sql`](nextjs-app/database/schema.sql) (21 InnoDB tables), including:
- **Auth & Staff:** `users`, `sessions`, `login_attempts`, `doctors`
- **Maternal & Clinical Core:** `mothers`, `mother_nearby_hospitals`, `doctor_assignments`, `mother_vitals_history`, `anc_checkups`
- **Care Coordination:** `appointments`, `prescriptions`, `prescription_medicines`, `consultations`, `reports`, `referrals`, `referral_logs`, `messages`
- **Mother Companion & i18n:** `mother_daily_habits`, `check_ins`, `journal_entries`, `translation_cache`

Migration & utility scripts in `nextjs-app/scripts/`:
- `init-mysql.js` — Initializes base schema and bootstrap admin account
- `migrate-asha-real.js` — ASHA real-data tables (home visits, tasks, reminders, settings, audit logs)
- `migrate-doctor-referral.js` — Doctors, nearby hospitals, and doctor assignments tables + seeded OB-GYN doctors
- `migrate-longitudinal-vitals.js` — Longitudinal vitals history table & pre-seeded demo series
- `seed-preseeded-doctor-demo.js` — Links pre-seeded demo mothers with realistic clinical records
- `migrate-anc-center.js` — `anc_checkups` schema and baseline ANC checkups for pre-seeded mothers
- `migrate-mother-portal.js` — `mother_daily_habits` schema and sample habit streaks/journals for pre-seeded mothers
- `migrate-translator.js` — `translation_cache` table for persistent multi-language translations
- `migrate-hybrid-rag.js` — Danger signs, symptom notes, obstetric history, IFA adherence, and RAG JSON columns
- `setup-all.js` — Unified idempotent runner executing all init, migration, and seed scripts in order
- `view-db.js` — Quick CLI inspection of MySQL tables

---

## Project Structure

```text
kannamma-website/
├── index.html                           # Standalone static landing page
├── assets/                              # Showcase media assets
├── README.md
└── nextjs-app/                          # Main Full-Stack Next.js Application
    ├── database/
    │   └── schema.sql                   # Complete MySQL 8.0 schema
    ├── scripts/                         # DB init, migrations, and seed scripts
    ├── test/
    │   └── auth.test.mjs                # Security, RBAC, session & DB integrity tests
    ├── .env.example                     # Environment variable template
    ├── package.json
    └── src/
        ├── middleware.ts                # RBAC & session protection
        ├── components/
        │   ├── DangerSignSelector.tsx   # Quick-select maternal danger sign pills (ASHA & ANC)
        │   ├── LiveTranslationContext.tsx # Global neural translation provider & switcher
        │   └── ...                      # Landing page & shared UI components
        ├── lib/
        │   ├── mysql.ts                 # MySQL pool & transaction helpers
        │   ├── auth.ts                  # Auth helpers & rate limiter
        │   ├── sessionToken.ts          # Signed session cookie utilities
        │   ├── hospitalDiscovery.ts     # OpenStreetMap Overpass/Nominatim discovery
        │   ├── clinicalRiskEngine.ts    # RMNCH+A guardrails + longitudinal velocity scoring
        │   ├── obstetricRag.ts          # Obstetric textbook RAG corpus & synthesis
        │   ├── recomputeMotherClinical.ts # Shared clinical risk & RAG persistence pipeline
        │   ├── motherStreaks.ts         # Daily habit fire streak calculation
        │   └── translator.ts            # MySQL-cached neural translation service
        └── app/
            ├── login/                   # Role selection & sign-in
            ├── change-password/         # First-login password change flow
            ├── admin/                   # System Administrator workspace
            ├── asha/                    # ASHA Worker Command Center
            ├── anc/                     # ANC Operations Center
            ├── doctor/                  # Clinical Doctor OS
            ├── mothers/                 # Mothers Directory & /mothers/[id] Companion Portal
            ├── mother/                  # Legacy mother routes
            └── api/                     # REST Route Handlers (auth, mothers, anc, doctor, asha, translate, etc.)
```

---

## How to Run

### Quick Start (1-Click Shortcut — Recommended)
On Windows, double-click **[`start-kannamma.bat`](start-kannamma.bat)** in the project root (or run `.\start-kannamma.bat` in PowerShell/CMD).

It automatically:
1. Creates `nextjs-app/.env.local` from `.env.example` if missing
2. Installs `node_modules` if needed
3. Runs all idempotent MySQL migrations & seeds via `scripts/setup-all.js`
4. Opens **http://localhost:3000/login** and starts the Next.js server

Or run everything in one npm command from `nextjs-app/`:
```bash
cd nextjs-app
npm run start:all
```

---

### Manual Setup (Step-by-Step)
#### Prerequisites
- **Node.js** 18+ and **npm**
- **MySQL 8.0** running locally (default `127.0.0.1:3306`)

#### 1. Configure Environment Variables
Inside `nextjs-app/`, copy `.env.example` to `.env.local` and set your MySQL password and secrets:

```bash
cd nextjs-app
cp .env.example .env.local
```

Update `nextjs-app/.env.local`:
```env
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password_here
DB_NAME=kannamma_db

ADMIN_BOOTSTRAP_USERNAME=admin
ADMIN_BOOTSTRAP_PASSWORD=Admin@Kannamma2026!
SESSION_SECRET=kannamma_secure_session_secret_key_change_in_production_2026
NODE_ENV=development
```

*(Optional)* Add `GEMINI_API_KEY` or `OPENAI_API_KEY` in `.env.local` to enable live LLM responses in the Mother Emotional Support Companion (without a key, it automatically uses the built-in empathetic response engine). You can also optionally set `TRANSLATOR_URL` to point to a self-hosted LibreTranslate/IndicTrans2 endpoint.

### 2. Install Dependencies
```bash
cd nextjs-app
npm install
```

### 3. Initialize & Migrate the MySQL Database
Make sure MySQL is running and `kannamma_db` exists (or let `init-mysql.js` initialize the schema), then run:

```bash
cd nextjs-app
npm run db:setup
```
*(This runs `scripts/setup-all.js`, which executes `init-mysql.js`, `migrate-asha-real.js`, `migrate-doctor-referral.js`, `migrate-longitudinal-vitals.js`, `seed-preseeded-doctor-demo.js`, `migrate-anc-center.js`, `migrate-mother-portal.js`, `migrate-translator.js`, and `migrate-hybrid-rag.js` in order.)*

### 4. Verify TypeScript & Unit Tests (Optional)
```bash
cd nextjs-app
npx tsc --noEmit
npm test
```

### 5. Start the Application
```bash
cd nextjs-app
npm run dev
```

Open **http://localhost:3000** in your browser:
- **Role Selection / Login:** `http://localhost:3000/login`
- **Mothers Directory & Companion Portal:** `http://localhost:3000/mothers`
- **ANC Operations Center:** `http://localhost:3000/anc/dashboard`
- **Doctor Portal Login:** `http://localhost:3000/doctor/login` (all seeded doctors use password `doctor@2026`)
- **ASHA Worker Login:** Via `http://localhost:3000/login` → **ASHA Worker**
- **Admin Dashboard:** Via `http://localhost:3000/login` → **System Administrator** (`ADMIN_BOOTSTRAP_USERNAME` / `ADMIN_BOOTSTRAP_PASSWORD` from `.env.local`)

*(Optional — Static Landing Page Only)*:
```bash
python3 -m http.server 8080
# Open http://localhost:8080/index.html
```
