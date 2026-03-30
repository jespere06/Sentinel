# Auth0 Reality Check

Use this note during `M1` to separate facts from assumptions.

## Confirmed

- Real Auth0 redirect and callback work end to end when `AUTH0_AUDIENCE` is left empty.
- Signed `state` validation and pending-action restoration are working.
- The same logical thread returns in `ready_to_resume` after callback.
- The callback now preserves the Auth0 subject token in a private server-side cache so a later execution step can exchange it through Token Vault.
- GitHub connected-account execution now works end to end through Auth0 Token Vault when the tenant is configured with My Account API, client grants, refresh tokens, the Token Vault grant type, and a GitHub App-backed social connection.

## Unclear

- Exact Auth0 API audience setup needed for `https://sentinel-api` without blocking the interactive auth flow.

## Blocked

- `AUTH0_AUDIENCE=https://sentinel-api` currently causes Auth0 to deny the client unless API application access and grants are configured more precisely.
- The current GitHub Token Vault path is blocked on provider setup details. Auth0's current GitHub docs point to creating a GitHub App and passing `scopes: []` for GitHub, while our earlier attempt used a classic GitHub OAuth App plus GitHub scopes in the Token Vault path. In practice that led to missing refresh-token/offline-access behavior and repeated `Authorization required to access the Token Vault: github` interruptions.

## Safe claims

- Sentinel can perform step-up redirect, callback validation, and restore on a real Auth0 tenant.
- Sentinel has a real GitHub Token Vault execution path that can exchange the Auth0 subject token for a GitHub access token when the web app, custom API client, and GitHub connection are configured correctly.
- Audience-based API authorization is still tracked as post-`M1` integration debt.
- Vercel still uses the existing static-token path while the Token Vault migration continues provider by provider.

## Gaps to feed back to Auth0

- The audience and application-access path is easy to misconfigure in a time-boxed integration.
- The Token Vault quickstart needs a sharper end-to-end example for hybrid apps that already have custom pause/resume flows and need to persist a subject token between callback and later tool execution.
- The GitHub-specific guidance was easy to misread in a real build. We lost time configuring a GitHub OAuth App before noticing the newer docs point to a GitHub App, warn that GitHub permissions should be set on the GitHub side, and show `scopes: []` in the Token Vault wrapper.
- The refresh-token exchange story needs clearer guidance about which Auth0 client owns the refresh token and which grant types must be enabled on the web app versus the custom API client.
