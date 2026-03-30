import type {
  AuthorizationCompletion,
  AuthorizationStartParams,
  AuthorizationStartResult
} from "@/server/types";

export interface VaultProvider {
  readonly name: string;
  getAuthorizationUrl(params: AuthorizationStartParams): Promise<AuthorizationStartResult>;
  completeAuthorization(params: {
    code: string;
    callbackUrl: string;
  }): Promise<AuthorizationCompletion>;
}
