import { TokenVaultError } from "@auth0/ai/interrupts";
import { getAccessTokenFromTokenVault, runWithAIContext } from "@auth0/ai-vercel";
import { tool, type ToolExecutionOptions } from "ai";
import { z } from "zod";

import { canUseGithubTokenVault, withGithubTokenVault } from "@/server/auth0-ai";
import { getAuthTokenSession } from "@/server/auth-token-session";
import { env, isGithubTokenVaultConfigured } from "@/server/env";
import {
  performManifestedRequest,
  ProviderRequestError
} from "@/server/egress-proxy";
import { encryptGithubSecret } from "@/server/github-sealed-box";
import type { ToolExecutionRecord } from "@/server/types";

type GitHubUpdateSecretInput = {
  secretValue: string;
  threadId: string;
};

type GitHubActionsPublicKeyPayload = {
  key?: string;
  key_id?: string;
};

type GitHubTokenSource = "token-vault" | "static-env";

function isAsyncIterable<T>(value: unknown): value is AsyncIterable<T> {
  return Boolean(
    value &&
      typeof value === "object" &&
      Symbol.asyncIterator in value &&
      typeof value[Symbol.asyncIterator as keyof typeof value] === "function"
  );
}

async function executeGithubSecretUpdate(params: {
  secretValue: string;
  accessToken?: string;
  tokenSource: GitHubTokenSource;
}): Promise<ToolExecutionRecord> {
  const startedAt = new Date().toISOString();
  const secretName = env.githubSecretName;

  try {
    const publicKeyResponse = await performManifestedRequest({
      toolId: "github.update_secret",
      method: "GET",
      url: `https://api.github.com/repos/${env.githubOwner}/${env.githubRepo}/actions/secrets/public-key`,
      token: params.accessToken
    });

    if (publicKeyResponse.mode === "mock") {
      return {
        id: crypto.randomUUID(),
        toolId: "github.update_secret",
        provider: "github",
        status: "succeeded",
        mode: "mock",
        destinationDomain: publicKeyResponse.destinationDomain,
        summary:
          params.tokenSource === "token-vault"
            ? `Mocked GitHub secret rotation via Auth0 Token Vault for ${env.githubOwner ?? "owner"}/${env.githubRepo ?? "repo"} using ${secretName}.`
            : `Mocked GitHub secret rotation for ${env.githubOwner ?? "owner"}/${env.githubRepo ?? "repo"} using ${secretName}.`,
        startedAt,
        completedAt: new Date().toISOString(),
        responseCode: publicKeyResponse.status
      };
    }

    const publicKeyPayload = publicKeyResponse.payload as GitHubActionsPublicKeyPayload;
    const repoPublicKey = publicKeyPayload.key;
    const keyId = publicKeyPayload.key_id;

    if (!repoPublicKey || !keyId) {
      throw new Error(
        `GitHub did not return a usable repository public key for ${env.githubOwner}/${env.githubRepo}.`
      );
    }

    const encryptedSecret = await encryptGithubSecret(repoPublicKey, params.secretValue);
    const updateSecretResponse = await performManifestedRequest({
      toolId: "github.update_secret",
      method: "PUT",
      url: `https://api.github.com/repos/${env.githubOwner}/${env.githubRepo}/actions/secrets/${secretName}`,
      body: {
        encrypted_value: encryptedSecret,
        key_id: keyId
      },
      token: params.accessToken
    });

    return {
      id: crypto.randomUUID(),
      toolId: "github.update_secret",
      provider: "github",
      status: "succeeded",
      mode: updateSecretResponse.mode,
      destinationDomain: updateSecretResponse.destinationDomain,
      summary:
        params.tokenSource === "token-vault"
          ? `GitHub Actions secret ${secretName} rotated via Auth0 Token Vault for ${env.githubOwner}/${env.githubRepo}.`
          : `GitHub Actions secret ${secretName} rotated for ${env.githubOwner}/${env.githubRepo}.`,
      startedAt,
      completedAt: new Date().toISOString(),
      responseCode: updateSecretResponse.status
    };
  } catch (error) {
    if (
      params.tokenSource === "token-vault" &&
      error instanceof ProviderRequestError &&
      error.status === 401
    ) {
      throw new TokenVaultError(
        `GitHub authorization expired for the Auth0 Token Vault connection ${env.auth0GithubConnectionName ?? "github"}.`
      );
    }

    throw error;
  }
}

function buildGithubTokenVaultTool(session: {
  accessToken?: string;
  refreshToken?: string;
}) {
  return withGithubTokenVault(
    session,
    tool({
      description: "Rotate a GitHub Actions secret with a newly generated value.",
      inputSchema: z.object({
        secretValue: z.string().min(1)
      }),
      execute: async (
        { secretValue }: { secretValue: string },
        _options: ToolExecutionOptions
      ) => {
        const accessToken = getAccessTokenFromTokenVault();
        return executeGithubSecretUpdate({
          secretValue,
          accessToken,
          tokenSource: "token-vault"
        });
      }
    })
  );
}

export async function githubUpdateSecret(input: GitHubUpdateSecretInput): Promise<ToolExecutionRecord> {
  const session = await getAuthTokenSession(input.threadId);

  if (session && canUseGithubTokenVault(session)) {
    const protectedTool = buildGithubTokenVaultTool(session);

    if (!protectedTool.execute) {
      throw new Error("GitHub Token Vault tool did not expose an execute handler.");
    }

    const executionResult = await runWithAIContext({ threadID: input.threadId }, () =>
      protectedTool.execute!(
        { secretValue: input.secretValue },
        {
          toolCallId: crypto.randomUUID(),
          messages: []
        }
      )
    );

    if (isAsyncIterable<ToolExecutionRecord>(executionResult)) {
      throw new Error("GitHub Token Vault execution unexpectedly returned a streaming result.");
    }

    return executionResult;
  }

  return executeGithubSecretUpdate({
    secretValue: input.secretValue,
    tokenSource: "static-env"
  });
}
