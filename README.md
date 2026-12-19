# Arogya Relay

Mobile-first hackathon MVP helping ASHA (Accredited Social Health Activist) workers in India coordinate urgent care for villagers:

1. **Snakebite Coordination**: Immediate district hospital search (antivenom availability, receiving capability, timestamps, contact) + optional safe-photo submission to a snake reviewer + live hospital confirmation.
2. **Optional Snake Reference / Witness Flow**: If no safe photo is available, up to five witnesses may independently compare geographically appropriate Wikimedia Commons reference images and record a species match, “Not sure,” or “None of these.” Earlier answers stay hidden until the next independent submission. Combined outputs are labeled unverified witness reports and do not affect treatment or hospital eligibility.
3. **Urgent Blood Coordination**: Search blood centres by district and exact blood requirements, then coordinate hospital supply requests and blood-centre replies.
4. **Always-Visible Call 112**: Available on the main screen without sign-in.
2. **Urgent Blood Coordination**: Search blood centres by district, exact ABO/Rh group, and blood component + hospital-to-blood-centre supply requests + live unit confirmation visible to both hospital staff and the assigned ASHA worker.
3. **Always-Visible Call 112**: Available on the main screen without sign-in (simulated in Demo Mode so no real emergency call is placed).

---

## Architecture & Safety Boundaries

- **Frontend**: React + Vite + TypeScript + Tailwind CSS (mobile-first Android layout, large tap targets).
- **Backend (Supabase)**: Auth, PostgreSQL with Row-Level Security (RLS), Realtime (`postgres_changes`), Private Storage (`snake-photos`), and a server-side Edge Function (`suggest-snake-species`).
- **Dual-Mode Operation**:
  - **Local Demo Mode** (when `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` are blank): Full end-to-end workflow persisted in `localStorage` with live cross-tab sync via `BroadcastChannel`. Clearly indicates that cross-device live updates require Supabase.
  - **Supabase Live Mode** (when `.env` has Supabase credentials): Cross-device real-time updates, database-enforced RLS per role/facility, and private signed photo URLs.
- **Clinical & AI Guardrails**:
  - Snake photo upload is optional and never blocks hospital search or requests.
  - Safety instruction warns users to stay away from the snake and never approach or capture it.
  - AI/simulated snake suggestions are stored separately from reviewer results, marked **unverified** (and **simulated** when no AI key is configured), never include invented confidence percentages, and are **only published to ASHA after reviewer approval**.
  - Species identification never infers bite severity, recommends drugs/doses, or filters hospitals.
  - Blood centre confirmation does **not** reserve units; compatibility, release, and transfer remain with the hospital and blood centre.

---

## Quick Start (Local Demo Mode — Zero Credentials Required)

```bash
npm install
npm run dev
```

Open the local URL shown by Vite (for example `http://localhost:5173`).
Use the **Open 2nd Tab** button in the Demo Mode bar to simulate two devices side-by-side (e.g., ASHA Phone in Tab 1, Hospital / Blood Centre / Snake Reviewer in Tab 2).

### Commands

```bash
npm install        # Install dependencies
npm run dev        # Start development server
npm run typecheck  # Run TypeScript compiler check (tsc --noEmit)
npm run test       # Run Vitest unit/flow tests
npm run build      # Type-check and build production bundle (dist/)
```

### Nearby care map

Choose **Map** in Nearby care to see facilities with coordinates on an OpenStreetMap map, or
choose **List** for all facilities, including those without coordinates. No map API key is needed.
The map uses the device location if enabled, otherwise it centres on RR Nagar, Bengaluru. Map
tiles are loaded from OpenStreetMap when the map is opened; the tile provider receives the
browser's IP address and tile requests. An internet connection is required. Directions links
open Google Maps only when selected. Demo facility and stock data are synthetic. The standard
OpenStreetMap tile service is subject to its usage policy and is not an SLA-backed production
tile provider; choose a suitable provider before scaling usage.

When a visitor enables live location, the browser watches their position and searches for nearby
OpenStreetMap hospitals and blood-donation facilities within 10 km using the public Overpass API.
The search sends the visitor's coordinates to the Overpass provider, refreshes when they move at
least 1 km, and stops and clears its results when location is stopped. Listings are unverified,
may be incomplete or stale, do not indicate antivenom or vaccine availability, and cannot receive
app requests unless separately registered in the app. Public Overpass servers are shared and are
not guaranteed to be available; use an appropriately hosted service for any production deployment.

---

## Full Supabase Setup (Cross-Device Live Updates + RLS + Private Storage)

### 1. Configure `.env.local`

