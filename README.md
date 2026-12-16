# PulseTrail

A responsive monthly performance-review workspace built for a full-stack assessment. It uses fictional sample employees only.

## Run locally

1. Use Node.js 20.9+ and npm. Run `npm install`.
2. Create a Supabase project and run `supabase/schema.sql` in the SQL editor. The migration creates the data model, fictional seed records, workspace initialization and AI quota functions.
3. Copy `.env.example` to `.env.local` and fill the values from your own Supabase project and Gemini API key. Generate a signing secret with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.
4. For Google sign-in, enable the Google provider in Supabase, configure a web OAuth client with the Supabase callback, and allow `http://localhost:3070/auth/callback` in Supabase Auth URL Configuration.
5. Run `npm run dev`, then open http://localhost:3070. Run `npm test` and `npm run build` to verify.

## Demo workflow

- Open the manager demo, select a month, filter employees, and add or update a review (three 1–5 ratings and a written comment).
- Optionally use Feedback Coach to refine a fictional observation. It never changes scores or saves feedback automatically.
- Switch to the reviewed employee to see their personal monthly timeline and trends; switch back to manager to continue.
- Toggle light/dark mode. Demo role switching is an intentional assessment affordance, not enterprise RBAC.

## Deployment

Import this repository as a Next.js project in Vercel. Add all variables from `.env.example` as server environment variables; set APP_URL to the deployment's canonical HTTPS domain. Add the exact production callback in Supabase and set its Site URL. The Gemini API is optional: manual reviews remain usable when AI is disabled or quota is exhausted.

**Never commit .env.local, database keys, signing secrets, OAuth secrets, or real employee information.** All database reads/writes are server-side. The sample roster is shared but reviews are scoped to a signed per-visitor workspace; the employee route returns only the selected sample identity. Per-workspace quota protects the optional AI endpoint.

See [technical notes](docs/technical.md) for architecture, AI rationale, and limitations.

### Manager analytics and AI
- Open Analytics to view coverage and submitted rating trends, dimension averages, rating distributions, and department review completion. Neither missing reviews nor unavailable values are treated as zero.
- Optional Gemini Feedback Coach analyzes draft wording and suggests improved feedback; AI review insights summarizes anonymous aggregate metrics. Both share daily app limits (5 per workspace, 20 globally) and never decide employment outcomes. Only use a Gemini free-tier project with billing disabled.
- The navy/gold palette is inspired by Crystal Group's corporate brand; the PulseTrail interface and product identity are original.
