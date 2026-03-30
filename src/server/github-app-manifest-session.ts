import { deleteJson, readJson, writeJson } from "@/server/kv-store";
import type { GitHubAppManifestSessionRecord } from "@/server/types";

const GITHUB_APP_MANIFEST_SESSION_PREFIX = "github-app-manifest-session";
const GITHUB_APP_MANIFEST_SESSION_TTL_SECONDS = 60 * 55;

function getGitHubAppManifestSessionKey(state: string) {
  return `${GITHUB_APP_MANIFEST_SESSION_PREFIX}:${state}`;
}

export async function saveGitHubAppManifestSession(record: GitHubAppManifestSessionRecord) {
  await writeJson(
    getGitHubAppManifestSessionKey(record.state),
    record,
    GITHUB_APP_MANIFEST_SESSION_TTL_SECONDS
  );
}

export async function getGitHubAppManifestSession(state: string) {
  return readJson<GitHubAppManifestSessionRecord>(getGitHubAppManifestSessionKey(state));
}

export async function deleteGitHubAppManifestSession(state: string) {
  await deleteJson(getGitHubAppManifestSessionKey(state));
}
