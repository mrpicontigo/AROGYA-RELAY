# Arogya Relay

Mobile-first hackathon MVP helping ASHA (Accredited Social Health Activist) workers in India coordinate urgent care for villagers:

1. **Snakebite Coordination**: Immediate district hospital search (antivenom availability, receiving capability, timestamps, contact) + optional safe-photo submission to a snake reviewer + live hospital confirmation.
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

---

## Full Supabase Setup (Cross-Device Live Updates + RLS + Private Storage)

### 1. Create `.env`

Copy `.env.example` to `.env` and fill in your Supabase project values:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
```

### 2. Run SQL Migrations & Seed Data

In the Supabase Dashboard **SQL Editor** (or via Supabase CLI `supabase db push`), run in order:

1. `supabase/migrations/001_schema.sql` — Tables (`facilities`, `profiles`, `inventory`, `cases`, `facility_requests`, `snake_photo_reviews`) and Realtime publication.
2. `supabase/migrations/002_rls.sql` — Role-scoped RLS policies, `mark_request_unanswered` RPC, and the private `snake-photos` storage bucket + policies.
3. `supabase/migrations/003_seed.sql` — Synthetic facilities and inventory for **Sundargarh** demo district.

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

---

## Demo Walkthrough (Acceptance Criteria)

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
