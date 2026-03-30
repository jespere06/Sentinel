# Sentinel Auth Starter

Auth-first starter for the Sentinel hackathon MVP.

## What is included

- Next.js App Router shell
- `VaultProvider` abstraction with mock and Auth0 implementations
- signed OIDC `state`
- Redis-backed session and pending-action storage via Upstash Redis
- file-backed local fallback for development without Redis
- minimal incident intake and pending-action UI
- Auth0 start and callback routes for redirect and restore

## Quick start

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local`.
3. Set `USE_MOCK_VAULT=1` to test the local flow without real Auth0.
4. Run `npm run dev`.
5. Open `http://localhost:3000`.

## Real Auth0 path

Set these values in `.env.local`:

- `APP_BASE_URL`
- `AUTH0_DOMAIN`
- `AUTH0_CLIENT_ID`
- `AUTH0_CLIENT_SECRET`
- `AUTH0_AUDIENCE` if needed
- `OIDC_STATE_SECRET`
- `UPSTASH_REDIS_REST_URL`
- `UPSTASH_REDIS_REST_TOKEN`
- `USE_MOCK_VAULT=0`
- `TOOLING_MODE=auto` to let provider writes fall back to mock until GitHub/Vercel tokens are configured
- `GITHUB_TOKEN`, `GITHUB_OWNER`, `GITHUB_REPO`, `GITHUB_SECRET_NAME` for real GitHub secret updates
- `VERCEL_TOKEN`, `VERCEL_PROJECT_ID_OR_NAME`, `VERCEL_TEAM_ID`, `VERCEL_ENV_KEY` for real Vercel env updates and redeploys

The callback path defaults to `/api/auth/callback`.

### Current audience debt

- `M1` was validated successfully with `AUTH0_AUDIENCE=` left empty.
- The current blocker is Auth0 API audience authorization for `https://sentinel-api`.
- Until client grants and API scopes are configured cleanly, keep `AUTH0_AUDIENCE=` empty so redirect, callback, and resume can keep moving.
- The secure execution layer can still progress in mock mode while that audience work stays isolated.

### Secure execution status

- Real GitHub secret rotation is now wired with GitHub's sealed-box encryption flow.
- Real Vercel env upsert and redeploy are wired when `VERCEL_TOKEN` and project identifiers are present.
- `TOOLING_MODE=auto` keeps the demo usable by falling back to mock when provider credentials are still missing.
- The fastest stable demo path remains: real Auth0 with `AUTH0_AUDIENCE=` empty plus mock execution for provider writes.

## Notes

- Raw access tokens are intentionally not stored in app state.
- The current goal is `M1`: validate redirect, callback, signed `state`, and pending-action restoration.
- LangGraph-style resume and manifest-gated execution are now scaffolded.
- Provider writes can run for real when GitHub and Vercel credentials are configured.
# Sentinel
