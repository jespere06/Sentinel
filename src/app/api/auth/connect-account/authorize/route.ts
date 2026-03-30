import { NextRequest, NextResponse } from "next/server";

import { createSignedOidcState } from "@/server/oidc-state";
import { getPendingAction } from "@/server/pending-actions";
import { getVaultProvider } from "@/server/runtime-vault";
import { saveSessionBridge } from "@/server/session-bridge";
import { env, getCallbackUrl } from "@/server/env";

function getMyAccountAudience() {
  return `https://${env.auth0Domain}/me/`;
}

export async function GET(request: NextRequest) {
  const threadId = request.nextUrl.searchParams.get("threadId");
  const pendingActionId = request.nextUrl.searchParams.get("pendingActionId");
  const connection = request.nextUrl.searchParams.get("connection");

  if (!threadId || !pendingActionId || !connection) {
    return NextResponse.json(
      { error: "threadId, pendingActionId, and connection are required." },
      { status: 400 }
    );
  }

  const pendingAction = await getPendingAction(threadId, pendingActionId);

  if (!pendingAction) {
    return NextResponse.json({ error: "Pending action not found." }, { status: 404 });
  }

  const callbackUrl = getCallbackUrl();
  const returnToUrl = new URL("/api/auth/connect-account/start", env.appBaseUrl);
  returnToUrl.searchParams.set("threadId", threadId);
  returnToUrl.searchParams.set("pendingActionId", pendingActionId);
  returnToUrl.searchParams.set("connection", connection);

  const { signedState, payload } = createSignedOidcState(
    threadId,
    pendingActionId,
    returnToUrl.toString()
  );

  await saveSessionBridge({
    bridgeId: payload.bridgeId,
    threadId,
    pendingActionId,
    returnTo: returnToUrl.toString(),
    issuedAt: payload.issuedAt,
    expiresAt: payload.expiresAt
  });

  const provider = getVaultProvider();
  const authorization = await provider.getAuthorizationUrl({
    callbackUrl,
    state: signedState,
    scopes: [...new Set([...env.auth0Scopes, "create:me:connected_accounts"])],
    audience: getMyAccountAudience(),
    authorizationParams: {
      prompt: "login"
    }
  });

  return NextResponse.redirect(authorization.authorizationUrl);
}
