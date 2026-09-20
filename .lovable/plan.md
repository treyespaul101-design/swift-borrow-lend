# Best Duo Sinking Fund rebrand and reliability pass

## What will change
- Add the supplied piggy-bank logo as a real app asset, use it in both sidebar/header brand slots, and derive the browser favicon from it.
- Rename all visible and browser/share metadata branding to **Best Duo Sinking Fund**, without changing financial data or calculations.
- Replace purple/blue brand accents with a semantic gold/amber system across shared styling, buttons, cards, status accents, and charts. Green remains positive; red remains alerts only. The dark finance dashboard stays the default while existing theme functionality remains available.
- Repair and verify every admin sidebar destination: Dashboard, Members, Outsider Borrowers, Personal Loans, Payments, Interest Reminders, Overdue Loans, Reports & Analytics, Backup, and Activity Logs.
- Confirm compatible icons from the installed icon set and replace any unsupported icon if needed.
- Make the admin shell and dashboard phone-safe: drawer navigation, single-column cards, non-clipping chart controls, readable legends, and constrained widths.
- Give both dashboard charts coordinated loading placeholders, branded empty states, accessible formatted tooltips, and gold-led chart styling.
- Complete route-specific browser and sharing metadata for every visible page.

## Validation
- Run focused source checks and the existing automated build checks.
- Test navigation and dashboard behavior in the live preview at desktop and phone widths.
- Verify the drawer, each sidebar link, chart loading/empty behavior where reproducible, tooltips, logo, favicon, and absence of old branding.

## Technical details
- Preserve all existing server functions, query shapes, formulas, database records, and editing permissions.
- Use shared semantic theme variables instead of page-specific hardcoded brand colors.
- Keep the supplied SVG unchanged as the canonical mark; use a resized/padded favicon copy only if browser compatibility requires it.
