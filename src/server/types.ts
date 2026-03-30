export type RiskLevel = "low" | "medium" | "high";
export type ApprovalStatus =
  | "required"
  | "approved"
  | "denied"
  | "error"
  | "expired";

export type PendingActionStatus =
  | "draft"
  | "awaiting_auth"
  | "ready_to_resume"
  | "resumed"
  | "executing"
  | "executed"
  | "failed";

export type AuditEventType =
  | "request_received"
  | "action_proposed"
  | "auth_required"
  | "auth_callback_received"
  | "auth_approved"
  | "auth_denied"
  | "auth_error"
  | "resume_ready"
  | "graph_resumed"
  | "execution_ready"
  | "execution_started"
  | "execution_interrupted"
  | "manifest_approved"
  | "proxy_injected"
  | "provider_write_succeeded"
  | "execution_completed"
  | "execution_failed"
  | "idempotency_reused";

export type ProviderName = "github" | "vercel";
export type ExecutionMode = "mock" | "real";
export type ToolExecutionStatus = "pending" | "succeeded" | "failed" | "blocked";
export type RollbackEntryStatus = "prepared" | "not_needed" | "failed";

export type SecurityManifestTool = {
  id: string;
  provider: ProviderName;
  requiredScopes: string[];
  allowedDestinationDomains: string[];
  requiresStepUp: boolean;
};

export type AuditEvent = {
  id: string;
  type: AuditEventType;
  message: string;
  createdAt: string;
  details?: Record<string, string>;
};

export type ActionStep = {
  title: string;
  description: string;
};

export type PendingAction = {
  id: string;
  threadId: string;
  incidentSummary: string;
  sourceText: string;
  sourceUrl?: string;
  riskLevel: RiskLevel;
  affectedProviders: string[];
  requiredScopes: string[];
  proposedActions: ActionStep[];
  rollbackPlan: ActionStep[];
  approvalStatus: ApprovalStatus;
  status: PendingActionStatus;
  providerName: string;
  createdAt: string;
  updatedAt: string;
  approvedAt?: string;
  lastError?: string;
  executionSummary?: ExecutionSummary;
  approvalMetadata?: {
    authorizationCodeReceived?: boolean;
    tokenExchangeCompleted?: boolean;
    expiresAt?: string;
    subject?: string;
    scopes?: string[];
  };
  auditTrail: AuditEvent[];
};

export type ToolExecutionRecord = {
  id: string;
  toolId: string;
  provider: ProviderName;
  status: ToolExecutionStatus;
  mode: ExecutionMode;
  destinationDomain: string;
  summary: string;
  startedAt: string;
  completedAt: string;
  responseCode?: number;
};

export type RollbackLedgerEntry = {
  id: string;
  title: string;
  description: string;
  status: RollbackEntryStatus;
};

export type ExecutionSummary = {
  idempotencyKey: string;
  mode: ExecutionMode;
  generatedSecretPreview: string;
  startedAt: string;
  completedAt: string;
  steps: ToolExecutionRecord[];
  rollbackLedger: RollbackLedgerEntry[];
};

export type SessionBridgeRecord = {
  bridgeId: string;
  threadId: string;
  pendingActionId: string;
  returnTo: string;
  issuedAt: string;
  expiresAt: string;
};

export type OidcStatePayload = {
  bridgeId: string;
  threadId: string;
  pendingActionId: string;
  returnTo: string;
  issuedAt: string;
  expiresAt: string;
  nonce: string;
};

export type ConnectedAccountSessionRecord = {
  state: string;
  authSession: string;
  codeVerifier: string;
  threadId: string;
  pendingActionId: string;
  connection: string;
  redirectUri: string;
  returnTo: string;
  createdAt: string;
};

export type GitHubAppManifestSessionRecord = {
  state: string;
  createdAt: string;
};

export type AuthorizationStartParams = {
  callbackUrl: string;
  state: string;
  scopes: string[];
  audience?: string;
  authorizationParams?: Record<string, string>;
};

export type AuthorizationStartResult = {
  authorizationUrl: string;
};

export type TokenVaultInterruption = {
  code: string;
  message: string;
  connection: string;
  scopes: string[];
  requiredScopes: string[];
  authorizationParams: Record<string, string>;
  behavior: "resume" | "reload";
  reauthorizationUrl: string;
};

export type AuthorizationCompletion = {
  approved: boolean;
  providerName: string;
  authorizationCodeReceived: boolean;
  tokenExchangeCompleted: boolean;
  subject?: string;
  scopes?: string[];
  expiresAt?: string;
  accessToken?: string;
  refreshToken?: string;
  idToken?: string;
};

export type IncidentInput = {
  incident: string;
  sourceUrl?: string;
};

export type GitHubAppManifest = {
  name: string;
  description: string;
  url: string;
  redirect_url: string;
  callback_urls: string[];
  public: boolean;
  request_oauth_on_install: boolean;
  default_permissions: {
    secrets: "write";
  };
  hook_attributes: {
    url: string;
    active: boolean;
  };
};

export type GitHubAppManifestConversion = {
  id?: number;
  slug?: string;
  client_id?: string;
  client_secret?: string;
  webhook_secret?: string;
  pem?: string;
  html_url?: string;
  name?: string;
};