Copy `.env.example` to `.env.local` if needed and fill in the project URL and publishable
key from Supabase Dashboard → Connect (the existing client calls the latter `ANON_KEY`):

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
```

Never put the database password, service-role key, secret key, or AI/Telegram tokens in this file.
Restart Vite after changing it. Missing values keep the app in local demo mode.

The hosted database is not changed by setting frontend credentials. Link the exact project only
after verifying its project reference in the dashboard: install the Supabase CLI, run
`supabase login`, then `supabase link --project-ref YOUR_PROJECT_REF`. Run
`supabase migration list --linked` to compare migration history before applying anything.
Do not reset a hosted database. Migration 003 contains synthetic Sundargarh demo data; do not
mistake it for real RR Nagar facilities. Database changes require a separate migration review.

### 2. Run SQL Migrations & Seed Data

In the Supabase Dashboard **SQL Editor** (or via Supabase CLI `supabase db push`), run in order:

1. `supabase/migrations/001_schema.sql` — Tables (`facilities`, `profiles`, `inventory`, `cases`, `facility_requests`, `snake_photo_reviews`) and Realtime publication.
2. `supabase/migrations/002_rls.sql` — Role-scoped RLS policies, `mark_request_unanswered` RPC, and the private `snake-photos` storage bucket + policies.
3. `supabase/migrations/003_seed.sql` — Synthetic facilities and inventory for **Sundargarh** demo district.
4. `supabase/migrations/004_witness_observations.sql` — Independent witness observation table, five-response limit, role-scoped RLS, and Realtime publication.
5. `supabase/migrations/005_snake_handover.sql` — Persisted snakebite handover summary and generation mode.
6. `supabase/migrations/006_telegram_alerts.sql` through `009_data_api_grants_and_policy_recursion.sql` — Alert bookkeeping, optional coordinates, timeout guard, explicit API grants and nonrecursive selection policies.

The current policies are for a controlled synthetic-data pilot, not production patient data:
hospital accounts can access district cases, and authenticated access to the underlying snake
review table can expose unverified fields despite the ASHA view. Review and test role isolation
before any real patient information is stored. The new grants/policies require hosted verification.

### 3. Create Demo Auth Users & Profiles

Create 6 users in **Supabase Auth -> Users** (with Email + Password, e.g. `ArogyaDemo#2026`), then insert their matching rows into `public.profiles` using their generated `auth.users.id` UUIDs:

| Email | Role | Facility (`facility_id`) |
|---|---|---|
| `asha.kutra@arogyarelay.demo` | `asha` | `NULL` |
| `hosp.kutra@arogyarelay.demo` | `hospital_staff` | `'11111111-1111-4111-8111-111111111101'` (CHC Kutra) |
| `hosp.rajgangpur@arogyarelay.demo` | `hospital_staff` | `'11111111-1111-4111-8111-111111111102'` (SDH Rajgangpur) |
| `bc.sundargarh@arogyarelay.demo` | `blood_centre_staff` | `'22222222-2222-4222-8222-222222222201'` (Sundargarh Blood Centre) |
| `bc.rourkela@arogyarelay.demo` | `blood_centre_staff` | `'22222222-2222-4222-8222-222222222202'` (Rourkela Red Cross) |
| `reviewer@arogyarelay.demo` | `snake_reviewer` | `NULL` |

Example SQL after creating auth users:

```sql
insert into public.profiles (id, role, full_name, phone, district, facility_id)
select id,
  case email
    when 'asha.kutra@arogyarelay.demo' then 'asha'
    when 'hosp.kutra@arogyarelay.demo' then 'hospital_staff'
    when 'hosp.rajgangpur@arogyarelay.demo' then 'hospital_staff'
    when 'bc.sundargarh@arogyarelay.demo' then 'blood_centre_staff'
    when 'bc.rourkela@arogyarelay.demo' then 'blood_centre_staff'
    when 'reviewer@arogyarelay.demo' then 'snake_reviewer'
  end,
  split_part(email, '@', 1),
  '+91 94370 00000',
  'Sundargarh',
  case email
    when 'hosp.kutra@arogyarelay.demo' then '11111111-1111-4111-8111-111111111101'::uuid
    when 'hosp.rajgangpur@arogyarelay.demo' then '11111111-1111-4111-8111-111111111102'::uuid
    when 'bc.sundargarh@arogyarelay.demo' then '22222222-2222-4222-8222-222222222201'::uuid
    when 'bc.rourkela@arogyarelay.demo' then '22222222-2222-4222-8222-222222222202'::uuid
    else null
  end
from auth.users
where email in (
  'asha.kutra@arogyarelay.demo',
  'hosp.kutra@arogyarelay.demo',
  'hosp.rajgangpur@arogyarelay.demo',
  'bc.sundargarh@arogyarelay.demo',
  'bc.rourkela@arogyarelay.demo',
  'reviewer@arogyarelay.demo'
)
on conflict (id) do nothing;
```

