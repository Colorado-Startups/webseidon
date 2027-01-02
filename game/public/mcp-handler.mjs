// GENERATED FROM packages/mcp-worker/ via node packages/core/sync-targets.ts - DO NOT EDIT BY HAND.
// node_modules/@colorado-startups/cloudflare-free-tier-guard/dist/packages/workers-ai/catalog.js
var REQUIRED_EXCLUDED_MODEL_PREFIXES = Object.freeze([
  "@cf/qwen/",
  "@cf/deepseek-ai/",
  "@cf/baai/"
]);
var WORKERS_AI_REGISTRY = Object.freeze({
  schemaVersion: "1.0.0",
  checkedAt: "2026-12-16",
  provider: "cloudflare-workers-ai",
  freeTier: Object.freeze({
    neuronsPerDay: 1e4,
    resetUtc: "00:00",
    quotaExhaustedStatus: 429,
    costUsd: 0,
    docUrl: "https://developers.cloudflare.com/workers-ai/platform/pricing/"
  }),
  excludedPrefixes: REQUIRED_EXCLUDED_MODEL_PREFIXES,
  defaultModelIds: Object.freeze({
    text: "@cf/openai/gpt-oss-20b",
    multimodal: "@cf/meta/llama-4-scout-17b-16e-instruct",
    embedding: "@cf/google/embeddinggemma-2",
    image: "@cf/black-forest-labs/flux-2-klein-4b",
    speech: "@cf/openai/whisper-large-v3-turbo"
  }),
  models: Object.freeze([
    Object.freeze({
      id: "@cf/openai/gpt-oss-20b",
      name: "GPT-OSS 20B",
      task: "text",
      license: "Apache-2.0",
      freeTier: true,
      costUsd: 0,
      commercialUse: true,
      checkedAt: "2026-12-16",
      docUrl: "https://developers.cloudflare.com/workers-ai/models/gpt-oss-20b/",
      summary: "OpenAI Apache-2.0 20B open-weight text reasoning and generation model on Workers AI."
    }),
    Object.freeze({
      id: "@cf/meta/llama-3.2-3b-instruct",
      name: "Llama 3.2 3B Instruct",
      task: "text",
      license: "Llama 3.2 Community License",
      freeTier: true,
      costUsd: 0,
      commercialUse: true,
      checkedAt: "2026-12-16",
      docUrl: "https://developers.cloudflare.com/workers-ai/models/llama-3.2-3b-instruct/",
      summary: "Compact Meta 3B instruction-tuned text model for fast Workers AI free-tier tasks."
    }),
    Object.freeze({
      id: "@cf/meta/llama-3.2-1b-instruct",
      name: "Llama 3.2 1B Instruct",
      task: "text",
      license: "Llama 3.2 Community License",
      freeTier: true,
      costUsd: 0,
      commercialUse: true,
      checkedAt: "2026-12-16",
      docUrl: "https://developers.cloudflare.com/workers-ai/models/llama-3.2-1b-instruct/",
      summary: "Ultra-light Meta 1B instruction-tuned text model for low-neuron inference."
    }),
    Object.freeze({
      id: "@cf/google/gemma-4-26b-a4b-it",
      name: "Gemma 4 26B A4B IT",
      task: "text",
      license: "Apache-2.0",
      freeTier: true,
      costUsd: 0,
      commercialUse: true,
      checkedAt: "2026-12-16",
      docUrl: "https://developers.cloudflare.com/workers-ai/models/",
      summary: "Google Apache-2.0 Gemma 4 26B (4B active) instruction-tuned text model on Workers AI."
    }),
    Object.freeze({
      id: "@cf/meta/llama-4-scout-17b-16e-instruct",
      name: "Llama 4 Scout 17B 16E Instruct",
      task: "multimodal",
      license: "Llama 4 Community License",
      freeTier: true,
      costUsd: 0,
      commercialUse: true,
      checkedAt: "2026-12-16",
      docUrl: "https://developers.cloudflare.com/workers-ai/models/llama-4-scout-17b-16e-instruct/",
      summary: "Meta Llama 4 Scout 17B 16-expert multimodal vision-and-text model on Workers AI."
    }),
    Object.freeze({
      id: "@cf/mistralai/mistral-small-3.1-24b-instruct",
      name: "Mistral Small 3.1 24B Instruct",
      task: "text",
      license: "Apache-2.0",
      freeTier: true,
      costUsd: 0,
      commercialUse: true,
      checkedAt: "2026-12-16",
      docUrl: "https://developers.cloudflare.com/workers-ai/models/mistral-small-3.1-24b-instruct/",
      summary: "Mistral Apache-2.0 24B instruction-tuned text model on Workers AI."
    }),
    Object.freeze({
      id: "@cf/google/embeddinggemma-2",
      name: "EmbeddingGemma 2",
      task: "embedding",
      license: "Apache-2.0",
      freeTier: true,
      costUsd: 0,
      commercialUse: true,
      checkedAt: "2026-12-16",
      docUrl: "https://developers.cloudflare.com/workers-ai/models/",
      summary: "Google Apache-2.0 text embedding model on Workers AI."
    }),
    Object.freeze({
      id: "@cf/black-forest-labs/flux-2-klein-4b",
      name: "FLUX.2 [klein] 4B",
      task: "image",
      license: "Apache-2.0",
      freeTier: true,
      costUsd: 0,
      commercialUse: true,
      checkedAt: "2026-12-16",
      docUrl: "https://developers.cloudflare.com/workers-ai/models/",
      summary: "Black Forest Labs Apache-2.0 FLUX.2 [klein] 4B image generation model on Workers AI."
    }),
    Object.freeze({
      id: "@cf/openai/whisper-large-v3-turbo",
      name: "Whisper Large v3 Turbo",
      task: "speech",
      license: "MIT",
      freeTier: true,
      costUsd: 0,
      commercialUse: true,
      checkedAt: "2026-12-16",
      docUrl: "https://developers.cloudflare.com/workers-ai/models/whisper-large-v3-turbo/",
      summary: "OpenAI MIT automatic speech recognition model on Workers AI."
    })
  ])
});
var WORKERS_AI_MODELS = WORKERS_AI_REGISTRY.models;
var MODEL_BY_ID = /* @__PURE__ */ new Map();
for (const model of WORKERS_AI_MODELS) {
  MODEL_BY_ID.set(model.id.toLowerCase(), model);
}

// node_modules/@colorado-startups/cloudflare-free-tier-guard/dist/packages/workers-ai/neurons.js
var MODEL_NEURON_RATES = Object.freeze({
  "@cf/meta/llama-guard-3-8b": Object.freeze({
    inputPerMillion: 44003,
    outputPerMillion: 2730,
    templateTokens: 1200
  }),
  "@cf/openai/gpt-oss-120b": Object.freeze({
    inputPerMillion: 31818,
    outputPerMillion: 68182,
    templateTokens: 64
  }),
  "@cf/openai/gpt-oss-20b": Object.freeze({
    inputPerMillion: 18182,
    outputPerMillion: 27273,
    templateTokens: 64
  }),
  "@cf/meta/llama-3.2-3b-instruct": Object.freeze({
    inputPerMillion: 4625,
    outputPerMillion: 30475,
    templateTokens: 64
  }),
  "@cf/meta/llama-3.2-1b-instruct": Object.freeze({
    inputPerMillion: 2457,
    outputPerMillion: 18252,
    templateTokens: 64
  }),
  "@cf/google/gemma-4-26b-a4b-it": Object.freeze({
    inputPerMillion: 9091,
    outputPerMillion: 27273,
    templateTokens: 64
  }),
  "@cf/meta/llama-4-scout-17b-16e-instruct": Object.freeze({
    inputPerMillion: 24545,
    outputPerMillion: 77273,
    templateTokens: 64
  }),
  "@cf/mistralai/mistral-small-3.1-24b-instruct": Object.freeze({
    inputPerMillion: 31876,
    outputPerMillion: 50488,
    templateTokens: 64
  }),
  "@cf/google/embeddinggemma-2": Object.freeze({
    inputPerMillion: 154,
    outputPerMillion: 0,
    templateTokens: 0
  })
});
var IMAGE_MODEL_NEURON_RATES = Object.freeze({
  "@cf/black-forest-labs/flux-2-klein-4b": Object.freeze({
    neuronsPerMegapixel: 104.2,
    minMegapixels: 1,
    defaultWidth: 1024,
    defaultHeight: 1024,
    maxWidth: 1920,
    maxHeight: 1920
  })
});
var SPEECH_MODEL_NEURON_RATES = Object.freeze({
  "@cf/openai/whisper-large-v3-turbo": Object.freeze({
    neuronsPerMinute: 46.63,
    conservativeBytesPerMinute: 6e4
  })
});
var UNLISTED_MODEL_RATE = Object.freeze({
  inputPerMillion: 127273,
  outputPerMillion: 4e5,
  templateTokens: 1200
});
var UTF8_ENCODER = new TextEncoder();

// node_modules/@colorado-startups/cloudflare-free-tier-guard/dist/packages/workers-ai/client.js
var DEFAULT_WORKERS_AI_AUDIO_BYTES = 10 * 1024 * 1024;
var WORKERS_AI_RETRY_AT_UTC = `${WORKERS_AI_REGISTRY.freeTier.resetUtc}Z`;

// node_modules/@colorado-startups/cloudflare-free-tier-guard/dist/packages/edge/headers.js
var DEFAULT_CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "connect-src 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "base-uri 'none'"
].join("; ");
var HTML_ESCAPE = Object.freeze({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
});

// node_modules/@colorado-startups/cloudflare-free-tier-guard/dist/packages/edge/url.js
var PRC_BLOCKED_DOMAINS = Object.freeze([
  "deepseek.com",
  "moonshot.ai",
  "moonshot.cn",
  "zhipuai.cn",
  "zhipuai.com",
  "bigmodel.cn",
  "baichuan-ai.com",
  "minimax.chat",
  "minimaxi.com",
  "01.ai",
  "aliyun.com",
  "alibabacloud.com",
  "aliyuncs.com",
  "volces.com",
  "bytedance.com",
  "baidu.com",
  "bcebos.com",
  "tencent.com",
  "qcloud.com",
  "huaweicloud.com",
  "sensetime.com",
  "lingyiwanwu.com",
  "gitee.com"
]);

// node_modules/@colorado-startups/cloudflare-free-tier-guard/dist/packages/edge/server-card.js
var SERVER_CARD_CORS_HEADERS = Object.freeze([
  Object.freeze(["access-control-allow-origin", "*"]),
  Object.freeze(["access-control-allow-methods", "GET, HEAD, OPTIONS"]),
  Object.freeze(["access-control-allow-headers", "Accept, Content-Type, If-None-Match"]),
  Object.freeze(["access-control-expose-headers", "ETag"])
]);

// node_modules/@colorado-startups/cloudflare-free-tier-guard/dist/packages/edge/gates.js
var DEFAULT_MAX_BODY_BYTES = 512 * 1024;
var encoder = new TextEncoder();

// node_modules/@colorado-startups/cloudflare-free-tier-guard/dist/packages/edge/link-relay.js
var DEFAULT_LINK_BODY_LIMIT = 512 * 1024;
var DEFAULT_LINK_WAIT_MS = 5 * 6e4;
var DEFAULT_FORWARD_HEADERS = Object.freeze([
  "content-type",
  "accept",
  "mcp-session-id",
  "mcp-protocol-version",
  "last-event-id"
]);
var DEFAULT_RETURN_HEADERS = Object.freeze([
  "content-type",
  "mcp-session-id",
  "cache-control"
]);
var encoder2 = new TextEncoder();

// node_modules/@colorado-startups/cloudflare-free-tier-guard/dist/packages/edge/mcp.js
var SUPPORTED_PROTOCOL_VERSIONS = Object.freeze([
  "2025-11-25",
  "2025-06-18",
  "2025-03-26",
  "2024-11-05"
]);
var LATEST_PROTOCOL_VERSION = "2026-07-28";
var DEFAULT_PROTOCOL_VERSION = SUPPORTED_PROTOCOL_VERSIONS[0];
var LEGACY_PROTOCOL_VERSION = "2025-06-18";
var DUAL_SPEC_PROTOCOL_VERSIONS = Object.freeze([
  LATEST_PROTOCOL_VERSION,
  ...SUPPORTED_PROTOCOL_VERSIONS
]);

// node_modules/@colorado-startups/character-kit/packages/worker/auth.mjs
var enc = new TextEncoder();

// node_modules/@colorado-startups/post-quantum-encrypted-logins/dist/packages/core/types.js
var PQ_ALGORITHMS = {
  signing: "ML-DSA-65",
  kem: "ML-KEM-768",
  tlsKeyExchangeGroup: "X25519MLKEM768",
  aead: "AES-256-GCM",
  kdf: "HKDF-SHA-256",
  legacyMac: "HMAC-SHA256"
};
var COMPATIBLE_D1_AUTH_TABLES = [
  "community_members",
  "member_sessions",
  "member_auth_tokens",
  "member_preferences",
  "member_sources",
  "email_suppressions",
  "member_quests",
  "member_oauth_identities"
];
var ISOLATED_TENANT_TABLES = ["founders_waitlist"];

// node_modules/@colorado-startups/post-quantum-encrypted-logins/dist/packages/core/pq-crypto.js
var DEFAULT_ALLOWED_PQ_TLS_GROUPS = [PQ_ALGORITHMS.tlsKeyExchangeGroup];
var textEncoder = new TextEncoder();
var textDecoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });

// node_modules/@colorado-startups/post-quantum-encrypted-logins/dist/packages/cloudflare-d1/password.js
var PBKDF2_ITERATIONS = 1e5;
var PBKDF2_HASH_BITS = 256;
var PBKDF2_HASH_BYTES = PBKDF2_HASH_BITS / 8;
var PASSWORD_HASH_VERSION = "v1";
var PASSWORD_HASH_ALG = "pbkdf2-sha256";
var DUMMY_PASSWORD_HASH = `${PASSWORD_HASH_VERSION}$${PASSWORD_HASH_ALG}$${PBKDF2_ITERATIONS}$${"A".repeat(22)}$${"A".repeat(43)}`;
var textEncoder2 = new TextEncoder();

// node_modules/@colorado-startups/post-quantum-encrypted-logins/dist/packages/cloudflare-d1/schema.js
var COMPATIBLE_TABLE_SET = new Set(COMPATIBLE_D1_AUTH_TABLES);
var ISOLATED_TABLE_SET = new Set(ISOLATED_TENANT_TABLES);

