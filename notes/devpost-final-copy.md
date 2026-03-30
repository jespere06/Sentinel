# Devpost Final Copy

Use this file as the ready-to-paste version for the Devpost project description.

## Main Description

Sentinel is a security-focused incident-response agent that uses Auth0 Token Vault to rotate a leaked GitHub secret without ever exposing provider credentials to the model. It pauses before dangerous writes, requires step-up authorization through Auth0, restores the same pending action after redirect, and then executes through a controlled proxy that injects credentials only at the server edge.

The project is centered on one high-risk workflow: a leaked production secret. Sentinel reads the incident context, proposes a remediation plan and rollback plan, pauses for approval, reconnects GitHub through Auth0 if needed, and then performs the GitHub secret rotation with a visible audit trail. The application also includes a secondary Vercel follow-up step to show multi-provider orchestration, while GitHub remains the primary real Token Vault proof point.

What makes Sentinel different is its security model. The LLM sees the intent and the outcome, but not the provider token. Auth0 Token Vault resolves the connected account token, and the blind proxy injects it only at execution time. This keeps credentials out of model-visible context, UI payloads, and agent logs while preserving a clear human approval boundary for dangerous actions.

### Key Features

- Step-up authorization before dangerous writes
- Auth0 Token Vault for real GitHub connected-account execution
- Redirect-safe pause and resume with Redis-backed pending-action state
- Blind proxy execution so provider tokens never enter LLM-visible context
- Audit trail for request, approval, interruption, restore, injection, and execution
- Rollback-aware remediation plan for secret rotation

### Technical Highlights

- Next.js App Router application with Redis-backed pending-action recovery
- Signed OIDC state to restore the same logical thread after Auth0 redirect
- Auth0 Token Vault connected-account flow for GitHub
- Controlled execution layer with manifest-gated egress and server-side credential injection
- GitHub secret rotation through GitHub's sealed-box encryption flow

## Bonus Blog Post

Building Sentinel forced us to solve a practical agent-security problem instead of a toy chat problem: how do you let an AI system perform a dangerous action without letting the model hold the keys?

Our answer was to center the product around one memorable workflow: rotating a leaked GitHub secret. Sentinel reads the incident context, proposes a remediation plan and rollback plan, then pauses before any high-risk write. From there, Auth0 handles the step-up authorization flow, and the app restores the same pending action after redirect using signed OIDC state and Redis-backed session recovery.

The most important architecture decision was token blindness. We did not want the LLM to ever see a GitHub token, even temporarily. Instead, Sentinel runs provider writes through a controlled execution layer. Auth0 Token Vault resolves the connected-account credential, and the proxy injects it only at the edge when the write is about to happen. The model sees intent, policy, and results. It does not see raw provider credentials.

We also surfaced several useful integration lessons while building. The GitHub setup path was easy to misread because older OAuth App expectations and newer GitHub App guidance coexist in the docs. We also found that My Account API, client grants, refresh tokens, and the Token Vault token-exchange grant all matter for a full connected-account flow, but that chain is not obvious from a single quickstart. Another subtle issue was refresh-token ownership: the refresh token belongs to the web client, so the wrong Auth0 client in the exchange path breaks the flow even when the rest of the setup looks correct.

Sentinel ended up becoming more than a demo. It became a concrete pattern for high-risk agent actions: human approval first, Token Vault for delegated credentials, and a blind proxy so the model never gets direct access to secrets.

## Developer Experience Feedback for Auth0 Team

- The GitHub setup path was easy to misread because older OAuth App expectations and newer GitHub App guidance coexist.
- My Account API, client grants, refresh tokens, and the Token Vault grant type all matter for a complete connected-account flow, but that chain is not obvious from a single quickstart.
- The refresh-token exchange path is subtle because the refresh token belongs to the web app client, while the custom API client may still be involved elsewhere.
- A sharper end-to-end example for pause/resume applications would reduce integration time significantly.
