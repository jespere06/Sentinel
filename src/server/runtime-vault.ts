import { Auth0VaultProvider } from "@/auth/auth0_vault_provider";
import { MockVaultProvider } from "@/auth/mock_vault_provider";
import type { VaultProvider } from "@/auth/vault_provider";
import { env } from "@/server/env";

let vaultProvider: VaultProvider | null = null;

export function getVaultProvider() {
  if (vaultProvider) {
    return vaultProvider;
  }

  vaultProvider = env.useMockVault ? new MockVaultProvider() : new Auth0VaultProvider();
  return vaultProvider;
}
