# Sinking Fund App Rebuild Plan

This is a large rebuild. I'll deliver it in phases so each phase is reviewable and works end-to-end.

## Phase 1 — Database & Auth Foundation
- Create Lovable Cloud tables:
  - `members` — id, member_code (unique), name, contact, regular_amount, starting_balance, status (active/inactive/completed/overdue), notes, pin_hash, pin_is_temporary (default true), last_login, created_at, updated_at
  - `contributions` — id, member_id, date, amount, notes
  - `loans` — id, member_id, principal, loan_date, due_date, monthly_interest_rate (default 0.05), status (active/paid/overdue/restructured), notes
  - `loan_payments` — id, loan_id, date, principal_paid, interest_paid, notes
  - `admins` — id, username, password_hash
  - `activity_log` — id, admin_username, action, member_id (nullable), notes, created_at
- RLS:
  - `members` self-row read via `member_code` claim path — since we're not using Supabase Auth for members, all mutations go through server functions that validate the session token we issue ourselves.
  - Server-side PIN auth: `loginMember(code, pin)` → returns signed session token (JWT in `process.env.SESSION_SECRET`).
  - `requireMember` and `requireAdmin` server middleware.
- Seed members from `src/data/seed.json` via a one-time admin server function "Import seed data" (auto-generates unique codes `ABC1234` format, PIN 0000, pin_is_temporary=true). Preserves exact names and contribution amounts.
- Remove Google login. Replace `/auth` with tabs: Member (code + PIN, default) / Admin (username + password). Admin seed: username `admin`, password `paul`.
- First-login flow: if `pin_is_temporary`, redirect to `/set-pin` to choose a new 4-digit PIN.

## Phase 2 — Member Dashboard (read-only)
- `/borrower` becomes the member's own dashboard only — no member picker, no search.
- Shows: name, code, total paid, expected to-date, advance balance, pending balance, regular amount, contribution history, loan history & balance, payment history, interest paid/due, next due date, account status.
- No admin nav visible.

## Phase 3 — Admin Dashboard
- `/lender` overview: total fund collected, available balance, active loans, outstanding balance, paid interest, interest due, overdue total, active members, borrowers, recent payments, recent contributions, overdue borrowers, upcoming due dates.
- Pie chart (recharts already available) — available fund / active loan balance / pending contributions / paid interest.

## Phase 4 — Admin Member Management
- Members list with "Add New Member" button → form (name, code auto-generated & editable with uniqueness check, temp PIN 0000, contact, regular amount, starting balance, status, notes).
- Per-member profile with Edit Profile, sections: Member Info / Contributions (add/edit/delete) / Loans (add/edit/status) / Payments (add/edit/delete) / Notes. Delete confirmations everywhere.
- Reset PIN button → sets pin_hash for 0000 + pin_is_temporary=true.

## Phase 5 — Loans (5% on remaining balance)
- Interest = 5% of remaining balance per month.
- Each loan_payment splits into principal_paid + interest_paid.
- Remaining balance = principal − sum(principal_paid).
- Server helpers compute next due date, interest due for current month.

## Phase 6 — Excel Import/Export + Activity Log + Backups
- Export to Excel (xlsx) — members, codes, contributions, loans, payments, interest, balance summary, activity log.
- Import Excel with preview screen (added / updated / skipped, matched by member_code) — admin confirms before write.
- Activity log table view with date/time/admin/action/member/notes. Every admin mutation writes a log entry.
- Backup download button + monthly report + per-member export.

## Phase 7 — Design polish
- Clean banking style, light bg, navy buttons, readable cards, mobile-friendly. Already mostly in place — refine spacing and add the new screens consistently.

---

## Confirmation before I start

A few decisions worth confirming so I don't backtrack:

1. **Admin account**: single hardcoded admin (`admin` / `paul`) stored in DB, or do you want to be able to add more admin users later? I'll go with single admin for now unless you say otherwise.
2. **PIN storage**: PINs hashed with bcrypt server-side. Admin truly cannot recover — only reset. Confirmed by your spec.
3. **Seed import**: I'll auto-import the 52 members from the existing `seed.json` on first admin login (idempotent). Contribution rows from `seed.payments` and loans from `seed.loans` carried over as-is. OK?
4. **Scope of this turn**: I'll implement **Phases 1–5** in this turn (auth, member dashboard, admin dashboard, member CRUD, loan math). Phase 6 (Excel import/export + activity log UI) and Phase 7 polish in a follow-up turn so each is reviewable. OK?

Reply "go" (or with any changes) and I'll start with the migration.
