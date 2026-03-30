import { NextRequest, NextResponse } from "next/server";

import { getAuthTokenSession } from "@/server/auth-token-session";
import {
  deleteConnectedAccountSession,
  getConnectedAccountSession
} from "@/server/connected-account-session";
import { env } from "@/server/env";

type CompleteConnectAccountResponse = {
  id?: string;
  connection?: string;
};

export async function GET(request: NextRequest) {
  const state = request.nextUrl.searchParams.get("state");
  const connectCode = request.nextUrl.searchParams.get("connect_code");
  const error = request.nextUrl.searchParams.get("error");
  const errorDescription =
    request.nextUrl.searchParams.get("error_description") ??
    "Connected account flow did not complete.";

  if (!state) {
    return NextResponse.json({ error: "Missing connect account state." }, { status: 400 });
  }

  const connectionSession = await getConnectedAccountSession(state);

  if (!connectionSession) {
    return NextResponse.json(
      { error: "Connected account session expired before callback." },
      { status: 400 }
    );
  }

  const returnUrl = new URL(connectionSession.returnTo);

  if (error) {
    await deleteConnectedAccountSession(state);
    returnUrl.searchParams.set("connected_account", "error");
    returnUrl.searchParams.set("connection", connectionSession.connection);
    returnUrl.searchParams.set("message", errorDescription);
    return NextResponse.redirect(returnUrl);
  }

  if (!connectCode) {
    await deleteConnectedAccountSession(state);
    returnUrl.searchParams.set("connected_account", "error");
    returnUrl.searchParams.set("connection", connectionSession.connection);
    returnUrl.searchParams.set("message", "Missing connect_code in callback.");
    return NextResponse.redirect(returnUrl);
  }

  if (!env.auth0Domain) {
    await deleteConnectedAccountSession(state);
    returnUrl.searchParams.set("connected_account", "error");
    returnUrl.searchParams.set("connection", connectionSession.connection);
    returnUrl.searchParams.set("message", "Auth0 domain is not configured.");
    return NextResponse.redirect(returnUrl);
  }

  const session = await getAuthTokenSession(connectionSession.threadId);

  if (!session?.accessToken) {
    await deleteConnectedAccountSession(state);
    returnUrl.searchParams.set("connected_account", "error");
    returnUrl.searchParams.set("connection", connectionSession.connection);
    returnUrl.searchParams.set(
      "message",
      "Missing Auth0 access token for connect account completion."
    );
    return NextResponse.redirect(returnUrl);
  }

  const response = await fetch(
    `https://${env.auth0Domain}/me/v1/connected-accounts/complete`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${session.accessToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        auth_session: connectionSession.authSession,
        connect_code: connectCode,
        redirect_uri: connectionSession.redirectUri,
        code_verifier: connectionSession.codeVerifier
      }),
      cache: "no-store"
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    await deleteConnectedAccountSession(state);
    returnUrl.searchParams.set("connected_account", "error");
    returnUrl.searchParams.set("connection", connectionSession.connection);
    returnUrl.searchParams.set("message", errorText);
    return NextResponse.redirect(returnUrl);
  }

  const payload = (await response.json()) as CompleteConnectAccountResponse;
  await deleteConnectedAccountSession(state);

  returnUrl.searchParams.set("connected_account", "approved");
  returnUrl.searchParams.set("connection", payload.connection ?? connectionSession.connection);
  return NextResponse.redirect(returnUrl);
}
