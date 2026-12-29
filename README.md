# HangIn

## Deploy to GitHub Pages

The repository includes a GitHub Actions workflow that builds the Vite app and publishes the `dist` folder. Push to the `main` branch, then in **Settings → Pages** set the publishing source to **GitHub Actions**. The first run can also be started from the repository's **Actions** tab.

The workflow sets the correct base path for both project pages and custom domains, and publishes a route fallback so links such as server and profile pages can load directly.

For local development, run `npm install` once and then `npm run dev`.

## Message translation

The Translate action under incoming direct and server messages calls the `translate-message` Supabase Edge Function, which uses the free LibreTranslate public instance. Deploy it with `supabase functions deploy translate-message`. Users can choose their translation language in Settings → Language. Message text is sent to the public translation service when someone presses Translate; public service availability and request limits can vary.

## Signup count and CAPTCHA

Copy `.env.example` to `.env` and set `VITE_TURNSTILE_SITE_KEY` to the public site key from a Cloudflare Turnstile widget. `EXPO_PUBLIC_TURNSTILE_SITE_KEY` is also accepted for local development. In Supabase Dashboard, open **Authentication → Bot and Abuse Protection**, enable CAPTCHA, select Turnstile, and enter that widget's secret key. The Auth form requires a completed challenge for signup, password sign-in, and password reset. For GitHub Pages, add the public site key as the `VITE_TURNSTILE_SITE_KEY` repository Actions secret; the deploy workflow checks that it exists and injects it into the production build.

The signup screen shows the live account count against a 50,000 member community goal. Apply the migration `20261225120000_signup_counter_and_message_capacity.sql` to install its public count RPC and message-space cleanup. Before each server, direct, or group message insert, the database checks `pg_database_size(current_database())`; at 90% of the configured database quota, it clears all three message tables. The default quota is 500 MB, matching Supabase Free's included database-size quota. If the project uses another plan, update `public.site_message_storage_limit.max_database_bytes` and `cleanup_ratio` to match its database quota. PostgreSQL database size is distinct from provisioned disk usage and WAL size.

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