### 4. Deploy Optional AI Suggestion Edge Function (Server-Side Only)

```bash
supabase functions deploy suggest-snake-species
# Optional: configure Gemini API key server-side (never use VITE_ prefix)
supabase secrets set GEMINI_API_KEY=your_gemini_api_key
```

If `GEMINI_API_KEY` is omitted, the reviewer workflow still works using clearly labelled simulated suggestions.

#### Optional AI Handover Function

The handover summary is independent of hospital search and request delivery.

```bash
supabase functions deploy generate-snake-handover
supabase secrets set GEMINI_API_KEY=your_gemini_api_key
```

Enter the Gemini key only in the Supabase Dashboard under **Edge Functions → Secrets** or via the
`supabase secrets set` command above. Never put it in `.env`, `VITE_*`, source code, or chat.
If the key is absent or Gemini fails, the app uses a clearly labelled non-AI fallback built only
from the entered case and witness fields.

---

## Demo Walkthrough (Acceptance Criteria)

### Optional Telegram hospital alert (single demo hospital)

This integration requires live Supabase mode; local demo requests never send Telegram messages.
Create a bot with Telegram's @BotFather, start a private chat with it, and obtain that chat's ID
using Telegram's Bot API `getUpdates` after sending the bot a message. Treat the bot token and
the URL containing it as secrets; do not paste them into chat, logs, or repository files.
Use a private, controlled demo chat and synthetic case data.

Apply `supabase/migrations/006_telegram_alerts.sql`, then deploy the `telegram-hospital-alert`
Edge Function. In the Supabase Edge Functions secrets settings, configure:

- `TELEGRAM_BOT_TOKEN`: the token from BotFather.
- `TELEGRAM_CHAT_ID`: the private demo chat ID.
- `TELEGRAM_FACILITY_ID`: the exact UUID of the one hospital represented by that chat.
- `TELEGRAM_APP_URL`: the public HTTPS origin of the deployed app.

Sign in as an ASHA user, create a snakebite hospital request for that exact hospital, and check
the private chat. The notification contains no case details and links only to the app origin.
Other hospitals are not mapped to the demo chat and will not receive an alert. The app reports
whether Telegram accepted the alert; acceptance does not mean hospital staff saw it. Request
creation succeeds independently. There is one alert attempt per request, no automatic retry,
and delivery can be lost if the browser closes before invoking the function. Contact the hospital
directly; Telegram is not an emergency dispatch system. Do not use real patient data for this demo.

### Demo 1: Snakebite + Optional Photo Review + Hospital Confirmation
1. In **ASHA Worker** view, verify **Call 112** is visible at the top (even if you tap **Sign Out**).
2. Tap **Snakebite**, enter village `Kutra Bazar` and a short note, and tap **Find Snakebite Hospitals Now**.
3. Verify all 3 snakebite-capable hospitals appear **immediately before any photo is uploaded**, with antivenom counts, update timestamps, and contact buttons.
4. Tap **Request Antivenom & Receiving Confirmation** on **CHC Kutra Community Health Centre**.
5. In the optional photo section, check the safety confirmation, choose **Sample Photo A**, and tap **Send Optional Photo to Snake Reviewer**. Verify ASHA sees `Awaiting Reviewer` (no unverified AI result).
6. Switch to **Snake Reviewer** (or open a 2nd tab), click **Request Suggestion** (labelled Unverified / Simulated), optionally edit the species, and click **Approve & Publish Identification to ASHA**.
7. Switch to **CHC Kutra · Hospital Staff**, check antivenom + receiving, and click **Confirm Antivenom & Receiving**.
8. Return to **ASHA Worker**: verify **Hospital Confirmation** and **Reviewer Published Result** appear as two separate updates.

### Demo 2: Urgent Blood (`O-` Packed Red Cells)
1. In **ASHA Worker** view, tap **Find Blood**.
2. Select `O-` and `Packed Red Cells`. Verify matching centres (Sundargarh District Blood Centre: 3 units, Rourkela Red Cross: 5 units) with timestamps and contact buttons.
3. Under **Coordinate with Treating Hospital**, select **CHC Kutra Community Health Centre**, enter village `Biringatoli`, and tap **Open Blood Case**.
4. Switch to **CHC Kutra · Hospital Staff -> Urgent Blood Requests**, select `O-`, `Packed Red Cells`, `2` units, target **Sundargarh District Blood Centre**, and tap **Submit Blood Request**.
5. Switch to **Sundargarh · Blood Centre**, enter `2` units, and tap **Confirm 2 Unit(s)**.
6. Verify the confirmed units reply appears live on both **Hospital Staff** and **ASHA Worker** screens, kept separate from reported stock.

