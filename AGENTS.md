# Project rules
- All privileged server functions must call the shared server-only authorization helper before using the service-role client; browser state never proves identity.
- Custom sign-in uses expiring encrypted HttpOnly partitioned cookies with a configured SESSION_SECRET, and revalidates the current credential version and active status on every protected request.
- Financial history is append-only: existing financial mutations and deletions remain blocked until a non-destructive correction workflow is explicitly requested.
- Security and calculation regression tests live in src/test and run with bun run test; keep Vitest isolated from the application bundler to make checks predictable.
- Financial reads use activeRead, including embedded relationships, to exclude append-only correction originals consistently; corrections run in one database transaction.
