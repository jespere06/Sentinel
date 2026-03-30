import {
  env,
  isGithubExecutionConfigured,
  isVercelExecutionConfigured
} from "@/server/env";
import { assertManifestDestination } from "@/server/security-manifest";
import type { ExecutionMode, ProviderName } from "@/server/types";

type ManifestedRequest = {
  toolId: string;
  url: string;
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  token?: string;
};

type ManifestedResponse = {
  mode: ExecutionMode;
  destinationDomain: string;
  status: number;
  payload: unknown;
};

function formatProviderErrorPayload(payload: unknown) {
  if (typeof payload === "string") {
    return payload.slice(0, 240);
  }

  if (payload && typeof payload === "object") {
    return JSON.stringify(payload).slice(0, 240);
  }

  return "No provider error payload returned.";
}

export class ProviderRequestError extends Error {
  readonly status: number;
  readonly payload: unknown;
  readonly toolId: string;

  constructor(toolId: string, status: number, payload: unknown) {
    super(
      `Provider request failed for ${toolId} with status ${status}: ${formatProviderErrorPayload(
        payload
      )}`
    );
    this.name = "ProviderRequestError";
    this.toolId = toolId;
    this.status = status;
    this.payload = payload;
  }
}

function getProviderToken(provider: ProviderName) {
  switch (provider) {
    case "github":
      return env.githubToken;
    case "vercel":
      return env.vercelToken;
    default:
      return undefined;
  }
}

function resolveProviderMode(provider: ProviderName): ExecutionMode {
  if (env.toolingMode === "mock") {
    return "mock";
  }

  if (env.toolingMode === "real") {
    return "real";
  }

  if (provider === "github") {
    return isGithubExecutionConfigured() ? "real" : "mock";
  }

  if (provider === "vercel") {
    return isVercelExecutionConfigured() ? "real" : "mock";
  }

  return "mock";
}

function getProviderHeaders(provider: ProviderName) {
  const headers: Record<string, string> = {
    Accept: "application/json"
  };

  if (provider === "github") {
    headers.Accept = "application/vnd.github+json";
    headers["X-GitHub-Api-Version"] = env.githubApiVersion;
  }

  return headers;
}

export async function performManifestedRequest(
  request: ManifestedRequest
): Promise<ManifestedResponse> {
  const { tool, hostname } = assertManifestDestination(request.toolId, request.url);
  const mode =
    request.token && env.toolingMode !== "mock" ? "real" : resolveProviderMode(tool.provider);

  if (mode === "mock") {
    return {
      mode,
      destinationDomain: hostname,
      status: 200,
      payload: {
        ok: true,
        mock: true,
        toolId: request.toolId,
        destinationDomain: hostname
      }
    };
  }

  const providerToken = request.token ?? getProviderToken(tool.provider);

  if (!providerToken) {
    throw new Error(`Missing provider token for ${tool.provider} in real execution mode.`);
  }

  const headers = new Headers(getProviderHeaders(tool.provider));
  headers.set("Authorization", `Bearer ${providerToken}`);

  if (request.body) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(request.url, {
    method: request.method,
    headers,
    body: request.body ? JSON.stringify(request.body) : undefined,
    cache: "no-store"
  });

  const contentType = response.headers.get("content-type") ?? "";
  const payload = contentType.includes("application/json")
    ? await response.json().catch(() => null)
    : await response.text().catch(() => null);

  if (!response.ok) {
    throw new ProviderRequestError(request.toolId, response.status, payload);
  }

  return {
    mode,
    destinationDomain: hostname,
    status: response.status,
    payload
  };
}
