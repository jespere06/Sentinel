# Sentinel Auth Roadmap

This is a planning document. For the current implemented state of the repository, prefer:

- `README.md`
- `notes/auth0-real-integration.md`
- `notes/devpost-positioning.md`
- `notes/devpost-submission.md`

Build a credible Auth0-first security workflow around one memorable incident-response path:

- step-up authorization for high-risk actions
- token blindness through a controlled execution layer
- pause and resume across Auth0 redirects
- one GitHub Token Vault remediation path plus a secondary Vercel follow-up

This roadmap is intentionally optimized for a tight, time-boxed build, not for a broad platform.

## North Star

Sentinel is an incident-response agent for engineering and security teams.

The only workflow that matters for the MVP:

1. The user asks Sentinel to remediate a leaked production secret.
2. Sentinel reads a GitHub issue or pasted incident context.
3. Sentinel proposes a precise action plan and rollback plan.
4. Sentinel pauses before high-risk writes and asks for Auth0 step-up authorization.
5. The user completes the Auth0 flow.
6. Sentinel resumes the exact same thread from Redis-backed state.
7. A controlled proxy injects provider tokens without exposing them to the LLM.
8. Sentinel rotates a GitHub secret through Auth0 Token Vault, can follow up by updating a Vercel environment variable, and records an audit trail.

If a reviewer remembers only one sentence, it should be:

"Sentinel fixes a leaked secret through Auth0 Token Vault, requires step-up auth before dangerous writes, and keeps provider tokens hidden from the LLM."

## Architecture Reality Check

Sentinel currently uses:

- Next.js App Router routes
- Redis-backed pending-action and callback state
- a custom deterministic workflow/checkpoint model
- Auth0 Token Vault for the GitHub connected-account path

Sentinel does **not** currently use LangGraph. Older planning language referenced LangGraph-style pause/resume semantics, but the implemented flow is a custom workflow state machine layered on Next.js routes and Redis.

## What Auth Must Prove

Auth is the critical differentiator, so the roadmap is successful only if it proves all of the following:

- a real Auth0 redirect and callback flow works with the actual tenant
- a pending high-risk action survives redirect and is restored after callback
- step-up authorization gates dangerous writes
- tokens are never placed in LLM-visible context, logs, or UI
- the same thread resumes after callback with enough context to continue
- the audit trail clearly shows request, approval, callback, resume, and execution

## Operating Constraints

- Submission deadline: April 6, 2026 at 5:00 PM Pacific Time
- Real build window: about 8 days from March 29, 2026
- Requirement to win: visible, real use of Auth0 Token Vault
- Highest project risk: incomplete or evolving public SDK/docs for Auth0 AI Agents and Token Vault
- UX assumption: full-page redirect is acceptable; popup or iframe is not assumed
- State assumption: Redis only for session handover; no Postgres in MVP
- Scope rule: one killer workflow beats a broad platform

## Non-Negotiable Architecture Decisions

- Use deterministic workflow checkpoints for interrupt and resume.
- Use Redis for redirect handover and callback recovery.
- Treat Auth0 redirect plus rehydration as the default UX.
- Use a `VaultProvider` abstraction:
  - `MockVaultProvider` for fast local development
  - `Auth0VaultProvider` for real integration validation
- Use a server-side `Security Manifest` that maps tools to scopes, providers, risk, and allowed domains.
- Use a controlled proxy or egress gateway so provider tokens never enter LLM-visible context.
- Use standard OAuth scopes plus application-side enforcement if RAR is unavailable or unclear.
- Persist only the minimum session and pending-action state required to resume safely.

## Explicit De-Scoping

Do not spend limited build time on these unless the full happy path already works:

- Postgres
- popup or iframe auth experiments beyond a tiny spike
- generalized multi-tool marketplace features
- multicloud support
- a full policy engine
- more than one flagship workflow
- perfect resource-level least privilege if the docs do not support it clearly
- background jobs that are not directly part of the live demo

## Milestones

| Milestone | Deadline | Required Outcome |
| :--- | :--- | :--- |
| M1 | End of Day 1 | Real Auth0 redirect and callback validated, or the integration gap is precisely documented |
| M2 | End of Day 3 | Deterministic workflow interrupt and Redis resume work with one pending action |
| M3 | End of Day 5 | Manifest plus controlled proxy plus one real write path are working |
| M4 | End of Day 7 | Full happy path runs locally end to end |
| M5 | End of Day 8 | Walkthrough, project copy, repo setup, and deployment are submission-ready |

