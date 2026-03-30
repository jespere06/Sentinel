# Sentinel Positioning

Use this note as the source of truth for the project page, blog post, or spoken walkthrough.

## Core claim

Sentinel is an incident-response agent that can rotate a leaked GitHub secret through Auth0 Token Vault, pause for step-up authorization before dangerous writes, and keep provider credentials out of the model context through a controlled execution layer.

## What is real today

- Real Auth0 redirect, callback, and signed `state` restoration
- Redis-backed pending-action recovery after the Auth0 redirect
- Real GitHub connected-account authorization through Auth0 Token Vault
- Real GitHub secret rotation with GitHub sealed-box encryption
- A server-side manifest and proxy layer that keeps provider tokens outside the LLM-visible payload
- An audit trail that shows request, approval, interruption, restore, proxy injection, and write completion

## What is intentionally secondary

- Vercel is still a secondary provider path in the workflow
- Vercel uses a static token today and is not yet backed by Token Vault
- `AUTH0_AUDIENCE` remains empty while the `https://sentinel-api` audience path is isolated as integration debt

## Honest architecture description

Sentinel uses:

- Next.js App Router
- Redis-backed pending-action state
- a custom deterministic workflow/checkpoint model
- Auth0 Token Vault for the GitHub connected-account path

Avoid describing Sentinel as a LangGraph app unless that migration actually lands in the repo.

## Why this matters

- High-risk writes are blocked until a human returns from Auth0 step-up auth
- Auth0 can interrupt the workflow and demand a connected account before execution
- The LLM sees intent and outcomes, but not raw provider credentials
- The same logical thread survives redirect and continues from the exact pending action

## Strong Auth0 feedback to include

- The GitHub guidance was easy to misread because older OAuth App assumptions and newer GitHub App guidance coexist
- My Account API, client grants, refresh tokens, and the Token Vault grant type all matter, but that chain is not obvious from a single quickstart
- The refresh-token exchange path is subtle because the refresh token belongs to the web app client, while the custom API client may still be involved elsewhere
- A sharper end-to-end example for pause/resume apps would reduce integration time significantly

## Suggested short project description

Sentinel is a security-focused incident-response agent that uses Auth0 Token Vault to rotate a leaked GitHub secret without ever exposing provider credentials to the model. It pauses for step-up auth before dangerous writes, resumes the same thread after redirect, and executes through a controlled proxy that injects credentials only at the server edge.

## Suggested blog angle

Building Sentinel: step-up authorization, redirect rehydration, and token blindness with Auth0 Token Vault.
