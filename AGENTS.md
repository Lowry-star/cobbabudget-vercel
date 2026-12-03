## Budget architecture
- Keep budget arithmetic in `src/lib/budget.ts` with focused tests, so money totals and split rounding stay consistent.
- Private budget reads run in the client-only authenticated route using React Query and the generated browser client; owner-scoped RLS enforces data isolation.
- Keep budget UI in `src/components/budget` and shared colors/fonts in `src/styles.css`, so every screen uses the same money fields and theme.
- The public root redirects into the usable budget flow; the protected layout sends signed-out visitors to the account page.
- Keep cPanel export opt-in through the `cpanel` Vite mode using TanStack Start's SPA shell and `scripts/prepare-cpanel.ts`; upload only `dist/cpanel`, because shared Apache hosting cannot run app servers or hold server secrets.
