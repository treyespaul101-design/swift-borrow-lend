# Fund Breakdown and Lender Backlog

## Scope
Complete the dashboard chart update, outsider borrower access, the missing Payments ledger entry point, and lender-only streamed financial Q&A. Preserve all existing loan rules, real computed figures, gold-led branding, and admin/borrower separation.

## Implementation

### 1. Fund Breakdown chart and read-only summary
- Keep the existing five computed categories: Available, Members, Outsiders, Personal, and Interest. Do not add editable percentages or totals.
- Refine the existing dimensional donut with stronger slice separation, cleaner light-to-deep gradients, restrained glow, the current beveled base, entrance animation, and hover/tap/focus pop.
- Use only semantic brand/chart tokens; retain green for Available, distinct gold-family treatments for lending categories, and no red unless showing an alert.
- Build one shared breakdown array containing each category’s name, amount, color, and percentage so the chart, table, tooltip, and copied text cannot diverge.
- Add a read-only table beside the chart on desktop and below it on mobile with Category, Percentage, and Amount columns.
- Add a **Copy Summary** button using the existing button component. Copy each category’s percentage and peso amount plus the real Total Fund Collected, with success/failure feedback.

### 2. Outsider borrower portal access
- Add a unique outsider access-code column through a database migration, keeping outsider tables private and service-only as they are today.
- Generate an access code when an outsider is created, allow the lender to view/copy or update it from the outsider profile, and exclude it from reports and general search results.
- Extend the existing sign-in screen and stored access type with an `outsider` option matching the member-code flow.
- Add a narrowly scoped server lookup and dashboard query that validate outsider ID plus access code before returning only that outsider’s profile, loans, and payments.
- Extend the existing borrower page structure for member and outsider data rather than creating a separate visual experience. Outsiders will see their own loans and payment history, but no member contributions or referred-borrower section.
- Replace manual loan calculations on the borrower page with `computeLoanState`, showing remaining principal, interest due, advance interest, principal overpayment credit, payment history, and a prominent next interest due date.
- Update layout guards, borrower header labels, sign-out cleanup, and redirects so both member and outsider sessions reach the borrower portal while lender pages remain admin-only.

### 3. Payments ledger entry point
- Reuse the already-working payment forms on member and outsider loan cards; do not duplicate payment business logic in the ledger.
- Preserve borrower and loan identifiers in ledger rows, make borrower names actionable, and add a clear per-row **Record Payment** link to the correct existing profile and loan.
- Add stable loan anchors on member and outsider profile cards so ledger links open the exact loan’s payment form area.
- Keep immediate cache refresh behavior already present after submission.

### 4. Lender-only financial Q&A
- Add the TanStack Lovable AI adapter and use the provisioned server-side key only inside a server handler.
- Add an admin-only sidebar page with a focused chat transcript, question input, send/stop states, suggested factual questions, and streamed answers.
- Before every answer, query the complete current small dataset: members, outsiders, contributions, loans, payments, personal loans, reminders, overdue status, and fund totals.
- Derive balances and credits with the same app calculations, then provide a compact factual context to the model with strict instructions to use only supplied data, show relevant amounts/dates, and explicitly say when the data cannot answer a question.
- Stream the answer from the server to the page. Do not add embeddings, retrieval infrastructure, borrower access, or persistence of chat history.

## Technical details
- Add one migration for `outsider_borrowers.access_code` with a unique index; preserve existing restrictive RLS and service-role access.
- Use a server-only TanStack endpoint/function for AI streaming and validate question length and shape with Zod.
- Add unique metadata for the new lender Q&A route.
- Use existing query keys and invalidate only affected borrower, reports, overview, and payment queries.

## Validation
- Verify the chart table, tooltip, copied summary, and donut all use identical amounts and percentages, including zero-data behavior.
- Verify chart/table stacking at phone width and side-by-side layout on desktop without overflow.
- Verify outsider code creation, login, inactive rejection, borrower-only data isolation, sign-out, and credit/interest calculations.
- Verify Payments ledger links land on the correct member/outsider loan and that a recorded payment updates history and balances without reload.
- Verify Q&A streams, uses current figures, refuses unsupported claims, is absent from the borrower portal, and handles AI/network errors clearly.
- Run focused type checks/tests and browser checks for lender and both borrower access modes.
