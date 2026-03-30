import { NextRequest, NextResponse } from "next/server";

import { env, getCallbackUrl, getPendingActionReturnUrl } from "@/server/env";
import { createSignedOidcState } from "@/server/oidc-state";
import { getPendingAction } from "@/server/pending-actions";
import { getVaultProvider } from "@/server/runtime-vault";
import { saveSessionBridge } from "@/server/session-bridge";

export async function GET(request: NextRequest) {
  const threadId = request.nextUrl.searchParams.get("threadId");
  const pendingActionId = request.nextUrl.searchParams.get("pendingActionId");
  const connection = request.nextUrl.searchParams.get("connection");
  const loginHint = request.nextUrl.searchParams.get("login_hint");
  const prompt = request.nextUrl.searchParams.get("prompt");

  if (!threadId || !pendingActionId) {
    return NextResponse.json(
      { error: "threadId and pendingActionId are required." },
      { status: 400 }
    );
  }

  const pendingAction = await getPendingAction(threadId, pendingActionId);

  if (!pendingAction) {
    return NextResponse.json({ error: "Pending action not found." }, { status: 404 });
  }

  const callbackUrl = getCallbackUrl();
  const returnTo = getPendingActionReturnUrl(threadId, pendingActionId);
  const { signedState, payload } = createSignedOidcState(threadId, pendingActionId, returnTo);

  await saveSessionBridge({
    bridgeId: payload.bridgeId,
    threadId,
    pendingActionId,
    returnTo,
    issuedAt: payload.issuedAt,
    expiresAt: payload.expiresAt
  });

  const provider = getVaultProvider();
  const authorization = await provider.getAuthorizationUrl({
    callbackUrl,
    state: signedState,
    scopes: env.auth0Scopes,
    audience: env.auth0Audience,
    authorizationParams: {
      ...(connection ? { connection } : {}),
      ...(loginHint ? { login_hint: loginHint } : {}),
      ...(prompt ? { prompt } : {})
    }
  });

  return NextResponse.redirect(authorization.authorizationUrl);
}
