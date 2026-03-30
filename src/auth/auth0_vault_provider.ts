import type {
  AuthorizationCompletion,
  AuthorizationStartParams,
  AuthorizationStartResult
} from "@/server/types";

import type { VaultProvider } from "@/auth/vault_provider";
import { env } from "@/server/env";

export class Auth0VaultProvider implements VaultProvider {
  readonly name = "auth0";

  async getAuthorizationUrl(
    params: AuthorizationStartParams
  ): Promise<AuthorizationStartResult> {
    if (!env.auth0Domain || !env.auth0ClientId) {
      throw new Error("Auth0 configuration is incomplete.");
    }

    const url = new URL(`https://${env.auth0Domain}/authorize`);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("client_id", env.auth0ClientId);
    url.searchParams.set("redirect_uri", params.callbackUrl);
    url.searchParams.set("scope", params.scopes.join(" "));
    url.searchParams.set("state", params.state);
    url.searchParams.set("prompt", env.auth0StepUpPrompt);

    if (params.audience) {
      url.searchParams.set("audience", params.audience);
    }

    for (const [key, value] of Object.entries(params.authorizationParams ?? {})) {
      url.searchParams.set(key, value);
    }

    return { authorizationUrl: url.toString() };
  }

  async completeAuthorization(params: {
    code: string;
    callbackUrl: string;
  }): Promise<AuthorizationCompletion> {
    if (!env.auth0Domain || !env.auth0ClientId) {
      throw new Error("Auth0 configuration is incomplete.");
    }

    if (!env.auth0ClientSecret) {
      return {
        approved: true,
        providerName: this.name,
        authorizationCodeReceived: true,
        tokenExchangeCompleted: false
      };
    }

    const response = await fetch(`https://${env.auth0Domain}/oauth/token`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        grant_type: "authorization_code",
        client_id: env.auth0ClientId,
        client_secret: env.auth0ClientSecret,
        code: params.code,
        redirect_uri: params.callbackUrl
      }),
      cache: "no-store"
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Auth0 token exchange failed: ${errorText}`);
    }

    const tokenResponse = (await response.json()) as {
      expires_in?: number;
      scope?: string;
      id_token?: string;
      access_token?: string;
      refresh_token?: string;
    };

    const expiresAt = tokenResponse.expires_in
      ? new Date(Date.now() + tokenResponse.expires_in * 1000).toISOString()
      : undefined;

    return {
      approved: true,
      providerName: this.name,
      authorizationCodeReceived: true,
      tokenExchangeCompleted: true,
      scopes: tokenResponse.scope?.split(/\s+/).filter(Boolean),
      expiresAt,
      accessToken: tokenResponse.access_token,
      refreshToken: tokenResponse.refresh_token,
      idToken: tokenResponse.id_token
    };
  }
}
