import { env } from "@/server/env";
import { performManifestedRequest } from "@/server/egress-proxy";
import type { ToolExecutionRecord } from "@/server/types";

type VercelUpdateEnvInput = {
  secretValue: string;
};

function buildVercelQuery() {
  const query = new URLSearchParams({ upsert: "true" });

  if (env.vercelTeamId) {
    query.set("teamId", env.vercelTeamId);
  }

  return query.toString();
}

export async function vercelUpdateEnv(
  input: VercelUpdateEnvInput
): Promise<ToolExecutionRecord> {
  const startedAt = new Date().toISOString();

  const response = await performManifestedRequest({
    toolId: "vercel.update_env",
    method: "POST",
    url: `https://api.vercel.com/v10/projects/${env.vercelProjectIdOrName}/env?${buildVercelQuery()}`,
    body: {
      key: env.vercelEnvKey,
      value: input.secretValue,
      type: "encrypted",
      target: env.vercelEnvTargets
    }
  });

  return {
    id: crypto.randomUUID(),
    toolId: "vercel.update_env",
    provider: "vercel",
    status: "succeeded",
    mode: response.mode,
    destinationDomain: response.destinationDomain,
    summary:
      response.mode === "mock"
        ? `Mocked Vercel env update for ${env.vercelEnvKey} on ${env.vercelProjectIdOrName ?? "project"}.`
        : `Vercel environment variable ${env.vercelEnvKey} upserted for ${env.vercelProjectIdOrName}.`,
    startedAt,
    completedAt: new Date().toISOString(),
    responseCode: response.status
  };
}
