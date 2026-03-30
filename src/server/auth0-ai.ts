import { SUBJECT_TOKEN_TYPES } from "@auth0/ai/TokenVault";
import { Auth0AI } from "@auth0/ai-vercel";
import type { Tool } from "ai";

import type { AuthTokenSessionRecord } from "@/server/auth-token-session";
import {
  env,
  isGithubAccessTokenVaultConfigured,
  isGithubRefreshTokenVaultConfigured,
  isGithubTokenVaultConfigured
} from "@/server/env";

const auth0AIWithWebClient = new Auth0AI({
  auth0: {
    domain: env.auth0Domain,
    clientId: env.auth0ClientId,
    clientSecret: env.auth0ClientSecret
  }
});

const auth0AIWithCustomApiClient = new Auth0AI({
  auth0: {
    domain: env.auth0Domain,
    clientId: env.auth0TokenVaultClientId,
    clientSecret: env.auth0TokenVaultClientSecret
  }
});

export function canUseGithubTokenVault(
  session: Pick<AuthTokenSessionRecord, "accessToken" | "refreshToken"> | null | undefined
) {
  return Boolean(
    (session?.refreshToken && isGithubRefreshTokenVaultConfigured()) ||
      (session?.accessToken && isGithubAccessTokenVaultConfigured()) ||
      (session && isGithubTokenVaultConfigured())
  );
}

export function withGithubTokenVault<T extends Tool>(
  session: Pick<AuthTokenSessionRecord, "accessToken" | "refreshToken">,
  targetTool: T
) {
  if (!isGithubTokenVaultConfigured()) {
    throw new Error(
      "GitHub Token Vault is not configured. Add AUTH0_GITHUB_CONNECTION_NAME and the required Auth0 client credentials."
    );
  }

  if (session.refreshToken) {
    if (!isGithubRefreshTokenVaultConfigured()) {
      throw new Error(
        "GitHub Token Vault refresh-token exchange is not configured. Add AUTH0_CLIENT_ID and AUTH0_CLIENT_SECRET for the Sentinel web app."
      );
    }

    return auth0AIWithWebClient.withTokenVault(
      {
        refreshToken: async () => session.refreshToken,
        connection: env.auth0GithubConnectionName!,
        // Auth0's GitHub guidance now expects the permissions to live on the GitHub App itself.
        scopes: []
      },
      targetTool
    ) as T;
  }

  if (session.accessToken) {
    if (!isGithubAccessTokenVaultConfigured()) {
      throw new Error(
        "GitHub Token Vault access-token exchange is not configured. Add AUTH0_CUSTOM_API_CLIENT_ID and AUTH0_CUSTOM_API_CLIENT_SECRET."
      );
    }

    return auth0AIWithCustomApiClient.withTokenVault(
      {
        accessToken: async () => session.accessToken,
        subjectTokenType: SUBJECT_TOKEN_TYPES.SUBJECT_TYPE_ACCESS_TOKEN,
        connection: env.auth0GithubConnectionName!,
        scopes: []
      },
      targetTool
    ) as T;
  }

  throw new Error(
    "Auth0 completed authorization but no subject token was stored for Token Vault."
  );
}