// node_modules/@colorado-startups/post-quantum-encrypted-logins/dist/packages/cloudflare-d1/security.js
var MAX_AUTH_JSON_BYTES = 16 * 1024;
var textEncoder3 = new TextEncoder();
var textDecoder2 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });

// node_modules/@colorado-startups/post-quantum-encrypted-logins/dist/packages/cloudflare-d1/step-up.js
var STEP_UP_METHODS = ["totp", "recovery_code", "passkey", "password"];
var STEP_UP_METHOD_SET = new Set(STEP_UP_METHODS);
var textEncoder4 = new TextEncoder();

// node_modules/@colorado-startups/post-quantum-encrypted-logins/dist/packages/federation/oidc.js
var textEncoder5 = new TextEncoder();
var textDecoder3 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });

// node_modules/@colorado-startups/post-quantum-encrypted-logins/dist/packages/federation/jwks.js
var MAX_FEDERATION_JWKS_BYTES = 128 * 1024;
var DEFAULT_JWKS_CACHE_TTL_MS = 5 * 6e4;
var textEncoder6 = new TextEncoder();
var textDecoder4 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });

// node_modules/@colorado-startups/post-quantum-encrypted-logins/dist/packages/oauth/crypto.js
var MAX_JWKS_BYTES = 64 * 1024;
var textEncoder7 = new TextEncoder();
var textDecoder5 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });

// node_modules/@colorado-startups/post-quantum-encrypted-logins/dist/packages/federation/handlers.js
var textDecoder6 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });

// node_modules/@colorado-startups/character-kit/packages/worker/federation.mjs
var EMBED_SURFACE_MODES = Object.freeze(["iframe", "web-component", "fragment", "mcp-app"]);
var EMBED_AUTH_MODES = Object.freeze(["none", "verified-session", "oauth2-pkce"]);
var EMBED_ALLOWED_SANDBOX_TOKENS = Object.freeze([
  "allow-scripts",
  "allow-forms",
  "allow-popups",
  "allow-popups-to-escape-sandbox",
  "allow-same-origin",
  "allow-downloads",
  "allow-top-navigation-by-user-activation"
]);
var QUEST_HOOK_VERIFICATION_MODES = Object.freeze([
  "self_report",
  "server_action",
  "signed_evidence"
]);
var NON_DUPLICATING_DOMAIN_API_BOUNDARIES = Object.freeze([
  "directories",
  "leaderboards",
  "perks",
  "calendars",
  "forums"
]);
var EMBED_MODE_SET = new Set(EMBED_SURFACE_MODES);
var EMBED_AUTH_SET = new Set(EMBED_AUTH_MODES);
var SANDBOX_TOKEN_SET = new Set(EMBED_ALLOWED_SANDBOX_TOKENS);
var QUEST_MODE_SET = new Set(QUEST_HOOK_VERIFICATION_MODES);

// node_modules/@colorado-startups/character-kit/packages/worker/stdio-server.mjs
var textEncoder8 = new TextEncoder();
var textDecoder7 = new TextDecoder("utf-8");

// node_modules/@colorado-startups/cloudflare-free-tier-guard/dist/packages/core/limits.js
var CLOUDFLARE_FREE_TIER_LIMITS = Object.freeze({
  workersAi: Object.freeze({
    neuronsPerDay: 1e4,
    resetUtc: "00:00",
    quotaExceededStatus: 429,
    costUsd: 0
  }),
  workers: Object.freeze({
    requestsPerDay: 1e5,
    requestsPerDaySafeCap: 9e4,
    cpuMsPerInvocation: 10,
    cronTriggersPerAccountLimit: 5,
    cronTriggersPerAccountSafeCap: 4,
    workersPerAccountLimit: 100,
    workersPerAccountSafeCap: 90,
    staticAssetsPerVersionLimit: 2e4,
    staticAssetsPerVersionSafeCap: 18e3,
    resetUtc: "00:00",
    quotaExceededStatus: 429,
    costUsd: 0
  }),
  d1: Object.freeze({
    storageGb: 5,
    storageGbSafeCap: 4.5,
    accountStorageBytesLimit: 5e9,
    accountStorageBytesSafeCap: 45e8,
    maxDatabaseMbLimit: 500,
    maxDatabaseMbSafeCap: 450,
    maxDatabaseBytesLimit: 5e8,
    maxDatabaseBytesSafeCap: 45e7,
    databasesPerAccountLimit: 10,
    databasesPerAccountSafeCap: 9,
    rowsReadPerDay: 5e6,
    rowsReadPerDaySafeCap: 45e5,
    rowsWrittenPerDay: 1e5,
    rowsWrittenPerDaySafeCap: 9e4,
    queriesPerInvocationLimit: 1e3,
    boundParamsPerQueryLimit: 100,
    maxRowBytesLimit: 2e6,
    timeTravelDays: 7,
    resetUtc: "00:00",
    quotaExceededStatus: 429,
    costUsd: 0
  }),
  kv: Object.freeze({
    readsPerDayLimit: 1e5,
    readsPerDaySafeCap: 9e4,
    writesPerDayLimit: 1e3,
    writesPerDaySafeCap: 900,
    writesPerSecondPerKeyLimit: 1,
    deletesPerDayLimit: 1e3,
    deletesPerDaySafeCap: 900,
    listsPerDayLimit: 1e3,
    listsPerDaySafeCap: 900,
    storageGbLimit: 1,
    storageGbSafeCap: 0.9,
    storageBytesLimit: 1e9,
    storageBytesSafeCap: 9e8,
    maxNamespacesPerAccount: 1e3,
    safeNamespacesCap: 900,
    maxKeyBytes: 512,
    maxMetadataBytes: 1024,
    maxValueMib: 25,
    maxValueBytes: 26214400,
    resetUtc: "00:00",
    quotaExceededStatus: 429,
    costUsd: 0
  }),
  workflows: Object.freeze({
    stepsPerDayLimit: 3e3,
    stepsPerDaySafeCap: 2700,
    maxStepsPerInstance: 1024,
    safeStepsPerInstanceCap: 920,
    maxPersistedStateMbPerInstance: 100,
    safePersistedStateMbPerInstanceCap: 90,
    maxPersistedStateBytesPerInstance: 1e8,
    safePersistedStateBytesPerInstanceCap: 9e7,
    maxConcurrentInstancesPerAccount: 100,
    safeConcurrentInstancesCap: 90,
    maxSubrequestsPerInstance: 50,
    safeSubrequestsPerInstanceCap: 45,
    completedStateRetentionDays: 3,
    cpuMsPerStep: 10,
    resetUtc: "00:00",
    quotaExceededStatus: 429,
    costUsd: 0
  }),
  r2: Object.freeze({
    storageGbLimit: 10,
    storageGbSafeCap: 9,
    classAOpsPerMonthLimit: 1e6,
    classAOpsPerMonthSafeCap: 1e5,
    classBOpsPerMonthLimit: 1e7
  }),
  durableObjects: Object.freeze({
    requestsPerDayLimit: 1e5,
    requestsPerDaySafeCap: 9e4,
    gbSecondsPerDayLimit: 13e3,
    gbSecondsPerDaySafeCap: 11700,
    sqlRowsReadPerDayLimit: 5e6,
    sqlRowsReadPerDaySafeCap: 45e5,
    sqlRowsWrittenPerDayLimit: 1e5,
    sqlRowsWrittenPerDaySafeCap: 9e4,
    storageGbLimit: 5,
    storageGbSafeCap: 4.5,
    storageBytesLimit: 5e9,
    storageBytesSafeCap: 45e8,
    perObjectStorageGbLimit: 1,
    perObjectStorageGbSafeCap: 0.9,
    perObjectStorageBytesLimit: 1e9,
    perObjectStorageBytesSafeCap: 9e8,
    maxClassesPerAccount: 100,
    safeClassesCap: 90,
    alarmWallTimeSecondsMax: 900,
    memoryMb: 128,
    minAlarmIntervalMs: 6e4,
    resetUtc: "00:00",
    quotaExceededStatus: 429,
    costUsd: 0
  }),
  artifacts: Object.freeze({
    opsPerDayLimit: 1e3,
    opsPerDaySafeCap: 900,
    standardOpWeight: 1,
    contentReadsPerBilledOp: 100,
    tokenOpsPerBilledOp: 5,
    accountStorageMbLimit: 100,
    accountStorageMbSafeCap: 90,
    accountStorageBytesLimit: 1e8,
    accountStorageBytesSafeCap: 9e7,
    repoStorageMbLimit: 32,
    repoStorageMbSafeCap: 28,
    repoStorageBytesLimit: 32e6,
    repoStorageBytesSafeCap: 28e6,
    maxPushMib: 64,
    maxPushBytes: 67108864,
    maxFileMib: 32,
    maxFileBytes: 33554432,
    maxObjectsPerPush: 5e4,
    maxRefUpdatesMib: 1,
    maxRefUpdatesBytes: 1048576,
    maxEntriesPerFolder: 1e5,
    maxReposPerAccount: 1e3,
    safeReposCap: 900,
    rateLimitRequestsPer10Seconds: 2e3,
    rateLimitWindowSeconds: 10,
    namespaceMinLength: 2,
    namespaceMaxLength: 63,
    repoMinLength: 1,
    repoMaxLength: 255,
    tokenTtlMinSeconds: 60,
    tokenTtlMaxSeconds: 31536e3,
    resetUtc: "00:00",
    quotaExceededStatus: 429,
    costUsd: 0
  })
});
var RESEND_FREE_TIER_LIMITS = Object.freeze({
  maxContactsLimit: 1e3,
  safeContactCap: 950,
  reservationLeaseSeconds: 60,
  emailsPerMonthLimit: 3e3,
  emailsPerDayLimit: 100
});

// node_modules/@colorado-startups/cloudflare-free-tier-guard/dist/packages/artifacts/guard.js
var ARTIFACTS_FREE_TIER_LIMITS = CLOUDFLARE_FREE_TIER_LIMITS.artifacts;
var ARTIFACTS_SPEND_METERS = Object.freeze({
  dailyOps: "artifacts_ops"
});

// node_modules/@colorado-startups/character-kit/packages/worker/artifacts.mjs
var ARTIFACTS_ERROR_CODES = Object.freeze({
  AUTH_INSUFFICIENT_SCOPE: 10003,
  GATE_DENIED: 10004,
  INVALID_INPUT: 10100,
  INVALID_REPO_NAME: 10101,
  INVALID_TTL: 10103,
  NOT_FOUND: 10200,
  ALREADY_EXISTS: 10201,
  IMPORT_IN_PROGRESS: 10302,
  FORK_IN_PROGRESS: 10303,
  CREATE_IN_PROGRESS: 10304,
  NAMESPACE_DELETION_IN_PROGRESS: 10305,
  NAMESPACE_ACTIVATION_IN_PROGRESS: 10306,
  OPS_LIMIT_EXCEEDED: 10307,
  STORAGE_LIMIT_EXCEEDED: 10308,
  REPO_COUNT_LIMIT_EXCEEDED: 10309,
  UPSTREAM_UNAVAILABLE: 10401,
  MEMORY_LIMIT: 10402,
  RATE_LIMITED: 10403
});
var IN_PROGRESS_SET = /* @__PURE__ */ new Set([
  ARTIFACTS_ERROR_CODES.IMPORT_IN_PROGRESS,
  ARTIFACTS_ERROR_CODES.FORK_IN_PROGRESS,
  ARTIFACTS_ERROR_CODES.CREATE_IN_PROGRESS,
  ARTIFACTS_ERROR_CODES.NAMESPACE_DELETION_IN_PROGRESS,
  ARTIFACTS_ERROR_CODES.NAMESPACE_ACTIVATION_IN_PROGRESS
]);
var QUOTA_SET = /* @__PURE__ */ new Set([
  ARTIFACTS_ERROR_CODES.OPS_LIMIT_EXCEEDED,
  ARTIFACTS_ERROR_CODES.STORAGE_LIMIT_EXCEEDED,
  ARTIFACTS_ERROR_CODES.REPO_COUNT_LIMIT_EXCEEDED,
  ARTIFACTS_ERROR_CODES.RATE_LIMITED,
  ARTIFACTS_ERROR_CODES.MEMORY_LIMIT
]);
var NAMED_CODE_MAP = /* @__PURE__ */ new Map([
  ["AUTH_INSUFFICIENT_SCOPE", ARTIFACTS_ERROR_CODES.AUTH_INSUFFICIENT_SCOPE],
  ["GATE_DENIED", ARTIFACTS_ERROR_CODES.GATE_DENIED],
  ["INVALID_INPUT", ARTIFACTS_ERROR_CODES.INVALID_INPUT],
  ["INVALID_REPO_NAME", ARTIFACTS_ERROR_CODES.INVALID_REPO_NAME],
  ["INVALID_TTL", ARTIFACTS_ERROR_CODES.INVALID_TTL],
  ["NOT_FOUND", ARTIFACTS_ERROR_CODES.NOT_FOUND],
  ["ALREADY_EXISTS", ARTIFACTS_ERROR_CODES.ALREADY_EXISTS],
  ["IMPORT_IN_PROGRESS", ARTIFACTS_ERROR_CODES.IMPORT_IN_PROGRESS],
  ["FORK_IN_PROGRESS", ARTIFACTS_ERROR_CODES.FORK_IN_PROGRESS],
  ["CREATE_IN_PROGRESS", ARTIFACTS_ERROR_CODES.CREATE_IN_PROGRESS],
  ["NAMESPACE_DELETION_IN_PROGRESS", ARTIFACTS_ERROR_CODES.NAMESPACE_DELETION_IN_PROGRESS],
  ["NAMESPACE_ACTIVATION_IN_PROGRESS", ARTIFACTS_ERROR_CODES.NAMESPACE_ACTIVATION_IN_PROGRESS],
  ["OPS_LIMIT_EXCEEDED", ARTIFACTS_ERROR_CODES.OPS_LIMIT_EXCEEDED],
  ["STORAGE_LIMIT_EXCEEDED", ARTIFACTS_ERROR_CODES.STORAGE_LIMIT_EXCEEDED],
  ["REPO_COUNT_LIMIT_EXCEEDED", ARTIFACTS_ERROR_CODES.REPO_COUNT_LIMIT_EXCEEDED],
  ["UPSTREAM_UNAVAILABLE", ARTIFACTS_ERROR_CODES.UPSTREAM_UNAVAILABLE],
  ["MEMORY_LIMIT", ARTIFACTS_ERROR_CODES.MEMORY_LIMIT],
  ["RATE_LIMITED", ARTIFACTS_ERROR_CODES.RATE_LIMITED]
]);

