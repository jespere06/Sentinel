const splitScopes = (value: string | undefined) =>
  (value ?? "openid profile email offline_access create:me:connected_accounts")
    .split(/\s+/)
    .map((scope) => scope.trim())
    .filter(Boolean);

const splitCsv = (value: string | undefined) =>
  (value ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);

type ToolingMode = "auto" | "mock" | "real";
const isTruthyFlag = (value: string | undefined) =>
  value === "1" || value?.trim().toLowerCase() === "true";

export const env = {
  appBaseUrl: process.env.APP_BASE_URL ?? "http://localhost:3000",
  auth0Domain: process.env.AUTH0_DOMAIN?.trim(),
  auth0ClientId: process.env.AUTH0_CLIENT_ID?.trim(),
  auth0ClientSecret: process.env.AUTH0_CLIENT_SECRET?.trim(),
  auth0TokenVaultClientId: process.env.AUTH0_CUSTOM_API_CLIENT_ID?.trim(),
  auth0TokenVaultClientSecret: process.env.AUTH0_CUSTOM_API_CLIENT_SECRET?.trim(),
  auth0GithubConnectionName: process.env.AUTH0_GITHUB_CONNECTION_NAME?.trim(),
  auth0Audience: process.env.AUTH0_AUDIENCE?.trim(),
  auth0Scopes: splitScopes(process.env.AUTH0_SCOPE),
  auth0StepUpPrompt: process.env.AUTH0_STEP_UP_PROMPT?.trim() ?? "login",
  auth0CallbackPath: process.env.AUTH0_CALLBACK_PATH?.trim() ?? "/api/auth/callback",
  oidcStateSecret:
    process.env.OIDC_STATE_SECRET?.trim() ?? "development-state-secret-change-me",
  upstashRedisRestUrl: process.env.UPSTASH_REDIS_REST_URL?.trim(),
  upstashRedisRestToken: process.env.UPSTASH_REDIS_REST_TOKEN?.trim(),
  toolingMode: (process.env.TOOLING_MODE?.trim() as ToolingMode | undefined) ?? "auto",
  githubToken: process.env.GITHUB_TOKEN?.trim(),
  githubOwner: process.env.GITHUB_OWNER?.trim(),
  githubRepo: process.env.GITHUB_REPO?.trim(),
  githubSecretName: process.env.GITHUB_SECRET_NAME?.trim() ?? "SENTINEL_ROTATED_SECRET",
  githubApiVersion: process.env.GITHUB_API_VERSION?.trim() ?? "2022-11-28",
  vercelToken: process.env.VERCEL_TOKEN?.trim(),
  vercelProjectIdOrName: process.env.VERCEL_PROJECT_ID_OR_NAME?.trim(),
  vercelTeamId: process.env.VERCEL_TEAM_ID?.trim(),
  vercelEnvKey: process.env.VERCEL_ENV_KEY?.trim() ?? "SENTINEL_ROTATED_SECRET",
  vercelEnvTargets: splitCsv(process.env.VERCEL_ENV_TARGETS || "production,preview"),
  vercelDeployTarget: process.env.VERCEL_DEPLOY_TARGET?.trim() ?? "production",
  vercelBaseDeploymentId: process.env.VERCEL_BASE_DEPLOYMENT_ID?.trim(),
  skipVercelDeploy: isTruthyFlag(process.env.SKIP_VERCEL_DEPLOY),
  useMockVault:
    process.env.USE_MOCK_VAULT === "1" ||
    !process.env.AUTH0_DOMAIN ||
    !process.env.AUTH0_CLIENT_ID
};

export function getCallbackUrl() {
  return new URL(env.auth0CallbackPath, env.appBaseUrl).toString();
}

export function getAuth0LoginCallbackUrl() {
  if (!env.auth0Domain) {
    throw new Error("AUTH0_DOMAIN is required to build the GitHub App callback URL.");
  }

  return new URL("/login/callback", `https://${env.auth0Domain}`).toString();
}

export function getConnectedAccountCallbackUrl() {
  return new URL("/api/auth/connect-account/callback", env.appBaseUrl).toString();
}

export function getPendingActionReturnUrl(threadId: string, pendingActionId: string) {
  const url = new URL(env.appBaseUrl);
  url.searchParams.set("threadId", threadId);
  url.searchParams.set("pendingActionId", pendingActionId);
  return url.toString();
}

export function isGithubExecutionConfigured() {
  return Boolean(
    env.githubOwner &&
      env.githubRepo &&
      env.githubSecretName &&
      (env.githubToken || isGithubTokenVaultConfigured())
  );
}

function hasGithubTokenVaultBaseConfig() {
  return Boolean(
    env.auth0Domain &&
      env.auth0GithubConnectionName &&
      env.githubOwner &&
      env.githubRepo &&
      env.githubSecretName
  );
}

export function isGithubRefreshTokenVaultConfigured() {
  return Boolean(
    hasGithubTokenVaultBaseConfig() && env.auth0ClientId && env.auth0ClientSecret
  );
}

export function isGithubAccessTokenVaultConfigured() {
  return Boolean(
    hasGithubTokenVaultBaseConfig() &&
      env.auth0TokenVaultClientId &&
      env.auth0TokenVaultClientSecret
  );
}

export function isGithubTokenVaultConfigured() {
  return isGithubRefreshTokenVaultConfigured() || isGithubAccessTokenVaultConfigured();
}

export function isVercelExecutionConfigured() {
  return Boolean(env.vercelToken && env.vercelProjectIdOrName && env.vercelEnvKey);
}
