import { createHash, randomBytes } from "node:crypto";

import { NextRequest, NextResponse } from "next/server";

import { getAuthTokenSession } from "@/server/auth-token-session";
import {
  saveConnectedAccountSession
} from "@/server/connected-account-session";
import {
  env,
  getConnectedAccountCallbackUrl,
  getPendingActionReturnUrl
} from "@/server/env";
import { getPendingAction } from "@/server/pending-actions";

type ConnectAccountStartResponse = {
  connect_uri?: string;
  connect_params?: {
    ticket: string;
  };
  auth_session?: string;
};

function createCodeVerifier() {
  return randomBytes(32).toString("base64url");
}

function createCodeChallenge(codeVerifier: string) {
  return createHash("sha256").update(codeVerifier).digest("base64url");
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

  if (!env.auth0Domain) {
    return NextResponse.json({ error: "Auth0 domain is not configured." }, { status: 500 });
  }

  const pendingAction = await getPendingAction(threadId, pendingActionId);

  if (!pendingAction) {
    return NextResponse.json({ error: "Pending action not found." }, { status: 404 });
  }

  const session = await getAuthTokenSession(threadId);

  if (!session?.accessToken) {
    return NextResponse.json(
      {
        error:
          "Auth0 session is missing an access token with My Account permissions. Re-approve the thread first."
      },
      { status: 409 }
    );
  }

  const state = randomBytes(24).toString("base64url");
  const codeVerifier = createCodeVerifier();
  const codeChallenge = createCodeChallenge(codeVerifier);
  const redirectUri = getConnectedAccountCallbackUrl();
  const returnTo = getPendingActionReturnUrl(threadId, pendingActionId);

  const response = await fetch(
    `https://${env.auth0Domain}/me/v1/connected-accounts/connect`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${session.accessToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        connection,
        redirect_uri: redirectUri,
        state,
        code_challenge: codeChallenge,
        code_challenge_method: "S256"
      }),
      cache: "no-store"
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    return NextResponse.json(
      {
        error: `Failed to start connected account flow for ${connection}: ${errorText}`
      },
      { status: response.status }
    );
  }

  const payload = (await response.json()) as ConnectAccountStartResponse;
  const connectUri = payload.connect_uri;
  const ticket = payload.connect_params?.ticket;
  const authSession = payload.auth_session;

  if (!connectUri || !ticket || !authSession) {
    return NextResponse.json(
      { error: "Auth0 did not return a usable connected account redirect." },
      { status: 502 }
    );
  }

  await saveConnectedAccountSession({
    state,
    authSession,
    codeVerifier,
    threadId,
    pendingActionId,
    connection,
    redirectUri,
    returnTo,
    createdAt: new Date().toISOString()
  });

  return NextResponse.redirect(`${connectUri}?ticket=${encodeURIComponent(ticket)}`);
}