// node_modules/@colorado-startups/cloudflare-free-tier-guard/dist/packages/durable-objects/guard.js
var DO_LIMITS = CLOUDFLARE_FREE_TIER_LIMITS.durableObjects;
var DURABLE_OBJECT_DEFAULT_MEMORY_MB = DO_LIMITS.memoryMb;
var DURABLE_OBJECT_MIN_ALARM_INTERVAL_MS = DO_LIMITS.minAlarmIntervalMs;
var DURABLE_OBJECT_SPEND_METERS = Object.freeze({
  requests: "do_requests",
  gbSecondsMilli: "do_gb_ms",
  sqlRowsRead: "do_sql_rows_read",
  sqlRowsWritten: "do_sql_rows_written",
  alarms: "do_alarms"
});

// node_modules/@colorado-startups/character-kit/packages/worker/alarm-scheduler.mjs
var DO_ALARM_SCHEDULER_MIGRATION_STATEMENTS = Object.freeze([
  `CREATE TABLE IF NOT EXISTS do_alarm_jobs (
    job_id TEXT PRIMARY KEY,
    interval_ms INTEGER NOT NULL,
    next_run_at_ms INTEGER NOT NULL,
    occurrence_scheduled_at_ms INTEGER,
    payload_json TEXT NOT NULL DEFAULT '{}',
    enabled INTEGER NOT NULL DEFAULT 1,
    one_shot INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'scheduled',
    attempts INTEGER NOT NULL DEFAULT 0,
    max_retries INTEGER NOT NULL DEFAULT 5,
    base_backoff_ms INTEGER NOT NULL DEFAULT 60000,
    max_backoff_ms INTEGER NOT NULL DEFAULT 3600000,
    estimated_duration_ms INTEGER,
    estimated_sql_rows_read INTEGER,
    estimated_sql_rows_written INTEGER,
    custom_idempotency_key TEXT,
    last_run_at_ms INTEGER,
    last_completed_at_ms INTEGER,
    last_idempotency_key TEXT,
    last_error TEXT,
    active_run_key TEXT,
    active_idempotency_key TEXT,
    lease_expires_at_ms INTEGER,
    created_at_ms INTEGER NOT NULL,
    updated_at_ms INTEGER NOT NULL
  )`,
  "CREATE INDEX IF NOT EXISTS idx_do_alarm_jobs_enabled_next ON do_alarm_jobs (enabled, next_run_at_ms, job_id)",
  `CREATE TABLE IF NOT EXISTS do_alarm_idempotency (
    idempotency_key TEXT PRIMARY KEY,
    job_id TEXT NOT NULL,
    scheduled_for_ms INTEGER NOT NULL,
    status TEXT NOT NULL,
    completed_at_ms INTEGER NOT NULL,
    expires_at_ms INTEGER NOT NULL
  )`,
  "CREATE INDEX IF NOT EXISTS idx_do_alarm_idempotency_expires ON do_alarm_idempotency (expires_at_ms)"
]);
var DO_ALARM_SCHEDULER_MIGRATION_SQL = DO_ALARM_SCHEDULER_MIGRATION_STATEMENTS.join(";\n") + ";";
var DEFAULT_DO_ALARM_SCHEDULER_OPTIONS = Object.freeze({
  minIntervalMs: DURABLE_OBJECT_MIN_ALARM_INTERVAL_MS,
  maxWallTimeMs: 9e5,
  maxRetries: 5,
  baseBackoffMs: DURABLE_OBJECT_MIN_ALARM_INTERVAL_MS,
  maxBackoffMs: 36e5,
  leaseMs: 3e5,
  idempotencyTtlMs: 864e5,
  maxJobsPerAlarm: 20,
  maxPayloadBytes: 16384,
  maxJobs: 100,
  perObjectStorageBytesCap: 45e6,
  estimatedDurationMsPerAlarm: 1e3,
  estimatedSqlRowsReadPerAlarm: 50,
  estimatedSqlRowsWrittenPerAlarm: 20,
  activeObjects: 1,
  onMaxRetries: "dead_letter"
});
var UTF8_ENCODER2 = new TextEncoder();

// webseidon-slim-registry:slim-character-kit-registry
var PRC_BLOCKED_DOMAINS2 = Object.freeze(["deepseek.com", "moonshot.ai", "moonshot.cn", "zhipuai.cn", "zhipuai.com", "bigmodel.cn", "baichuan-ai.com", "minimax.chat", "minimaxi.com", "01.ai", "aliyun.com", "alibabacloud.com", "aliyuncs.com", "volces.com", "bytedance.com", "baidu.com", "bcebos.com", "tencent.com", "qcloud.com", "huaweicloud.com", "sensetime.com", "lingyiwanwu.com", "gitee.com"]);
var PRC_EXCLUDED_TOKEN_SET = /* @__PURE__ */ new Set(["deepseek", "qwen", "kimi", "moonshot", "zhipu", "zhipuai", "bigmodel", "glm", "minimax", "minimaxi", "ernie", "doubao", "trae", "baidu", "alibaba", "aliyun", "alibabacloud", "aliyuncs", "tencent", "bytedance", "volces", "baichuan", "sensetime", "lingyiwanwu"]);
var AI_CLIENTS = Object.freeze([{ "id": "hermes", "aliases": ["hermes-agent", "hermes-desktop", "hermes-cli"], "name": "Hermes", "configPath": "~/.hermes/config.yaml", "configFormat": "yaml", "remoteConfigKind": "hermesYaml", "docUrl": "https://hermes-agent.org/docs", "tier": "oss-team", "oss": true }, { "id": "goose", "aliases": ["goose-desktop", "goose-cli"], "name": "Goose", "configPath": "~/.config/goose/config.yaml", "configFormat": "yaml", "remoteConfigKind": "gooseYaml", "docUrl": "https://goose-docs.ai", "tier": "oss-team", "oss": true }, { "id": "openclaw", "aliases": ["openclaw-desktop", "openclaw-cli"], "name": "OpenClaw", "configPath": "~/.openclaw/openclaw.json", "configFormat": "json", "remoteConfigKind": "openclawMcp", "docUrl": "https://openclaw.ai/docs/mcp", "tier": "oss-team", "oss": true }, { "id": "openhands", "aliases": ["agent-canvas", "openhands-desktop", "openhands-cli"], "name": "OpenHands", "configPath": "~/.openhands/mcp.json", "configFormat": "json", "remoteConfigKind": "mcpServers", "docUrl": "https://docs.openhands.dev", "tier": "oss-team", "oss": true }, { "id": "opencode", "aliases": ["opencode-desktop", "opencode-cli"], "name": "OpenCode", "configPath": "~/.config/opencode/opencode.json", "configFormat": "json", "remoteConfigKind": "opencodeMcp", "docUrl": "https://opencode.ai/docs/mcp-servers", "tier": "oss-team", "oss": true }, { "id": "mistral-vibe", "aliases": ["vibe", "mistral", "vibe-desktop", "vibe-cli", "vibe-acp"], "name": "Mistral Vibe", "configPath": "~/.vibe/config.toml", "configFormat": "toml", "remoteConfigKind": "vibeTomlArray", "docUrl": "https://docs.mistral.ai/vibe/code/cli/mcp-servers", "tier": "oss-team", "oss": true }, { "id": "kilo", "aliases": ["kilo-code", "kilocode", "kilo-desktop", "kilo-cli"], "name": "Kilo Code", "configPath": "~/.config/kilo/kilo.jsonc", "configFormat": "json", "remoteConfigKind": "opencodeMcp", "docUrl": "https://kilo.ai/docs/automate/mcp/using-in-kilo-code", "tier": "oss-team", "oss": true }, { "id": "cline", "aliases": ["cline-desktop", "cline-cli"], "name": "Cline", "configPath": "~/.cline/data/settings/cline_mcp_settings.json", "configFormat": "json", "remoteConfigKind": "clineStreamableHttp", "docUrl": "https://docs.cline.bot/mcp/configuring-mcp-servers", "tier": "oss-team", "oss": true }, { "id": "jan", "aliases": ["jan-desktop", "jan-cli"], "name": "Jan", "configPath": "~/jan/settings/mcp_config.json", "configFormat": "json", "remoteConfigKind": "mcpServersHttp", "docUrl": "https://jan.ai/docs", "tier": "oss-local", "oss": true }, { "id": "zed", "aliases": [], "name": "Zed", "configPath": "~/.config/zed/settings.json", "configFormat": "json", "remoteConfigKind": "zedContextServers", "docUrl": "https://zed.dev/docs/ai/mcp", "tier": "ide", "oss": true }, { "id": "anythingllm", "aliases": ["anythingllm-desktop"], "name": "AnythingLLM", "configPath": "~/.config/anythingllm-desktop/storage/plugins/anythingllm_mcp_servers.json", "configFormat": "json", "remoteConfigKind": "anythingllmMcp", "docUrl": "https://docs.anythingllm.com/mcp-compatibility/overview", "tier": "oss-local", "oss": true }, { "id": "ollama", "aliases": ["ollmcp", "mcphost"], "name": "Ollama", "configPath": "~/.ollama/mcp_config.json", "configFormat": "json", "remoteConfigKind": "mcpServers", "docUrl": "https://ollama.com", "tier": "oss-local", "oss": true }, { "id": "lmstudio", "aliases": [], "name": "LM Studio", "configPath": "~/.lmstudio/mcp.json", "configFormat": "json", "remoteConfigKind": "mcpServers", "docUrl": "https://lmstudio.ai/docs/app/plugins/mcp", "tier": "ide", "oss": false }, { "id": "open-webui", "aliases": ["openwebui"], "name": "Open WebUI", "configPath": "Admin Settings > Integrations > Connectors", "configFormat": "portal", "remoteConfigKind": "mcpServers", "docUrl": "https://docs.openwebui.com/features/tools/mcp/", "tier": "oss-local", "oss": true }, { "id": "continue", "aliases": ["continuedev"], "name": "Continue", "configPath": "~/.continue/config.yaml", "configFormat": "portal", "remoteConfigKind": "continueYaml", "docUrl": "https://docs.continue.dev/customize/deep-dives/mcp", "tier": "oss-team", "oss": true }, { "id": "paperclip", "aliases": ["paperclipai"], "name": "Paperclip", "configPath": "Paperclip MCP Settings", "configFormat": "portal", "remoteConfigKind": "mcpServers", "docUrl": "https://docs.paperclip.ing", "tier": "oss-team", "oss": true }, { "id": "librechat", "aliases": ["libre-chat"], "name": "LibreChat", "configPath": "librechat.yaml", "configFormat": "portal", "remoteConfigKind": "mcpServersHttp", "docUrl": "https://www.librechat.ai/docs/configuration/librechat_yaml/object_structure/mcp_servers", "tier": "oss-team", "oss": true }, { "id": "boodlebox", "aliases": [], "name": "BoodleBox", "configPath": "Banks > Connectors", "configFormat": "portal", "remoteConfigKind": "mcpServers", "docUrl": "https://help.boodlebox.ai/article/connect-mcp-server", "tier": "everyday", "oss": false }, { "id": "claude", "aliases": ["claude-desktop", "claude-code", "cowork"], "name": "Claude", "configPath": "claude_desktop_config.json", "configFormat": "json", "remoteConfigKind": "mcpServers", "docUrl": "https://support.claude.com", "tier": "everyday", "oss": false }, { "id": "gemini", "aliases": ["gemini-desktop", "gemini-cli"], "name": "Gemini", "configPath": "~/.gemini/settings.json", "configFormat": "json", "remoteConfigKind": "geminiHttpUrl", "docUrl": "https://geminicli.com/docs/tools/mcp-server/", "tier": "everyday", "oss": false }, { "id": "antigravity", "aliases": ["windsurf", "agy", "antigravity-cli"], "name": "Antigravity", "configPath": "~/.gemini/antigravity/mcp_config.json", "configFormat": "json", "remoteConfigKind": "windsurfServerUrl", "docUrl": "https://antigravity.google/docs", "tier": "everyday", "oss": false }, { "id": "openai", "aliases": ["chatgpt", "chatgpt-desktop"], "name": "ChatGPT", "configPath": "~/.codex/config.toml", "configFormat": "toml", "remoteConfigKind": "tomlMcpServers", "docUrl": "https://platform.openai.com/docs/mcp", "tier": "everyday", "oss": false }, { "id": "grok", "aliases": ["cursor", "cursor-ide", "grok-build", "grok-desktop", "grok-cli"], "name": "Grok Build", "configPath": "~/.grok/config.toml", "configFormat": "toml", "remoteConfigKind": "tomlMcpServers", "docUrl": "https://docs.x.ai", "tier": "everyday", "oss": false }, { "id": "devin", "aliases": ["devin-desktop", "devin-cli"], "name": "Devin", "configPath": "~/.config/devin/mcp_config.json", "configFormat": "json", "remoteConfigKind": "mcpServers", "docUrl": "https://docs.devin.ai", "tier": "ide", "oss": false }, { "id": "github-copilot", "aliases": ["vscode", "copilot-vscode", "copilot-cli", "github-copilot-desktop"], "name": "GitHub Copilot", "configPath": ".vscode/mcp.json", "configFormat": "json", "remoteConfigKind": "vscodeServers", "docUrl": "https://docs.github.com/en/copilot/how-tos/provide-context/use-mcp", "tier": "ide", "oss": false }, { "id": "m365-copilot", "aliases": ["copilot", "microsoft-copilot", "wiqd"], "name": "Microsoft Copilot", "configPath": "Teams Developer Portal", "configFormat": "portal", "remoteConfigKind": "mcpServers", "docUrl": "https://learn.microsoft.com/microsoft-365-copilot/extensibility/", "tier": "everyday", "oss": false }, { "id": "kiro", "aliases": ["kiro-ide", "kiro-cli"], "name": "Kiro", "configPath": "~/.kiro/settings/mcp.json", "configFormat": "json", "remoteConfigKind": "mcpServers", "docUrl": "https://kiro.dev/docs/mcp/configuration/", "tier": "ide", "oss": false }, { "id": "codex", "aliases": ["codex-desktop", "codex-cli"], "name": "Codex", "configPath": "~/.codex/config.toml", "configFormat": "toml", "remoteConfigKind": "tomlMcpServers", "docUrl": "https://developers.openai.com/codex/mcp/", "tier": "ide", "oss": false }, { "id": "grok-chat", "aliases": ["grok-web"], "name": "Grok", "configPath": "grok.com/connectors", "configFormat": "portal", "remoteConfigKind": "mcpServers", "docUrl": "https://docs.x.ai", "tier": "everyday", "oss": false }, { "id": "perplexity", "aliases": ["perplexity-ai", "comet"], "name": "Perplexity", "configPath": "Plugins > Add custom > Add MCP connector", "configFormat": "portal", "remoteConfigKind": "mcpServers", "docUrl": "https://docs.perplexity.ai", "tier": "everyday", "oss": false }, { "id": "jetbrains-ai", "aliases": ["jetbrains", "junie", "intellij", "pycharm"], "name": "JetBrains AI", "configPath": "Settings > Tools > AI Assistant > MCP", "configFormat": "portal", "remoteConfigKind": "mcpServers", "docUrl": "https://www.jetbrains.com/help/ai-assistant/mcp.html", "tier": "ide", "oss": false }, { "id": "raycast", "aliases": ["raycast-ai"], "name": "Raycast", "configPath": "Manage MCP Servers (mcp-config.json)", "configFormat": "portal", "remoteConfigKind": "mcpServers", "docUrl": "https://manual.raycast.com/ai/model-context-protocol", "tier": "everyday", "oss": false }, { "id": "warp", "aliases": ["warp-terminal"], "name": "Warp", "configPath": "~/.warp/.mcp.json", "configFormat": "json", "remoteConfigKind": "mcpServers", "docUrl": "https://docs.warp.dev/agents/capabilities/mcp/", "tier": "ide", "oss": false }]);
function isBlockedPrcHost2(hostname) {
  const host = String(hostname ?? "").trim().toLowerCase().replace(/\.+$/, "");
  if (!host) return false;
  if (host === "cn" || host.endsWith(".cn")) return true;
  if (PRC_BLOCKED_DOMAINS2.some((d) => host === d || host.endsWith("." + d))) return true;
  return host.split(".").some((label) => label.split("-").some((part) => PRC_EXCLUDED_TOKEN_SET.has(part)));
}
function getClient(rawId) {
  const key = String(rawId ?? "").trim().toLowerCase();
  if (!key) return null;
  for (const e of AI_CLIENTS) {
    if (e.id.toLowerCase() === key || e.aliases.some((a) => a.toLowerCase() === key)) return e;
  }
  return null;
}

