import manifestJson from "../../config/security-manifest.json";

import type { ProviderName, SecurityManifestTool } from "@/server/types";

type SecurityManifest = {
  tools: SecurityManifestTool[];
};

const securityManifest = manifestJson as SecurityManifest;

function hostnameMatchesAllowedDomain(hostname: string, allowedDomain: string) {
  return hostname === allowedDomain || hostname.endsWith(`.${allowedDomain}`);
}

export function getSecurityManifestTool(toolId: string) {
  const tool = securityManifest.tools.find((entry) => entry.id === toolId);

  if (!tool) {
    throw new Error(`Security manifest is missing tool "${toolId}".`);
  }

  return tool;
}

export function assertManifestDestination(toolId: string, url: string) {
  const tool = getSecurityManifestTool(toolId);
  const hostname = new URL(url).hostname;

  const allowed = tool.allowedDestinationDomains.some((allowedDomain) =>
    hostnameMatchesAllowedDomain(hostname, allowedDomain)
  );

  if (!allowed) {
    throw new Error(`Destination "${hostname}" is blocked by the security manifest.`);
  }

  return {
    tool,
    hostname
  };
}

export function getManifestToolsForProvider(provider: ProviderName) {
  return securityManifest.tools.filter((tool) => tool.provider === provider);
}
