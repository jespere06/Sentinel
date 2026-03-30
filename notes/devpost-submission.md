# Devpost Submission Pack

## Do we need a published link?

Yes for this project.

The rules do not require Vercel specifically, but they do require a published link to the
project or application unless the submission is a dev tool, browser extension, or another
category where a public deployment does not make sense and you explain why.

Because Sentinel is a web application, the safest interpretation is:

- publish the app publicly
- include the public URL in Devpost
- keep the repository public

For Sentinel, Vercel is the simplest choice because:

- the app is already built with Next.js
- Auth0 callback URLs can point cleanly to the deployed domain
- reviewers can open the app immediately without any setup

## Suggested short Devpost description

Sentinel is a security-focused incident-response agent that uses Auth0 Token Vault to rotate a leaked GitHub secret without ever exposing provider credentials to the model. It pauses before dangerous writes, requires step-up authorization through Auth0, restores the same pending action after redirect, and then executes through a controlled proxy that injects credentials only at the server edge.

The project is centered on one high-risk workflow: a leaked production secret. Sentinel reads the incident context, proposes a remediation plan and rollback plan, pauses for approval, reconnects GitHub through Auth0 if needed, and then performs the GitHub secret rotation with a visible audit trail. The application also includes a secondary Vercel follow-up step to show multi-provider orchestration, while GitHub remains the primary real Token Vault proof point.

What makes Sentinel different is its security model. The LLM sees the intent and the outcome, but not the provider token. Auth0 Token Vault resolves the connected account token, and the blind proxy injects it only at execution time. This keeps credentials out of model-visible context, UI payloads, and agent logs while preserving a clear human approval boundary for dangerous actions.

## Suggested feature bullets

- Step-up authorization before dangerous writes
- Auth0 Token Vault for real GitHub connected-account execution
- Redirect-safe pause and resume with Redis-backed pending-action state
- Blind proxy execution so provider tokens never enter LLM-visible context
- Audit trail for request, approval, interruption, restore, injection, and execution
- Rollback-aware remediation plan for secret rotation

## Suggested published-link note

Publish Sentinel on Vercel unless you already have another public hosting target ready. For this
submission, a public deployment is not optional in practice because the app is a web product and
the Devpost rules ask for a published link to the project or application.

## Bonus Blog Post

Building Sentinel forced us to solve a practical agent-security problem instead of a toy chat problem: how do you let an AI system perform a dangerous action without letting the model hold the keys?

Our answer was to center the product around one memorable workflow: rotating a leaked GitHub secret. Sentinel reads the incident context, proposes a remediation plan and rollback plan, then pauses before any high-risk write. From there, Auth0 handles the step-up authorization flow, and the app restores the same pending action after redirect using signed OIDC state and Redis-backed session recovery.

The most important architecture decision was token blindness. We did not want the LLM to ever see a GitHub token, even temporarily. Instead, Sentinel runs provider writes through a controlled execution layer. Auth0 Token Vault resolves the connected-account credential, and the proxy injects it only at the edge when the write is about to happen. The model sees intent, policy, and results. It does not see raw provider credentials.

We also surfaced several useful integration lessons while building. The GitHub setup path was easy to misread because older OAuth App expectations and newer GitHub App guidance coexist in the docs. We also found that My Account API, client grants, refresh tokens, and the Token Vault token-exchange grant all matter for a full connected-account flow, but that chain is not obvious from a single quickstart. Another subtle issue was refresh-token ownership: the refresh token belongs to the web client, so the wrong Auth0 client in the exchange path breaks the flow even when the rest of the setup looks correct.

Sentinel ended up becoming more than a demo. It became a concrete pattern for high-risk agent actions: human approval first, Token Vault for delegated credentials, and a blind proxy so the model never gets direct access to secrets.

## Submission checklist

- Public GitHub repository URL
- Public deployed application URL
- Public video URL under 3 minutes
- Main text description filled in
- `## Bonus Blog Post` section included in the text description
- Feedback Survey completed with the Auth0 integration findings
- No secrets, `.env.local`, `.next`, `node_modules`, `.vercel`, PSDs, dumps, or scratch scripts in the repo

## What to emphasize in the video

- Sentinel proposes a dangerous remediation, but cannot execute immediately
- Auth0 step-up auth blocks the write path
- Auth0 Token Vault can interrupt the workflow and require a connected account
- The app resumes the exact same pending action after redirect
- GitHub secret rotation is executed without exposing the token to the model
- The audit trail proves the control path end to end

## Final repo hygiene checklist

- keep `.env.local` out of the repository
- keep `.next`, `node_modules`, `.vercel`, and local caches out of the repository
- keep scratch scripts, PSDs, and dumps out of the repository
- make sure `.env.example` contains only placeholders
- confirm the public repo still includes setup steps for Auth0, Upstash, GitHub App, and Vercel