// packages/core/clients.ts
function basenameOf(pathStr) {
  const idx = pathStr.lastIndexOf("/");
  return idx >= 0 ? pathStr.slice(idx + 1) : pathStr;
}
function isBlockedPrcDomain(hostname) {
  return isBlockedPrcHost2(hostname);
}
function buildClientDescriptors() {
  const descriptors = [];
  const extraDescriptors = /* @__PURE__ */ new Map();
  const kitIdMap = /* @__PURE__ */ new Map();
  const localAliasMap = /* @__PURE__ */ new Map();
  const push = (id, label, category, mcpConfigPath, format, kind, supportsLoopback = true, docOrigin, oss) => {
    descriptors.push({
      client: {
        id,
        label,
        category,
        mcpConfigPath,
        format,
        ...oss !== void 0 ? { oss } : {},
        ...supportsLoopback ? { supportsLoopback: true } : {}
      },
      kind,
      ...docOrigin ? { docOrigin } : {}
    });
  };
  for (const entry of AI_CLIENTS) {
    if (entry.id.startsWith("oll") || entry.id === "cursor" || entry.remoteConfigKind === "hermesYaml" || entry.remoteConfigKind === "openclawMcp" || entry.configPath.startsWith("~/jan/") || entry.configFormat === "portal" && entry.id !== "m365-copilot") continue;
    try {
      if (isBlockedPrcDomain(new URL(entry.docUrl).hostname)) continue;
    } catch {
      continue;
    }
    const base = basenameOf(entry.configPath);
    if (entry.configFormat === "portal") {
      const id = "m365";
      kitIdMap.set(entry.id, id);
      push(id, entry.name, "enterprise", `mcp-configs/${id}/declarative-agent.json`, "json", "portal", false, void 0, entry.oss);
    } else if (entry.id === "grok") {
      kitIdMap.set(entry.id, entry.id);
      localAliasMap.set("cursor", entry.id);
      push(
        entry.id,
        `${entry.name} / Cursor`,
        "ide",
        ".cursor/mcp.json",
        "json",
        "mcpServers",
        true,
        void 0,
        entry.oss
      );
      const tomlAlias = entry.aliases.find((a) => a === "grok-build");
      if (tomlAlias) {
        for (const a of entry.aliases) {
          if (a === "grok-cli" || a === "grok-desktop") localAliasMap.set(a, tomlAlias);
        }
        extraDescriptors.set(tomlAlias, {
          client: {
            id: tomlAlias,
            label: entry.name,
            category: "desktop",
            mcpConfigPath: entry.configPath.replace(/^~\//, ""),
            format: "toml",
            oss: entry.oss,
            supportsLoopback: true
          },
          kind: entry.remoteConfigKind
        });
      }
    } else if (entry.configFormat === "toml" && entry.aliases.length > 0) {
      const id = entry.aliases[0];
      kitIdMap.set(entry.id, id);
      push(id, entry.name, "cloud", entry.configPath.replace(/^~\//, ""), "toml", entry.remoteConfigKind, false, void 0, entry.oss);
    } else if (entry.remoteConfigKind === "vscodeServers") {
      const id = entry.aliases[0] ?? entry.id;
      kitIdMap.set(entry.id, id);
      const shortAlias = entry.id.split("-")[1];
      if (shortAlias) localAliasMap.set(shortAlias, id);
      push(id, entry.name, "ide", entry.configPath, "json", entry.remoteConfigKind, true, void 0, entry.oss);
    } else if (entry.remoteConfigKind === "zedContextServers") {
      kitIdMap.set(entry.id, entry.id);
      push(entry.id, entry.name, "ide", `mcp-configs/${entry.id}/${base}`, "json", entry.remoteConfigKind, true, void 0, entry.oss);
    } else if (entry.remoteConfigKind === "vibeTomlArray") {
      kitIdMap.set(entry.id, entry.id);
      push(entry.id, entry.name, "desktop", entry.configPath.replace(/^~\//, ""), "toml", entry.remoteConfigKind, true, void 0, entry.oss);
    } else if (entry.remoteConfigKind === "opencodeMcp") {
      kitIdMap.set(entry.id, entry.id);
      push(entry.id, entry.name, "desktop", base, "json", entry.remoteConfigKind, true, entry.id === "opencode" ? new URL(entry.docUrl).origin : void 0, entry.oss);
    } else if (entry.remoteConfigKind === "gooseYaml") {
      kitIdMap.set(entry.id, entry.id);
      push(entry.id, entry.name, "desktop", `mcp-configs/${entry.id}/${base}`, "yaml", entry.remoteConfigKind, true, void 0, entry.oss);
    } else if (entry.configFormat === "json" && entry.configPath.includes("/storage/plugins/")) {
      kitIdMap.set(entry.id, entry.id);
      push(entry.id, entry.name, "desktop", `mcp-configs/${entry.id}/${base}`, "json", entry.remoteConfigKind, true, void 0, entry.oss);
    } else if (entry.configPath.includes(".gemini")) {
      kitIdMap.set(entry.id, entry.id);
      push(entry.id, entry.name, "desktop", `mcp-configs/${entry.id}/${base}`, "json", entry.remoteConfigKind, true, void 0, entry.oss);
    } else {
      kitIdMap.set(entry.id, entry.id);
      const mcpConfigPath = !entry.configPath.startsWith("~") && !entry.configPath.startsWith(".") ? ".mcp.json" : entry.configPath.startsWith("~/.config/") ? entry.configPath.replace(/^~\/\.config\//, ".") : `mcp-configs/${entry.id}/${base}`;
      const primaryLabel = entry.aliases.length === 1 ? entry.name.split("/")[0].trim() : entry.name;
      push(entry.id, primaryLabel, "desktop", mcpConfigPath, "json", entry.remoteConfigKind, true, void 0, entry.oss);
      if (entry.aliases.length === 1 && entry.remoteConfigKind === "mcpServers" && entry.name.includes("/")) {
        const aliasId = entry.aliases[0];
        const aliasLabel = entry.name.split("/")[1]?.trim() ?? aliasId;
        push(aliasId, aliasLabel, "desktop", `mcp-configs/${aliasId}/${aliasId}_mcp_servers.json`, "json", entry.remoteConfigKind, true, void 0, entry.oss);
      }
    }
  }
  push("generic", "Any Streamable HTTP AI", "generic", "mcp-configs/generic/mcp.json", "json", "mcpServers");
  return { descriptors, extraDescriptors, kitIdMap, localAliasMap };
}
var REGISTRY_STATE = buildClientDescriptors();
var DESCRIPTOR_BY_ID = new Map(REGISTRY_STATE.descriptors.map((d) => [d.client.id, d]));
var DESKTOP_CLIENTS = REGISTRY_STATE.descriptors.map((d) => d.client);
function lookupClientId(rawClient) {
  const key = String(rawClient ?? "").trim().toLowerCase();
  if (!key || key === "windsurf") return null;
  if (DESCRIPTOR_BY_ID.has(key) || REGISTRY_STATE.extraDescriptors.has(key)) return key;
  const localMapped = REGISTRY_STATE.localAliasMap.get(key);
  if (localMapped && (DESCRIPTOR_BY_ID.has(localMapped) || REGISTRY_STATE.extraDescriptors.has(localMapped))) return localMapped;
  const kitEntry = getClient(key);
  const mapped = kitEntry ? REGISTRY_STATE.kitIdMap.get(kitEntry.id) : void 0;
  return mapped && DESCRIPTOR_BY_ID.has(mapped) ? mapped : null;
}
function sanitizeSiteSlug(rawName, fallback = "my-startup-site") {
  const clean = String(rawName ?? fallback).toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/^-+|-+$/g, "");
  return clean || fallback;
}
function sanitizeWorkersUrl(rawUrl, fallbackSiteName = "my-startup-site") {
  const fallback = `https://${sanitizeSiteSlug(fallbackSiteName)}.workers.dev`;
  if (typeof rawUrl !== "string" || !rawUrl.trim()) return fallback;
  try {
    const parsed = new URL(rawUrl);
    const isLocalHttp = parsed.protocol === "http:" && (parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost");
    if (parsed.protocol === "https:" || isLocalHttp) {
      return parsed.origin;
    }
  } catch {
    return fallback;
  }
  return fallback;
}
function strictHttpsRootOrigin(raw) {
  if (typeof raw !== "string" || !/^https:\/\/[^/?#\\\s@]+\/?$/i.test(raw)) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search || url.hash) return null;
    return url.origin;
  } catch {
    return null;
  }
}

// packages/core/harbor-model.ts
var SITE_CLASSES = [
  ["portfolio", "Harbor Folio", "Profile"],
  ["startup", "Launch Beacon", "Product"],
  ["docs", "Atlas Wiki", "Docs"],
  ["waitlist", "Signal Gate", "Waitlist"]
].map(([id, label, summary]) => ({ id, label, summary }));
var VOYAGE_NODES = [
  ["node-ai", "A", "Pair AI Desktop", "Scoped /mcp evidence."],
  ["node-github", "B-E", "GitHub Forge", "Seed Astro repo."],
  ["node-cloudflare", "C2-E2", "Cloudflare Harbor", "PKCE ($0 Free)."],
  ["node-live", "A+E2", "Harbor Live & Sync", "Publish /mcp."],
  ["node-adventures", "F-K", "Unlock 8 Adventures", "8 adventures."]
].map(([id, requirement, title, summary], i) => ({ id, order: i + 1, requirement, title, summary }));
var BOSS_AUDITS = [
  ["siren-secrets", "Clean Hull", "Siren of Secrets", 180, "CSP, HSTS preload, X25519MLKEM768, ML-DSA-65."],
  ["hydra-bloat", "Lean Rig", "Hydra of Bloat", 260, "JS<=15KB gzip, WebP/AVIF, lazy 3D."],
  ["kraken-drift", "Zero-Card Edge", "Kraken of Drift", 320, 'run_worker_first ["/mcp","/api/*"] $0.'],
  ["leviathan-lag", "Navy Beacon", "Leviathan of Lag", 560, "CLS<=0.1, LH>=95, #001970, Pause motion."],
  ["phantom-fog", "Open Chart", "Phantom of the Fog", 880, "/llms.txt, /mcp, server.json, JSON-LD, sitemap."]
].map(([id, s, monster, xp, summary], i) => ({
  id,
  order: i + 1,
  shield: `Shield ${i + 1}: ${s}`,
  monster,
  xp,
  hpMax: 100,
  summary,
  weakSpotPrompt: `Audit: ${summary}`
}));
var HARBOR_TIERS = [
  ["tidepool", "Tidepool", 0, "base-mooring"],
  ["cove", "Cove", 150, "dock-lantern"],
  ["breakwater", "Breakwater", 400, "shield-ring"],
  ["drydock", "Drydock", 800, "cranes-radar"],
  ["bastion", "Bastion", 1400, "twin-beacons"],
  ["citadel", "Citadel of the Tides", 2200, "citadel-fortress"]
].map(([id, label, minXp, visualUpgrade]) => ({ id, label, minXp, visualUpgrade }));
var HARBOR_DECK = [
  ["card-role", "Craft", "Role Charter", 0],
  ["card-navy", "Craft", "Navy Plate", 3],
  ["card-csp", "Craft", "CSP", 0],
  ["card-budget", "Speed", "15KB JS", 1],
  ["card-cls", "Speed", "CLS 0", 3],
  ["card-worker", "Edge", "Worker Route", 2],
  ["card-headers", "Edge", "Edge Cache", 2],
  ["card-mcp", "MCP", "/mcp", 1],
  ["card-aeo", "AEO", "llms & LD", 4],
  ["card-sitemap", "SEO", "Sitemap", 4]
].map(([id, wing, label, bi]) => ({ id, wing, label, bossId: BOSS_AUDITS[bi].id }));
var DEFAULT_HARBOR_STATE = Object.freeze({
  schemaVersion: 2,
  siteClass: "startup",
  siteName: "my-startup-site",
  workersUrl: "https://my-startup-site.workers.dev",
  githubMode: "personal",
  githubOwner: "",
  cloudflareMode: "personal",
  client: "claude",
  expressMode: false,
  completedNodes: [],
  nodeEvidence: {},
  clearedBosses: [],
  completedAdventureSteps: [],
  telemetry: {},
  weeklyStreak: 1,
  graceWeeksUsed: 0,
  lastShippedIso: null
});

// packages/core/pq-edge-audit.ts
var DEFAULT_MAX_EVIDENCE_AGE_MS = 864e5;
var SHA256_HEX_RE = /^[0-9a-f]{64}$/i;
function safeOrigin(raw) {
  if (typeof raw !== "string") return null;
  try {
    return new URL(raw).origin;
  } catch {
    return null;
  }
}
function isValidHstsPreload(header) {
  if (typeof header !== "string" || !header.trim()) return false;
  let maxAge = -1;
  let hasMaxAge = false;
  let hasSub = false;
  let hasPreload = false;
  for (const part of header.split(";")) {
    const token = part.trim().toLowerCase();
    if (!token) continue;
    if (token === "includesubdomains") hasSub = true;
    else if (token === "preload") hasPreload = true;
    else if (!hasMaxAge && token.startsWith("max-age=")) {
      hasMaxAge = true;
      const raw = token.slice(8).trim();
      if (/^\d+$/.test(raw)) maxAge = Number(raw);
    }
  }
  return maxAge >= 31536e3 && hasSub && hasPreload;
}
var SHA_SOURCE_RE = /^'sha(256|384|512)-[a-z0-9+/=]+'$/;
function isStrictCspHeader(header) {
  if (typeof header !== "string" || !header.trim()) return false;
  const dirs = /* @__PURE__ */ new Map();
  for (const part of header.split(";")) {
    const tokens = part.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (tokens.length === 0 || dirs.has(tokens[0])) continue;
    dirs.set(tokens[0], tokens.slice(1));
  }
  const def = dirs.get("default-src");
  const scr = dirs.get("script-src");
  const scrElem = dirs.get("script-src-elem");
  const scrAttr = dirs.get("script-src-attr");
  const obj = dirs.get("object-src");
  const base = dirs.get("base-uri");
  const frame = dirs.get("frame-ancestors");
  if (!def || def.length !== 1 || def[0] !== "'self'") return false;
  if (!scr || scr.length === 0 || !scr.every((s) => s === "'self'" || SHA_SOURCE_RE.test(s))) return false;
  if (scrElem && (scrElem.length === 0 || !scrElem.every((s) => s === "'self'" || SHA_SOURCE_RE.test(s)))) return false;
  if (scrAttr && (scrAttr.length !== 1 || scrAttr[0] !== "'none'")) return false;
  return obj?.length === 1 && obj[0] === "'none'" && base?.length === 1 && base[0] === "'none'" && frame?.length === 1 && frame[0] === "'none'";
}
function evaluatePqEdgeAudit(pqEdge, verified = false) {
  const checks = {
    pqTls: pqEdge?.tlsKeyExchangeGroup === "X25519MLKEM768",
    hstsPreload: isValidHstsPreload(pqEdge?.strictTransportSecurity),
    strictCsp: isStrictCspHeader(pqEdge?.contentSecurityPolicy),
    pqTokenSigning: pqEdge?.pqTokenAlgorithm === "ML-DSA-65" && pqEdge?.pqTokenVerified === true && pqEdge?.webcryptoModernAlgorithms === true
  };
  const failedChecks = Object.keys(checks).filter((k) => !checks[k]);
  const passed = failedChecks.length === 0;
  return { passed, verified: verified && passed, checks, failedChecks };
}
function verifyMeasuredEvidence(state, evidenceList, options) {
  const nowMs = options?.nowMs ?? Date.now();
  const maxAgeMs = options?.maxEvidenceAgeMs ?? DEFAULT_MAX_EVIDENCE_AGE_MS;
  const siteOrigin = safeOrigin(state.workersUrl);
  const verifiedSet = /* @__PURE__ */ new Set();
  const rejections = [];
  let acceptedCount = 0;
  let latestPqAudit = evaluatePqEdgeAudit(void 0, false);
  for (const entry of evidenceList) {
    if (!entry || entry.source !== "independent-probe") {
      rejections.push({ reason: "invalid_source", detail: "Evidence must come from independent-probe." });
      continue;
    }
    const entryOrigin = safeOrigin(entry.origin);
    if (!siteOrigin || !entryOrigin || entryOrigin !== siteOrigin) {
      rejections.push({ reason: "origin_mismatch", detail: "Evidence origin does not match site origin." });
      continue;
    }
    const ts = typeof entry.measuredAtIso === "string" ? Date.parse(entry.measuredAtIso) : Number.NaN;
    if (!Number.isFinite(ts) || nowMs - ts > maxAgeMs) {
      rejections.push({ reason: "stale_timestamp", detail: "Evidence timestamp is missing or stale." });
      continue;
    }
    if (ts > nowMs + 6e4) {
      rejections.push({ reason: "future_timestamp", detail: "Evidence timestamp is in the future." });
      continue;
    }
    if (entry.artifactDigest !== void 0 && !SHA256_HEX_RE.test(entry.artifactDigest)) {
      rejections.push({ reason: "invalid_artifact", detail: "Artifact digest must be 64-char hex SHA-256." });
      continue;
    }
    if (options?.expectedArtifactDigest && entry.artifactDigest?.toLowerCase() !== options.expectedArtifactDigest.toLowerCase()) {
      rejections.push({ reason: "artifact_mismatch", detail: "Artifact digest does not match expected value." });
      continue;
    }
    if (options?.expectedArtifactTarget && entry.artifactTarget !== options.expectedArtifactTarget) {
      rejections.push({ reason: "artifact_mismatch", detail: "Artifact target does not match expected value." });
      continue;
    }
    acceptedCount += 1;
    if (entry.pqEdge) {
      latestPqAudit = evaluatePqEdgeAudit(entry.pqEdge, true);
      if (latestPqAudit.passed) verifiedSet.add("siren-secrets");
    }
    if (entry.telemetry) {
      const t = entry.telemetry;
      if (typeof t.initialJsGzipBytes === "number" && Number.isFinite(t.initialJsGzipBytes) && t.initialJsGzipBytes >= 0 && t.initialJsGzipBytes <= 15360) {
        verifiedSet.add("hydra-bloat");
      }
      if (t.scopedWorker === true) verifiedSet.add("kraken-drift");
      if (typeof t.lighthouseScore === "number" && Number.isFinite(t.lighthouseScore) && t.lighthouseScore >= 95 && (t.cls === void 0 || typeof t.cls === "number" && Number.isFinite(t.cls) && t.cls <= 0.1)) {
        verifiedSet.add("leviathan-lag");
      }
      if (t.hasLlmsTxt === true && t.hasServerJson === true) verifiedSet.add("phantom-fog");
    }
  }
  return {
    verifiedBossIds: [...verifiedSet],
    pqEdgeAudit: latestPqAudit,
    evidenceAudit: { acceptedCount, rejectedCount: rejections.length, rejections }
  };
}

// packages/mcp-worker/preview.ts
function shortHash4(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36).slice(0, 4).padStart(4, "0");
}
function cleanAliasPart(raw) {
  if (typeof raw !== "string") return "";
  const cleaned = raw.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").replace(/^-+|-+$/g, "");
  if (!cleaned) return "";
  return /^[a-z]/.test(cleaned) ? cleaned : `b-${cleaned}`;
}
function buildWorkersPreviewUrl(input = {}) {
  const explicitWorkersUrl = typeof input.workersUrl === "string" && input.workersUrl.trim() !== "" ? sanitizeWorkersUrl(input.workersUrl, "placeholder") : "";
  let workerName = "";
  let accountSub = "";
  if (explicitWorkersUrl && !explicitWorkersUrl.startsWith("https://placeholder.")) {
    const parsedHost = new URL(explicitWorkersUrl).hostname.toLowerCase();
    const labels = parsedHost.split(".");
    if (parsedHost.endsWith(".workers.dev") && labels.length === 4 && /^[a-z0-9-]+$/.test(labels[1])) {
      workerName = sanitizeSiteSlug(labels[0], "");
      accountSub = labels[1];
    }
  }
  if (!workerName && typeof input.siteName === "string" && input.siteName.trim() !== "") {
    workerName = sanitizeSiteSlug(input.siteName, "");
  }
  if (!accountSub && typeof input.accountSubdomain === "string" && input.accountSubdomain.trim() !== "") {
    accountSub = input.accountSubdomain.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").replace(/^-+|-+$/g, "");
  }
  if (!workerName || !accountSub) {
    throw new Error("Provide either a valid https://<worker>.<subdomain>.workers.dev URL or both siteName and accountSubdomain.");
  }
  const maxAliasLen = 63 - 1 - workerName.length;
  if (maxAliasLen < 1) {
    throw new Error(`Worker name "${workerName}" leaves no space for a preview alias within Cloudflare's 63-character label limit.`);
  }
  const hasPrInput = typeof input.prNumber === "number" || typeof input.prNumber === "string" && input.prNumber.trim() !== "";
  const prNum = hasPrInput ? Number(input.prNumber) : NaN;
  const hasValidPr = Number.isSafeInteger(prNum) && prNum > 0 && prNum <= 999999999;
  const branchSlug = cleanAliasPart(input.branch);
  const rawAlias = hasValidPr ? `pr-${prNum}` : branchSlug || "preview";
  let previewAlias;
  if (rawAlias.length <= maxAliasLen) {
    previewAlias = rawAlias;
  } else if (hasValidPr) {
    throw new Error(
      `Worker name "${workerName}" leaves only ${maxAliasLen} characters for alias, too short to preserve full PR alias "${rawAlias}".`
    );
  } else if (maxAliasLen < 6) {
    throw new Error(
      `Worker name "${workerName}" leaves only ${maxAliasLen} characters, too short for a unique branch preview alias.`
    );
  } else {
    const suffix = `-${shortHash4(rawAlias)}`;
    const prefix = rawAlias.slice(0, maxAliasLen - suffix.length).replace(/-+$/, "");
    previewAlias = prefix ? `${prefix}${suffix}` : `b${suffix}`;
  }
  if (!previewAlias || !/^[a-z]/.test(previewAlias)) {
    throw new Error(`Preview alias "${rawAlias}" could not fit within ${maxAliasLen} characters with a leading lowercase letter.`);
  }
  const previewUrl = `https://${previewAlias}-${workerName}.${accountSub}.workers.dev/`;
  return {
    siteName: workerName,
    previewAlias,
    previewUrl,
    workersCommand: `npx wrangler versions upload --preview-alias ${previewAlias}`,
    verificationChecklist: [
      "Confirm HTTP 200 and strict CSP header (no unsafe-inline)",
      "Verify #001970 Brand Light contrast and Pause motion button",
      "Check /llms.txt, /mcp health, and CLS <= 0.1 before merging PR"
    ]
  };
}

// packages/mcp-worker/pairing.ts
var PAIRING_TOOL_NAME = "verify_bootstrap_handshake";
var IDENTITY_ASSURANCE_SELF_REPORTED = "self-reported-unattested";
var IDENTITY_CAVEAT = "Client name, version, and OS are self-reported over HTTPS MCP and do not establish cryptographic client identity.";
var NON_PROOF_REMINDERS = ["curl", "zip-export", "provider-login", "url-attachment"];
var DISALLOWED_PROBE_UA_RE = /^(?:curl|wget|httpie|libcurl|python-requests|python-urllib|go-http-client)\b/i;
var DISALLOWED_PROBE_CLIENT_RE = /^(?:curl|wget|httpie|libcurl|python-requests|python-urllib|go-http-client|undici|node-fetch|postman|insomnia)\b/i;
var PAIRING_SESSION_ID_RE = /^wspair_[0-9a-f]{16,64}$/;
var PAIRING_NONCE_RE = /^[0-9a-f]{16,128}$/i;
var SESSION_PREFIX = "wsmcp.v1.";
var SESSION_TOKEN_RE = /^[0-9a-f]{16,64}$/i;
var ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(Z|([+-])(\d{2}):(\d{2}))$/;
var PLACEHOLDER_META_RE = /^(?:unknown|n\/a|na|none|null|undefined|-|\?)$/i;
var SUPPORTED_VERSION_SET = new Set(SUPPORTED_PROTOCOL_VERSIONS);
var CLIENT_LABEL_BY_ID = new Map(DESKTOP_CLIENTS.map((c) => [c.id, c.label]));
var textEncoder9 = new TextEncoder();
var textDecoder8 = new TextDecoder();
function isPlainObject(val) {
  return val !== null && typeof val === "object" && !Array.isArray(val);
}
function randomHex(byteCount) {
  const bytes = new Uint8Array(byteCount);
  crypto.getRandomValues(bytes);
  let out = "";
  for (const b of bytes) out += b.toString(16).padStart(2, "0");
  return out;
}
function bytesToBase64Url2(bytes) {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
function base64UrlToBytes2(b64url) {
  if (!/^[A-Za-z0-9_-]+$/.test(b64url)) return null;
  const padded = b64url.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - padded.length % 4) % 4;
  try {
    const binary = atob(padded + "=".repeat(padLen));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}
function stripControlChars(raw) {
  let out = "";
  for (let i = 0; i < raw.length; i += 1) {
    const code = raw.charCodeAt(i);
    if (code >= 32 && code !== 127) out += raw[i];
  }
  return out;
}
function sanitizePairingText(raw, maxLen = 64) {
  if (typeof raw !== "string") return null;
  const cleaned = stripControlChars(raw).trim().slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : null;
}
function sanitizeReportedMetadata(raw, maxLen = 64) {
  const cleaned = sanitizePairingText(raw, maxLen);
  if (!cleaned || PLACEHOLDER_META_RE.test(cleaned)) return null;
  return cleaned;
}
function parseStrictIsoMs(raw) {
  if (typeof raw !== "string") return null;
  const m = ISO_DATE_RE.exec(raw);
  if (!m) return null;
  const z = m[1] === "Z";
  const hh = z ? 0 : Number(m[3]);
  const mm = z ? 0 : Number(m[4]);
  if (hh > 23 || mm > 59) return null;
  const ms = Date.parse(raw);
  if (!Number.isFinite(ms)) return null;
  const shifted = new Date(ms + (z ? 0 : (m[2] === "-" ? -1 : 1) * (hh * 60 + mm) * 6e4));
  if (shifted.toISOString().slice(0, 19) !== raw.slice(0, 19)) return null;
  return ms;
}
function isDisallowedProbeUserAgent(userAgent) {
  if (typeof userAgent !== "string") return false;
  return DISALLOWED_PROBE_UA_RE.test(userAgent.trim());
}
function isDisallowedProbeClientName(name) {
  if (typeof name !== "string") return false;
  return DISALLOWED_PROBE_CLIENT_RE.test(name.trim());
}
function normalizeBootstrapMcpEndpoint(raw, opts = {}) {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || /\s/.test(trimmed) || trimmed.includes("\\")) return null;
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.username || parsed.password || parsed.search || parsed.hash) return null;
  if (parsed.pathname !== "/mcp") return null;
  if (parsed.protocol === "https:") {
    return { endpoint: `${parsed.origin}/mcp`, transportSecurity: "https" };
  }
  const isLoopback = parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost";
  if (opts.allowLoopbackHttp === true && parsed.protocol === "http:" && isLoopback) {
    return { endpoint: `${parsed.origin}/mcp`, transportSecurity: "loopback-http-local-only" };
  }
  return null;
}
function encodeMcpSessionId(meta) {
  const token = meta.sessionToken && SESSION_TOKEN_RE.test(meta.sessionToken) ? meta.sessionToken : randomHex(8);
  const payload = {
    t: token,
    at: meta.initializedAtIso,
    pv: meta.protocolVersion,
    cn: sanitizePairingText(meta.clientName ?? null, 64),
    cv: sanitizePairingText(meta.clientVersion ?? null, 64)
  };
  return SESSION_PREFIX + bytesToBase64Url2(textEncoder9.encode(JSON.stringify(payload)));
}
function decodeMcpSessionId(raw) {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith(SESSION_PREFIX) || trimmed.length > 512) return null;
  if (!/^[A-Za-z0-9._-]+$/.test(trimmed)) return null;
  const bytes = base64UrlToBytes2(trimmed.slice(SESSION_PREFIX.length));
  if (!bytes) return null;
  let parsed;
  try {
    parsed = JSON.parse(textDecoder8.decode(bytes));
  } catch {
    return null;
  }
  if (!isPlainObject(parsed)) return null;
  const { t, at, pv, cn, cv } = parsed;
  if (typeof t !== "string" || !SESSION_TOKEN_RE.test(t)) return null;
  if (typeof at !== "string" || parseStrictIsoMs(at) === null) return null;
  if (typeof pv !== "string" || !SUPPORTED_VERSION_SET.has(pv)) return null;
  if (cn !== null && cn !== void 0 && typeof cn !== "string") return null;
  if (cv !== null && cv !== void 0 && typeof cv !== "string") return null;
  return {
    sessionToken: t,
    initializedAtIso: at,
    protocolVersion: pv,
    clientName: typeof cn === "string" ? sanitizePairingText(cn, 64) : null,
    clientVersion: typeof cv === "string" ? sanitizePairingText(cv, 64) : null
  };
}
var NON_PROOF_DETAILS = Object.freeze({
  "curl-probe": "Raw curl or HTTP client probes earn zero pairing proof.",
  "zip-export": "Exporting a client config ZIP bundle earns zero pairing proof.",
  "provider-login": "GitHub or Cloudflare provider OAuth login earns zero AI pairing proof.",
  "url-attachment": "Attaching or saving a Worker URL earns zero pairing proof.",
  "manual-toggle": "Manually toggling a Voyage node earns zero pairing proof.",
  "initialize-only": "MCP initialize without a real verify_bootstrap_handshake tool call earns zero pairing proof.",
  "tools-list-only": "Listing MCP tools without calling verify_bootstrap_handshake earns zero pairing proof.",
  "ping-only": "MCP ping without calling verify_bootstrap_handshake earns zero pairing proof."
});
async function computeHandshakeReceiptDigest(receipt) {
  const canonical = JSON.stringify([
    receipt.schemaVersion,
    receipt.kind,
    receipt.bootstrapMode,
    receipt.transportSecurity,
    receipt.sessionId,
    receipt.nonce,
    receipt.endpoint,
    receipt.toolName,
    receipt.mcpProtocolVersion,
    receipt.mcpSessionId,
    receipt.initializeObserved,
    receipt.receivedAtIso,
    receipt.client.id,
    receipt.client.label,
    receipt.client.reportedVersion,
    receipt.client.reportedOs,
    receipt.client.initializeClientName,
    receipt.client.initializeClientVersion,
    receipt.identityAssurance,
    receipt.cryptographicClientIdentity,
    receipt.caveat,
    receipt.nonProofReminders
  ]);
  const digestBuf = await crypto.subtle.digest("SHA-256", textEncoder9.encode(canonical));
  const bytes = new Uint8Array(digestBuf);
  let hex = "";
  for (const b of bytes) hex += b.toString(16).padStart(2, "0");
  return hex;
}
async function buildBootstrapHandshakeReceipt(input) {
  const resolvedId = lookupClientId(input.clientId);
  if (!resolvedId) {
    throw new Error(`Unsupported client "${input.clientId}".`);
  }
  const reportedVersion = sanitizeReportedMetadata(input.clientVersion, 64);
  const reportedOs = sanitizeReportedMetadata(input.clientOs, 64);
  if (!reportedVersion || !reportedOs) {
    throw new Error("clientVersion and clientOs must be non-empty observed values.");
  }
  if (!PAIRING_SESSION_ID_RE.test(input.sessionId)) {
    throw new Error("Invalid sessionId format.");
  }
  if (!PAIRING_NONCE_RE.test(input.nonce)) {
    throw new Error("Invalid nonce format.");
  }
  if (parseStrictIsoMs(input.receivedAtIso) === null) {
    throw new Error("Invalid receivedAtIso timestamp.");
  }
  const base = {
    schemaVersion: 1,
    kind: "bootstrap-handshake-receipt",
    bootstrapMode: input.bootstrapMode,
    transportSecurity: input.transportSecurity,
    sessionId: input.sessionId,
    nonce: input.nonce,
    endpoint: input.endpoint,
    toolName: PAIRING_TOOL_NAME,
    mcpProtocolVersion: input.mcpProtocolVersion,
    mcpSessionId: input.mcpSessionId,
    initializeObserved: input.initializeObserved,
    receivedAtIso: input.receivedAtIso,
    client: {
      id: resolvedId,
      label: CLIENT_LABEL_BY_ID.get(resolvedId) ?? resolvedId,
      reportedVersion,
      reportedOs,
      initializeClientName: input.initializeClientName ? sanitizePairingText(input.initializeClientName, 64) : null,
      initializeClientVersion: input.initializeClientVersion ? sanitizePairingText(input.initializeClientVersion, 64) : null
    },
    identityAssurance: IDENTITY_ASSURANCE_SELF_REPORTED,
    cryptographicClientIdentity: false,
    caveat: IDENTITY_CAVEAT,
    nonProofReminders: NON_PROOF_REMINDERS
  };
  const receiptDigest = await computeHandshakeReceiptDigest(base);
  return { ...base, receiptDigest };
}

// packages/mcp-worker/telemetry.ts
function asObject(val) {
  return val !== null && typeof val === "object" && !Array.isArray(val) ? val : null;
}
function finiteInRange(raw, min, max) {
  if (typeof raw !== "number" && (typeof raw !== "string" || raw.trim() === "")) return void 0;
  const n = Number(raw);
  return Number.isFinite(n) && n >= min && n <= max ? n : void 0;
}
function assembleTelemetry(input, lighthouseScore, cls) {
  const initialJsGzipBytes = finiteInRange(input.initialJsGzipBytes, 0, 5e6);
  const pageViewsMonthly = finiteInRange(input.pageViewsMonthly ?? input.monthlyPageViews, 0, 1e8);
  return {
    ...lighthouseScore !== void 0 ? { lighthouseScore } : {},
    ...cls !== void 0 ? { cls } : {},
    ...initialJsGzipBytes !== void 0 ? { initialJsGzipBytes } : {},
    ...pageViewsMonthly !== void 0 ? { pageViewsMonthly } : {},
    ...typeof input.hasLlmsTxt === "boolean" ? { hasLlmsTxt: input.hasLlmsTxt } : {},
    ...typeof input.hasServerJson === "boolean" ? { hasServerJson: input.hasServerJson } : {},
    ...typeof input.hasCspHeaders === "boolean" ? { hasCspHeaders: input.hasCspHeaders } : {},
    ...typeof input.scopedWorker === "boolean" ? { scopedWorker: input.scopedWorker } : {},
    measuredAtIso: typeof input.measuredAtIso === "string" && input.measuredAtIso ? input.measuredAtIso.slice(0, 64) : (/* @__PURE__ */ new Date()).toISOString()
  };
}
function ingestBossTelemetryPayload(raw) {
  const input = asObject(raw);
  if (!input) {
    throw new Error("Telemetry payload must be a JSON object");
  }
  const warnings = [
    "Caller-supplied telemetry is advisory only and cannot award verified boss shields without independent origin, timestamp, and artifact evidence."
  ];
  const lhr = asObject(input.lighthouseResult) ?? asObject(input.lhr) ?? (asObject(input.categories) ? input : null);
  const categories = lhr ? asObject(lhr.categories) : null;
  const audits = lhr ? asObject(lhr.audits) : null;
  if (lhr && categories) {
    const perfCat = asObject(categories.performance);
    const rawScore = finiteInRange(perfCat?.score, 0, 1);
    const lighthouseScore2 = rawScore !== void 0 ? Math.round(rawScore * 100) : finiteInRange(input.lighthouseScore ?? input.performanceScore, 0, 100);
    const clsAudit = audits ? asObject(audits["cumulative-layout-shift"]) : null;
    const cls2 = finiteInRange(clsAudit?.numericValue, 0, 10) ?? finiteInRange(input.cls, 0, 10);
    if (lighthouseScore2 === void 0) warnings.push("Missing categories.performance.score in Lighthouse LHR");
    return {
      source: "lighthouse-lhr",
      warnings,
      normalized: assembleTelemetry(input, lighthouseScore2, cls2)
    };
  }
  const lighthouseScore = finiteInRange(input.lighthouseScore ?? input.performanceScore, 0, 100);
  const cls = finiteInRange(input.cls, 0, 10);
  return {
    source: "structured-summary",
    warnings,
    normalized: assembleTelemetry(input, lighthouseScore, cls)
  };
}

// packages/mcp-worker/handler.ts
var SECURITY_HEADERS = {
  "content-security-policy": "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
  "strict-transport-security": "max-age=63072000; includeSubDomains; preload",
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "camera=(), microphone=(), geolocation=()"
};
function readRuntimePqTlsGroup(request) {
  const cf = request?.cf;
  return typeof cf?.tlsClientKeyExchangeGroup === "string" ? cf.tlsClientKeyExchangeGroup : void 0;
}
function pqTlsStatusHeader(request) {
  const group = readRuntimePqTlsGroup(request);
  if (!group) return "unavailable:none";
  if (group === "X25519MLKEM768") return `pq:${group}`;
  if (group === "UNK") return "unknown:UNK";
  return `classical:${group}`;
}
var cachedPqProbe = null;
function probePqTokenSigning() {
  if (!cachedPqProbe) {
    cachedPqProbe = runPqTokenSelfCheck();
  }
  return cachedPqProbe;
}
async function runPqTokenSelfCheck() {
  const ctor = globalThis.SubtleCrypto;
  if (typeof ctor?.supports === "function") {
    try {
      if (!ctor.supports("sign", "ML-DSA-65") || !ctor.supports("verify", "ML-DSA-65") || !ctor.supports("encapsulateBits", "ML-KEM-768")) {
        return { webcryptoModernAlgorithms: false, pqTokenAlgorithm: "none", pqTokenVerified: false };
      }
    } catch {
      return { webcryptoModernAlgorithms: false, pqTokenAlgorithm: "none", pqTokenVerified: false };
    }
  }
  try {
    const pair = await crypto.subtle.generateKey("ML-DSA-65", false, [
      "sign",
      "verify"
    ]);
    const msg = new TextEncoder().encode("webseidon-pq-edge-self-check");
    const sig = await crypto.subtle.sign("ML-DSA-65", pair.privateKey, msg);
    const verified = await crypto.subtle.verify("ML-DSA-65", pair.publicKey, sig, msg);
    return {
      webcryptoModernAlgorithms: true,
      pqTokenAlgorithm: verified ? "ML-DSA-65" : "none",
      pqTokenVerified: verified
    };
  } catch {
    return { webcryptoModernAlgorithms: false, pqTokenAlgorithm: "none", pqTokenVerified: false };
  }
}
var HARBOR_STATE_PROPERTIES = {
  siteClass: { type: "string", description: "portfolio | startup | docs | waitlist" },
  siteName: { type: "string" },
  workersUrl: { type: "string" },
  githubMode: { type: "string", description: "personal | organization | enterprise" },
  githubOwner: { type: "string" },
  cloudflareMode: { type: "string", description: "personal | business" },
  client: {
    type: "string",
    description: `Supported desktop or enterprise AI client ID (${DESKTOP_CLIENTS.map((c) => c.id).join(" | ")})`
  },
  expressMode: { type: "boolean" },
  completedNodes: { type: "array", items: { type: "string" } },
  nodeEvidence: { type: "object", description: "Scoped per-node verification evidence keyed by VoyageNodeId" },
  clearedBosses: { type: "array", items: { type: "string" } },
  completedAdventureSteps: { type: "array", items: { type: "string" } },
  weeklyStreak: { type: "integer" },
  graceWeeksUsed: { type: "integer" }
};
var READ_ONLY_HINTS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false
};
function readOnlyAnnotations(title) {
  return { title, ...READ_ONLY_HINTS };
}
var MCP_TOOLS = [
  {
    name: "audit_harbor",
    title: "Audit Harbor State",
    description: "Evaluate Webseidon 5 Hull Shields, Boss HP Audits, Adventures, Tier, and Site Clocks from Harbor state.",
    annotations: readOnlyAnnotations("Audit Harbor State"),
    inputSchema: { type: "object", properties: HARBOR_STATE_PROPERTIES }
  },
  {
    name: "get_voyage_status",
    title: "Get Voyage Status",
    description: "Return AI-first 5-Node Setup Voyage verified progress and Express Mode status.",
    annotations: readOnlyAnnotations("Get Voyage Status"),
    inputSchema: { type: "object", properties: HARBOR_STATE_PROPERTIES }
  },
  {
    name: "suggest_next_node",
    title: "Suggest Next Quest Step",
    description: "Return the single highest-priority next Voyage node, Adventure step, or Boss Audit.",
    annotations: readOnlyAnnotations("Suggest Next Quest Step"),
    inputSchema: { type: "object", properties: HARBOR_STATE_PROPERTIES }
  },
  {
    name: "list_adventures",
    title: "List 8-Branch Adventures",
    description: "Return the 8-Branch Adventure Skill Tree (Structure, Theme, Brand, SEO, AEO, Security, Domain, Launch Loop).",
    annotations: readOnlyAnnotations("List 8-Branch Adventures"),
    inputSchema: {
      type: "object",
      properties: {
        completedAdventureSteps: { type: "array", items: { type: "string" } }
      }
    }
  },
  {
    name: "export_blueprint",
    title: "Export Harbor Blueprint & MCP Config",
    description: "Export .webseidon/harbor.json snapshot and 13+ desktop AI MCP client configuration.",
    annotations: readOnlyAnnotations("Export Harbor Blueprint & MCP Config"),
    inputSchema: { type: "object", properties: HARBOR_STATE_PROPERTIES }
  },
  {
    name: "get_preview_url",
    title: "Compute Cloudflare Workers Preview URL",
    description: "Compute deterministic Cloudflare Workers Preview URL and pre-merge visual audit checklist.",
    annotations: readOnlyAnnotations("Compute Cloudflare Workers Preview URL"),
    inputSchema: {
      type: "object",
      properties: {
        siteName: { type: "string" },
        accountSubdomain: { type: "string" },
        workersUrl: { type: "string" },
        branch: { type: "string" },
        prNumber: { type: "integer" }
      }
    }
  },
  {
    name: "audit_pq_edge",
    title: "Audit Post-Quantum Edge Gate",
    description: "Verify runtime X25519MLKEM768 TLS, HSTS preload, strict CSP, webcrypto_modern_algorithms, and ML-DSA-65 token signing without trusting caller telemetry.",
    annotations: readOnlyAnnotations("Audit Post-Quantum Edge Gate"),
    inputSchema: { type: "object", properties: HARBOR_STATE_PROPERTIES }
  },
  {
    name: PAIRING_TOOL_NAME,
    title: "Verify Bootstrap MCP Handshake",
    description: "Record an observable self-reported desktop-client handshake receipt for a pending pairing session on /mcp. Does not assert cryptographic client identity; raw curl/probe clients are rejected.",
    annotations: readOnlyAnnotations("Verify Bootstrap MCP Handshake"),
    inputSchema: {
      type: "object",
      required: ["sessionId", "nonce", "client", "clientVersion", "clientOs"],
      properties: {
        sessionId: { type: "string", description: "Pending pairing session ID (wspair_<hex>)" },
        nonce: { type: "string", description: "Single-use pairing challenge nonce (hex)" },
        client: {
          type: "string",
          description: `Supported desktop or enterprise AI client ID (${DESKTOP_CLIENTS.map((c) => c.id).join(" | ")})`
        },
        clientVersion: { type: "string", description: "Client version string (self-reported)" },
        clientOs: { type: "string", description: "Client OS and architecture (e.g. darwin-arm64, linux-x64, win32-x64)" },
        expectedEndpoint: { type: "string", description: "Optional canonical /mcp endpoint URL to cross-check" }
      }
    }
  },
  {
    name: "ingest_boss_telemetry",
    title: "Ingest Boss Audit Telemetry (Advisory)",
    description: "Normalize Lighthouse LHR or Cloudflare Web Analytics JSON as advisory metrics. Never awards verified Boss shields from caller-supplied telemetry.",
    annotations: readOnlyAnnotations("Ingest Boss Audit Telemetry (Advisory)"),
    inputSchema: {
      type: "object",
      properties: {
        lighthouseResult: { type: "object" },
        lighthouseScore: { type: "number" },
        cls: { type: "number" },
        initialJsGzipBytes: { type: "number" },
        pageViewsMonthly: { type: "number" },
        hasLlmsTxt: { type: "boolean" },
        hasServerJson: { type: "boolean" },
        hasCspHeaders: { type: "boolean" },
        scopedWorker: { type: "boolean" },
        harborState: { type: "object", properties: HARBOR_STATE_PROPERTIES }
      }
    }
  }
];
function withSecurityHeaders(response, request) {
  const headers = new Headers(response.headers);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) headers.set(k, v);
  if (request) headers.set("x-pq-tls-status", pqTlsStatusHeader(request));
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
function jsonResponse3(data, status = 200, extraHeaders = {}) {
  return withSecurityHeaders(
    new Response(JSON.stringify(data), {
      status,
      headers: { "content-type": "application/json; charset=utf-8", ...extraHeaders }
    })
  );
}
function textResponse(body, status = 200) {
  return withSecurityHeaders(
    new Response(body, {
      status,
      headers: { "content-type": "text/markdown; charset=utf-8" }
    })
  );
}
function isPlainObject2(val) {
  return val !== null && typeof val === "object" && !Array.isArray(val);
}
function buildLlmsTxt(harbor, origin, full) {
  const mcpUrl = `${origin}/mcp`;
  const lines = [
    "# Webseidon",
    "",
    "> Open-source AI-powered Hero Agent (website-building harbor warden) by Colorado Startups. Runs in your own AI tool and can make mistakes, so inspect previews and review Cloudflare or DNS changes before shipping. Pairs 13+ desktop AI apps over Streamable HTTP `/mcp` on `$0` Cloudflare Workers + Static Assets.",
    "",
    "## Key Endpoints",
    `- Remote Streamable HTTP MCP: ${mcpUrl}`,
    `- MCP Metadata: ${origin}/api/mcp`,
    `- Health Check: ${origin}/api/health`,
    "- Official Registry ID: `io.github.Colorado-Startups/webseidon`",
    "- Source Repository: https://github.com/Colorado-Startups/webseidon",
    "",
    "## 5-Node AI-First Setup Voyage",
    ...harbor.VOYAGE_NODES.map((n) => `- ${n.order}. **${n.title}** (${n.requirement}): ${n.summary}`),
    "",
    "## 8 Post-Setup Adventures",
    ...harbor.ADVENTURES.map((a) => `- ${a.order}. **${a.title}** (${a.wing}, ${a.requirement}): ${a.summary}`)
  ];
  if (full) {
    lines.push(
      "",
      "## 5 Sea-Monster Boss Audits",
      ...harbor.BOSS_AUDITS.map((b) => `- **${b.monster}** (${b.shield}, +${b.xp} XP): ${b.summary}`),
      "",
      "## Supported AI Clients (13+)",
      ...harbor.DESKTOP_CLIENTS.map((c) => `- **${c.label}** (\`${c.id}\`): \`${c.mcpConfigPath}\``),
      "",
      "## Exposed MCP Tools",
      ...MCP_TOOLS.map((t) => `- \`${t.name}\`: ${t.description}`)
    );
  }
  return `${lines.join("\n")}
`;
}
var HEADERLESS_FALLBACK_VERSION = SUPPORTED_PROTOCOL_VERSIONS.at(-2) ?? LEGACY_PROTOCOL_VERSION;
var PUBLIC_SITE_KEYS = ["siteName", "workersUrl", "siteClass"];
var STATE_TOOLS = /* @__PURE__ */ new Set(["audit_harbor", "audit_pq_edge", "get_voyage_status", "suggest_next_node", "list_adventures", "export_blueprint", "ingest_boss_telemetry"]);
var SITE_IDENTITY_ERROR = "Changing siteName or workersUrl requires workersUrl to be an explicit HTTPS root origin without credentials, path, query or fragment.";
function freezeSiteDefaults(siteDefaults) {
  if (!isPlainObject2(siteDefaults)) return Object.freeze({});
  const picked = { completedNodes: [] };
  for (const key of PUBLIC_SITE_KEYS) {
    if (typeof siteDefaults[key] === "string") picked[key] = siteDefaults[key];
  }
  return Object.freeze(picked);
}
function createMcpWorker(harbor, siteDefaults) {
  const { BOSS_AUDITS: BOSS_AUDITS2, VOYAGE_NODES: VOYAGE_NODES2, evaluateHarbor: evaluateHarbor2, exportHarborSnapshot } = harbor;
  const defaults = freezeSiteDefaults(siteDefaults);
  const defaultSiteName = harbor.DEFAULT_HARBOR_STATE.siteName;
  const effectiveSiteName = (raw) => typeof raw === "string" && raw.trim() ? sanitizeSiteSlug(raw, defaultSiteName) : defaultSiteName;
  function siteIdentityError(args) {
    if (typeof defaults.workersUrl !== "string") return null;
    if (args.workersUrl !== void 0) return strictHttpsRootOrigin(args.workersUrl) === null ? SITE_IDENTITY_ERROR : null;
    const changesName = args.siteName !== void 0 && effectiveSiteName(args.siteName) !== effectiveSiteName(defaults.siteName);
    return changesName ? SITE_IDENTITY_ERROR : null;
  }
  function withSiteDefaults(args) {
    const base = structuredClone(defaults);
    return { ...base, ...args };
  }
  function negotiateProtocolVersion(requested) {
    if (typeof requested === "string" && SUPPORTED_PROTOCOL_VERSIONS.includes(requested)) {
      return requested;
    }
    return DEFAULT_PROTOCOL_VERSION;
  }
  function buildRecommendation(ev) {
    if (ev.nextNode) {
      return {
        kind: "voyage",
        nodeId: ev.nextNode.id,
        title: ev.nextNode.title,
        summary: ev.nextNode.summary,
        prompt: `Complete Voyage step ${ev.nextNode.title}: ${ev.nextNode.summary}`
      };
    }
    const nextAdv = ev.adventures.find((a) => !a.completed) ?? null;
    if (nextAdv) {
      const nextStep = nextAdv.steps.find((s) => !s.done) ?? nextAdv.steps[0];
      return {
        kind: "adventure-step",
        adventureId: nextAdv.id,
        adventureTitle: nextAdv.title,
        stepId: nextStep.id,
        stepTitle: nextStep.label,
        outputFile: nextStep.outputFile,
        prompt: `Complete Adventure step "${nextStep.label}" (${nextStep.outputFile}) for ${nextAdv.title}: ${nextAdv.summary}`
      };
    }
    if (ev.nextBoss) {
      return {
        kind: "boss",
        bossId: ev.nextBoss.id,
        monster: ev.nextBoss.monster,
        shield: ev.nextBoss.shield,
        summary: ev.nextBoss.summary,
        prompt: ev.nextBoss.weakSpotPrompt
      };
    }
    return {
      kind: "complete",
      title: ev.tier.label,
      summary: "Harbor Voyage, Adventures, and Boss Audits complete."
    };
  }
  function validateClientParam(args) {
    const raw = args.client;
    if (raw === void 0 || raw === null || typeof raw === "string" && raw.trim() === "") return null;
    if (typeof raw !== "string" || lookupClientId(raw) === null) {
      return `Unsupported client "${String(raw)}". Supported client IDs: ${DESKTOP_CLIENTS.map((c) => c.id).join(", ")}`;
    }
    return null;
  }
  async function handleMcp(rpc, headerVersion, hasSupportedHeader, request) {
    const id = isPlainObject2(rpc) ? rpc.id ?? null : null;
    const defaultHeaders = { "mcp-protocol-version": headerVersion };
    if (!isPlainObject2(rpc) || rpc.jsonrpc !== "2.0" || typeof rpc.method !== "string") {
      return jsonResponse3({ jsonrpc: "2.0", id, error: { code: -32600, message: "Invalid JSON-RPC request" } }, 400, defaultHeaders);
    }
    if (rpc.method === "initialize") {
      const params = isPlainObject2(rpc.params) ? rpc.params : {};
      const reqVersion = params.protocolVersion;
      const negotiated = negotiateProtocolVersion(
        typeof reqVersion === "string" ? reqVersion : hasSupportedHeader ? headerVersion : DEFAULT_PROTOCOL_VERSION
      );
      const clientInfo = isPlainObject2(params.clientInfo) ? params.clientInfo : {};
      const mcpSessionId = encodeMcpSessionId({
        initializedAtIso: (/* @__PURE__ */ new Date()).toISOString(),
        protocolVersion: negotiated,
        clientName: sanitizePairingText(clientInfo.name, 64),
        clientVersion: sanitizePairingText(clientInfo.version, 64)
      });
      return jsonResponse3(
        {
          jsonrpc: "2.0",
          id,
          result: {
            protocolVersion: negotiated,
            serverInfo: { name: "webseidon-mcp", version: "2.0.0" },
            capabilities: { tools: {} }
          }
        },
        200,
        { "mcp-protocol-version": negotiated, "mcp-session-id": mcpSessionId }
      );
    }
    const rawSessionId = request?.headers.get("mcp-session-id") ?? null;
    const decodedSession = decodeMcpSessionId(rawSessionId);
    const effectiveProtocolVersion = hasSupportedHeader ? headerVersion : decodedSession?.protocolVersion ?? headerVersion;
    const mcpHeaders = decodedSession && rawSessionId ? { "mcp-protocol-version": effectiveProtocolVersion, "mcp-session-id": rawSessionId.trim() } : { "mcp-protocol-version": effectiveProtocolVersion };
    if (rpc.method === "ping") {
      return jsonResponse3({ jsonrpc: "2.0", id, result: {} }, 200, mcpHeaders);
    }
    if (rpc.method === "notifications/initialized") {
      return withSecurityHeaders(new Response(null, { status: 202, headers: mcpHeaders }));
    }
    if (rpc.method === "tools/list") {
      return jsonResponse3({ jsonrpc: "2.0", id, result: { tools: MCP_TOOLS } }, 200, mcpHeaders);
    }
    if (rpc.method === "tools/call") {
      if (!isPlainObject2(rpc.params) || typeof rpc.params.name !== "string") {
        return jsonResponse3({ jsonrpc: "2.0", id, error: { code: -32602, message: "Invalid params object" } }, 400, mcpHeaders);
      }
      const rawArgs = rpc.params.arguments === void 0 ? {} : rpc.params.arguments;
      if (!isPlainObject2(rawArgs)) {
        return jsonResponse3({ jsonrpc: "2.0", id, error: { code: -32602, message: "Tool arguments must be an object" } }, 400, mcpHeaders);
      }
      const name = rpc.params.name;
      const clientErr = name === "ingest_boss_telemetry" ? isPlainObject2(rawArgs.harborState) ? validateClientParam(rawArgs.harborState) : null : validateClientParam(rawArgs);
      if (clientErr) {
        return jsonResponse3({ jsonrpc: "2.0", id, error: { code: -32602, message: clientErr } }, 400, mcpHeaders);
      }
      const identityErr = STATE_TOOLS.has(name) ? siteIdentityError(name === "ingest_boss_telemetry" ? isPlainObject2(rawArgs.harborState) ? rawArgs.harborState : {} : rawArgs) : null;
      if (identityErr) {
        return jsonResponse3({ jsonrpc: "2.0", id, error: { code: -32602, message: identityErr } }, 400, mcpHeaders);
      }
      const sanitizedArgs = { ...rawArgs };
      delete sanitizedArgs.verifiedEvidence;
      delete sanitizedArgs.pqEdge;
      const stateArgs = withSiteDefaults(sanitizedArgs);
      let payload;
      let isError = false;
      if (name === "audit_harbor") {
        payload = evaluateHarbor2(stateArgs);
      } else if (name === "audit_pq_edge") {
        const pqProbe = await probePqTokenSigning();
        const origin = request ? new URL(request.url).origin : "";
        const edgeStateArgs = stateArgs.workersUrl === void 0 && origin ? { ...stateArgs, workersUrl: origin } : stateArgs;
        const evidence = {
          source: "independent-probe",
          origin,
          measuredAtIso: (/* @__PURE__ */ new Date()).toISOString(),
          pqEdge: {
            tlsKeyExchangeGroup: readRuntimePqTlsGroup(request),
            strictTransportSecurity: SECURITY_HEADERS["strict-transport-security"],
            contentSecurityPolicy: SECURITY_HEADERS["content-security-policy"],
            ...pqProbe
          }
        };
        const verified = verifyMeasuredEvidence(harbor.normalizeState(edgeStateArgs), [evidence]);
        const ev = evaluateHarbor2(edgeStateArgs, verified);
        payload = {
          pqEdgeAudit: verified.pqEdgeAudit,
          evidenceAudit: verified.evidenceAudit,
          verifiedShields: ev.verifiedShields,
          hullShields: ev.hullShields,
          bosses: ev.bosses
        };
      } else if (name === "get_voyage_status") {
        const ev = evaluateHarbor2(stateArgs);
        payload = {
          voyagePct: ev.voyagePct,
          verifiedVoyagePct: ev.verifiedVoyagePct,
          verifiedNodes: ev.verifiedNodes,
          claimedNodes: ev.claimedNodes,
          nodes: VOYAGE_NODES2,
          completedNodes: ev.verifiedNodes,
          expressMode: ev.state.expressMode
        };
      } else if (name === "suggest_next_node") {
        const ev = evaluateHarbor2(stateArgs);
        const nextAdv = ev.adventures.find((a) => !a.completed) ?? null;
        payload = {
          recommendation: buildRecommendation(ev),
          nextNode: ev.nextNode,
          nextAdventure: nextAdv,
          nextBoss: ev.nextBoss,
          tier: ev.tier
        };
      } else if (name === "list_adventures") {
        const ev = evaluateHarbor2(stateArgs);
        payload = { completedAdventures: ev.completedAdventures, totalAdventures: ev.totalAdventures, adventureXp: ev.adventureXp, adventures: ev.adventures };
      } else if (name === "export_blueprint") {
        payload = { snapshot: exportHarborSnapshot(stateArgs), mcp: evaluateHarbor2(stateArgs).mcp };
      } else if (name === "get_preview_url") {
        try {
          payload = buildWorkersPreviewUrl(rawArgs);
        } catch (err) {
          isError = true;
          payload = { error: err instanceof Error ? err.message : "Invalid preview request" };
        }
      } else if (name === PAIRING_TOOL_NAME) {
        if (isDisallowedProbeUserAgent(request?.headers.get("user-agent"))) {
          return jsonResponse3(
            {
              jsonrpc: "2.0",
              id,
              error: {
                code: -32602,
                message: "Raw curl or HTTP probe user agents cannot satisfy a desktop bootstrap handshake."
              }
            },
            400,
            mcpHeaders
          );
        }
        const sessionId = typeof rawArgs.sessionId === "string" ? rawArgs.sessionId.trim() : "";
        const nonce = typeof rawArgs.nonce === "string" ? rawArgs.nonce.trim() : "";
        const rawClient = typeof rawArgs.client === "string" ? rawArgs.client.trim() : "";
        const resolvedClient = lookupClientId(rawClient);
        const clientVersion = sanitizeReportedMetadata(rawArgs.clientVersion, 64);
        const clientOs = sanitizeReportedMetadata(rawArgs.clientOs, 64);
        if (!PAIRING_SESSION_ID_RE.test(sessionId)) {
          return jsonResponse3({ jsonrpc: "2.0", id, error: { code: -32602, message: "Invalid pairing sessionId format (expected wspair_<hex>)." } }, 400, mcpHeaders);
        }
        if (!PAIRING_NONCE_RE.test(nonce)) {
          return jsonResponse3({ jsonrpc: "2.0", id, error: { code: -32602, message: "Invalid pairing nonce format (expected hex)." } }, 400, mcpHeaders);
        }
        if (!resolvedClient) {
          return jsonResponse3(
            { jsonrpc: "2.0", id, error: { code: -32602, message: `Unsupported client "${rawClient}". Provide a supported desktop client ID.` } },
            400,
            mcpHeaders
          );
        }
        if (!clientVersion || !clientOs) {
          return jsonResponse3(
            { jsonrpc: "2.0", id, error: { code: -32602, message: "clientVersion and clientOs are required non-empty observed values." } },
            400,
            mcpHeaders
          );
        }
        if (decodedSession && isDisallowedProbeClientName(decodedSession.clientName)) {
          return jsonResponse3(
            { jsonrpc: "2.0", id, error: { code: -32602, message: "MCP initialize clientInfo identified a disallowed probe client." } },
            400,
            mcpHeaders
          );
        }
        const reqNormalized = request ? normalizeBootstrapMcpEndpoint(new URL(request.url).origin + "/mcp", { allowLoopbackHttp: true }) : null;
        if (!reqNormalized) {
          return jsonResponse3(
            { jsonrpc: "2.0", id, error: { code: -32602, message: "Bootstrap handshake requires HTTPS /mcp (or loopback HTTP in local tests)." } },
            400,
            mcpHeaders
          );
        }
        if (rawArgs.expectedEndpoint !== void 0) {
          const expectedNormalized = normalizeBootstrapMcpEndpoint(rawArgs.expectedEndpoint, { allowLoopbackHttp: true });
          if (!expectedNormalized || expectedNormalized.endpoint !== reqNormalized.endpoint) {
            return jsonResponse3(
              { jsonrpc: "2.0", id, error: { code: -32602, message: "expectedEndpoint does not match this /mcp endpoint." } },
              400,
              mcpHeaders
            );
          }
        }
        try {
          payload = await buildBootstrapHandshakeReceipt({
            bootstrapMode: typeof defaults.workersUrl !== "string",
            transportSecurity: reqNormalized.transportSecurity,
            sessionId,
            nonce,
            endpoint: reqNormalized.endpoint,
            mcpProtocolVersion: effectiveProtocolVersion,
            mcpSessionId: decodedSession && rawSessionId ? rawSessionId.trim() : null,
            initializeObserved: decodedSession !== null,
            receivedAtIso: (/* @__PURE__ */ new Date()).toISOString(),
            clientId: resolvedClient,
            clientVersion,
            clientOs,
            initializeClientName: decodedSession?.clientName ?? null,
            initializeClientVersion: decodedSession?.clientVersion ?? null
          });
        } catch (err) {
          return jsonResponse3(
            { jsonrpc: "2.0", id, error: { code: -32602, message: err instanceof Error ? err.message : "Invalid handshake request" } },
            400,
            mcpHeaders
          );
        }
      } else if (name === "ingest_boss_telemetry") {
        try {
          const ingested = ingestBossTelemetryPayload(rawArgs);
          const rawHarbor = isPlainObject2(rawArgs.harborState) ? { ...rawArgs.harborState } : {};
          delete rawHarbor.verifiedEvidence;
          delete rawHarbor.pqEdge;
          const baseState = withSiteDefaults(rawHarbor);
          const ev = evaluateHarbor2({ ...baseState, telemetry: ingested.normalized });
          payload = {
            source: ingested.source,
            verified: false,
            advisoryMatches: ev.advisoryTelemetryMatches,
            warnings: ingested.warnings,
            telemetry: ingested.normalized,
            evaluation: ev
          };
        } catch (err) {
          return jsonResponse3({ jsonrpc: "2.0", id, error: { code: -32602, message: err instanceof Error ? err.message : "Invalid telemetry" } }, 400, mcpHeaders);
        }
      } else {
        return jsonResponse3({ jsonrpc: "2.0", id, error: { code: -32601, message: `Unknown tool: ${name}` } }, 404, mcpHeaders);
      }
      return jsonResponse3(
        {
          jsonrpc: "2.0",
          id,
          result: {
            content: [{ type: "text", text: JSON.stringify(payload) }],
            ...isError ? { isError: true } : {}
          }
        },
        200,
        mcpHeaders
      );
    }
    return jsonResponse3({ jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${rpc.method}` } }, 404, mcpHeaders);
  }
  return {
    async fetch(request, env = {}) {
      const response = await handleFetch(request, env);
      return withSecurityHeaders(response, request);
    }
  };
  async function handleFetch(request, env = {}) {
    const url = new URL(request.url);
    if (url.pathname === "/.well-known/openai-apps-challenge" && request.method === "GET") {
      const challenge = typeof env.OPENAI_APPS_CHALLENGE === "string" ? env.OPENAI_APPS_CHALLENGE.trim() : "";
      if (challenge !== "") {
        return withSecurityHeaders(
          new Response(challenge, {
            status: 200,
            headers: { "content-type": "text/plain; charset=utf-8" }
          }),
          request
        );
      }
    }
    if (url.pathname === "/api/health" && request.method === "GET") {
      return jsonResponse3({
        ok: true,
        character: "Webseidon",
        version: "2.0.0",
        voyageNodes: VOYAGE_NODES2.length,
        adventures: harbor.ADVENTURES.length,
        bossAudits: BOSS_AUDITS2.length,
        clients: harbor.DESKTOP_CLIENTS.length
      });
    }
    if (url.pathname === "/api/blueprint" && request.method === "POST") {
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse3({ error: "Invalid JSON body" }, 400);
      }
      if (!isPlainObject2(body)) {
        return jsonResponse3({ error: "JSON body must be an object" }, 400);
      }
      const identityErr = siteIdentityError(body);
      if (identityErr) {
        return jsonResponse3({ error: identityErr }, 400);
      }
      const safeBody = { ...body };
      delete safeBody.verifiedEvidence;
      delete safeBody.pqEdge;
      return jsonResponse3(evaluateHarbor2(withSiteDefaults(safeBody)));
    }
    if (url.pathname === "/api/mcp" && request.method === "GET") {
      return jsonResponse3({
        protocol: "mcp-streamable-http",
        endpoint: "/mcp",
        server: "webseidon-mcp",
        registryName: "io.github.Colorado-Startups/webseidon",
        tools: MCP_TOOLS.map((t) => t.name)
      });
    }
    if (url.pathname === "/llms.txt" && request.method === "GET") {
      return textResponse(buildLlmsTxt(harbor, url.origin, false));
    }
    if (url.pathname === "/llms-full.txt" && request.method === "GET") {
      return textResponse(buildLlmsTxt(harbor, url.origin, true));
    }
    if (url.pathname === "/mcp") {
      const rawHeaderVersion = request.headers.get("mcp-protocol-version");
      const hasExplicitHeader = rawHeaderVersion !== null && rawHeaderVersion.trim() !== "";
      const isSupportedHeader = hasExplicitHeader && SUPPORTED_PROTOCOL_VERSIONS.includes(rawHeaderVersion.trim());
      const protocolVersion = isSupportedHeader ? rawHeaderVersion.trim() : HEADERLESS_FALLBACK_VERSION;
      const mcpHeaders = { "mcp-protocol-version": protocolVersion };
      if (request.method === "OPTIONS") {
        return withSecurityHeaders(new Response(null, { status: 204, headers: { allow: "POST, OPTIONS", ...mcpHeaders } }), request);
      }
      if (request.method === "POST") {
        let rpc;
        try {
          rpc = await request.json();
        } catch {
          return jsonResponse3({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, 400, mcpHeaders);
        }
        const isInit = isPlainObject2(rpc) && rpc.method === "initialize";
        if (hasExplicitHeader && !isSupportedHeader && !isInit) {
          return jsonResponse3(
            { jsonrpc: "2.0", id: isPlainObject2(rpc) ? rpc.id ?? null : null, error: { code: -32600, message: `Unsupported Mcp-Protocol-Version: ${rawHeaderVersion}` } },
            400,
            mcpHeaders
          );
        }
        return await handleMcp(rpc, protocolVersion, isSupportedHeader, request);
      }
      return jsonResponse3({ error: "Method not allowed; use POST /mcp or GET /api/mcp" }, 405, { allow: "POST, OPTIONS", ...mcpHeaders });
    }
    if (env.ASSETS?.fetch) {
      return withSecurityHeaders(await env.ASSETS.fetch(request), request);
    }
    return jsonResponse3({ error: "Not found" }, 404);
  }
}
export {
  DEFAULT_PROTOCOL_VERSION,
  HEADERLESS_FALLBACK_VERSION,
  LEGACY_PROTOCOL_VERSION,
  MCP_TOOLS,
  SUPPORTED_PROTOCOL_VERSIONS,
  createMcpWorker,
  withSecurityHeaders
};