If `M1` fails, narrow scope immediately. Do not continue building on assumptions.

## Build Order Starting Now

This is the exact auth-first order of execution.

1. Validate the real Auth0 login and callback path with the actual tenant.
2. Introduce the `VaultProvider` boundary so all downstream work stays SDK-agnostic.
3. Persist pending action state in Redis before redirect.
4. Sign and validate OIDC `state` with thread and session linkage.
5. Restore the pending action and thread after callback.
6. Add a visible step-up approval card in the UI.
7. Pause and resume the workflow around high-risk writes.
8. Route provider writes through the manifest and controlled execution layer.
9. Add audit events that make the security story visible in the product.

Anything that does not contribute to these nine steps is secondary.

## Day 1 Playbook: Reach M1 or Pivot

The goal of Day 1 is not feature velocity. The goal is truth.

### T1.1 Validate real Auth0 Token Vault integration

Type: spike
Critical: yes
Target: 6 hours

Outputs:

- `notes/auth0-real-integration.md`
- a minimal login or authorization start route
- a minimal callback route
- a short list of what is confirmed, unclear, blocked, or impossible

Acceptance:

- start the Auth0 flow from the app
- receive the callback successfully
- recover enough state to continue the logical session
- identify whether Token Vault participation is real, partial, or blocked

Hard-stop questions to answer by end of day:

- Can Sentinel reliably return to the same pending action after callback?
- Can the real Auth0 path be shown clearly without hand-waving?
- Is Token Vault usable in at least one provider path?
- What has to be mocked, and what must stay real to remain credible?

Exit rule:

- if yes, proceed
- if partial, continue with a narrowed but real path
- if no, document the gap and pivot aggressively before writing more infrastructure

### T1.2 Create `VaultProvider`

Type: build
Critical: yes
Target: 4 hours
Depends on: T1.1

Outputs:

- `src/auth/vault_provider.ts`
- `src/auth/mock_vault_provider.ts`
- `src/auth/auth0_vault_provider.ts`

Acceptance:

- the app can swap mock and real implementations behind one interface
- graph and tools do not depend directly on Auth0 SDK details

### T1.3 Build Redis session bridge

Type: build
Critical: yes
Target: 4 hours

Outputs:

- `src/server/session-bridge.ts`

Acceptance:

- save session state before redirect
- recover state after callback using a stable session or thread identifier

### T1.4 Build minimal Sentinel shell

Type: build
Critical: yes
Target: 4 hours

Outputs:

- `src/app/page.tsx`
- `src/components/chat-shell.tsx`
- `src/components/consent-card.tsx`

Acceptance:

- the user can submit incident text or a GitHub issue URL
- the UI can display a pending high-risk action
- the UI can surface an approval CTA clearly

### T1.5 Restore pending action after callback

Type: build
Critical: yes
Target: 5 hours
Depends on: T1.1, T1.3, T1.4

Outputs:

- `src/app/api/auth/callback/route.ts`
- `src/server/pending-actions.ts`

Acceptance:

- after redirect, the user returns to the same logical session
- the UI shows a resumable pending action instead of a blank screen

### T1.6 Optional popup or iframe reality check

Type: spike
Critical: no
Target: 2 hours max
Depends on: T1.1

Outputs:

- one short note documenting whether popup or iframe mode is real or dead

Exit rule:

- if unsupported or unclear, commit to full-page redirect and stop exploring it

Sprint 1 exit criteria:

- the real Auth0 path has been tested
- the app shell exists
- Redis handover works
- redirect is accepted as the default UX

## Detailed 8-Day Execution Plan

### Sprint 1: Reality Check and Skeleton
Days 1-2

Goal: validate the real Auth0 path first, then build only around confirmed facts.

- Finish T1.1 through T1.5.
- Keep T1.6 optional and time-boxed.
- Write down every SDK and docs surprise while it is fresh.

### Sprint 2: Agent State and Consent Flow
Days 3-4

Goal: make the agent pause, request authorization, and resume reliably.

#### T2.1 Define workflow state schema

Outputs:

- `src/graph/state.ts`

State must include:

- messages
- thread id
- pending action
- authorization status
- audit context
- rollback plan

Acceptance:

- the state object contains enough information to stop and resume without ambiguity

#### T2.2 Implement interrupt and resume nodes

Outputs:

- `src/graph/nodes.ts`
- `src/graph/graph.ts`

Acceptance:

- the graph pauses before dangerous writes
- the graph resumes with the same thread id after callback

#### T2.3 Sign and validate OIDC `state`

Outputs:

- `src/server/oidc-state.ts`

Acceptance:

- `state` contains thread or session linkage plus tamper protection
- invalid, replayed, or stale state is rejected cleanly

#### T2.4 Build action summary and consent UX

Outputs:

- approval UI that shows:
  - what Sentinel wants to do
  - why the action is high risk
  - which providers are affected
  - what rollback will look like

Acceptance:

- a reviewer can understand the risk and approval step in seconds

#### T2.5 Implement incident parser for GitHub issue context

Outputs:

- `src/tools/github-read.ts`
- `src/server/incident-parser.ts`

Acceptance:

- Sentinel can convert a GitHub issue or pasted incident text into a structured remediation intent

#### T2.6 Add audit events for pause and resume lifecycle

Outputs:

- `src/server/audit-log.ts`

Acceptance:

- the audit trail clearly shows:
  - request received
  - action proposed
  - auth required
  - callback received
  - execution resumed

Sprint 2 exit criteria:

- Sentinel can pause and resume one real session flow
- the pending action survives redirect
- the consent UX is understandable and credible

### Sprint 3: Secure Execution Layer
Days 5-6

Goal: make the high-risk execution path credible, secure, and visible.

#### T3.1 Implement server-side Security Manifest

Outputs:

- `config/security-manifest.json`
- `src/server/security-manifest.ts`

Manifest must map:

- tool id
- provider
- required scopes
- allowed destination domains
- whether step-up is required

Acceptance:

- every risky tool invocation can be checked against policy before execution

#### T3.2 Build forward proxy with egress filtering

Outputs:

- `src/server/egress-proxy.ts`

Acceptance:

- outbound requests are restricted to approved domains
- provider tokens stay outside LLM-visible context
- blocked destinations create explicit audit errors

#### T3.3 Implement GitHub write path

Outputs:

- `src/tools/github-update-secret.ts`

Acceptance:

- once authorization is satisfied, Sentinel can update one GitHub secret through the controlled execution layer

#### T3.4 Implement Vercel env update and deploy path

Outputs:

- `src/tools/vercel-update-env.ts`
- `src/tools/vercel-deploy.ts`

Acceptance:

- Sentinel can update one environment variable and trigger one deployment in the controlled path

#### T3.5 Add rollback plan and idempotency keys

Outputs:

- `src/server/rollback-plan.ts`
- `src/server/idempotency.ts`

Acceptance:

- every multi-step action records rollback intent before execution
- retrying a resumed flow does not double-apply writes

#### T3.6 Run prompt-injection and SSRF safety drill

Outputs:

- `notes/security-drill.md`
- one blocked request example that is easy to understand

Acceptance:

- a malicious or off-manifest destination is visibly rejected by policy

Sprint 3 exit criteria:

- one secure execution path works through manifest plus proxy
- token blindness is demonstrable
- SSRF and policy enforcement are visible in logs

### Sprint 4: Demo, Submission, and Polish
Days 7-8

Goal: turn the technical path into a winning submission.

#### T4.1 Stabilize the single happy path

Acceptance:

- the same scripted flow succeeds repeatedly without manual fixes

#### T4.2 Add graceful failure states

Must cover:

- auth denied
- callback mismatch
- provider write failure
- resumed session expired

Acceptance:

- failures are understandable and do not destroy the thread narrative

#### T4.3 Polish UI for operators and reviewers

Focus on:

- clean incident timeline
- clear pending action summary
- explicit scopes and providers affected
- strong audit log visuals

#### T4.4 Record the product walkthrough

Video structure:

1. show the leaked-secret problem and why it is dangerous
2. show Sentinel proposing the remediation and rollback plan
3. show step-up auth, redirect, and resume
4. show secure execution through the proxy
5. show audit proof that token blindness held

#### T4.5 Finish the project package

Deliverables:

- English project description
- public repo with setup instructions
- deployed link
- bonus blog section
- developer-experience feedback for the Auth0 team

Sprint 4 exit criteria:

- the value is understandable in under 60 seconds
- the video shows the innovation clearly
- the repo and description are submission-ready

## Auth-Specific Acceptance Tests

These are the minimum tests that matter for the auth story:

- start the Auth0 flow from a pending action
- callback arrives with signed and valid `state`
- Redis restores the correct thread and pending action
- expired or invalid `state` is rejected
- denied authorization produces a clean UI state
- resumed execution keeps the same logical audit trail
- provider tokens never appear in model messages, UI, or logs

## Visibility Plan

Good security is invisible, so the product must make it visible on purpose.

### Split-screen walkthrough tactic

Record the product UI on one side and a terminal tailing logs on the other.

Show these moments clearly:

- approval is required because the action is high risk
- callback was received and mapped back to the same thread
- the manifest approved the provider call
- the proxy injected the provider credential without exposing it to the LLM
- blocked destinations fail loudly if the policy disallows them

Ideal log language:

- `[AUTH] Step-up required for github.update_secret`
- `[CALLBACK] Restored thread <id> from signed state`
- `[MANIFEST] Approved github.com for tool github.update_secret`
- `[PROXY] Injecting provider credential (hidden from model)`
- `[POLICY] Blocked destination outside allowlist`

### UI moments the reviewer must see

- the action summary card
- why the action is considered high risk
- which providers are affected
- the rollback plan
- the resumed timeline after callback

## Auth0 Feedback and Bonus Content

The build should capture developer-experience feedback as a byproduct, not as an afterthought.

Create a short notes template while building:

- what docs were clear
- what docs were missing
- what API or SDK behavior was surprising
- where state restoration was hard
- what was unclear about Token Vault, scopes, or redirects
- what feature would have reduced integration time the most

This feeds two outputs:

- a project section called `Developer Experience Feedback for Auth0 Team`
- a bonus blog post about building token blindness and redirect rehydration with Auth0 plus a custom workflow state machine plus Redis

Suggested blog angle:

"Building Sentinel: Solving step-up auth, token blindness, and redirect rehydration with Auth0 AI Agents."

## Pivot Rules

If the real Auth0 integration is partially blocked:

- keep Auth0 and Token Vault real in the loop if at least one provider path works
- narrow from `GitHub + Vercel write` to `GitHub write + Vercel simulated follow-up` only if necessary
- do not claim RAR, iframe support, or native proxy behavior unless demonstrated
- prefer one smaller real integration over a broader mocked story

If the Vercel path becomes unstable:

- keep GitHub as the required real write path
- turn Vercel into a visible follow-up action with a simulated completion if that preserves credibility

If Redis resume becomes fragile:

- reduce state surface to only thread id, pending action id, auth status, and audit context
- do not add more persistence layers

## Risks and Mitigations

| Risk | Impact | Mitigation |
| :--- | :--- | :--- |
| Real Auth0 behavior differs from the mock | catastrophic | validate on Day 1 and isolate behind `VaultProvider` |
| Full-page redirect hurts UX | high | optimize rehydration and show a strong pending-action summary after callback |
| RAR is unavailable | medium | use standard scopes plus strict server-side manifest enforcement |
| Cross-domain flow is too large | high | reduce to one GitHub write plus one Vercel write only |
| Token proxying is unclear | high | do not claim native Auth0 proxying; demonstrate server-controlled egress enforcement instead |
| Scope creep | catastrophic | ship only the leaked-secret remediation workflow |

## Definition of Done

The roadmap is complete only when all of this is true:

- Auth0 Token Vault is visibly part of the working flow
- one end-to-end remediation path works in the video
- consent and step-up are obvious to the reviewer
- tokens are never shown in agent-visible logs or UI
- the callback restores the same logical thread
- the audit trail proves request, approval, resume, and execution
- the repo explains setup clearly
- the deployed app is reachable, or any deployment gap is explained honestly
- the video is under 3 minutes
- the blog bonus section is materially different from the project summary
- the Auth0 feedback section captures SDK and docs friction clearly

## Daily Question

Do not ask, "What else can Sentinel do?"

Ask:

"Can we prove one high-risk action chain, with Auth0 in the loop, clearly and credibly enough that the architecture speaks for itself?"