### Demo 3: Declined / Unanswered Request & Next Matching Facility
1. On any pending Snakebite or Blood request, either **Decline** it from the first facility (e.g., Sundargarh Blood Centre or CHC Kutra) OR click **Mark Unanswered (Demo)** from the requester screen.
2. Verify the **Next Matching Facility / Blood Centre** card appears automatically (e.g., **Rourkela Red Cross Blood Centre** or **SDH Rajgangpur**) with a 1-tap **Request Next** button.

### Demo 4: Optional Witness Reference Observations
1. Open a snakebite case as **ASHA Worker**. The hospital list remains available without a photo or witness submission.
2. Under **Optional Snake Reference & Witness Observations**, browse the attributed Wikimedia Commons reference images. Each witness should submit independently.
3. Submit up to five responses using a species match, **Not sure**, or **None of these**. Earlier answers are not shown before the next witness submits.
4. Switch to **Snake Reviewer**. Verify individual observations are retained and disagreements remain visible.
5. Verify any combined possible-match list stops at five, shows its witness-selection basis, and is explicitly labelled unverified—not a diagnosis or probability.
6. Generate **Handover Summary** as ASHA. Verify the original case note and missing fields remain visible beside it.
7. Switch to **Hospital Staff** and confirm the case, handover, and response controls are shown. Respond to the request, then switch back to ASHA and verify the hospital response.

---

## Simulated vs. Connected Behavior

| Feature | Local Demo Mode (`.env` blank) | Supabase Live Mode (`.env` configured) |
|---|---|---|
| **Auth & Roles** | Instant role switcher (`localStorage` + `sessionStorage`) | Supabase Auth email/password + `public.profiles` role/facility |
| **Live Updates** | Same-browser multi-tab sync via `BroadcastChannel` + `storage` events | Cross-device real-time sync via Supabase Realtime (`postgres_changes`) |
| **Access Control** | Enforced in `relayStore.ts` | Enforced in PostgreSQL RLS (`002_rls.sql`) and Storage policies |
| **Snake Photos** | Stored locally (`localStorage` / SVG demo samples) | Private `snake-photos` Supabase Storage bucket with 300s signed URLs |
| **Snake AI Suggestion** | Simulated, clearly labelled `Unverified` + `Simulated` | Server-side Edge Function (`suggest-snake-species`); falls back to `Simulated` if `GEMINI_API_KEY` is unset |
| **Snakebite Handover** | Deterministic non-AI summary persisted in local demo state | Optional Gemini server-side summary via `generate-snake-handover`; automatic fallback if credentials or the API call fail |
| **Call 112 & Facility Phone** | Simulated modal (no real call placed) | Opens `tel:112` / facility `tel:` dialer (unless `VITE_DEMO_MODE=true`) |

---

## Verification Steps & Known Limitations

### Automated Verification
Run all checks from the project root:

```bash
npm run typecheck
npm run test
npm run build
```

### Windows Note (`esbuild` Parent-Directory `Access is denied`)
- On Windows, if a build or dev command runs inside a restricted sandbox or parent directory with protected OS junctions (such as `C:\Users\<user>\Application Data` or `Documents`), `esbuild` / `git` walking upward can encounter an environment-specific `Access is denied` error. Running directly inside the project directory (`c:\Users\lokna\arogya relay`) with standard local permissions resolves cleanly.

### Current Limitations
- **Cross-device sync** requires configuring Supabase credentials in `.env` and applying `supabase/migrations/001_schema.sql` through `004_witness_observations.sql`.
- **Witness reference flow** is a reporting aid only. It uses Wikimedia Commons images that are geographically relevant to the demo district; exact local prevalence and individual image suitability may vary.
- Witness matches are simple selection counts across at most five reports. No automated probability model is used, and no match is allowed to influence treatment or hospital routing.
- **Single demo district**: Seed data covers synthetic facilities in `Sundargarh` district only.
- **Unanswered timeout demo**: Pending requests include a `response_due_at` timestamp (5 minutes) and an explicit **Mark Unanswered (Demo)** button so judges can demonstrate unanswered fallback immediately without waiting.
