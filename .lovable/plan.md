# Dashboard Depth, Alerts, and Principal Credit

## Scope
Implement the three confirmed changes without changing the chart library, full-month interest behavior, the default 5% monthly rate, or automatic settlement behavior.

## Implementation

### 1. Dimensional Fund Breakdown donut
- Keep the existing Recharts donut, gradients, glow, tooltip, loading state, and empty state.
- Draw a darker, slightly larger duplicate ring behind the main donut and shift it downward to create a beveled 2.5D base.
- Track the selected slice index for mouse hover and mobile tap/focus.
- Render the selected main slice with a slightly larger radius, brighter treatment, and smooth transition; clear selection when interaction ends.
- Configure the main donut’s built-in load animation to grow from the center with a confident eased duration. Keep the base ring non-interactive.

### 2. Dashboard overdue summary and interest notifications
- Compute overdue member and outsider loans from the dashboard’s existing reports data using the same loan-state calculation as the Overdue Loans page.
- Expand the dashboard mini-stat section from three to four responsive cards.
- Add an **Overdue Loans** card showing the overdue loan count as the main value and the combined remaining principal plus interest due as the amount at risk. Use destructive styling only for this alert card.
- Reuse `getAdminOverview` in the notification bell, matching the Interest Reminders page’s query and cache key.
- Add due-soon/overdue interest items ahead of recent member and outsider activity, including borrower name, due date, amount, borrower type, and a link to the relevant profile. Keep the dropdown concise and deduplicate query work through the shared cache.

### 3. Principal overpayment credit
- Extend `LoanState` with `creditBalance`.
- During chronological payment processing, apply principal only up to the remaining balance and accumulate every excess principal amount into `creditBalance` across events.
- Do not use this credit against interest, future loans, or any other balance; it remains display-only for manual settlement.
- Preserve full-month accrual, payment ordering, advance-interest handling, and the 5% fallback exactly as they are.
- Surface **Principal Overpayment Credit** wherever member and outsider loan figures are already summarized or detailed, including member profiles, outsider profiles, individual loan sections, reports, and exported report/backup rows.
- Include credit totals in list/report aggregates where those screens already summarize loan balances, without subtracting the credit from outstanding principal or available funds.

## Validation
- Add focused loan-math coverage for one overpayment, multiple accumulated overpayments, exact payoff, and confirmation that interest behavior is unchanged.
- Verify dashboard loading/empty states, donut animation, mouse hover, keyboard focus, and mobile tap interaction.
- Verify the four-card dashboard layout on phone and desktop.
- Verify overdue count/amount against the Overdue Loans page and notification links against Interest Reminders.
- Verify member and outsider profile/details, reports, and export output show the same credit balance without automatically applying it.
