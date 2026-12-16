# PulseTrail - Technical overview

**Purpose:** A responsive monthly feedback loop for a fictional team of 20. Managers record three ratings and a comment; employees see their own history. Google sign-in and no-sign-in demo roles are both available.

**Architecture:** Next.js App Router and React, Node.js route handlers, Supabase Auth + PostgreSQL/PostgREST, Gemini Flash family free tier (configured Flash-Lite), and Vercel. Server-only database adapter, HTTP-only signed session cookies, OAuth PKCE, same-origin checks, input validation, per-visitor workspaces, and database constraints. No privileged keys are shipped to the browser.

**Data model and workflow:** Employees, workspaces, reviews, AI usage. A unique review row per workspace, employee and month stores 1-5 output quality, attendance, teamwork, comment, and timestamps. Managers can create/update reviews and filter the roster; employees see only their selected fictional identity's timeline. Analytics show monthly completion, six-month trends, rating distribution, dimension averages and department coverage. Missing reviews never count as zero ratings.

**Why AI:** Feedback Coach assesses draft wording for tone and clarity, rewrites fictional notes constructively, and suggests a next step for human approval. Manager Insights interprets anonymous team-level metrics (not names, comments or individual reviews), identifies coverage limitations, and suggests a review-process improvement. It never scores personnel or makes employment decisions. Optional consent, 5 calls/workspace/day and 20 globally/day, Gemini free-tier only, preserved manual workflow on quota/error, with explicitly non-AI local analytics and writing guidance.

**Tradeoffs and next steps:** Demo role switching is intentional; real HR deployment would require fixed role assignment, organizational onboarding, least-privilege access, audit trails, monitoring, retention, review of privacy requirements and stronger integration tests. Never send real or sensitive employee details to a free AI service. Add executive reporting exports, review-cycle reminders and organization-level configuration after validation.

**Validation:** Unit tests cover review validation, metrics, missing data, and removal of identifiers from AI aggregate data. Production build verifies compilation. Hosted verification must cover role entry, save/edit, history and access isolation, themes, Google OAuth and both AI workflows.
