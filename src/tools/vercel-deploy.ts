import { env } from "@/server/env";
import { performManifestedRequest } from "@/server/egress-proxy";
import type { ToolExecutionRecord } from "@/server/types";

type BaseDeploymentResolution = {
  deploymentId: string;
  mode: "mock" | "real";
  destinationDomain: string;
  status: number;
};

function buildVercelTeamQuery() {
  const query = new URLSearchParams();

  if (env.vercelTeamId) {
    query.set("teamId", env.vercelTeamId);
  }

  return query.toString();
}

async function resolveBaseDeploymentId(): Promise<BaseDeploymentResolution> {
  if (env.vercelBaseDeploymentId) {
    return {
      deploymentId: env.vercelBaseDeploymentId,
      mode: "real",
      destinationDomain: "api.vercel.com",
      status: 200
    };
  }

  const query = new URLSearchParams({
    projectId: env.vercelProjectIdOrName ?? "",
    target: env.vercelDeployTarget,
    limit: "1"
  });

  if (env.vercelTeamId) {
    query.set("teamId", env.vercelTeamId);
  }

  const listResponse = await performManifestedRequest({
    toolId: "vercel.deploy",
    method: "GET",
    url: `https://api.vercel.com/v6/deployments?${query.toString()}`
  });

  if (listResponse.mode === "mock") {
    return {
      deploymentId: "mock-deployment",
      mode: listResponse.mode,
      destinationDomain: listResponse.destinationDomain,
      status: listResponse.status
    };
  }

  const payload = listResponse.payload as {
    deployments?: Array<{
      uid?: string;
    }>;
  };

  const deploymentId = payload.deployments?.[0]?.uid;

  if (!deploymentId) {
    throw new Error("Could not resolve a base Vercel deployment to redeploy.");
  }

  return {
    deploymentId,
    mode: listResponse.mode,
    destinationDomain: listResponse.destinationDomain,
    status: listResponse.status
  };
}

export async function vercelDeploy(): Promise<ToolExecutionRecord> {
  const startedAt = new Date().toISOString();
  const baseDeployment = await resolveBaseDeploymentId();

  if (baseDeployment.mode === "mock") {
    return {
      id: crypto.randomUUID(),
      toolId: "vercel.deploy",
      provider: "vercel",
      status: "succeeded",
      mode: "mock",
      destinationDomain: baseDeployment.destinationDomain,
      summary: `Mocked Vercel redeploy for ${env.vercelProjectIdOrName ?? "project"} using a simulated deployment id.`,
      startedAt,
      completedAt: new Date().toISOString(),
      responseCode: baseDeployment.status
    };
  }

  const query = buildVercelTeamQuery();
  const response = await performManifestedRequest({
    toolId: "vercel.deploy",
    method: "POST",
    url: `https://api.vercel.com/v13/deployments${query ? `?${query}` : ""}`,
    body: {
      deploymentId: baseDeployment.deploymentId,
      project: env.vercelProjectIdOrName,
      name: env.vercelProjectIdOrName,
      target: env.vercelDeployTarget,
      withLatestCommit: true
    }
  });

  return {
    id: crypto.randomUUID(),
    toolId: "vercel.deploy",
    provider: "vercel",
    status: "succeeded",
    mode: response.mode,
    destinationDomain: response.destinationDomain,
    summary: `Vercel redeploy requested for ${env.vercelProjectIdOrName} using deployment ${baseDeployment.deploymentId}.`,
    startedAt,
    completedAt: new Date().toISOString(),
    responseCode: response.status
  };
}
