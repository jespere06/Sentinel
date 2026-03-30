# Sentinel

Sentinel is an Auth0-first incident-response application for high-risk remediation workflows.

Its primary real proof point is a leaked-secret response flow that:

- pauses for step-up authorization before dangerous writes
- reconnects GitHub through Auth0 Token Vault when needed
- restores the same pending action after redirect
- rotates a GitHub secret without exposing provider credentials to the model
- records an auditable chain of custody for request, approval, restore, injection, and execution

## Current validated state

The current repository reflects this real working path:

- Auth0 redirect and callback work end to end
- signed OIDC `state` and Redis-backed pending-action restore work
- GitHub connected-account authorization works through Auth0 Token Vault
- GitHub secret rotation works through the controlled execution layer
- Vercel remains a secondary provider path and still uses a static Vercel token

Use GitHub as the primary Token Vault proof point in the product walkthrough and submission copy.

## What is included

- Next.js App Router shell
- `VaultProvider` abstraction with mock and Auth0 implementations
- deterministic pause/resume workflow state for high-risk actions
- signed OIDC `state`
- Redis-backed session and pending-action storage via Upstash Redis
- file-backed local fallback for development without Redis
- minimal incident intake and pending-action UI
- Auth0 start and callback routes for redirect and restore
- Auth0 Token Vault path for GitHub connected-account execution
- controlled execution layer with manifest checks and blind credential injection
- notes for Auth0 integration feedback, GitHub App setup, and Devpost submission

## Quick start

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local`.
3. Set `USE_MOCK_VAULT=1` to test the local flow without real Auth0.
4. Run `npm run dev`.
5. Open `http://localhost:3000`.

## Real Auth0 path

Sentinel currently proves the Token Vault flow through GitHub. The Vercel step remains a
secondary orchestration path and still uses a static Vercel token.

Set these values in `.env.local`:

- `APP_BASE_URL`
- `AUTH0_DOMAIN`
- `AUTH0_CLIENT_ID`
- `AUTH0_CLIENT_SECRET`
- `AUTH0_CUSTOM_API_CLIENT_ID`, `AUTH0_CUSTOM_API_CLIENT_SECRET`, and `AUTH0_GITHUB_CONNECTION_NAME` if you want GitHub writes to use Auth0 Token Vault instead of the legacy static token fallback
- `AUTH0_AUDIENCE` if needed
- `AUTH0_SCOPE=openid profile email offline_access create:me:connected_accounts` so Auth0 can return the refresh token required by Token Vault
- `OIDC_STATE_SECRET`
- `UPSTASH_REDIS_REST_URL`
- `UPSTASH_REDIS_REST_TOKEN`
- `USE_MOCK_VAULT=0`
- `TOOLING_MODE=auto` to let provider writes fall back to mock until GitHub/Vercel tokens are configured
- `GITHUB_OWNER`, `GITHUB_REPO`, `GITHUB_SECRET_NAME` for real GitHub secret updates
- `GITHUB_TOKEN` only if you want to keep the legacy static-token fallback path for GitHub while Token Vault is still being wired
- `VERCEL_TOKEN`, `VERCEL_PROJECT_ID_OR_NAME`, `VERCEL_TEAM_ID`, `VERCEL_ENV_KEY` for real Vercel env updates and redeploys
- `SKIP_VERCEL_DEPLOY=1` if you want to verify GitHub + env writes without triggering a Vercel redeploy yet

The callback path defaults to `/api/auth/callback`.

For GitHub App setup, Sentinel now exposes a local manifest helper at `http://localhost:3000/api/github-app/manifest`. It prebuilds the GitHub App registration and returns the generated `Client ID` and `Client Secret` so they can be pasted back into Auth0.
For GitHub Token Vault execution, the Auth0 web app still needs to issue a refresh token. Keep `offline_access` in `AUTH0_SCOPE` and enable refresh tokens on the `Sentinel` regular web application in Auth0.
Also enable the Token Vault token-exchange grant type on the `Sentinel` regular web application in Auth0.

### Known audience debt

- `M1` was validated successfully with `AUTH0_AUDIENCE=` left empty.
- The current blocker is Auth0 API audience authorization for `https://sentinel-api`.
- Until client grants and API scopes are configured cleanly, keep `AUTH0_AUDIENCE=` empty so redirect, callback, and resume can keep moving.
- The secure execution layer can still progress while that audience work stays isolated.

### Secure execution status

- Real GitHub secret rotation is wired with GitHub's sealed-box encryption flow.
- When `AUTH0_CUSTOM_API_CLIENT_ID`, `AUTH0_CUSTOM_API_CLIENT_SECRET`, and `AUTH0_GITHUB_CONNECTION_NAME` are present, GitHub secret rotation uses Auth0 Token Vault with the subject token captured during the Auth0 callback.
- For GitHub specifically, Auth0's newer Token Vault docs point to a GitHub App and show `scopes: []` in the Token Vault wrapper. Older GitHub OAuth App setup paths were unreliable because they did not yield the refresh-token behavior required by the Vault exchange.
- If that Token Vault path is not configured yet, Sentinel can still fall back to `GITHUB_TOKEN` during local development.
- Real Vercel env upsert and redeploy are wired when `VERCEL_TOKEN` and project identifiers are present, but that branch is not yet backed by Token Vault.
- `TOOLING_MODE=auto` keeps local development usable by falling back to mock when provider credentials are still missing.

## Deploying publicly

For submission and review, deploy the app publicly. Vercel is the easiest option because the app
is already built with Next.js and the Auth0 callback URLs can point directly to the deployed
domain.

Minimum production checklist:

- deploy the app to a public Vercel URL
- add the production callback URLs to Auth0
- add the production connected-account callback URLs to Auth0
- keep the GitHub App and Auth0 GitHub connection pointed at the same Auth0 tenant
- verify the public deployment can complete the GitHub Token Vault flow

## Submission assets

Useful notes live here:

- [Auth0 integration reality check](notes/auth0-real-integration.md)
- [GitHub App Token Vault setup](notes/github-app-token-vault.md)
- [Devpost submission pack](notes/devpost-submission.md)
- [Project positioning for Devpost and blog copy](notes/devpost-positioning.md)
- [Production checklist](notes/production-checklist.md)

## Notes

- Raw access tokens are intentionally not stored in app state.
- Auth0 subject tokens captured during callback are stored in a private server-side cache keyed by thread, not in the pending-action payload returned to the UI.
- Sentinel uses a custom deterministic workflow/checkpoint model built on Next.js routes and Redis-backed state, not LangGraph.
- The primary real proof point today is GitHub Token Vault execution; Vercel remains a secondary provider path in the workflow.
- Provider writes can run for real when GitHub and Vercel credentials are configured.
