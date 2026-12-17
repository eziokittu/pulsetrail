# PulseTrail

A responsive workspace for monthly performance reviews, member feedback, team analytics and AI-assisted annual appraisals.

Production: https://pulsetrail-crystalgroup.vercel.app/

## Setup

1. Use Node.js 20.9+ and run `npm install`.
2. Create a Supabase project. Run `supabase/schema.sql` first, followed by `supabase/workspaces.sql`. For an existing PulseTrail database, apply only the second migration.
3. Copy `.env.example` to `.env.local`, populate the Supabase keys, a random 32+ character session signing secret, and optional Gemini API key. Never commit these secrets.
4. Enable the Google OAuth provider in Supabase and configure the Google OAuth client callback. Allow the local and production `/auth/callback` URLs. Set APP_URL to the environment's canonical domain.
5. Run `npm test` and `npm run build`. Start locally via `npm run dev` (port 3070).

## Workspaces

- Google-authenticated users create a real workspace or join one when a manager adds their verified email. Up to five memberships per address, including invitations. Roles are scoped to each workspace. Membership is created immediately; Google authentication accounts are created only on first sign-in. Managers can copy a link or invitation message, open a BCC email draft after bulk addition, or email a link from each member row. No email is sent automatically.
- Managers can change workspace details, add up to ten new addresses per import, update member details and roles, remove members and delete workspaces. Removal deletes that member's reviews. The last manager must assign another manager before leaving, except when they are the final member and explicitly confirm deleting the workspace. Members may leave their own workspace.
- Members can view only their own reviews and update their display name. Real records are never seeded with fictional reviews.
- The dedicated `/demo` route uses a separate signed demo cookie and fictional records. Its role switch cannot grant access to real data.
- Review scores are required; written feedback is optional. Review saves run independently in the background so managers can continue reviewing other team members. Each review is persisted with a local tone estimate first; Gemini refinement is scheduled after the API response when available. A version check prevents older AI results replacing newer edits. Failed saves keep their draft in memory with retry and discard controls.
- Team insights are manager-only, with charts, score filters and automatic Gemini summaries enabled by default for eligible cohorts. Managers can turn automatic analysis off; monthly and annual requests send aggregate counts and ratings (not names or feedback), require at least three reviewed members, and retain a clearly labelled local fallback. Automatic attempts are limited per period type per browser session/day; the server enforces shared daily quotas.
- Annual appraisal compares current team members using equally weighted submitted monthly ratings, with at least three reviewed months required to rank, ties sharing ranks, year and department filters, and explicit coverage. Gemini explains workspace-wide aggregate performance patterns, limitations and calibration steps. Scores describe recorded reviews, not employment recommendations.

## Deployment

Set all variables in Vercel server-side, apply the database migrations before deploying, and use a Google OAuth client with its authorized callback. Run the hosted demo smoke test via:

```powershell
$env:PULSETRAIL_URL='https://pulsetrail-crystalgroup.vercel.app'
node scripts/smoke-hosted.mjs
```

Add `--ai` to test optional Gemini insights. Google login and member access must also be tested interactively with separate accounts. The application's AI quota is shared across feedback analysis and team insights (five daily requests per workspace, twenty globally); no paid fallback is used.

Google branding is configured in the Google Auth Platform. Changing the Supabase callback hostname requires a supported custom domain/vanity subdomain and corresponding OAuth configuration.
