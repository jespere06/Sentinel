import { syncGraphCheckpointFromPendingAction } from "@/graph/graph";
import { NextRequest, NextResponse } from "next/server";

import { getCallbackUrl, env } from "@/server/env";
import {
  deleteAuthTokenSession,
  saveAuthTokenSession
} from "@/server/auth-token-session";
import {
  getPendingAction,
  recordAuthorizationFailure,
  recordAuthorizationSuccess
} from "@/server/pending-actions";
import type { OidcStatePayload } from "@/server/types";
import { getVaultProvider } from "@/server/runtime-vault";
import { deleteSessionBridge, getSessionBridge } from "@/server/session-bridge";
import { verifySignedOidcState } from "@/server/oidc-state";

export async function GET(request: NextRequest) {
  const signedState = request.nextUrl.searchParams.get("state");
  const code = request.nextUrl.searchParams.get("code");
  const error = request.nextUrl.searchParams.get("error");
  const errorDescription =
    request.nextUrl.searchParams.get("error_description") ?? "The provider denied access.";

  if (!signedState) {
    return NextResponse.json({ error: "Missing signed state." }, { status: 400 });
  }

  let verifiedState: OidcStatePayload;

  try {
    verifiedState = verifySignedOidcState(signedState);
  } catch (stateError) {
    return NextResponse.json(
      {
        error:
          stateError instanceof Error ? stateError.message : "Invalid signed state received."
      },
      { status: 400 }
    );
  }

  const bridge = await getSessionBridge(verifiedState.bridgeId);

  if (!bridge) {
    const returnUrl = new URL(verifiedState.returnTo);
    returnUrl.searchParams.set("auth", "expired");
    returnUrl.searchParams.set("message", "Pending session bridge expired before callback.");
    return NextResponse.redirect(returnUrl);
  }

  const pendingAction = await getPendingAction(bridge.threadId, bridge.pendingActionId);

  if (!pendingAction) {
    const returnUrl = new URL(bridge.returnTo);
    returnUrl.searchParams.set("auth", "error");
    returnUrl.searchParams.set("message", "Pending action could not be restored.");
    return NextResponse.redirect(returnUrl);
  }

  if (error) {
    await deleteAuthTokenSession(bridge.threadId);
    const updatedAction = await recordAuthorizationFailure(
      pendingAction,
      "denied",
      `Authorization denied by provider: ${errorDescription}`
    );
    await syncGraphCheckpointFromPendingAction(updatedAction);
    await deleteSessionBridge(bridge.bridgeId);

    const returnUrl = new URL(bridge.returnTo);
    returnUrl.searchParams.set("auth", "denied");
    returnUrl.searchParams.set("message", errorDescription);
    return NextResponse.redirect(returnUrl);
  }

  if (!code) {
    await deleteAuthTokenSession(bridge.threadId);
    const updatedAction = await recordAuthorizationFailure(
      pendingAction,
      "error",
      "Authorization callback did not include an authorization code."
    );
    await syncGraphCheckpointFromPendingAction(updatedAction);
    await deleteSessionBridge(bridge.bridgeId);

    const returnUrl = new URL(bridge.returnTo);
    returnUrl.searchParams.set("auth", "error");
    returnUrl.searchParams.set(
      "message",
      "Authorization callback did not include an authorization code."
    );
    return NextResponse.redirect(returnUrl);
  }

  try {
    const provider = getVaultProvider();
    const completion = await provider.completeAuthorization({
      code,
      callbackUrl: getCallbackUrl()
    });

    if (!completion.approved) {
      throw new Error("Provider completed callback without approval.");
    }

    if (completion.accessToken || completion.refreshToken || completion.idToken) {
      const now = new Date().toISOString();
      await saveAuthTokenSession({
        threadId: bridge.threadId,
        pendingActionId: bridge.pendingActionId,
        providerName: provider.name,
        accessToken: completion.accessToken,
        refreshToken: completion.refreshToken,
        idToken: completion.idToken,
        expiresAt: completion.expiresAt,
        createdAt: now,
        updatedAt: now
      });
    }

    const updatedAction = await recordAuthorizationSuccess(pendingAction, completion);
    await syncGraphCheckpointFromPendingAction(updatedAction);
    await deleteSessionBridge(bridge.bridgeId);

    const returnUrl = new URL(bridge.returnTo);
    returnUrl.searchParams.set("auth", "approved");
    returnUrl.searchParams.set("provider", provider.name);
    returnUrl.searchParams.set("mode", env.useMockVault ? "mock" : "real");
    return NextResponse.redirect(returnUrl);
  } catch (callbackError) {
    const message =
      callbackError instanceof Error
        ? callbackError.message
        : "Unknown callback error while finalizing authorization.";

    await deleteAuthTokenSession(bridge.threadId);
    const updatedAction = await recordAuthorizationFailure(pendingAction, "error", message);
    await syncGraphCheckpointFromPendingAction(updatedAction);
    await deleteSessionBridge(bridge.bridgeId);

    const returnUrl = new URL(bridge.returnTo);
    returnUrl.searchParams.set("auth", "error");
    returnUrl.searchParams.set("message", message);
    return NextResponse.redirect(returnUrl);
  }
}
