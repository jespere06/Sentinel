import type {
  AuthorizationCompletion,
  AuthorizationStartParams,
  AuthorizationStartResult
} from "@/server/types";

import type { VaultProvider } from "@/auth/vault_provider";

export class MockVaultProvider implements VaultProvider {
  readonly name = "mock";

  async getAuthorizationUrl(
    params: AuthorizationStartParams
  ): Promise<AuthorizationStartResult> {
    const url = new URL(params.callbackUrl);
    url.searchParams.set("code", "mock-authorization-code");
    url.searchParams.set("state", params.state);
    return { authorizationUrl: url.toString() };
  }

  async completeAuthorization(): Promise<AuthorizationCompletion> {
    return {
      approved: true,
      providerName: this.name,
      authorizationCodeReceived: true,
      tokenExchangeCompleted: false,
      subject: "mock-user",
      scopes: ["openid", "profile", "email"]
    };
  }
}
