# Production Checklist

Use this checklist before submitting Sentinel publicly.

Assumed production URL:

- `https://sentinel-xi-steel.vercel.app`

If Vercel gives you a different production domain, replace that value everywhere below.

## 1. Vercel project

- Deploy the app publicly
- Confirm the production URL opens without authentication
- Confirm the latest production build is healthy

## 2. Auth0 application: Sentinel (Regular Web Application)

Set these callback URLs:

- `http://localhost:3000/api/auth/callback`
- `http://localhost:3000/api/auth/connect-account/callback`
- `https://sentinel-xi-steel.vercel.app/api/auth/callback`
- `https://sentinel-xi-steel.vercel.app/api/auth/connect-account/callback`

Set these logout URLs:

- `http://localhost:3000`
- `https://sentinel-xi-steel.vercel.app`

Set these web origins:

- `http://localhost:3000`
- `https://sentinel-xi-steel.vercel.app`

Also verify:

- refresh tokens are enabled for the regular web app
- the Token Vault token-exchange grant type is enabled for the regular web app
- the My Account API is active
- the `Sentinel` app is authorized to the My Account API

## 3. Auth0 GitHub social connection

Verify all of this:

- Purpose: `Connected Accounts for Token Vault`
- enabled for `Sentinel`
- enabled for `Sentinel Custom API Client`
- GitHub App credentials are saved correctly

## 4. GitHub App

Expected values:

- Name: `Sentinel Auth0 Token Vault`
- Homepage URL: `https://sentinel-xi-steel.vercel.app`
- Callback URL: `https://dev-5i6r3wswmed4cbd0.us.auth0.com/login/callback`
- Webhook active: disabled
- Repository permission: `Secrets: Read and write`

Also verify:

- the GitHub App is installed on the right account or org
- it has access to the target repository
- request user authorization during installation is enabled

## 5. Environment variables

For local:

- keep `.env.local` private

For production:

- add the same required variables in Vercel project settings
- use the production `APP_BASE_URL`
- keep `AUTH0_SCOPE=openid profile email offline_access create:me:connected_accounts`
- keep `AUTH0_AUDIENCE=` empty unless the audience path is fully configured and re-tested

## 6. Final manual test

Run the complete happy path on the deployed app:

1. Create a pending action
2. Approve with Auth0
3. Resume the graph
4. Connect GitHub through Auth0 if prompted
5. Execute the secure workflow
6. Confirm the audit trail reaches execution success

## 7. Submission links

Have these ready:

- public GitHub repository URL
- public Vercel deployment URL
- public video URL
- Devpost text description
- `## Bonus Blog Post` section
- Feedback Survey submission
