# COBBA Budget

Salary budgeting with React, TanStack Start and Supabase.

## Development

Use Node.js 22 and npm. Copy .env.example to .env.local and fill in your own Supabase URL and public publishable key. Run npm ci, then npm run dev.

## Deploy to Vercel

1. Push this source to GitHub and import the repository in Vercel.
2. Select TanStack Start, Node.js 22.x, install command npm ci, and build command npm run build. Leave the output directory at the framework default. Nitro generates .vercel/output containing server functions and static assets. Do not override it with dist or add SPA rewrites.
3. Create and connect a Supabase project through Vercel Storage / Marketplace. The app automatically maps the integration's SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY into public Vite settings. If configuring manually, set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY for Production and Preview before building. For authenticated server functions also set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY to matching values. Redeploy after changing build-time variables. Never put a service-role key in a VITE_ variable.
4. In Supabase Authentication URL settings, set Site URL to your production HTTPS origin. Allow https://YOUR_DOMAIN/auth, https://YOUR_DOMAIN/budget, and https://YOUR_DOMAIN/reset-password as redirect URLs. Add localhost and specific preview origins as needed.
5. Enable Google in Supabase Authentication Providers with your own Google OAuth client ID and secret. Register the callback URL shown by Supabase (https://YOUR_PROJECT.supabase.co/auth/v1/callback) in Google Cloud.
6. Deploy and test signup and confirmation, email login, Google login, password reset, budget creation, expense entry, refreshing /budget, and sign-out.

Vercel hosts the application. Supabase provides accounts and the database. Use a Supabase project you control. For a fresh project, apply drizzle/migrations/0000_create_budget_tables.sql once through the Supabase SQL editor. This creates the tables and owner-scoped row-level security policies. Do not rerun it on a project with existing tables. If changing projects, migrate existing users and data separately before switching environment variables; frontend deployment does not transfer them.

DATABASE_URL is only for local Drizzle migration tools. It is not needed by the deployed app. No cron jobs are configured; the optional cron authentication helper uses CRON_SECRET.

## Validation

Run npm test, npx tsc --noEmit, and npm run build. The checked-in .npmrc preserves the existing dependency graph without installing conflicting optional peers from unused form resolvers.

The app uses the official TanStack Start and Nitro Vite plugins with Nitro's vercel preset. See [Vercel documentation](https://vercel.com/docs/frameworks/full-stack/tanstack-start).

## Optional cPanel export

npm run build:cpanel creates dist/cpanel. Upload only its contents, including .htaccess, to an Apache document root. Supabase configuration and redirect URLs are still required. Vercel uses the default build.
