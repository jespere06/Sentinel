import { env, getAuth0LoginCallbackUrl } from "@/server/env";
import type { GitHubAppManifest, GitHubAppManifestConversion } from "@/server/types";

const GITHUB_APP_NAME = "Sentinel Auth0 Token Vault";
const GITHUB_APP_DESCRIPTION = "GitHub App for Sentinel using Auth0 Token Vault.";
const GITHUB_APP_PUBLIC_BASE_URL = "https://sentinel-xi-steel.vercel.app";

function getWebhookPlaceholderUrl() {
  return new URL("/api/github-app/manifest/webhook", GITHUB_APP_PUBLIC_BASE_URL).toString();
}

function getManifestCallbackUrl() {
  return new URL("/api/github-app/manifest/callback", env.appBaseUrl).toString();
}

export function buildGitHubAppManifest(): GitHubAppManifest {
  return {
    name: GITHUB_APP_NAME,
    description: GITHUB_APP_DESCRIPTION,
    url: GITHUB_APP_PUBLIC_BASE_URL,
    redirect_url: getManifestCallbackUrl(),
    callback_urls: [getAuth0LoginCallbackUrl()],
    public: false,
    request_oauth_on_install: true,
    default_permissions: {
      secrets: "write"
    },
    hook_attributes: {
      url: getWebhookPlaceholderUrl(),
      active: false
    }
  };
}

export function getGitHubAppManifestPostUrl(state: string) {
  const url = new URL("https://github.com/settings/apps/new");
  url.searchParams.set("state", state);
  return url.toString();
}

function buildGitHubApiError(message: string) {
  return new Error(`GitHub App manifest exchange failed: ${message}`);
}

export async function exchangeGitHubAppManifest(
  code: string
): Promise<GitHubAppManifestConversion> {
  const response = await fetch(`https://api.github.com/app-manifests/${encodeURIComponent(code)}/conversions`, {
    method: "POST",
    headers: {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": env.githubApiVersion
    },
    cache: "no-store"
  });

  const rawBody = await response.text();
  const payload = rawBody
    ? (JSON.parse(rawBody) as GitHubAppManifestConversion & { message?: string })
    : null;

  if (!response.ok) {
    throw buildGitHubApiError(payload?.message ?? `${response.status} ${response.statusText}`);
  }

  if (!payload?.client_id || !payload.client_secret) {
    throw buildGitHubApiError("GitHub did not return a client_id and client_secret.");
  }

  return payload;
}

export function getGitHubAppManifestDefaults() {
  return {
    name: GITHUB_APP_NAME,
    description: GITHUB_APP_DESCRIPTION,
    homepageUrl: "https://sentinel-xi-steel.vercel.app",
    auth0CallbackUrl: getAuth0LoginCallbackUrl(),
    manifestStartUrl: getManifestCallbackUrl().replace("/callback", ""),
    webhookPlaceholderUrl: getWebhookPlaceholderUrl()
  };
}
