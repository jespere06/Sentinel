# GitHub App for Auth0 Token Vault

Use this note when moving Sentinel away from a classic GitHub OAuth App.

## Why we are switching

- Auth0 Token Vault for GitHub was blocked on missing refresh-token / offline-access behavior with a classic GitHub OAuth App.
- Auth0's newer GitHub guidance points to a GitHub App and shows `scopes: []` in the Token Vault wrapper.
- For Sentinel's current GitHub secret-rotation flow, the critical GitHub App permission is repository `Secrets: Read and write`.

## GitHub App values

- Name: `Sentinel Auth0 Token Vault`
- Description: `GitHub App for Sentinel using Auth0 Token Vault.`
- Homepage URL: `https://sentinel-xi-steel.vercel.app`
- Callback URL: `https://dev-5i6r3wswmed4cbd0.us.auth0.com/login/callback`
- Webhook active: `false`
- Request user authorization (OAuth) during installation: `true`
- Install only on this account: `true`

## GitHub App permissions

- Repository permissions:
  - `Secrets`: `Read and write`

## Follow-up after creation

1. Open `http://localhost:3000/api/github-app/manifest` to bootstrap the GitHub App from a manifest.
2. Copy the returned `Client ID` and `Client Secret` into the Auth0 GitHub social connection.
3. Enable the connection for both the `Sentinel` regular web app and the `Sentinel Custom API Client`.
4. Re-test the Token Vault connected-account flow in Sentinel.

## Auth0 settings that mattered in practice

- My Account API must be activated
- `Sentinel` must be authorized to the My Account API
- the regular web app must issue refresh tokens
- the regular web app must allow the Token Vault token-exchange grant type
- GitHub connected-account callbacks must be present in Auth0 callback settings
