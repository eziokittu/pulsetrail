# PulseTrail — Technical overview

**Purpose:** An accessible, responsive monthly feedback loop for a 20-person fictional team. Manager and employee role demos make the evaluation possible without personal data or an external sign-in.

**Stack:** Next.js App Router and React (client-side dashboard), Node.js route handlers, Supabase Auth + PostgreSQL/PostgREST, and the Gemini API. Vercel is the deployment target. A lightweight server-only adapter accesses Supabase; no privileged key enters browser code.

**Data model:** Employees hold the fictional roster. Workspaces scope independent demos or Google identities. Reviews store one row per workspace, employee, and month, with a unique database constraint, rating checks, and a written comment. AI usage tracks daily quotas. RLS denies direct client access; server functions enforce role and workspace filters. HTTP-only signed session cookies, PKCE, same-origin checks, server-side validation, and minimal error messages protect the demo.

**Core flow:** Manager chooses month → rates quality, attendance, and teamwork (1–5) → writes a comment → optionally asks the coach → saves/upserts review → employee switches to their own timeline. The UI includes progress, search, filters, light/dark modes, responsive layouts, loading and error states.

**AI rationale:** Gemini is a writing coach, not a scoring or decision system. Explicit opt-in sends only fictional observations and manager-entered ratings (no employee identity). Structured feedback and a practical next step are returned for review and optional use. Timeouts, rate limits and malformed-response handling preserve the manual workflow. Free-tier availability and model behavior can vary.

**Tradeoffs and next steps:** Role switching is intentionally permitted only inside a fictional sandbox; production needs administrative onboarding, fixed identity-to-role mapping, organization membership, least-privilege database policies, audit logs, automated integration/access tests, retention policies, and privacy review before processing real employee data. Improve AI usage controls with organization-wide quotas and monitoring, and add export and review-cycle reminders.

**Verification:** Build and domain unit tests validate the application and rating/month calculations. Hosted end-to-end verification should cover manager save, employee isolation, OAuth callback and AI availability.
