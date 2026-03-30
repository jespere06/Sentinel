import { randomBytes } from "node:crypto";

import { NextResponse } from "next/server";

import {
  buildGitHubAppManifest,
  getGitHubAppManifestDefaults,
  getGitHubAppManifestPostUrl
} from "@/server/github-app-manifest";
import { saveGitHubAppManifestSession } from "@/server/github-app-manifest-session";

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function renderPage(params: {
  formAction: string;
  manifestJson: string;
  homepageUrl: string;
  auth0CallbackUrl: string;
}) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Sentinel GitHub App bootstrap</title>
    <style>
      body {
        margin: 0;
        padding: 32px;
        font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        background: #0b1020;
        color: #f4efe6;
      }
      .panel {
        max-width: 780px;
        margin: 0 auto;
        background: rgba(19, 27, 51, 0.92);
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 20px;
        padding: 28px;
        box-shadow: 0 20px 70px rgba(0, 0, 0, 0.35);
      }
      h1 {
        margin-top: 0;
        font-size: 2rem;
      }
      p, li {
        line-height: 1.6;
      }
      code, pre {
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      }
      pre {
        overflow: auto;
        background: #0f1731;
        padding: 16px;
        border-radius: 14px;
        border: 1px solid rgba(255, 255, 255, 0.08);
      }
      button {
        appearance: none;
        border: 0;
        border-radius: 999px;
        background: #e0a96d;
        color: #141414;
        padding: 14px 22px;
        font-weight: 700;
        cursor: pointer;
      }
      .muted {
        color: #c8c1b4;
      }
    </style>
  </head>
  <body>
    <main class="panel">
      <h1>Bootstrap GitHub App for Auth0 Token Vault</h1>
      <p>
        This helper posts a prebuilt GitHub App manifest so GitHub only asks you to confirm the
        app name and then returns the generated <code>Client ID</code> and <code>Client Secret</code>.
      </p>
      <ul>
        <li>Homepage URL: <code>${escapeHtml(params.homepageUrl)}</code></li>
        <li>Auth0 callback URL: <code>${escapeHtml(params.auth0CallbackUrl)}</code></li>
        <li>Repository permission: <code>secrets=write</code></li>
      </ul>
      <form id="github-app-manifest" action="${escapeHtml(params.formAction)}" method="post">
        <input type="hidden" name="manifest" value="${escapeHtml(params.manifestJson)}" />
        <button type="submit">Continue to GitHub App creation</button>
      </form>
      <p class="muted">If your browser does not continue automatically, use the button above.</p>
      <pre>${escapeHtml(params.manifestJson)}</pre>
    </main>
    <script>
      window.setTimeout(function () {
        document.getElementById("github-app-manifest")?.submit();
      }, 300);
    </script>
  </body>
</html>`;
}

export async function GET() {
  const manifest = buildGitHubAppManifest();
  const state = randomBytes(24).toString("base64url");

  await saveGitHubAppManifestSession({
    state,
    createdAt: new Date().toISOString()
  });

  const defaults = getGitHubAppManifestDefaults();
  const html = renderPage({
    formAction: getGitHubAppManifestPostUrl(state),
    manifestJson: JSON.stringify(manifest),
    homepageUrl: defaults.homepageUrl,
    auth0CallbackUrl: defaults.auth0CallbackUrl
  });

  return new NextResponse(html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store"
    }
  });
}
