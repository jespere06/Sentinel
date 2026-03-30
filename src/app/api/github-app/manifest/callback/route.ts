import { NextRequest, NextResponse } from "next/server";

import { exchangeGitHubAppManifest } from "@/server/github-app-manifest";
import {
  deleteGitHubAppManifestSession,
  getGitHubAppManifestSession
} from "@/server/github-app-manifest-session";

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function renderError(message: string) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>GitHub App creation failed</title>
    <style>
      body {
        margin: 0;
        padding: 32px;
        font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        background: #150d12;
        color: #f8ebe8;
      }
      .panel {
        max-width: 760px;
        margin: 0 auto;
        background: rgba(49, 19, 24, 0.96);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 20px;
        padding: 28px;
      }
      code {
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      }
    </style>
  </head>
  <body>
    <main class="panel">
      <h1>GitHub App creation did not finish cleanly</h1>
      <p>${escapeHtml(message)}</p>
      <p>Reopen <code>/api/github-app/manifest</code> and try again.</p>
    </main>
  </body>
</html>`;
}

function renderSuccess(params: {
  appName: string;
  appId: string;
  clientId: string;
  clientSecret: string;
  slug: string;
  appUrl?: string;
}) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>GitHub App ready for Auth0</title>
    <style>
      body {
        margin: 0;
        padding: 32px;
        font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        background: #0a1216;
        color: #eef7f4;
      }
      .panel {
        max-width: 860px;
        margin: 0 auto;
        background: rgba(16, 31, 36, 0.95);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 20px;
        padding: 28px;
      }
      h1 {
        margin-top: 0;
      }
      code, textarea {
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      }
      .field {
        margin: 18px 0;
      }
      .label {
        display: block;
        font-weight: 700;
        margin-bottom: 8px;
      }
      textarea {
        width: 100%;
        min-height: 78px;
        resize: vertical;
        padding: 12px;
        border-radius: 14px;
        border: 1px solid rgba(255, 255, 255, 0.12);
        background: #09161a;
        color: inherit;
      }
      a {
        color: #9fe6d4;
      }
      li {
        line-height: 1.6;
      }
    </style>
  </head>
  <body>
    <main class="panel">
      <h1>GitHub App created</h1>
      <p>
        The GitHub App is now registered and ready to be pasted back into Auth0's
        <code>Authentication &gt; Social &gt; github</code> connection.
      </p>
      <div class="field">
        <span class="label">GitHub App name</span>
        <textarea readonly>${escapeHtml(params.appName)}</textarea>
      </div>
      <div class="field">
        <span class="label">GitHub App ID</span>
        <textarea readonly>${escapeHtml(params.appId)}</textarea>
      </div>
      <div class="field">
        <span class="label">Client ID</span>
        <textarea readonly>${escapeHtml(params.clientId)}</textarea>
      </div>
      <div class="field">
        <span class="label">Client Secret</span>
        <textarea readonly>${escapeHtml(params.clientSecret)}</textarea>
      </div>
      <div class="field">
        <span class="label">Slug</span>
        <textarea readonly>${escapeHtml(params.slug)}</textarea>
      </div>
      ${
        params.appUrl
          ? `<p>GitHub settings page: <a href="${escapeHtml(params.appUrl)}">${escapeHtml(params.appUrl)}</a></p>`
          : ""
      }
      <ol>
        <li>Open Auth0 and go to <code>Authentication &gt; Social &gt; github</code>.</li>
        <li>Paste the <code>Client ID</code> and <code>Client Secret</code> shown above.</li>
        <li>Keep <code>Purpose = Connected Accounts for Token Vault</code>.</li>
        <li>Enable the connection for <code>Sentinel</code> and <code>Sentinel Custom API Client</code>.</li>
        <li>Return to Sentinel and retry the Token Vault connection flow.</li>
      </ol>
    </main>
  </body>
</html>`;
}

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");

  if (!code || !state) {
    return new NextResponse(renderError("Missing code or state from GitHub App manifest redirect."), {
      status: 400,
      headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" }
    });
  }

  const session = await getGitHubAppManifestSession(state);

  if (!session) {
    return new NextResponse(renderError("This manifest session expired or was already consumed."), {
      status: 400,
      headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" }
    });
  }

  await deleteGitHubAppManifestSession(state);

  try {
    const conversion = await exchangeGitHubAppManifest(code);
    const html = renderSuccess({
      appName: conversion.name ?? "Sentinel Auth0 Token Vault",
      appId: String(conversion.id ?? ""),
      clientId: conversion.client_id ?? "",
      clientSecret: conversion.client_secret ?? "",
      slug: conversion.slug ?? "",
      appUrl: conversion.html_url
    });

    return new NextResponse(html, {
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store"
      }
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown error while exchanging the manifest code.";

    return new NextResponse(renderError(message), {
      status: 500,
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store"
      }
    });
  }
}
