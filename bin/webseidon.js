#!/usr/bin/env node

// packages/cli/index.ts
import { existsSync as existsSync2, lstatSync as lstatSync2, mkdirSync, readdirSync as readdirSync2, readFileSync as readFileSync2, realpathSync, writeFileSync } from "node:fs";
import { dirname as dirname2, join as join2, resolve as resolve2 } from "node:path";
import { fileURLToPath } from "node:url";

// node_modules/@colorado-startups/ai-application-connectors/registry/ai-clients.json
var ai_clients_default = {
  schemaVersion: "1.1.0",
  checkedAt: "2026-12-27",
  featured: {
    open: [
      "hermes",
      "openclaw",
      "opencode",
      "openhands",
      "anythingllm",
      "goose",
      "zed"
    ],
    closed: [
      "devin",
      "openai",
      "gemini",
      "claude",
      "m365-copilot",
      "grok",
      "boodlebox"
    ]
  },
  clients: [
    {
      id: "hermes",
      aliases: ["hermes-agent", "hermes-desktop", "hermes-cli"],
      name: "Hermes",
      configPath: "~/.hermes/config.yaml",
      configFormat: "yaml",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      tier: "oss-team",
      oss: true,
      localOpenWeight: true,
      mcpApps: false,
      recommended: true,
      featuredGroup: "open",
      featuredRank: 1,
      licenseNote: "MIT (Nous Research)",
      authModes: ["oauth21_dcr", "pairing_code"],
      recommendedOAuthProvider: null,
      fallbackOAuthProviders: ["github", "huggingface", "google"],
      defaultScopes: ["mcp:read", "mcp:tools"],
      docUrl: "https://hermes-agent.org/docs",
      checkedAt: "2026-12-26",
      remoteCliTemplate: "hermes mcp add {slug} --url {url} --auth oauth",
      stdioCliTemplate: "hermes mcp add {slug} -- npx -y {pkg}",
      deeplinkTemplate: null,
      remoteConfigKind: "hermesYaml",
      stepsTemplate: [
        "Run hermes mcp add or edit ~/.hermes/config.yaml under mcp_servers.",
        "Complete OAuth sign-in when Hermes opens your browser.",
        "Approve write actions in the {name} app window when prompted."
      ]
    },
    {
      id: "goose",
      aliases: ["goose-desktop", "goose-cli"],
      name: "Goose",
      configPath: "~/.config/goose/config.yaml",
      configFormat: "yaml",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      tier: "oss-team",
      oss: true,
      localOpenWeight: true,
      mcpApps: true,
      recommended: true,
      featuredGroup: "open",
      featuredRank: 6,
      licenseNote: "Apache-2.0 (Block / AAIF)",
      authModes: ["oauth21_dcr", "pairing_code"],
      recommendedOAuthProvider: null,
      fallbackOAuthProviders: ["github", "huggingface", "google"],
      defaultScopes: ["mcp:read", "mcp:tools"],
      docUrl: "https://goose-docs.ai",
      checkedAt: "2026-12-26",
      remoteCliTemplate: null,
      stdioCliTemplate: null,
      deeplinkTemplate: "goose://extension?url={encodedUrl}&type=streamable_http&id={slug}&name={encodedName}",
      remoteConfigKind: "gooseYaml",
      stepsTemplate: [
        "Click Launch in Goose or copy the YAML snippet into ~/.config/goose/config.yaml.",
        "Confirm type streamable_http with uri set to your {name} MCP URL.",
        "Approve sign-in in the {name} app window when Goose connects."
      ]
    },
    {
      id: "openclaw",
      aliases: ["openclaw-desktop", "openclaw-cli"],
      name: "OpenClaw",
      configPath: "~/.openclaw/openclaw.json",
      configFormat: "json",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      tier: "oss-team",
      oss: true,
      localOpenWeight: true,
      mcpApps: false,
      recommended: true,
      featuredGroup: "open",
      featuredRank: 2,
      licenseNote: "MIT",
      authModes: ["oauth21_dcr", "pairing_code"],
      recommendedOAuthProvider: null,
      fallbackOAuthProviders: ["github", "huggingface", "google"],
      defaultScopes: ["mcp:read", "mcp:tools"],
      docUrl: "https://openclaw.ai/docs/mcp",
      checkedAt: "2026-12-26",
      remoteCliTemplate: "openclaw mcp add {slug} --url {url} --transport streamable-http",
      stdioCliTemplate: "openclaw mcp add {slug} -- npx -y {pkg}",
      deeplinkTemplate: null,
      remoteConfigKind: "openclawMcp",
      stepsTemplate: [
        "Run openclaw mcp add or edit mcp.servers.{slug} in ~/.openclaw/openclaw.json.",
        "Keep transport set to streamable-http and auth set to oauth.",
        "Run openclaw mcp login {slug} and approve write actions in the {name} app window."
      ]
    },
    {
      id: "openhands",
      aliases: ["agent-canvas", "openhands-desktop", "openhands-cli"],
      name: "OpenHands",
      configPath: "~/.openhands/mcp.json",
      configFormat: "json",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      tier: "oss-team",
      oss: true,
      localOpenWeight: true,
      mcpApps: false,
      recommended: true,
      featuredGroup: "open",
      featuredRank: 4,
      licenseNote: "MIT (All Hands AI core)",
      authModes: ["oauth21_dcr", "pairing_code"],
      recommendedOAuthProvider: null,
      fallbackOAuthProviders: ["github", "huggingface", "google"],
      defaultScopes: ["mcp:read", "mcp:tools"],
      docUrl: "https://docs.openhands.dev",
      checkedAt: "2026-12-26",
      remoteCliTemplate: "openhands mcp add {slug} --transport http {url}",
      stdioCliTemplate: null,
      deeplinkTemplate: null,
      remoteConfigKind: "mcpServers",
      stepsTemplate: [
        "Run openhands mcp add or edit ~/.openhands/mcp.json (or open Customize > MCP Servers in OpenHands Agent Canvas).",
        "Select Streamable HTTP and paste your {name} MCP URL.",
        "Test connection and approve sign-in in the {name} app window."
      ]
    },
    {
      id: "opencode",
      aliases: ["opencode-desktop", "opencode-cli"],
      name: "OpenCode",
      configPath: "~/.config/opencode/opencode.json",
      configFormat: "json",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      tier: "oss-team",
      oss: true,
      localOpenWeight: true,
      mcpApps: false,
      recommended: true,
      featuredGroup: "open",
      featuredRank: 3,
      licenseNote: "MIT",
      authModes: ["oauth21_dcr", "pairing_code"],
      recommendedOAuthProvider: null,
      fallbackOAuthProviders: ["github", "huggingface", "google"],
      defaultScopes: ["mcp:read", "mcp:tools"],
      docUrl: "https://opencode.ai/docs/mcp-servers",
      checkedAt: "2026-12-26",
      remoteCliTemplate: "opencode mcp add --global --url {url} {slug}",
      stdioCliTemplate: "opencode mcp add --global {slug} -- npx -y {pkg}",
      deeplinkTemplate: null,
      remoteConfigKind: "opencodeMcp",
      stepsTemplate: [
        "Run opencode mcp add or edit mcp.{slug} in ~/.config/opencode/opencode.json.",
        "Keep type remote for OAuth connections.",
        "Approve OAuth sign-in in the {name} app window."
      ]
    },
    {
      id: "mistral-vibe",
      aliases: ["vibe", "mistral", "vibe-desktop", "vibe-cli", "vibe-acp"],
      name: "Mistral Vibe",
      configPath: "~/.vibe/config.toml",
      configFormat: "toml",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      tier: "oss-team",
      oss: true,
      localOpenWeight: true,
      mcpApps: false,
      recommended: true,
      featuredGroup: null,
      featuredRank: null,
      licenseNote: "Apache-2.0 (Mistral AI)",
      authModes: ["pairing_code"],
      recommendedOAuthProvider: null,
      fallbackOAuthProviders: ["github", "huggingface", "google"],
      defaultScopes: ["mcp:read", "mcp:tools"],
      docUrl: "https://docs.mistral.ai/vibe/code/cli/mcp-servers",
      checkedAt: "2026-12-26",
      remoteCliTemplate: null,
      stdioCliTemplate: null,
      deeplinkTemplate: null,
      remoteConfigKind: "vibeTomlArray",
      stepsTemplate: [
        "Open ~/.vibe/config.toml and append a [[mcp_servers]] table entry (replacing any empty mcp_servers = [] line).",
        'Set name = "{slug}", transport = "streamable-http", and url to your {name} MCP URL.',
        "Validate the TOML file and verify the connection in Mistral Vibe Desktop, CLI, or vibe-acp."
      ]
    },
    {
      id: "kilo",
      aliases: ["kilo-code", "kilocode", "kilo-desktop", "kilo-cli"],
      name: "Kilo Code",
      configPath: "~/.config/kilo/kilo.json",
      configFormat: "json",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      tier: "oss-team",
      oss: true,
      localOpenWeight: true,
      mcpApps: false,
      recommended: true,
      featuredGroup: null,
      featuredRank: null,
      licenseNote: "Apache-2.0 (Kilo / Anaconda)",
      authModes: ["oauth21_dcr", "pairing_code"],
      recommendedOAuthProvider: null,
      fallbackOAuthProviders: ["github", "huggingface", "google"],
      defaultScopes: ["mcp:read", "mcp:tools"],
      docUrl: "https://kilo.ai/docs/features/mcp/using-mcp-in-kilo",
      checkedAt: "2026-12-26",
      remoteCliTemplate: "kilo mcp add {slug} --url {url}",
      stdioCliTemplate: "kilo mcp add {slug} -- npx -y {pkg}",
      deeplinkTemplate: null,
      remoteConfigKind: "opencodeMcp",
      stepsTemplate: [
        "Run kilo mcp add or edit mcp.{slug} in ~/.config/kilo/kilo.json.",
        "Keep type remote with your {name} MCP URL.",
        "Approve sign-in in the {name} app window when prompted."
      ]
    },
    {
      id: "cline",
      aliases: ["cline-desktop", "cline-cli"],
      name: "Cline",
      configPath: "~/.cline/data/settings/cline_mcp_settings.json",
      configFormat: "json",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      tier: "oss-team",
      oss: true,
      localOpenWeight: true,
      mcpApps: false,
      recommended: true,
      featuredGroup: null,
      featuredRank: null,
      licenseNote: "Apache-2.0 (Cline)",
      authModes: ["oauth21_dcr", "pairing_code"],
      recommendedOAuthProvider: null,
      fallbackOAuthProviders: ["github", "huggingface", "google"],
      defaultScopes: ["mcp:read", "mcp:tools"],
      docUrl: "https://docs.cline.bot/mcp/configuring-mcp-servers",
      checkedAt: "2026-12-26",
      remoteCliTemplate: "cline mcp add --transport http {slug} {url}",
      stdioCliTemplate: "cline mcp add {slug} -- npx -y {pkg}",
      deeplinkTemplate: null,
      remoteConfigKind: "clineStreamableHttp",
      stepsTemplate: [
        "Run cline mcp add or edit mcpServers.{slug} in ~/.cline/data/settings/cline_mcp_settings.json.",
        "Verify the {name} MCP URL uses Streamable HTTP transport.",
        "Approve sign-in in the {name} app window when Cline connects."
      ]
    },
    {
      id: "jan",
      aliases: ["jan-desktop", "jan-cli"],
      name: "Jan",
      configPath: "~/jan/settings/mcp_config.json",
      configFormat: "json",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      tier: "oss-local",
      oss: true,
      localOpenWeight: true,
      mcpApps: false,
      recommended: true,
      featuredGroup: null,
      featuredRank: null,
      licenseNote: "Apache-2.0 (Menlo Research)",
      authModes: ["pairing_code"],
      recommendedOAuthProvider: null,
      fallbackOAuthProviders: ["github", "huggingface", "google"],
      defaultScopes: ["mcp:read", "mcp:tools"],
      docUrl: "https://jan.ai/docs",
      checkedAt: "2026-12-26",
      remoteCliTemplate: null,
      stdioCliTemplate: null,
      deeplinkTemplate: null,
      remoteConfigKind: "mcpServers",
      stepsTemplate: [
        "Open Settings > MCP Servers in Jan Desktop.",
        "Add {slug} with your {name} MCP URL for offline-first local models.",
        "Approve sign-in in the {name} app window when connected."
      ]
    },
    {
      id: "zed",
      aliases: [],
      name: "Zed",
      configPath: "~/.config/zed/settings.json",
      configFormat: "json",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      tier: "ide",
      oss: true,
      localOpenWeight: true,
      mcpApps: false,
      recommended: true,
      featuredGroup: "open",
      featuredRank: 7,
      licenseNote: "GPL-3.0 / Apache-2.0 (Zed)",
      authModes: ["oauth21_dcr", "pairing_code"],
      recommendedOAuthProvider: "github",
      fallbackOAuthProviders: ["github", "huggingface", "google"],
      defaultScopes: ["mcp:read", "mcp:tools"],
      docUrl: "https://zed.dev/docs/ai/mcp",
      checkedAt: "2026-12-26",
      remoteCliTemplate: null,
      stdioCliTemplate: null,
      deeplinkTemplate: null,
      remoteConfigKind: "zedContextServers",
      stepsTemplate: [
        "Open ~/.config/zed/settings.json in Zed.",
        "Paste context_servers.{slug} with your {name} MCP URL.",
        "Open Agent Panel and approve sign-in when prompted."
      ]
    },
    {
      id: "anythingllm",
      aliases: ["anythingllm-desktop"],
      name: "AnythingLLM",
      configPath: "~/.config/anythingllm-desktop/storage/plugins/anythingllm_mcp_servers.json",
      configFormat: "json",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      tier: "oss-local",
      oss: true,
      localOpenWeight: true,
      mcpApps: false,
      recommended: true,
      featuredGroup: "open",
      featuredRank: 5,
      licenseNote: "MIT (Mintplex Labs)",
      authModes: ["pairing_code"],
      recommendedOAuthProvider: null,
      fallbackOAuthProviders: ["github", "huggingface", "google"],
      defaultScopes: ["mcp:read", "mcp:tools"],
      docUrl: "https://docs.anythingllm.com/mcp-compatibility/overview",
      checkedAt: "2026-12-26",
      remoteCliTemplate: null,
      stdioCliTemplate: null,
      deeplinkTemplate: null,
      remoteConfigKind: "anythingllmMcp",
      stepsTemplate: [
        "Open Agent Skills > MCP Servers in AnythingLLM Desktop.",
        "Add mcpServers.{slug} with type set to streamable and your {name} /mcp URL.",
        "Approve sign-in in the {name} app window when connected."
      ]
    },
    {
      id: "ollama",
      aliases: ["ollmcp", "mcphost"],
      name: "Ollama",
      configPath: "~/.ollama/mcp_config.json",
      configFormat: "json",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      tier: "oss-local",
      oss: true,
      localOpenWeight: true,
      mcpApps: false,
      recommended: true,
      featuredGroup: null,
      featuredRank: null,
      licenseNote: "MIT (local model engine; pair with ollmcp or any MCP host)",
      authModes: ["pairing_code"],
      recommendedOAuthProvider: null,
      fallbackOAuthProviders: ["github", "huggingface", "google"],
      defaultScopes: ["mcp:read", "mcp:tools"],
      docUrl: "https://ollama.com",
      checkedAt: "2026-12-26",
      remoteCliTemplate: "ollmcp mcp add --transport http {slug} {url}",
      stdioCliTemplate: "ollmcp mcp add {slug} -- npx -y {pkg}",
      deeplinkTemplate: null,
      remoteConfigKind: "mcpServers",
      stepsTemplate: [
        "Run Ollama local models on localhost:11434 and pair via OpenCode, Goose, LM Studio, or ollmcp.",
        "Use your {name} MCP URL or stdio package command in the paired MCP host.",
        "Approve sign-in in the {name} app window when connected."
      ]
    },
    {
      id: "lmstudio",
      aliases: [],
      name: "LM Studio",
      configPath: "~/.lmstudio/mcp.json",
      configFormat: "json",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      tier: "ide",
      oss: false,
      localOpenWeight: true,
      mcpApps: false,
      recommended: false,
      featuredGroup: null,
      featuredRank: null,
      licenseNote: null,
      authModes: ["oauth21_dcr", "pairing_code"],
      recommendedOAuthProvider: null,
      fallbackOAuthProviders: ["github", "huggingface", "google"],
      defaultScopes: ["mcp:read", "mcp:tools"],
      docUrl: "https://lmstudio.ai/docs/app/plugins/mcp",
      checkedAt: "2026-12-26",
      remoteCliTemplate: null,
      stdioCliTemplate: null,
      deeplinkTemplate: null,
      remoteConfigKind: "mcpServers",
      stepsTemplate: [
        "Open ~/.lmstudio/mcp.json for native Streamable HTTP.",
        "Paste mcpServers.{slug} with your {name} URL or stdio command.",
        "Approve sign-in via built-in OAuth loopback in LM Studio when your local host connects."
      ]
    },
    {
      id: "boodlebox",
      aliases: [],
      name: "BoodleBox",
      configPath: "Banks > Connectors",
      configFormat: "portal",
      transports: ["streamable-http"],
      storeSafe: true,
      tier: "everyday",
      oss: false,
      localOpenWeight: false,
      mcpApps: false,
      recommended: false,
      featuredGroup: "closed",
      featuredRank: 7,
      licenseNote: null,
      authModes: ["oauth21_dcr", "pairing_code"],
      recommendedOAuthProvider: null,
      fallbackOAuthProviders: ["github", "huggingface", "google"],
      defaultScopes: ["mcp:read", "mcp:tools"],
      docUrl: "https://boodlebox.ai/kb/how-to-connect-an-mcp-server",
      checkedAt: "2026-12-26",
      remoteCliTemplate: null,
      stdioCliTemplate: null,
      deeplinkTemplate: null,
      remoteConfigKind: "mcpServers",
      stepsTemplate: [
        "Open Banks > Connectors in BoodleBox (requires Boodle Power).",
        "Click Add connection, name it {name}, and paste your {name} MCP URL.",
        "Select the required authentication option and click Add connection."
      ]
    },
    {
      id: "claude",
      aliases: ["claude-desktop", "claude-code", "cowork"],
      name: "Claude",
      configPath: "claude_desktop_config.json",
      configFormat: "json",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      tier: "everyday",
      oss: false,
      localOpenWeight: false,
      mcpApps: true,
      recommended: false,
      featuredGroup: "closed",
      featuredRank: 4,
      licenseNote: null,
      authModes: ["oauth21_dcr", "pairing_code"],
      recommendedOAuthProvider: "claude",
      fallbackOAuthProviders: ["github", "huggingface", "google"],
      defaultScopes: ["mcp:read", "mcp:tools"],
      docUrl: "https://support.claude.com",
      checkedAt: "2026-12-26",
      remoteCliTemplate: "claude mcp add --transport http {slug} {url}",
      stdioCliTemplate: "claude mcp add {slug} -- npx -y {pkg}",
      deeplinkTemplate: null,
      remoteConfigKind: "mcpServers",
      stepsTemplate: [
        "Open Customize, Connectors, and Add custom connector.",
        "Paste your {name} MCP URL and keep OAuth with DCR enabled.",
        "Click Connect and approve sign-in in the {name} app window."
      ]
    },
    {
      id: "gemini",
      aliases: ["gemini-desktop", "gemini-cli"],
      name: "Gemini",
      configPath: "~/.gemini/settings.json",
      configFormat: "json",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      tier: "everyday",
      oss: false,
      localOpenWeight: false,
      mcpApps: false,
      recommended: false,
      featuredGroup: "closed",
      featuredRank: 3,
      licenseNote: null,
      authModes: ["oauth21_dcr", "pairing_code"],
      recommendedOAuthProvider: "google",
      fallbackOAuthProviders: ["github", "huggingface", "google"],
      defaultScopes: ["mcp:read", "mcp:tools"],
      docUrl: "https://geminicli.com/docs/tools/mcp-server/",
      checkedAt: "2026-12-26",
      remoteCliTemplate: "gemini mcp add -t http {slug} {url}",
      stdioCliTemplate: "gemini mcp add {slug} -- npx -y {pkg}",
      deeplinkTemplate: null,
      remoteConfigKind: "geminiHttpUrl",
      stepsTemplate: [
        "Run gemini mcp add or edit mcpServers.{slug} in ~/.gemini/settings.json.",
        "Add your {name} MCP URL as a custom connector in Gemini Desktop or Workspace Enterprise.",
        "Approve sign-in in the {name} app window when connected."
      ]
    },
    {
      id: "antigravity",
      aliases: ["windsurf", "agy", "antigravity-cli"],
      name: "Antigravity",
      configPath: "~/.gemini/antigravity/mcp_config.json",
      configFormat: "json",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      tier: "everyday",
      oss: false,
      localOpenWeight: false,
      mcpApps: true,
      recommended: false,
      featuredGroup: null,
      featuredRank: null,
      licenseNote: null,
      authModes: ["oauth21_dcr", "pairing_code"],
      recommendedOAuthProvider: "google",
      fallbackOAuthProviders: ["github", "huggingface", "google"],
      defaultScopes: ["mcp:read", "mcp:tools"],
      docUrl: "https://antigravity.google/docs",
      checkedAt: "2026-12-26",
      remoteCliTemplate: "agy mcp add --type http {slug} {url}",
      stdioCliTemplate: "agy mcp add {slug} -- npx -y {pkg}",
      deeplinkTemplate: null,
      remoteConfigKind: "windsurfServerUrl",
      stepsTemplate: [
        "Run agy mcp add or open ~/.gemini/antigravity/mcp_config.json.",
        "Paste mcpServers.{slug} with serverUrl set to your {name} MCP URL.",
        "Approve sign-in in the {name} app window when connected."
      ]
    },
    {
      id: "openai",
      aliases: ["chatgpt", "codex", "codex-desktop", "codex-cli"],
      name: "ChatGPT",
      configPath: "~/.codex/config.toml",
      configFormat: "toml",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      tier: "everyday",
      oss: false,
      localOpenWeight: false,
      mcpApps: false,
      recommended: false,
      featuredGroup: "closed",
      featuredRank: 2,
      licenseNote: null,
      authModes: ["oauth21_dcr", "pairing_code"],
      recommendedOAuthProvider: "chatgpt",
      fallbackOAuthProviders: ["github", "huggingface", "google"],
      defaultScopes: ["mcp:read", "mcp:tools"],
      docUrl: "https://platform.openai.com/docs/mcp",
      checkedAt: "2026-12-27",
      remoteCliTemplate: "codex mcp add {slug} --url {url}",
      stdioCliTemplate: "codex mcp add {slug} -- npx -y {pkg}",
      deeplinkTemplate: null,
      remoteConfigKind: "tomlMcpServers",
      stepsTemplate: [
        "Run codex mcp add or add an MCP connector in ChatGPT Settings.",
        "Point the connector to your {name} /mcp address.",
        "Approve OAuth sign-in in the {name} app window."
      ]
    },
    {
      id: "grok",
      aliases: ["cursor", "cursor-ide", "grok-build", "grok-desktop", "grok-cli"],
      name: "Grok Build",
      configPath: "~/.grok/config.toml",
      configFormat: "toml",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      tier: "everyday",
      oss: false,
      localOpenWeight: false,
      mcpApps: false,
      recommended: false,
      featuredGroup: "closed",
      featuredRank: 6,
      licenseNote: null,
      authModes: ["oauth21_dcr", "pairing_code"],
      recommendedOAuthProvider: "x",
      fallbackOAuthProviders: ["github", "huggingface", "google"],
      defaultScopes: ["mcp:read", "mcp:tools"],
      docUrl: "https://docs.x.ai",
      checkedAt: "2026-12-26",
      remoteCliTemplate: "grok mcp add --transport http {slug} {url}",
      stdioCliTemplate: "grok mcp add {slug} -- npx -y {pkg}",
      deeplinkTemplate: null,
      remoteConfigKind: "tomlMcpServers",
      stepsTemplate: [
        "Run grok mcp add --transport http {slug} <url> or edit ~/.grok/config.toml.",
        "Keep [mcp_servers.{slug}] pointed at your {name} /mcp URL.",
        "Approve sign-in in the {name} app window when Grok connects."
      ]
    },
    {
      id: "devin",
      aliases: ["devin-desktop", "devin-cli"],
      name: "Devin",
      configPath: "~/.config/devin/mcp_config.json",
      configFormat: "json",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      tier: "ide",
      oss: false,
      localOpenWeight: false,
      mcpApps: false,
      recommended: false,
      featuredGroup: "closed",
      featuredRank: 1,
      licenseNote: null,
      authModes: ["oauth21_dcr", "pairing_code"],
      recommendedOAuthProvider: null,
      fallbackOAuthProviders: ["github", "huggingface", "google"],
      defaultScopes: ["mcp:read", "mcp:tools"],
      docUrl: "https://docs.devin.ai",
      checkedAt: "2026-12-26",
      remoteCliTemplate: "devin mcp add -s user {slug} {url}",
      stdioCliTemplate: "devin mcp add -s user {slug} -- npx -y {pkg}",
      deeplinkTemplate: null,
      remoteConfigKind: "mcpServers",
      stepsTemplate: [
        "Copy and run devin mcp add in your terminal.",
        "Register {name} under user scope for Devin Desktop.",
        "Approve sign-in in the {name} app window when prompted."
      ]
    },
    {
      id: "github-copilot",
      aliases: ["vscode", "copilot-vscode", "copilot-cli", "github-copilot-desktop"],
      name: "GitHub Copilot",
      configPath: ".vscode/mcp.json",
      configFormat: "json",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      tier: "ide",
      oss: false,
      localOpenWeight: false,
      mcpApps: false,
      recommended: false,
      featuredGroup: null,
      featuredRank: null,
      licenseNote: null,
      authModes: ["oauth21_dcr", "pairing_code"],
      recommendedOAuthProvider: "github",
      fallbackOAuthProviders: ["github", "huggingface", "google"],
      defaultScopes: ["mcp:read", "mcp:tools"],
      docUrl: "https://docs.github.com/en/copilot/how-tos/provide-context/use-mcp",
      checkedAt: "2026-12-26",
      remoteCliTemplate: "copilot mcp add --transport http {slug} {url}",
      stdioCliTemplate: null,
      deeplinkTemplate: null,
      remoteConfigKind: "vscodeServers",
      stepsTemplate: [
        "Open .vscode/mcp.json or your VS Code MCP settings.",
        "Add servers.{slug} with type http and your {name} MCP URL.",
        "Start the server and approve sign-in when prompted."
      ]
    },
    {
      id: "m365-copilot",
      aliases: ["copilot", "microsoft-copilot", "wiqd"],
      name: "Microsoft Copilot",
      configPath: "Teams Developer Portal",
      configFormat: "portal",
      transports: ["streamable-http"],
      storeSafe: true,
      tier: "everyday",
      oss: false,
      localOpenWeight: false,
      mcpApps: false,
      recommended: false,
      featuredGroup: "closed",
      featuredRank: 5,
      licenseNote: null,
      authModes: ["oauth21_dcr", "pairing_code"],
      recommendedOAuthProvider: "microsoft",
      fallbackOAuthProviders: ["github", "huggingface", "google"],
      defaultScopes: ["mcp:read", "mcp:tools"],
      docUrl: "https://learn.microsoft.com/microsoft-365-copilot/extensibility/",
      checkedAt: "2026-12-26",
      remoteCliTemplate: null,
      stdioCliTemplate: null,
      deeplinkTemplate: null,
      remoteConfigKind: "mcpServers",
      stepsTemplate: [
        "Register OAuth in Teams Developer Portal using your {name} metadata.",
        "Build and upload the Microsoft 365 Copilot agent ZIP package.",
        "Approve sign-in in the {name} app window."
      ]
    },
    {
      id: "kiro",
      aliases: ["kiro-ide", "kiro-cli"],
      name: "Kiro",
      configPath: "~/.kiro/settings/mcp.json",
      configFormat: "json",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      tier: "ide",
      oss: false,
      localOpenWeight: false,
      mcpApps: false,
      recommended: false,
      featuredGroup: null,
      featuredRank: null,
      licenseNote: null,
      authModes: ["oauth21_dcr", "pairing_code"],
      recommendedOAuthProvider: null,
      fallbackOAuthProviders: ["github", "huggingface", "google"],
      defaultScopes: ["mcp:read", "mcp:tools"],
      docUrl: "https://kiro.dev/docs/mcp/configuration/",
      checkedAt: "2026-12-26",
      remoteCliTemplate: "kiro-cli mcp add --name {slug} --url {url}",
      stdioCliTemplate: null,
      deeplinkTemplate: null,
      remoteConfigKind: "mcpServers",
      stepsTemplate: [
        "Run kiro-cli mcp add or edit mcpServers.{slug} in ~/.kiro/settings/mcp.json.",
        "Verify the {name} MCP URL uses Streamable HTTP transport.",
        "Approve sign-in in the {name} app window when Kiro connects."
      ]
    }
  ]
};

// node_modules/@colorado-startups/ai-application-connectors/registry/oauth-providers.json
var oauth_providers_default = {
  schemaVersion: "1.0.0",
  checkedAt: "2026-12-25",
  providers: [
    {
      id: "huggingface",
      label: "Hugging Face",
      tier: "featured",
      shortNote: "Open models, datasets & Spaces",
      authorizeUrl: "https://huggingface.co/oauth/authorize",
      tokenUrl: "https://huggingface.co/oauth/token",
      userinfoUrl: "https://huggingface.co/oauth/userinfo",
      jwksUrl: null,
      issuer: null,
      scope: "openid profile email",
      pkce: true,
      responseMode: null,
      clientAuth: "client_secret_basic",
      oidc: true,
      docUrl: "https://huggingface.co/docs/hub/oauth",
      checkedAt: "2026-12-25"
    },
    {
      id: "apple",
      label: "Apple",
      tier: "featured",
      shortNote: "Sign in with Apple",
      authorizeUrl: "https://appleid.apple.com/auth/authorize",
      tokenUrl: "https://appleid.apple.com/auth/token",
      userinfoUrl: null,
      jwksUrl: "https://appleid.apple.com/auth/keys",
      issuer: "https://appleid.apple.com",
      scope: "name email",
      pkce: true,
      responseMode: "form_post",
      clientAuth: "apple_client_secret_jwt",
      oidc: true,
      docUrl: "https://developer.apple.com/documentation/sign_in_with_apple",
      checkedAt: "2026-12-25"
    },
    {
      id: "github",
      label: "GitHub",
      tier: "featured",
      shortNote: "Code, open source & Zed",
      authorizeUrl: "https://github.com/login/oauth/authorize",
      tokenUrl: "https://github.com/login/oauth/access_token",
      userinfoUrl: "https://api.github.com/user",
      jwksUrl: null,
      issuer: null,
      scope: "read:user user:email",
      pkce: true,
      responseMode: null,
      clientAuth: "client_secret_post",
      oidc: false,
      docUrl: "https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps",
      checkedAt: "2026-12-25"
    },
    {
      id: "claude",
      label: "Claude",
      tier: "ai-app",
      shortNote: "Sign in with Claude (OIDC)",
      authorizeUrl: "https://auth.claude.com/oauth/authorize",
      tokenUrl: "https://auth.claude.com/v1/oauth/token",
      userinfoUrl: "https://auth.claude.com/v1/oauth/userinfo",
      jwksUrl: "https://identity.anthropic.com/users/jwks.json",
      issuer: "https://identity.anthropic.com/users",
      scope: "openid profile email",
      pkce: true,
      responseMode: null,
      clientAuth: "client_secret_post",
      oidc: true,
      docUrl: "https://support.claude.com",
      checkedAt: "2026-12-25"
    },
    {
      id: "chatgpt",
      label: "ChatGPT",
      tier: "ai-app",
      shortNote: "Sign in with ChatGPT (OIDC)",
      authorizeUrl: "https://auth.openai.com/api/accounts/authorize",
      tokenUrl: "https://auth.openai.com/api/accounts/oauth/token",
      userinfoUrl: null,
      jwksUrl: "https://auth.openai.com/.well-known/jwks.json",
      issuer: "https://auth.openai.com",
      scope: "openid profile email",
      pkce: true,
      responseMode: null,
      clientAuth: "client_secret_post",
      oidc: true,
      docUrl: "https://platform.openai.com/docs",
      checkedAt: "2026-12-25"
    },
    {
      id: "google",
      label: "Google",
      tier: "ai-app",
      shortNote: "Antigravity & Gemini",
      authorizeUrl: "https://accounts.google.com/o/oauth2/v2/auth",
      tokenUrl: "https://oauth2.googleapis.com/token",
      userinfoUrl: "https://openidconnect.googleapis.com/v1/userinfo",
      jwksUrl: null,
      issuer: null,
      scope: "openid profile email",
      pkce: true,
      responseMode: null,
      clientAuth: "client_secret_post",
      oidc: true,
      docUrl: "https://developers.google.com/identity/openid-connect/openid-connect",
      checkedAt: "2026-12-25"
    },
    {
      id: "microsoft",
      label: "Microsoft",
      tier: "ai-app",
      shortNote: "Copilot & Entra / Outlook",
      authorizeUrl: "https://login.microsoftonline.com/common/oauth2/v2.0/authorize",
      tokenUrl: "https://login.microsoftonline.com/common/oauth2/v2.0/token",
      userinfoUrl: "https://graph.microsoft.com/v1.0/me",
      jwksUrl: "https://login.microsoftonline.com/common/discovery/v2.0/keys",
      issuer: null,
      scope: "openid profile email User.Read",
      pkce: true,
      responseMode: null,
      clientAuth: "client_secret_post",
      oidc: true,
      docUrl: "https://learn.microsoft.com/en-us/entra/identity-platform/v2-protocols-oidc",
      checkedAt: "2026-12-25"
    },
    {
      id: "x",
      label: "X",
      tier: "ai-app",
      shortNote: "Grok Build / X OAuth 2.0",
      authorizeUrl: "https://x.com/i/oauth2/authorize",
      tokenUrl: "https://api.x.com/2/oauth2/token",
      userinfoUrl: "https://api.x.com/2/users/me",
      jwksUrl: null,
      issuer: null,
      scope: "users.read tweet.read",
      pkce: true,
      responseMode: null,
      clientAuth: "client_secret_basic",
      oidc: false,
      docUrl: "https://docs.x.com/fundamentals/authentication/oauth-2-0/authorization-code",
      checkedAt: "2026-12-25"
    },
    {
      id: "civitai",
      label: "CivitAI",
      tier: "community",
      shortNote: "Open image & LoRA models",
      authorizeUrl: "https://auth.civitai.com/api/auth/oauth/authorize",
      tokenUrl: "https://auth.civitai.com/api/auth/oauth/token",
      userinfoUrl: "https://auth.civitai.com/api/auth/oauth/userinfo",
      jwksUrl: null,
      issuer: null,
      scope: "UserRead",
      pkce: true,
      responseMode: null,
      clientAuth: "client_secret_post",
      oidc: false,
      docUrl: "https://developer.civitai.com/docs",
      checkedAt: "2026-12-25"
    },
    {
      id: "discord",
      label: "Discord",
      tier: "community",
      shortNote: "AI builder servers",
      authorizeUrl: "https://discord.com/oauth2/authorize",
      tokenUrl: "https://discord.com/api/oauth2/token",
      userinfoUrl: "https://discord.com/api/users/@me",
      jwksUrl: null,
      issuer: null,
      scope: "identify email",
      pkce: true,
      responseMode: null,
      clientAuth: "client_secret_post",
      oidc: false,
      docUrl: "https://discord.com/developers/docs/topics/oauth2",
      checkedAt: "2026-12-25"
    },
    {
      id: "gitlab",
      label: "GitLab",
      tier: "community",
      shortNote: "Open-source repositories",
      authorizeUrl: "https://gitlab.com/oauth/authorize",
      tokenUrl: "https://gitlab.com/oauth/token",
      userinfoUrl: "https://gitlab.com/oauth/userinfo",
      jwksUrl: null,
      issuer: null,
      scope: "openid profile email",
      pkce: true,
      responseMode: null,
      clientAuth: "client_secret_post",
      oidc: true,
      docUrl: "https://docs.gitlab.com/integration/oauth_provider/",
      checkedAt: "2026-12-25"
    },
    {
      id: "kaggle",
      label: "Kaggle",
      tier: "community",
      shortNote: "Competitions & datasets",
      authorizeUrl: "https://www.kaggle.com/api/v1/oauth2/authorize",
      tokenUrl: "https://www.kaggle.com/api/v1/oauth2/token",
      userinfoUrl: null,
      jwksUrl: null,
      issuer: null,
      scope: "datasets.get:*",
      pkce: true,
      responseMode: null,
      clientAuth: "pkce_public_or_basic",
      oidc: false,
      docUrl: "https://www.kaggle.com/docs/api",
      checkedAt: "2026-12-25"
    },
    {
      id: "linkedin",
      label: "LinkedIn",
      tier: "community",
      shortNote: "Founder & builder profile",
      authorizeUrl: "https://www.linkedin.com/oauth/v2/authorization",
      tokenUrl: "https://www.linkedin.com/oauth/v2/accessToken",
      userinfoUrl: "https://api.linkedin.com/v2/userinfo",
      jwksUrl: null,
      issuer: null,
      scope: "openid profile email",
      pkce: false,
      responseMode: null,
      clientAuth: "client_secret_post",
      oidc: true,
      docUrl: "https://learn.microsoft.com/en-us/linkedin/consumer/integrations/self-serve/sign-in-with-linkedin-v2",
      checkedAt: "2026-12-25"
    },
    {
      id: "slack",
      label: "Slack",
      tier: "community",
      shortNote: "Workspace OpenID Connect",
      authorizeUrl: "https://slack.com/openid/connect/authorize",
      tokenUrl: "https://slack.com/api/openid.connect.token",
      userinfoUrl: "https://slack.com/api/openid.connect.userInfo",
      jwksUrl: null,
      issuer: null,
      scope: "openid profile email",
      pkce: false,
      responseMode: null,
      clientAuth: "client_secret_post",
      oidc: true,
      docUrl: "https://api.slack.com/authentication/sign-in-with-slack",
      checkedAt: "2026-12-25"
    },
    {
      id: "orcid",
      label: "ORCID",
      tier: "community",
      shortNote: "AI & academic research ID",
      authorizeUrl: "https://orcid.org/oauth/authorize",
      tokenUrl: "https://orcid.org/oauth/token",
      userinfoUrl: "https://orcid.org/oauth/userinfo",
      jwksUrl: null,
      issuer: null,
      scope: "openid",
      pkce: false,
      responseMode: null,
      clientAuth: "client_secret_post",
      oidc: true,
      docUrl: "https://info.orcid.org/documentation/integration-and-api-tutorials/",
      checkedAt: "2026-12-25"
    }
  ]
};

// node_modules/@colorado-startups/ai-application-connectors/registry/index.mjs
function cloneJsonValue(value) {
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => cloneJsonValue(item));
  }
  const copy = {};
  for (const key of Object.keys(value)) {
    Object.defineProperty(copy, key, {
      value: cloneJsonValue(value[key]),
      enumerable: true,
      writable: true,
      configurable: true
    });
  }
  return copy;
}
function deepFreeze(value) {
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      deepFreeze(item);
    }
    return Object.freeze(value);
  }
  for (const key of Object.keys(value)) {
    deepFreeze(value[key]);
  }
  return Object.freeze(value);
}
var FROZEN_AI_CLIENTS_DATA = deepFreeze(cloneJsonValue(ai_clients_default));
var FROZEN_OAUTH_PROVIDERS_DATA = deepFreeze(cloneJsonValue(oauth_providers_default));
var REGISTRY_VERSION = FROZEN_AI_CLIENTS_DATA.schemaVersion;
var CHECKED_AT = FROZEN_AI_CLIENTS_DATA.checkedAt;
var AI_CLIENTS = FROZEN_AI_CLIENTS_DATA.clients;
var AI_CLIENT_IDS = Object.freeze(AI_CLIENTS.map((client) => client.id));
var OAUTH_PROVIDERS_VERSION = FROZEN_OAUTH_PROVIDERS_DATA.schemaVersion;
var OAUTH_PROVIDERS_CHECKED_AT = FROZEN_OAUTH_PROVIDERS_DATA.checkedAt;
var OAUTH_PROVIDERS = FROZEN_OAUTH_PROVIDERS_DATA.providers;
var OAUTH_PROVIDER_IDS = Object.freeze(OAUTH_PROVIDERS.map((provider) => provider.id));
var CLIENT_TIERS = Object.freeze(["oss-team", "oss-local", "everyday", "ide"]);
var FEATURED_GROUPS = Object.freeze(["open", "closed"]);
var AI_CLIENT_AUTH_MODES = Object.freeze(["oauth21_dcr", "pairing_code"]);
var DEFAULT_AI_CONNECTOR_SCOPES = Object.freeze(["mcp:read", "mcp:tools"]);
var OAUTH_PROVIDER_TIERS = Object.freeze(["featured", "ai-app", "community"]);
var PRC_EXCLUDED_TOKEN_LIST = [
  "deepseek",
  "qwen",
  "kimi",
  "moonshot",
  "zhipu",
  "zhipuai",
  "bigmodel",
  "glm",
  "minimax",
  "minimaxi",
  "ernie",
  "doubao",
  "trae",
  "baidu",
  "alibaba",
  "aliyun",
  "alibabacloud",
  "aliyuncs",
  "tencent",
  "bytedance",
  "volces",
  "baichuan",
  "sensetime",
  "lingyiwanwu"
];
var PRC_EXCLUDED_TOKEN_SET = new Set(PRC_EXCLUDED_TOKEN_LIST);
function createReadonlySet(values) {
  const set = new Set(values);
  const blockMutation = () => {
    throw new TypeError("Cannot mutate readonly PRC_EXCLUDED_TOKENS set");
  };
  Object.defineProperties(set, {
    add: { value: blockMutation, enumerable: false, writable: false, configurable: false },
    delete: { value: blockMutation, enumerable: false, writable: false, configurable: false },
    clear: { value: blockMutation, enumerable: false, writable: false, configurable: false }
  });
  return Object.freeze(set);
}
var PRC_EXCLUDED_TOKENS = createReadonlySet(PRC_EXCLUDED_TOKEN_LIST);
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
var VALID_TIERS = new Set(CLIENT_TIERS);
var VALID_FEATURED_GROUPS = new Set(FEATURED_GROUPS);
var VALID_AUTH_MODES = new Set(AI_CLIENT_AUTH_MODES);
var VALID_OAUTH_TIERS = new Set(OAUTH_PROVIDER_TIERS);
function stripTrailingDots(value) {
  let end = value.length;
  while (end > 0 && value.charCodeAt(end - 1) === 46) {
    end -= 1;
  }
  return value.slice(0, end);
}
function isBlockedPrcHost(hostname) {
  const normalized = stripTrailingDots(String(hostname || "").trim().toLowerCase());
  if (!normalized) return false;
  if (normalized === "cn" || normalized.endsWith(".cn")) return true;
  if (PRC_BLOCKED_DOMAINS.some((domain) => normalized === domain || normalized.endsWith(`.${domain}`))) {
    return true;
  }
  return normalized.split(".").some((label) => label.split("-").some((part) => PRC_EXCLUDED_TOKEN_SET.has(part)));
}
function buildClientLookup(clients) {
  const byId = /* @__PURE__ */ new Map();
  const aliasToId = /* @__PURE__ */ new Map();
  for (const client of clients) {
    byId.set(client.id, client);
    aliasToId.set(client.id, client.id);
    if (Array.isArray(client.aliases)) {
      for (const alias of client.aliases) {
        aliasToId.set(alias, client.id);
      }
    }
  }
  return { byId, aliasToId };
}
function buildOAuthLookup(providers) {
  const byId = /* @__PURE__ */ new Map();
  for (const provider of providers) {
    byId.set(provider.id, provider);
  }
  return byId;
}
var DEFAULT_CLIENT_LOOKUP = buildClientLookup(AI_CLIENTS);
var DEFAULT_OAUTH_LOOKUP = buildOAuthLookup(OAUTH_PROVIDERS);
var FEATURED_OPEN_CLIENT_IDS = Object.freeze([
  ...Array.isArray(FROZEN_AI_CLIENTS_DATA.featured?.open) ? FROZEN_AI_CLIENTS_DATA.featured.open : []
]);
var FEATURED_CLOSED_CLIENT_IDS = Object.freeze([
  ...Array.isArray(FROZEN_AI_CLIENTS_DATA.featured?.closed) ? FROZEN_AI_CLIENTS_DATA.featured.closed : []
]);
var FEATURED_CLIENT_IDS = Object.freeze([
  ...FEATURED_OPEN_CLIENT_IDS,
  ...FEATURED_CLOSED_CLIENT_IDS
]);
var FEATURED_OPEN_CLIENTS = Object.freeze(
  FEATURED_OPEN_CLIENT_IDS.map((id) => DEFAULT_CLIENT_LOOKUP.byId.get(id)).filter(Boolean)
);
var FEATURED_CLOSED_CLIENTS = Object.freeze(
  FEATURED_CLOSED_CLIENT_IDS.map((id) => DEFAULT_CLIENT_LOOKUP.byId.get(id)).filter(Boolean)
);
function resolveClientId(idOrAlias) {
  const clean = String(idOrAlias || "").trim().toLowerCase();
  if (!clean) return null;
  return DEFAULT_CLIENT_LOOKUP.aliasToId.get(clean) || null;
}
function getClient(idOrAlias) {
  const canonical = resolveClientId(idOrAlias);
  return canonical ? DEFAULT_CLIENT_LOOKUP.byId.get(canonical) || null : null;
}

// node_modules/@colorado-startups/character-kit/registry/oss-stack.json
var oss_stack_default = {
  schemaVersion: "1.0.0",
  checkedAt: "2026-12-16",
  defaultModelIds: [
    "blender-3d",
    "blender-mcp",
    "blender-rigify",
    "gltf-transform",
    "meshoptimizer",
    "ktx2-basis",
    "comfyui-flux2-klein-4b",
    "material-maker",
    "comfyui-mochi-1",
    "threejs-webgl",
    "pixijs-2d",
    "godot-mcp",
    "kokoro-webaudio"
  ],
  domains: [
    {
      id: "game-design",
      name: "Game Design & Physics",
      description: "Open-source game engines, MCP authoring bridges, and rigid-body physics.",
      tools: [
        {
          id: "godot-mcp",
          name: "Godot MCP",
          domain: "game-design",
          license: "MIT",
          costUsd: 0,
          commercialUse: true,
          docUrl: "https://docs.godotengine.org",
          checkedAt: "2026-12-16",
          summary: "Godot Engine with MCP scene authoring bridge for 2D and 3D games."
        },
        {
          id: "bevy",
          name: "Bevy Engine",
          domain: "game-design",
          license: "MIT OR Apache-2.0",
          costUsd: 0,
          commercialUse: true,
          docUrl: "https://bevyengine.org/learn/",
          checkedAt: "2026-12-16",
          summary: "Data-driven Rust ECS game engine with native and WebGPU rendering."
        },
        {
          id: "rapier-physics",
          name: "Rapier Physics",
          domain: "game-design",
          license: "Apache-2.0",
          costUsd: 0,
          commercialUse: true,
          docUrl: "https://rapier.rs/docs/",
          checkedAt: "2026-12-16",
          summary: "Deterministic 2D and 3D physics engine for Rust and WebAssembly."
        }
      ]
    },
    {
      id: "character-3d",
      name: "3D Character & Geometry",
      description: "Open-source 3D modeling, generative mesh synthesis, and glTF optimization.",
      tools: [
        {
          id: "blender-3d",
          name: "Blender 3D",
          domain: "character-3d",
          license: "GPL-3.0-or-later",
          costUsd: 0,
          commercialUse: true,
          docUrl: "https://docs.blender.org",
          checkedAt: "2026-12-16",
          summary: "Headless and GUI 3D character sculpting, modeling, and glTF export."
        },
        {
          id: "blender-mcp",
          name: "Blender MCP (mcp-for-blender)",
          domain: "character-3d",
          license: "GPL-3.0-or-later",
          costUsd: 0,
          commercialUse: true,
          docUrl: "https://github.com/ahujasid/blender-mcp",
          checkedAt: "2026-12-16",
          summary: "Model Context Protocol bridge for headless and live Blender 3D scene authoring."
        },
        {
          id: "shap-e-mit",
          name: "Shap-E",
          domain: "character-3d",
          license: "MIT",
          costUsd: 0,
          commercialUse: true,
          deprecated: true,
          docUrl: "https://github.com/openai/shap-e",
          checkedAt: "2026-12-16",
          summary: "MIT-licensed implicit neural 3D asset generator retained for backwards compatibility."
        },
        {
          id: "gltf-transform",
          name: "glTF Transform",
          domain: "character-3d",
          license: "MIT",
          costUsd: 0,
          commercialUse: true,
          docUrl: "https://gltf-transform.dev",
          checkedAt: "2026-12-16",
          summary: "CLI and SDK for glTF 2.0 inspection, pruning, quantization, and packing."
        },
        {
          id: "meshoptimizer",
          name: "meshoptimizer",
          domain: "character-3d",
          license: "MIT",
          costUsd: 0,
          commercialUse: true,
          docUrl: "https://meshoptimizer.org",
          checkedAt: "2026-12-16",
          summary: "Vertex cache, overdraw, and meshlet compression for fast GPU uploads."
        },
        {
          id: "ktx2-basis",
          name: "Basis Universal KTX2",
          domain: "character-3d",
          license: "Apache-2.0",
          costUsd: 0,
          commercialUse: true,
          docUrl: "https://github.com/BinomialLLC/basis_universal",
          checkedAt: "2026-12-16",
          summary: "GPU-compressed KTX2 supercompressed texture transcoder and encoder."
        }
      ]
    },
    {
      id: "rigging-animation",
      name: "Rigging & Animation",
      description: "Open-source skeletal rigging, IK/FK controls, and keyframe export.",
      tools: [
        {
          id: "blender-rigify",
          name: "Blender Rigify",
          domain: "rigging-animation",
          license: "GPL-3.0-or-later",
          costUsd: 0,
          commercialUse: true,
          docUrl: "https://docs.blender.org/manual/en/latest/addons/rigging/rigify/index.html",
          checkedAt: "2026-12-16",
          summary: "Built-in Blender humanoid, quadruped, and facial armature generator."
        }
      ]
    },
    {
      id: "images-pbr",
      name: "Images & PBR Materials",
      description: "Permissive image generation and procedural PBR texture authoring.",
      tools: [
        {
          id: "comfyui-flux2-klein-4b",
          name: "ComfyUI FLUX.2 [klein] 4B",
          domain: "images-pbr",
          license: "Apache-2.0",
          costUsd: 0,
          commercialUse: true,
          docUrl: "https://huggingface.co/black-forest-labs/FLUX.2-klein-4B",
          checkedAt: "2026-12-16",
          summary: "Apache-2.0 compact FLUX.2 [klein] 4B image generation pipeline running inside ComfyUI."
        },
        {
          id: "comfyui-flux-schnell",
          name: "ComfyUI FLUX.1 [schnell]",
          domain: "images-pbr",
          license: "Apache-2.0",
          costUsd: 0,
          commercialUse: true,
          deprecated: true,
          docUrl: "https://docs.comfy.org",
          checkedAt: "2026-12-16",
          summary: "Apache-2.0 FLUX.1 [schnell] pipeline retained for backwards compatibility."
        },
        {
          id: "material-maker",
          name: "Material Maker",
          domain: "images-pbr",
          license: "MIT",
          costUsd: 0,
          commercialUse: true,
          docUrl: "https://www.materialmaker.org",
          checkedAt: "2026-12-16",
          summary: "Procedural node-based PBR albedo, normal, roughness, and metallic baker."
        }
      ]
    },
    {
      id: "videos-cutscenes",
      name: "Videos & Cutscenes",
      description: "Permissive video synthesis and hardware-accelerated transcoding.",
      tools: [
        {
          id: "comfyui-mochi-1",
          name: "ComfyUI Mochi 1",
          domain: "videos-cutscenes",
          license: "Apache-2.0",
          costUsd: 0,
          commercialUse: true,
          docUrl: "https://github.com/genmoai/mochi",
          checkedAt: "2026-12-16",
          summary: "Apache-2.0 open video generation workflow orchestrated via ComfyUI."
        },
        {
          id: "ffmpeg-webcodecs",
          name: "FFmpeg & WebCodecs",
          domain: "videos-cutscenes",
          license: "LGPL-2.1-or-later",
          costUsd: 0,
          commercialUse: true,
          docUrl: "https://ffmpeg.org/documentation.html",
          checkedAt: "2026-12-16",
          summary: "Cross-platform cutscene encoding, muxing, and browser WebCodecs playback."
        }
      ]
    },
    {
      id: "web-3d-interactivity",
      name: "Web 3D & Interactivity",
      description: "Browser WebGL and WebGPU 3D engines for interactive character scenes.",
      tools: [
        {
          id: "threejs-webgl",
          name: "Three.js",
          domain: "web-3d-interactivity",
          license: "MIT",
          costUsd: 0,
          commercialUse: true,
          docUrl: "https://threejs.org/docs/",
          checkedAt: "2026-12-16",
          summary: "Lightweight MIT WebGL and WebGPU 3D scene graph and glTF renderer."
        },
        {
          id: "babylonjs-webgpu",
          name: "Babylon.js",
          domain: "web-3d-interactivity",
          license: "Apache-2.0",
          costUsd: 0,
          commercialUse: true,
          docUrl: "https://doc.babylonjs.com",
          checkedAt: "2026-12-16",
          summary: "Apache-2.0 WebGPU and WebGL2 real-time engine with PBR and physics."
        },
        {
          id: "playcanvas-engine",
          name: "PlayCanvas Engine",
          domain: "web-3d-interactivity",
          license: "MIT",
          costUsd: 0,
          commercialUse: true,
          docUrl: "https://developer.playcanvas.com",
          checkedAt: "2026-12-16",
          summary: "MIT WebGL2 and WebGPU runtime with glTF animation and spatial audio."
        }
      ]
    },
    {
      id: "vector-2d-ui",
      name: "Vector, 2D & UI Motion",
      description: "GPU-accelerated 2D sprites, vector graphics, and interactive state machines.",
      tools: [
        {
          id: "pixijs-2d",
          name: "PixiJS",
          domain: "vector-2d-ui",
          license: "MIT",
          costUsd: 0,
          commercialUse: true,
          docUrl: "https://pixijs.com/guides",
          checkedAt: "2026-12-16",
          summary: "MIT 2D WebGL and WebGPU renderer for sprites, HUDs, and particles."
        },
        {
          id: "rive-oss-runtime",
          name: "Rive Open-Source Runtime",
          domain: "vector-2d-ui",
          license: "MIT",
          costUsd: 0,
          commercialUse: true,
          docUrl: "https://rive.app/docs/runtimes/getting-started",
          checkedAt: "2026-12-16",
          summary: "MIT-licensed player runtimes for interactive vector state machines."
        },
        {
          id: "thorvg-lottie",
          name: "ThorVG Lottie",
          domain: "vector-2d-ui",
          license: "MIT",
          costUsd: 0,
          commercialUse: true,
          docUrl: "https://www.thorvg.org",
          checkedAt: "2026-12-16",
          summary: "MIT vector graphics and Lottie animation engine in C++ and Wasm."
        }
      ]
    },
    {
      id: "audio-voice-sfx",
      name: "Audio, Voice & SFX",
      description: "Permissive speech synthesis and browser Web Audio SFX pipelines.",
      tools: [
        {
          id: "kokoro-webaudio",
          name: "Kokoro WebAudio",
          domain: "audio-voice-sfx",
          license: "Apache-2.0",
          costUsd: 0,
          commercialUse: true,
          docUrl: "https://github.com/hexgrad/kokoro",
          checkedAt: "2026-12-16",
          summary: "Apache-2.0 compact neural TTS paired with Web Audio spatial mixing."
        },
        {
          id: "chatterbox-tts",
          name: "Chatterbox TTS",
          domain: "audio-voice-sfx",
          license: "MIT",
          costUsd: 0,
          commercialUse: true,
          docUrl: "https://github.com/resemble-ai/chatterbox",
          checkedAt: "2026-12-16",
          summary: "MIT expressive neural voice synthesis model with emotion control."
        }
      ]
    }
  ],
  communityCappedOptional: [
    {
      id: "ltx-video",
      name: "LTX-Video",
      domain: "videos-cutscenes",
      license: "LTX-Video Community License",
      revenueCapUsd: 1e7,
      revenueCapLabel: "<$10M",
      costUsd: 0,
      commercialUse: true,
      enabledByDefault: false,
      docUrl: "https://github.com/Lightricks/LTX-Video",
      checkedAt: "2026-12-16",
      summary: "Optional video model under <$10M annual revenue cap; disabled by default."
    },
    {
      id: "ltx-2",
      name: "LTX-2",
      domain: "videos-cutscenes",
      license: "LTX-2 Community License",
      revenueCapUsd: 1e7,
      revenueCapLabel: "<$10M",
      costUsd: 0,
      commercialUse: true,
      enabledByDefault: false,
      deprecated: true,
      docUrl: "https://github.com/Lightricks/LTX-2",
      checkedAt: "2026-12-16",
      summary: "Optional audio-video model under <$10M annual revenue cap; disabled by default and superseded by LTX-2.5."
    },
    {
      id: "ltx-2.5",
      name: "LTX-2.5",
      domain: "videos-cutscenes",
      license: "LTX-2.x Community License",
      revenueCapUsd: 1e7,
      revenueCapLabel: "<$10M",
      costUsd: 0,
      commercialUse: true,
      enabledByDefault: false,
      docUrl: "https://huggingface.co/Lightricks/LTX-2.5",
      checkedAt: "2026-12-16",
      summary: "Optional audio-video model under <$10M annual revenue cap; disabled by default."
    },
    {
      id: "fish-audio-drama-3",
      name: "Fish Audio Drama 3",
      domain: "audio-voice-sfx",
      license: "Fish Audio Community License v1.0",
      revenueCapUsd: 5e5,
      revenueCapLabel: "<$500K",
      costUsd: 0,
      commercialUse: true,
      enabledByDefault: false,
      docUrl: "https://huggingface.co/fishaudio/drama-3",
      checkedAt: "2026-12-16",
      summary: "Optional expressive voice dialogue model under <$500K annual revenue cap; disabled by default."
    },
    {
      id: "stable-audio-open",
      name: "Stable Audio Open",
      domain: "audio-voice-sfx",
      license: "Stability AI Community License",
      revenueCapUsd: 1e6,
      revenueCapLabel: "<$1M",
      costUsd: 0,
      commercialUse: true,
      enabledByDefault: false,
      docUrl: "https://huggingface.co/stabilityai/stable-audio-open-1.0",
      checkedAt: "2026-12-16",
      summary: "Optional stereo SFX and music model under <$1M annual revenue cap; disabled by default."
    }
  ],
  optionalPaidAdapters: {
    meshy3d: {
      id: "meshy3d",
      name: "Meshy 3D",
      domain: "character-3d",
      enabledByDefault: false,
      ossDefaultIds: ["blender-3d", "blender-mcp", "gltf-transform"],
      docUrl: "https://docs.meshy.ai",
      checkedAt: "2026-12-16",
      summary: "Optional paid 3D adapter; disabled by default in favor of $0 OSS Blender 3D, Blender MCP, and glTF Transform."
    },
    riveEditor: {
      id: "riveEditor",
      name: "Rive Editor",
      domain: "vector-2d-ui",
      enabledByDefault: false,
      ossDefaultIds: ["rive-oss-runtime", "pixijs-2d", "thorvg-lottie"],
      docUrl: "https://rive.app/docs",
      checkedAt: "2026-12-16",
      summary: "Optional paid Rive Editor adapter; disabled by default in favor of $0 MIT Rive OSS Runtime, PixiJS, and ThorVG."
    },
    elevenLabs: {
      id: "elevenLabs",
      name: "ElevenLabs",
      domain: "audio-voice-sfx",
      enabledByDefault: false,
      ossDefaultIds: ["kokoro-webaudio", "chatterbox-tts"],
      docUrl: "https://elevenlabs.io/docs",
      checkedAt: "2026-12-16",
      summary: "Optional paid voice adapter; disabled by default in favor of $0 OSS Kokoro WebAudio and Chatterbox TTS."
    },
    suno: {
      id: "suno",
      name: "Suno",
      domain: "audio-voice-sfx",
      enabledByDefault: false,
      ossDefaultIds: ["kokoro-webaudio"],
      docUrl: "https://suno.com",
      checkedAt: "2026-12-16",
      summary: "Optional paid music adapter; disabled by default, falling back to $0 Web Audio SFX and voice synthesis via Kokoro WebAudio (no OSS music generator in default catalog)."
    },
    briaFibo2: {
      id: "briaFibo2",
      name: "Bria Fibo 2.0",
      domain: "images-pbr",
      enabledByDefault: false,
      ossDefaultIds: ["comfyui-flux2-klein-4b", "material-maker"],
      revenueCapUsd: 2e6,
      freeCallsPerMonth: 2e3,
      cardRequired: true,
      overageUsdPerCall: 0.04,
      fineTuningIncluded: false,
      attributionRequired: true,
      docUrl: "https://platform.bria.ai/licensing/pricing?model=fibo-2",
      checkedAt: "2026-12-16",
      summary: "Optional paid image adapter (2,000 free calls/month with card, $0.04/call overage, <$2M cap, attribution required); disabled by default in favor of $0 OSS FLUX.2 [klein] 4B and Material Maker."
    }
  },
  excludedModelTokens: [
    "trellis",
    "unirig",
    "omnigen2",
    "hunyuan3d",
    "hunyuan",
    "triposf",
    "triposr",
    "tripo3d",
    "kling",
    "hailuo",
    "vidu",
    "wan2",
    "wan",
    "cogvideo",
    "seedance",
    "cosyvoice",
    "step-audio",
    "deepseek",
    "qwen",
    "kimi",
    "moonshot",
    "zhipu",
    "zhipuai",
    "bigmodel",
    "glm",
    "minimax",
    "minimaxi",
    "ernie",
    "doubao",
    "trae",
    "baidu",
    "alibaba",
    "aliyun",
    "alibabacloud",
    "aliyuncs",
    "tencent",
    "bytedance",
    "volces",
    "baichuan",
    "sensetime",
    "lingyiwanwu",
    "flux-1-dev",
    "flux-dev",
    "piper1-gpl",
    "ming-image",
    "inclusionai",
    "baai"
  ]
};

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

// node_modules/@colorado-startups/character-kit/registry/index.mjs
function cloneJsonValue2(value) {
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => cloneJsonValue2(item));
  }
  const copy = {};
  for (const key of Object.keys(value)) {
    Object.defineProperty(copy, key, {
      value: cloneJsonValue2(value[key]),
      enumerable: true,
      writable: true,
      configurable: true
    });
  }
  return copy;
}
function deepFreeze2(value) {
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      deepFreeze2(item);
    }
    return Object.freeze(value);
  }
  for (const key of Object.keys(value)) {
    deepFreeze2(value[key]);
  }
  return Object.freeze(value);
}
var OSS_CREATIVE_STACK = deepFreeze2(cloneJsonValue2(oss_stack_default));
var OSS_STACK_DOMAINS = OSS_CREATIVE_STACK.domains;
var DEFAULT_OSS_MODEL_IDS = OSS_CREATIVE_STACK.defaultModelIds;
var OPTIONAL_PAID_ADAPTERS = OSS_CREATIVE_STACK.optionalPaidAdapters;
var EXCLUDED_OSS_MODEL_TOKENS = OSS_CREATIVE_STACK.excludedModelTokens;
var EMPTY_OSS_TOOLS = Object.freeze([]);
var REQUIRED_PAID_ADAPTER_IDS = Object.freeze(["meshy3d", "riveEditor", "elevenLabs", "suno", "briaFibo2"]);
function buildOssStackIndex(stack) {
  const domainById = /* @__PURE__ */ new Map();
  const domainToolById = /* @__PURE__ */ new Map();
  const allToolById = /* @__PURE__ */ new Map();
  for (const domain of stack.domains) {
    domainById.set(domain.id, domain);
    for (const tool of domain.tools) {
      domainToolById.set(tool.id, tool);
      allToolById.set(tool.id, tool);
    }
  }
  for (const optionalTool of stack.communityCappedOptional) {
    allToolById.set(optionalTool.id, optionalTool);
  }
  return { domainById, domainToolById, allToolById };
}
var OSS_STACK_INDEX = buildOssStackIndex(OSS_CREATIVE_STACK);

// packages/core/clients.ts
function basenameOf(pathStr) {
  const idx = pathStr.lastIndexOf("/");
  return idx >= 0 ? pathStr.slice(idx + 1) : pathStr;
}
function isBlockedPrcDomain(hostname) {
  return isBlockedPrcHost(hostname);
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
      if (entry.aliases.length === 1 && entry.remoteConfigKind === "mcpServers") {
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
function resolveClientId2(rawClient) {
  return lookupClientId(rawClient) ?? "claude";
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
function buildMcpSnippet(workersUrl, clientId) {
  const resolvedId = resolveClientId2(clientId);
  const safeOrigin = sanitizeWorkersUrl(workersUrl);
  const endpoint = `${safeOrigin.replace(/\/+$/, "")}/mcp`;
  const { client, kind, docOrigin } = DESCRIPTOR_BY_ID.get(resolvedId) ?? REGISTRY_STATE.extraDescriptors.get(resolvedId) ?? REGISTRY_STATE.descriptors[0];
  let config;
  let configText;
  if (kind === "tomlMcpServers") {
    config = { mcp_servers: { webseidon: { url: endpoint, transport: "streamable_http" } } };
    configText = ["[mcp_servers.webseidon]", `url = "${endpoint}"`, 'transport = "streamable_http"'].join("\n");
  } else if (kind === "vibeTomlArray") {
    config = { mcp_servers: [{ name: "webseidon", transport: "streamable-http", url: endpoint }] };
    configText = ["[[mcp_servers]]", 'name = "webseidon"', 'transport = "streamable-http"', `url = "${endpoint}"`].join("\n");
  } else if (kind === "vscodeServers") {
    config = { servers: { webseidon: { type: "http", url: endpoint } } };
  } else if (kind === "opencodeMcp") {
    config = {
      ...docOrigin ? { $schema: `${docOrigin}/config.json` } : {},
      mcp: { webseidon: { type: "remote", url: endpoint, enabled: true } }
    };
  } else if (kind === "zedContextServers") {
    config = { context_servers: { webseidon: { url: endpoint } } };
  } else if (kind === "gooseYaml") {
    config = { extensions: { webseidon: { name: "Webseidon", type: "streamable_http", uri: endpoint, enabled: true, timeout: 300 } } };
    configText = [
      "extensions:",
      "  webseidon:",
      "    name: Webseidon",
      "    type: streamable_http",
      `    uri: ${endpoint}`,
      "    enabled: true",
      "    timeout: 300"
    ].join("\n");
  } else if (kind === "geminiHttpUrl") {
    config = { mcpServers: { webseidon: { httpUrl: endpoint } } };
  } else if (kind === "clineStreamableHttp") {
    config = { mcpServers: { webseidon: { type: "streamableHttp", url: endpoint } } };
  } else if (kind === "windsurfServerUrl") {
    config = { mcpServers: { webseidon: { serverUrl: endpoint } } };
  } else if (client.mcpConfigPath.endsWith("_mcp_servers.json")) {
    config = { mcpServers: { webseidon: { type: "streamable", url: endpoint } } };
  } else if (kind === "portal") {
    config = {
      $schema: "https://developer.microsoft.com/json-schemas/copilot/declarative-agent/v1.4/schema.json",
      version: "v1.4",
      name: "Webseidon",
      description: "Audit website structure, theme, SEO, AEO, and Cloudflare Free Edge over Remote /mcp.",
      instructions: "Connect to the Webseidon Streamable HTTP /mcp action to inspect Voyage nodes, Adventure skills, Boss Audits, preview URLs, and blueprints without modifying user credentials.",
      actions: [{ id: "webseidon", file: "mcp-plugin.json" }]
    };
  } else {
    config = { mcpServers: { webseidon: { type: "http", url: endpoint } } };
  }
  return {
    clientId: client.id,
    configPath: client.mcpConfigPath,
    format: client.format,
    endpoint,
    config,
    configText: configText ?? JSON.stringify(config, null, 2)
  };
}
function buildM365PluginManifest(workersUrl) {
  const endpoint = `${sanitizeWorkersUrl(workersUrl).replace(/\/+$/, "")}/mcp`;
  return {
    $schema: "https://developer.microsoft.com/json-schemas/copilot/plugin/v2.4/schema.json",
    schema_version: "v2.4",
    name_for_human: "Webseidon",
    description_for_human: "Read-only website Voyage, 8 Adventures, Boss Audits, and Cloudflare Workers preview links.",
    namespace: "webseidon",
    functions: [
      { name: "audit_harbor", description: "Evaluate Harbor state and boss readiness." },
      { name: "suggest_next_node", description: "Recommend the next Voyage, Adventure, or Boss step." },
      { name: "get_preview_url", description: "Build a Cloudflare Workers preview URL and audit checklist." }
    ],
    runtimes: [
      {
        type: "RemoteMCPServer",
        auth: { type: "None" },
        spec: { url: endpoint },
        run_for_functions: ["audit_harbor", "suggest_next_node", "get_preview_url"]
      }
    ]
  };
}

// packages/core/adventures.ts
var ADVENTURES = [
  {
    id: "adv-structure",
    order: 1,
    wing: "craft",
    requirement: "F",
    title: "Website Structure",
    summary: "Assign one outcome and one signature move per URL, then generate semantic Astro routes.",
    bossId: "siren-secrets",
    xpReward: 120,
    steps: [
      { id: "struct-roles", label: "Define Home, Product, Pricing, and Docs page roles", outputFile: "docs/page-roles.md" },
      { id: "struct-nav", label: "Lock clean semantic landmarks and zero orphan grid rows", outputFile: "src/layouts/BaseLayout.astro" }
    ]
  },
  {
    id: "adv-theme",
    order: 2,
    wing: "craft",
    requirement: "G",
    title: "Website Theme",
    summary: "Configure Colorado Light (#001970 ink floor), accessible contrast, type scale, and Pause Motion.",
    bossId: "leviathan-lag",
    xpReward: 140,
    steps: [
      { id: "theme-tokens", label: "Lock #001970 ink floor and WCAG AA light surface tokens", outputFile: "src/styles/tokens.css" },
      { id: "theme-motion", label: "Wire Pause motion button with prefers-reduced-motion persistence", outputFile: "src/components/MotionToggle.astro" }
    ]
  },
  {
    id: "adv-brand",
    order: 3,
    wing: "craft",
    requirement: "H",
    title: "Brand Guidelines",
    summary: "Codify voice rules, zero em dashes, AI disclosures, and <25k-tri GLB asset provenance.",
    bossId: "siren-secrets",
    xpReward: 140,
    steps: [
      { id: "brand-design", label: "Write DESIGN.md + art record + zero em-dash voice rules", outputFile: "DESIGN.md" },
      { id: "brand-disclosure", label: "Add transparent AI provenance and XMP metadata checks", outputFile: "docs/art-record.md" }
    ]
  },
  {
    id: "adv-seo",
    order: 4,
    wing: "reach",
    requirement: "I",
    title: "SEO Mastery",
    summary: "Ship canonical meta, OpenGraph, sitemap.xml, Organization JSON-LD, <=15 KB JS, and CLS <= 0.1.",
    bossId: "hydra-bloat",
    xpReward: 180,
    steps: [
      { id: "seo-meta", label: "Generate canonical tags, OpenGraph metadata, and @astrojs/sitemap", outputFile: "astro.config.mjs" },
      { id: "seo-cwv", label: "Verify startup JS <= 15 KB gzip and Lighthouse Performance >= 95", outputFile: "tests/e2e/budget.spec.ts" }
    ]
  },
  {
    id: "adv-aeo",
    order: 5,
    wing: "reach",
    requirement: "J",
    title: "AEO & AI Findability",
    summary: "Serve /llms.txt, /llms-full.txt, read-only /mcp, server.json, FAQPage schema, and 40-60w answers.",
    bossId: "phantom-fog",
    xpReward: 220,
    steps: [
      { id: "aeo-llms", label: "Publish /llms.txt, /llms-full.txt, and open AI crawler robots.txt", outputFile: "src/pages/llms.txt.ts" },
      { id: "aeo-mcp", label: "Expose read-only /mcp + server.json + FAQPage JSON-LD schema", outputFile: "server.json" }
    ]
  },
  {
    id: "adv-security",
    order: 6,
    wing: "fortress",
    requirement: "K",
    title: "Security & Privacy Shield",
    summary: "Enforce strict SHA-256 script CSP, zero secrets in git, same-origin assets, and GPC/DNT privacy.",
    bossId: "siren-secrets",
    xpReward: 160,
    steps: [
      { id: "sec-csp", label: "Generate deterministic SHA-256 CSP hashes and public/_headers", outputFile: "public/_headers" },
      { id: "sec-privacy", label: "Verify zero third-party trackers, stripped EXIF, and GPC support", outputFile: "tests/e2e/origin.spec.ts" }
    ]
  },
  {
    id: "adv-domain",
    order: 7,
    wing: "fortress",
    requirement: "K",
    title: "Custom Domain, DNSSEC & Email",
    summary: "Connect custom domain on Cloudflare, enable DNSSEC, and verify SPF, DKIM, and DMARC records.",
    bossId: "kraken-drift",
    xpReward: 160,
    steps: [
      { id: "dom-dns", label: 'Route custom domain with scoped run_worker_first ["/mcp", "/api/*"]', outputFile: "wrangler.jsonc" },
      { id: "dom-dnssec", label: "Enable DNSSEC and verify SPF/DKIM/DMARC mail posture", outputFile: "docs/dns-checklist.md" }
    ]
  },
  {
    id: "adv-launch",
    order: 8,
    wing: "fortress",
    requirement: "K",
    title: "Launch Loop & Repo Governance",
    summary: "Enable Workers Preview URLs, GitHub Project Board, Visual Wiki, and Weekly Flame cadence.",
    bossId: "phantom-fog",
    xpReward: 180,
    steps: [
      { id: "launch-board", label: "Initialize GitHub Project Board and Mermaid Visual Wiki", outputFile: "docs/wiki/Home.md" },
      { id: "launch-preview", label: "Enable pre-merge Workers Preview URLs and Weekly Flame checks", outputFile: ".github/workflows/deploy.yml" }
    ]
  }
];
function validAdventureStepIds() {
  return new Set(ADVENTURES.flatMap((a) => a.steps.map((s) => s.id)));
}
function evaluateAdventures(completedSteps) {
  const doneSet = new Set(completedSteps);
  let adventureXp = 0;
  let completedAdventures = 0;
  const adventures = ADVENTURES.map((adv) => {
    const steps = adv.steps.map((s) => ({ ...s, done: doneSet.has(s.id) }));
    const completedCount = steps.filter((s) => s.done).length;
    const completed = completedCount === steps.length;
    if (completed) {
      adventureXp += adv.xpReward;
      completedAdventures += 1;
    }
    return {
      ...adv,
      completedCount,
      totalCount: steps.length,
      completed,
      steps
    };
  });
  return { adventures, adventureXp, completedAdventures };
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
var VOYAGE_SOURCES = [
  "mcp-handshake",
  "github-oauth",
  "cloudflare-oauth",
  "live-publish",
  "adventures-verified"
];
var isObj = (v) => Boolean(v) && typeof v === "object" && !Array.isArray(v);
var idSet = (xs) => new Set(xs.map((x) => x.id));
var ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(Z|([+-])(\d{2}):(\d{2}))$/;
function sanitizeNodeEvidence(raw) {
  const out = {};
  if (!isObj(raw)) return out;
  for (const [key, val] of Object.entries(raw)) {
    if (!isObj(val)) continue;
    const { source: src, verifiedAtIso: iso, target } = val;
    const idx = typeof src === "string" ? VOYAGE_SOURCES.indexOf(src) : -1;
    if (idx < 0 || key !== VOYAGE_NODES[idx].id || typeof iso !== "string") continue;
    const m = ISO_DATE_RE.exec(iso);
    if (!m) continue;
    const z = m[1] === "Z";
    const hh = z ? 0 : Number(m[3]);
    const mm = z ? 0 : Number(m[4]);
    if (hh > 23 || mm > 59) continue;
    const ms = Date.parse(iso);
    if (!Number.isFinite(ms) || new Date(ms + (z ? 0 : (m[2] === "-" ? -1 : 1) * (hh * 60 + mm) * 6e4)).toISOString().slice(0, 19) !== iso.slice(0, 19)) continue;
    out[key] = {
      verifiedAtIso: iso,
      source: src,
      ...typeof target === "string" && target.trim() ? { target: target.trim().slice(0, 256) } : {}
    };
  }
  return out;
}
var V1_NODE_MAP = {
  "node-anchor": "node-ai",
  "node-trident": "node-ai",
  "node-forge": "node-github",
  "node-harbor": "node-cloudflare",
  "node-lantern": "node-live"
};
function uniqueValid(list, validSet, legacyMap) {
  if (!Array.isArray(list)) return [];
  const seen = /* @__PURE__ */ new Set();
  for (const rawItem of list) {
    if (typeof rawItem !== "string") continue;
    const item = legacyMap?.[rawItem] ?? rawItem;
    if (validSet.has(item)) seen.add(item);
  }
  return [...seen];
}
var numRules = [["lighthouseScore", 100], ["cls", 10], ["initialJsGzipBytes", 5e6], ["pageViewsMonthly", 1e8]];
function clampTelemetry(raw) {
  if (!isObj(raw)) return {};
  const out = {};
  for (const [k, max] of numRules) {
    const v = raw[k];
    if (typeof v !== "number" && (typeof v !== "string" || !v.trim())) continue;
    const n = Number(v);
    if (Number.isFinite(n) && n >= 0 && n <= max) out[k] = n;
  }
  for (const k of ["hasLlmsTxt", "hasServerJson", "hasCspHeaders", "scopedWorker"]) {
    if (typeof raw[k] === "boolean") out[k] = raw[k];
  }
  if (typeof raw.measuredAtIso === "string" && raw.measuredAtIso) out.measuredAtIso = raw.measuredAtIso.slice(0, 64);
  return out;
}
function normalizeState(raw = {}) {
  const src = isObj(raw) ? raw : {};
  const siteClass = SITE_CLASSES.some((c) => c.id === src.siteClass) ? src.siteClass : DEFAULT_HARBOR_STATE.siteClass;
  const client = resolveClientId2(src.client);
  const nodeIds = idSet(VOYAGE_NODES);
  const bossIds = idSet(BOSS_AUDITS);
  const advStepIds = validAdventureStepIds();
  const nodes = uniqueValid(src.completedNodes, nodeIds, V1_NODE_MAP);
  const nodeEvidence = sanitizeNodeEvidence(src.nodeEvidence);
  const bosses = uniqueValid(src.clearedBosses, bossIds);
  const adventureSteps = uniqueValid(src.completedAdventureSteps, advStepIds);
  const rawSiteName = typeof src.siteName === "string" && src.siteName.trim() ? src.siteName : DEFAULT_HARBOR_STATE.siteName;
  const cleanName = sanitizeSiteSlug(rawSiteName, DEFAULT_HARBOR_STATE.siteName);
  const githubMode = src.githubMode === "organization" || src.githubMode === "enterprise" ? src.githubMode : "personal";
  const cloudflareMode = src.cloudflareMode === "business" ? "business" : "personal";
  const githubOwner = typeof src.githubOwner === "string" ? src.githubOwner.trim().replace(/[^a-zA-Z0-9-]/g, "").slice(0, 39) : "";
  return {
    schemaVersion: 2,
    siteClass,
    siteName: cleanName,
    workersUrl: sanitizeWorkersUrl(src.workersUrl, cleanName),
    githubMode,
    githubOwner,
    cloudflareMode,
    client,
    expressMode: Boolean(src.expressMode),
    completedNodes: nodes,
    nodeEvidence,
    clearedBosses: bosses,
    completedAdventureSteps: adventureSteps,
    telemetry: clampTelemetry(src.telemetry),
    weeklyStreak: Math.max(0, Math.min(520, Number(src.weeklyStreak ?? 1) || 0)),
    graceWeeksUsed: src.graceWeeksUsed ? 1 : 0,
    lastShippedIso: typeof src.lastShippedIso === "string" && src.lastShippedIso ? src.lastShippedIso : null
  };
}
function computeTier(xp) {
  let current = HARBOR_TIERS[0];
  for (const t of HARBOR_TIERS) {
    if (xp >= t.minXp) current = t;
  }
  const idx = HARBOR_TIERS.findIndex((t) => t.id === current.id);
  const nextTier = HARBOR_TIERS[idx + 1] ?? null;
  return { current, nextTier, xpToNext: nextTier ? Math.max(0, nextTier.minXp - xp) : 0 };
}
var bossId = (i) => BOSS_AUDITS[i].id;
function advisoryFromTelemetry(t) {
  const out = /* @__PURE__ */ new Set();
  if (t.hasCspHeaders) out.add(bossId(0));
  if (t.initialJsGzipBytes !== void 0 && t.initialJsGzipBytes <= 15360) out.add(bossId(1));
  if (t.scopedWorker) out.add(bossId(2));
  if (t.lighthouseScore !== void 0 && t.lighthouseScore >= 95 && (t.cls === void 0 || t.cls <= 0.1)) out.add(bossId(3));
  if (t.hasLlmsTxt && t.hasServerJson) out.add(bossId(4));
  return out;
}
function evaluateHarbor(raw = {}, verified) {
  const state = normalizeState(raw);
  const nodeIds = idSet(VOYAGE_NODES);
  const verifiedNodeSet = /* @__PURE__ */ new Set([
    ...Object.keys(state.nodeEvidence),
    ...uniqueValid(verified?.verifiedNodeIds, nodeIds, V1_NODE_MAP)
  ]);
  const verifiedNodes = VOYAGE_NODES.map((n) => n.id).filter((id) => verifiedNodeSet.has(id));
  const claimedNodes = state.completedNodes.filter((id) => !verifiedNodeSet.has(id));
  const bossIds = idSet(BOSS_AUDITS);
  const manualSet = new Set(state.clearedBosses);
  const advisorySet = advisoryFromTelemetry(state.telemetry);
  const verifiedSet = new Set(uniqueValid(verified?.verifiedBossIds, bossIds));
  const verifiedVoyagePct = Math.round(verifiedNodes.length / VOYAGE_NODES.length * 100);
  const voyagePct = verifiedVoyagePct;
  const bossXp = BOSS_AUDITS.reduce((sum, b) => sum + (verifiedSet.has(b.id) ? b.xp : 0), 0);
  const maxXp = BOSS_AUDITS.reduce((sum, b) => sum + b.xp, 0);
  const advEval = evaluateAdventures(state.completedAdventureSteps);
  const xp = bossXp;
  const totalScoreXp = bossXp + advEval.adventureXp;
  const hullShields = verifiedSet.size;
  const tierInfo = computeTier(xp);
  const nextNode = VOYAGE_NODES.find((n) => !verifiedNodeSet.has(n.id)) ?? null;
  const nextBoss = BOSS_AUDITS.find((b) => !verifiedSet.has(b.id)) ?? null;
  const mcp = buildMcpSnippet(state.workersUrl, state.client);
  const bosses = BOSS_AUDITS.map((b) => {
    const isVerified = verifiedSet.has(b.id);
    const claimed = manualSet.has(b.id);
    const advisoryMatch = advisorySet.has(b.id);
    const verificationStatus = isVerified ? "verified" : claimed || advisoryMatch ? "unverified" : "guarding";
    return {
      ...b,
      cleared: isVerified,
      verified: isVerified,
      claimed,
      advisoryMatch,
      verificationStatus,
      hpRemaining: isVerified ? 0 : b.hpMax,
      telemetryAutoCleared: false
    };
  });
  const deck = HARBOR_DECK.map((c) => {
    const unlocked = verifiedSet.has(c.bossId);
    return { ...c, unlocked, rank: unlocked ? xp >= 1400 ? 3 : xp >= 800 ? 2 : 1 : 0 };
  });
  const clk = (id, label, filled) => ({ id, label, filled, segments: 4 });
  const hasB = (i) => verifiedSet.has(bossId(i));
  const clocks = [
    clk("clock-cadence", "Cadence", Math.min(4, state.weeklyStreak)),
    clk("clock-js", "JS<=15KB", hasB(1) ? 4 : 1),
    clk("clock-secrets", "Secrets/PQ", hasB(0) ? 4 : 1),
    clk("clock-edge", "$0 Edge", hasB(2) ? 4 : 1),
    clk("clock-aeo", "AEO/LH95+", hasB(3) && hasB(4) ? 4 : hasB(3) || hasB(4) ? 2 : 1)
  ];
  return {
    state,
    voyagePct,
    verifiedVoyagePct,
    verifiedNodes,
    claimedNodes,
    legacyClaimedNodes: claimedNodes,
    xp,
    maxXp,
    adventureXp: advEval.adventureXp,
    totalScoreXp,
    completedAdventures: advEval.completedAdventures,
    totalAdventures: advEval.adventures.length,
    adventures: advEval.adventures,
    bosses,
    hullShields,
    verifiedShields: verifiedSet.size,
    claimedShields: manualSet.size,
    advisoryTelemetryMatches: [...advisorySet],
    maxShields: BOSS_AUDITS.length,
    ...verified?.pqEdgeAudit !== void 0 ? { pqEdgeAudit: verified.pqEdgeAudit } : {},
    ...verified?.evidenceAudit !== void 0 ? { evidenceAudit: verified.evidenceAudit } : {},
    tier: tierInfo.current,
    nextTier: tierInfo.nextTier,
    xpToNext: tierInfo.xpToNext,
    nextNode,
    nextBoss,
    deck,
    clocks,
    flame: {
      weeklyStreak: state.weeklyStreak,
      graceRemaining: state.graceWeeksUsed ? 0 : 1,
      status: state.weeklyStreak > 0 ? "lit" : "ember"
    },
    mcp,
    repoLinks: {
      webseidon: "https://github.com/Colorado-Startups/webseidon",
      brand: "https://github.com/Colorado-Startups/brand",
      storeApp: "https://coloradostartups.org/webseidon-app/"
    }
  };
}
function exportHarborSnapshot(raw = {}) {
  const ev = evaluateHarbor(raw);
  return {
    schemaVersion: 2,
    character: "Webseidon",
    generatedAt: ev.state.lastShippedIso || "snapshot-local",
    siteClass: ev.state.siteClass,
    siteName: ev.state.siteName,
    workersUrl: ev.state.workersUrl,
    githubMode: ev.state.githubMode,
    githubOwner: ev.state.githubOwner,
    cloudflareMode: ev.state.cloudflareMode,
    expressMode: ev.state.expressMode,
    voyagePct: ev.voyagePct,
    completedNodes: ev.verifiedNodes,
    clearedBosses: ev.state.clearedBosses,
    completedAdventureSteps: ev.state.completedAdventureSteps,
    telemetry: ev.state.telemetry,
    hullShields: ev.hullShields,
    tier: ev.tier.id,
    xp: ev.xp,
    adventureXp: ev.adventureXp,
    weeklyStreak: ev.state.weeklyStreak,
    graceWeeksUsed: ev.state.graceWeeksUsed
  };
}
function parseHarborSnapshot(jsonText) {
  const parsed = JSON.parse(String(jsonText));
  if (!isObj(parsed) || Number(parsed.schemaVersion) !== 1 && Number(parsed.schemaVersion) !== 2) {
    throw new Error("Invalid .webseidon/harbor.json snapshot schemaVersion");
  }
  return evaluateHarbor(parsed);
}

// node_modules/@colorado-startups/character-kit/packages/app/ipc.mjs
var COMMAND_NAMES = Object.freeze([
  "secret_has",
  "secret_set",
  "secret_delete",
  "secret_clear_all",
  "secret_get",
  "approve_ready",
  "approve_answer",
  "cf_connect",
  "cf_disconnect",
  "cf_accounts",
  "cf_deploy",
  "cf_deploy_room",
  "cf_set_secrets",
  "cf_remove",
  "gh_device_start",
  "gh_device_poll",
  "gh_disconnect",
  "gh_orgs",
  "gh_create_repo",
  "hf_connect",
  "hf_disconnect",
  "hf_whoami",
  "hf_check_gated_models",
  "hf_create_space",
  "hf_upload_space",
  "oauth_loopback_start",
  "oauth_loopback_wait",
  "http_request",
  "fetch_public_https",
  "save_download",
  "state_load",
  "state_save",
  "iap_catalog",
  "iap_entitlements",
  "iap_purchase",
  "iap_restore",
  "character_desk_chat",
  "pq_auth_start_login",
  "pq_auth_session_status",
  "pq_auth_logout",
  "pq_auth_fetch_authenticated",
  "pq_passkey_available",
  "pq_passkey_register",
  "pq_passkey_authenticate"
]);

// node_modules/@colorado-startups/character-kit/packages/app/tiers.mjs
var SETUP_TIER_IDS = Object.freeze([
  "tier0_local",
  "tier1_cloudflare",
  "tier2_zerogpu"
]);
var TIER0_WIZARD_STEPS = Object.freeze([
  "connect-ai",
  "local-mcp",
  "pairing",
  "play"
]);
var SETUP_TIER_CATALOG = Object.freeze([
  Object.freeze({
    id: "tier0_local",
    order: 0,
    accountsRequired: 0,
    label: "Tier 0: Local-First (0 Cloud Accounts)",
    shortLabel: "Local (0 accounts)",
    summary: "Run Hero Agents immediately with local SQLite and strict 127.0.0.1 loopback or stdio MCP.",
    transports: Object.freeze(["stdio", "loopback"]),
    bindHost: "127.0.0.1",
    storage: "Local SQLite (node:sqlite, mode 0600)",
    creativeOnly: false,
    optional: false
  }),
  Object.freeze({
    id: "tier1_cloudflare",
    order: 1,
    accountsRequired: 1,
    label: "Tier 1: Cloudflare Remote /mcp (1 Login)",
    shortLabel: "Cloudflare (1 login)",
    summary: "Upgrade in one click to a remote Worker /mcp endpoint for mobile, web, and team access using the same SQLite schema.",
    transports: Object.freeze(["streamable-http"]),
    bindHost: null,
    storage: "Cloudflare Durable Object SQLite (same schema)",
    creativeOnly: false,
    optional: false
  }),
  Object.freeze({
    id: "tier2_zerogpu",
    order: 2,
    accountsRequired: 1,
    label: "Tier 2: HF ZeroGPU (Creative Only)",
    shortLabel: "HF ZeroGPU (Creative only)",
    summary: "Optional GPU runtime strictly for Creative Studio Terrace agents.",
    transports: Object.freeze(["streamable-http"]),
    bindHost: null,
    storage: "Ephemeral GPU inference (Creative Studio Terrace only)",
    creativeOnly: true,
    optional: true
  })
]);

// node_modules/@colorado-startups/character-kit/packages/app/wizard.mjs
var DEPLOYMENT_TIERS = Object.freeze([
  "tier0_local",
  "tier1_cloudflare"
]);
var WIZARD_STEPS = Object.freeze([
  "connect-ai",
  "github",
  "cloudflare",
  "pairing",
  "play"
]);
var CORE_WIZARD_STEPS = Object.freeze([
  "connect-ai",
  "cloudflare",
  "pairing",
  "play"
]);
var DEFAULT_APP_CONFIG = Object.freeze({
  requiresGithub: false
});

// node_modules/@colorado-startups/character-kit/packages/app/persist.mjs
var PROTOTYPE_FORBIDDEN_KEYS = Object.freeze(["__proto__", "constructor", "prototype"]);
var SENSITIVE_FIELD_KEYS = Object.freeze([
  "token",
  "access_token",
  "accessToken",
  "refresh_token",
  "refreshToken",
  "client_secret",
  "clientSecret",
  "cf_api_token",
  "cfApiToken",
  "api_token",
  "apiToken",
  "secret_key",
  "secretKey",
  "device_code",
  "deviceCode"
]);
var FORBIDDEN_KEY_SET = /* @__PURE__ */ new Set([...PROTOTYPE_FORBIDDEN_KEYS, ...SENSITIVE_FIELD_KEYS]);
var SENSITIVE_KEY_SET = new Set(SENSITIVE_FIELD_KEYS);

// node_modules/@colorado-startups/character-kit/packages/app/roster.mjs
var ROSTER_STATUSES = Object.freeze([
  "sample",
  "idle",
  "drafting",
  "needs_approval",
  "live"
]);
var STATUS_SET = new Set(ROSTER_STATUSES);

// packages/core/onboarding.ts
var ONBOARDING_BOUNDARIES = Object.freeze({
  noPasswords: "Webseidon never asks for, reads, or stores GitHub or Cloudflare passwords.",
  providerOwnedIdentity: "Account creation, email verification, 2FA/passkeys, recovery codes, and provider terms stay directly on github.com and dash.cloudflare.com.",
  noAutomaticBilling: "Webseidon never adds payment cards, enables paid plans, buys directory listings, or charges for AI subscriptions automatically.",
  noCloudSyncPromise: "Harbor state stays local or in your exported .webseidon/harbor.json file; no optional cloud sync is promised or enabled.",
  openAiDirectoryRefusal: "Identity/Persona-based OpenAI directory submission is declined by owner policy; direct Streamable HTTP /mcp pairing remains required.",
  noRuntimeNode: "Desktop onboarding uses native OS browser and keychain plumbing via Character Kit without requiring runtime Node.js."
});
var PROVIDER_ONBOARDING = Object.freeze({
  github: Object.freeze({
    id: "github",
    label: "GitHub",
    signupUrl: "https://github.com/signup",
    authorizeUrl: "https://github.com/login/device",
    allowedHosts: Object.freeze(["github.com"]),
    authMethod: "GitHub App Device Flow (fine-grained, zero client secret)",
    primaryActionLabel: "Start GitHub Device Flow",
    billingSummary: "GitHub Free supports public and private repositories at $0. Optional paid GitHub plans stay in GitHub billing; Webseidon never bills or subscribes automatically.",
    newAccountSteps: Object.freeze([
      "Open github.com/signup in your browser and create your GitHub account directly.",
      "Complete email verification, 2FA or passkey setup, recovery codes, and GitHub terms on GitHub.",
      "Return here and start GitHub Device Flow to authorize only the repositories you choose."
    ]),
    existingAccountSteps: Object.freeze([
      "Start GitHub Device Flow in Webseidon to generate a one-time public device code.",
      "Open github.com/login/device in your browser and review the fine-grained permissions on GitHub.",
      "Approve or deny on GitHub, or click Cancel here anytime before completing authorization."
    ]),
    consentGuarantees: Object.freeze([
      "No passwords collected or stored.",
      "No identity, 2FA, recovery, or terms bypass.",
      "No automatic billing or paid plan activation.",
      "Authorized tokens remain in native code and OS keychain only."
    ])
  }),
  cloudflare: Object.freeze({
    id: "cloudflare",
    label: "Cloudflare",
    signupUrl: "https://dash.cloudflare.com/sign-up",
    authorizeUrl: "https://dash.cloudflare.com/oauth2/auth",
    allowedHosts: Object.freeze(["dash.cloudflare.com"]),
    authMethod: "Cloudflare OAuth 2.0 PKCE S256 (loopback 127.0.0.1, zero client secret)",
    primaryActionLabel: "Connect Cloudflare ($0 PKCE)",
    billingSummary: "Cloudflare Workers Free ($0, no credit card required for static assets and scoped /mcp) is managed in Cloudflare. Paid Workers plans, domains, or add-ons are never enabled or billed automatically.",
    newAccountSteps: Object.freeze([
      "Open dash.cloudflare.com/sign-up in your browser and create your Cloudflare account directly.",
      "Complete email verification, 2FA or recovery setup, and Cloudflare terms on Cloudflare.",
      "Return here and connect via OAuth 2.0 PKCE S256 to review access on Cloudflare."
    ]),
    existingAccountSteps: Object.freeze([
      "Click Connect Cloudflare in Webseidon to launch the provider-owned PKCE sign-in page.",
      "Sign in directly on dash.cloudflare.com and review the account-settings.read and workers-scripts.admin permissions.",
      "Approve or deny on Cloudflare, or click Cancel here before the sign-in finishes."
    ]),
    consentGuarantees: Object.freeze([
      "No passwords collected or stored.",
      "No identity, 2FA, recovery, or terms bypass.",
      "No automatic paid bindings, domains, or billing.",
      "Authorized tokens remain in native code and OS keychain only."
    ])
  })
});
var UNTESTED_EXPORT_LABEL = "Untested config export: run a live /mcp tool call inside this client to verify pairing.";
var CLIENT_DISCLOSURES = Object.freeze(
  DESKTOP_CLIENTS.map((client) => {
    const isOssOrLocal = client.oss === true || client.category === "generic" || client.format === "json" && client.category === "desktop" && client.mcpConfigPath.startsWith("mcp-configs/") && client.mcpConfigPath.endsWith("/mcp.json");
    const requirement = isOssOrLocal ? "own-model-or-local" : "separate-paid-or-account";
    const label = isOssOrLocal ? client.category === "generic" ? "Requires a compatible Streamable HTTP MCP client and your own model provider or local model." : "Open-source or local client; connect your own separate model provider account or local model." : `Requires your own separate ${client.label} account or subscription (not included with Webseidon).`;
    const isOpenAiToml = client.category === "cloud" && client.format === "toml";
    return Object.freeze({
      clientId: client.id,
      label: client.label,
      verificationStatus: "untested-export",
      verificationLabel: UNTESTED_EXPORT_LABEL,
      subscriptionRequirement: requirement,
      subscriptionLabel: label,
      directMcpRequired: true,
      ...isOpenAiToml ? { directoryPolicyNote: ONBOARDING_BOUNDARIES.openAiDirectoryRefusal } : {}
    });
  })
);
var DISCLOSURE_BY_ID = new Map(CLIENT_DISCLOSURES.map((d) => [d.clientId, d]));

// packages/core/zip.ts
var CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 3988292384 ^ c >>> 1 : c >>> 1;
    t[i] = c >>> 0;
  }
  return t;
})();
function crc32(bytes) {
  let c = 4294967295;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 255] ^ c >>> 8;
  return (c ^ 4294967295) >>> 0;
}
function createStoredZip(files) {
  const enc = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  for (const [rawName, rawContent] of Object.entries(files)) {
    const nameBytes = enc.encode(rawName);
    const data = rawContent instanceof Uint8Array ? rawContent : enc.encode(String(rawContent));
    const crc = crc32(data);
    const lh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lh.buffer);
    lv.setUint32(0, 67324752, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(8, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lh.set(nameBytes, 30);
    const ch = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(ch.buffer);
    cv.setUint32(0, 33639248, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    ch.set(nameBytes, 46);
    localParts.push(lh, data);
    centralParts.push(ch);
    offset += lh.length + data.length;
  }
  const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 101010256, true);
  ev.setUint16(8, centralParts.length, true);
  ev.setUint16(10, centralParts.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  const total = offset + centralSize + 22;
  const out = new Uint8Array(total);
  let pos = 0;
  for (const p of [...localParts, ...centralParts, eocd]) {
    out.set(p, pos);
    pos += p.length;
  }
  return out;
}
function mcpMergeGuide(endpoint) {
  const rows = DESKTOP_CLIENTS.map((c) => `- **${c.label}** (\`${c.id}\`, \`${c.format}\`): \`${c.mcpConfigPath}\` (untested export)`);
  return [
    `# Untested MCP Config Exports (${DESKTOP_CLIENTS.length} Surfaces)`,
    "",
    `Remote endpoint: ${endpoint}`,
    "",
    "Generated config files are untested exports; run an actual `/mcp` tool call in your client to verify pairing.",
    "",
    "## Provider Subscriptions & Policy",
    "",
    "- Cloud and commercial AI clients require your own separate account or subscription with that provider; Webseidon never bills or subscribes automatically.",
    "- Direct Streamable HTTP `/mcp` pairing remains required; identity/Persona-based OpenAI directory submission is declined by owner policy.",
    "- GitHub and Cloudflare account creation, 2FA/recovery, terms, and any billing stay provider-owned (`https://github.com/signup` and `https://dash.cloudflare.com/sign-up`).",
    "- Requests go only to your connected AI app and Worker; blocked domains use isBlockedPrcDomain().",
    "",
    "Workspace configs at the ZIP root load directly in project folders; files under `mcp-configs/` merge cleanly into global client configs:",
    "",
    ...rows,
    ""
  ].join("\n");
}
function defaultSkillMd(siteName, endpoint) {
  return `---
name: webseidon-site
description: Guide AI assistants when building, auditing, and shipping ${siteName} on Cloudflare Free Workers with Remote /mcp.
---

# Webseidon Site Assistant (${siteName})

- Remote Streamable HTTP \`/mcp\`: \`${endpoint}\`
- Design Floor: Light-only ground (\`#FFFFFF\`, \`#EBF5FE\`), State Blue ink \`#001970\`, zero dark gradients
- Edge Rule: Keep \`assets.run_worker_first\` strictly scoped to \`["/mcp", "/api/*"]\`
- Adventures: Structure, Theme, Brand, SEO, AEO (\`/llms.txt\` + JSON-LD), Security CSP, Domain/DNSSEC, Launch Loop
`;
}
function buildSetupBundle({
  siteName,
  workersUrl,
  harborSnapshot
}) {
  const safe = normalizeState({ siteName, workersUrl });
  const endpoint = `${safe.workersUrl.replace(/\/+$/, "")}/mcp`;
  const snapshotPayload = harborSnapshot ?? exportHarborSnapshot(safe);
  const entries = {};
  for (const client of DESKTOP_CLIENTS) {
    const snippet = buildMcpSnippet(safe.workersUrl, client.id);
    entries[client.mcpConfigPath] = `${snippet.configText}
`;
    if (client.id === "m365") {
      entries["mcp-configs/m365/mcp-plugin.json"] = `${JSON.stringify(buildM365PluginManifest(safe.workersUrl), null, 2)}
`;
    }
  }
  entries["mcp-configs/README.md"] = mcpMergeGuide(endpoint);
  entries[".agents/skills/webseidon-site/SKILL.md"] = defaultSkillMd(safe.siteName, endpoint);
  entries[".github/copilot-instructions.md"] = `# Webseidon Site (${safe.siteName})

- Remote /mcp: ${endpoint}
- Light-only floor: #001970
- Scoped run_worker_first: ["/mcp", "/api/*"]
`;
  entries[".webseidon/harbor.json"] = `${JSON.stringify(snapshotPayload, null, 2)}
`;
  return createStoredZip(entries);
}

// packages/cli/artifact.ts
import { createHash } from "node:crypto";
import { existsSync, lstatSync, readdirSync, readFileSync } from "node:fs";
import { dirname, extname, join, posix, relative, resolve, sep } from "node:path";
var ARTIFACT_SCHEMA_VERSION = 1;
var REQUIRED_RUN_WORKER_FIRST = Object.freeze(["/mcp", "/api/*"]);
var FORBIDDEN_PAID_BINDINGS = Object.freeze([
  "r2_buckets",
  "d1_databases",
  "kv_namespaces",
  "durable_objects",
  "queues",
  "vectorize",
  "hyperdrive",
  "ai",
  "analytics_engine_datasets"
]);
var MAX_WORKER_MODULES = 64;
var MAX_WORKER_MODULE_BYTES = 5 * 1024 * 1024;
var MAX_WORKER_TOTAL_BYTES = 10 * 1024 * 1024;
var MAX_ASSETS = 256;
var MAX_ASSET_BYTES = 25 * 1024 * 1024;
var MAX_ASSET_TOTAL_BYTES = 50 * 1024 * 1024;
var SHA256_LOWER_RE = /^[0-9a-f]{64}$/;
var COMMIT_SHA_LOWER_RE = /^[0-9a-f]{40}$/;
var COMPAT_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
var MIME_BY_EXT = {
  ".html": "text/html; charset=utf-8",
  ".htm": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".wasm": "application/wasm",
  ".glb": "model/gltf-binary",
  ".gltf": "model/gltf+json",
  ".webmanifest": "application/manifest+json"
};
function sha256Hex(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}
function compareCodeUnits(a, b) {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}
function canonicalizeValue(value) {
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map(canonicalizeValue);
  const rec = value;
  const out = {};
  for (const key of Object.keys(rec).sort(compareCodeUnits)) {
    out[key] = canonicalizeValue(rec[key]);
  }
  return out;
}
function canonicalJson(value) {
  return JSON.stringify(canonicalizeValue(value));
}
function canonicalSha256(value) {
  return sha256Hex(canonicalJson(value));
}
function computeArtifactDigest(artifact) {
  return canonicalSha256({
    schemaVersion: artifact.schemaVersion,
    source: artifact.source,
    config: artifact.config,
    mainModule: artifact.mainModule,
    workerModules: artifact.workerModules.map((m) => ({
      path: m.path,
      contentType: m.contentType,
      size: m.size,
      sha256: m.sha256.toLowerCase()
    })),
    assets: artifact.assets.map((a) => ({
      path: a.path,
      contentType: a.contentType,
      size: a.size,
      sha256: a.sha256.toLowerCase()
    })),
    headersSha256: artifact.headersSha256 ? artifact.headersSha256.toLowerCase() : null
  });
}
function validateOwner(owner) {
  const clean = owner.trim();
  if (!clean || clean.length > 39 || clean.startsWith("-") || clean.endsWith("-") || clean.includes("--") || !/^[A-Za-z0-9-]+$/.test(clean)) {
    throw new Error(`Invalid GitHub owner: ${owner}`);
  }
  return clean;
}
function validateRepo(repo) {
  const clean = repo.trim();
  if (!clean || clean.length > 63 || clean.startsWith("-") || clean.endsWith("-") || !/^[a-z0-9-]+$/.test(clean)) {
    throw new Error(`Invalid GitHub repo name (expected 1 to 63 lowercase letters, digits, or hyphens): ${repo}`);
  }
  return clean;
}
function validateBranch(branch) {
  if (!branch || branch.length > 128 || branch.startsWith("/") || branch.endsWith("/") || branch.startsWith("-") || branch.endsWith(".") || branch.includes("..") || branch.includes("//") || branch.includes("@{") || branch.split("/").some((seg) => !seg || seg.startsWith(".") || seg.endsWith(".lock")) || /[\s\x00-\x1f\x7f~^:?*[\\]/.test(branch)) {
    throw new Error(`Invalid Git branch name: ${branch}`);
  }
  return branch;
}
function validateCommitSha(sha) {
  if (!COMMIT_SHA_LOWER_RE.test(sha)) {
    throw new Error(`Invalid commit SHA (expected 40 lowercase hex characters): ${sha}`);
  }
  return sha;
}
function assertNotSymlinkFile(filePath, label) {
  const st = lstatSync(filePath);
  if (st.isSymbolicLink()) {
    throw new Error(`Refusing symlink for ${label}: ${filePath}`);
  }
  if (!st.isFile()) {
    throw new Error(`Expected regular file for ${label}: ${filePath}`);
  }
}
function assertNotSymlinkDir(dirPath, label) {
  const st = lstatSync(dirPath);
  if (st.isSymbolicLink()) {
    throw new Error(`Refusing symlink directory for ${label}: ${dirPath}`);
  }
  if (!st.isDirectory()) {
    throw new Error(`Expected directory for ${label}: ${dirPath}`);
  }
}
function parseJsonc(raw) {
  let out = "";
  let i = 0;
  let inString = false;
  while (i < raw.length) {
    const ch = raw[i];
    const next = raw[i + 1];
    if (inString) {
      out += ch;
      if (ch === "\\" && i + 1 < raw.length) {
        out += raw[i + 1];
        i += 2;
        continue;
      }
      if (ch === '"') inString = false;
      i += 1;
      continue;
    }
    if (ch === '"') {
      inString = true;
      out += ch;
      i += 1;
      continue;
    }
    if (ch === "/" && next === "/") {
      i += 2;
      while (i < raw.length && raw[i] !== "\n") i += 1;
      continue;
    }
    if (ch === "/" && next === "*") {
      i += 2;
      let closed = false;
      while (i + 1 < raw.length) {
        if (raw[i] === "*" && raw[i + 1] === "/") {
          i += 2;
          closed = true;
          break;
        }
        if (raw[i] === "\n") out += "\n";
        i += 1;
      }
      if (!closed) throw new Error("Unterminated block comment in wrangler.jsonc");
      continue;
    }
    out += ch;
    i += 1;
  }
  let cleaned = "";
  inString = false;
  i = 0;
  while (i < out.length) {
    const ch = out[i];
    if (inString) {
      cleaned += ch;
      if (ch === "\\" && i + 1 < out.length) {
        cleaned += out[i + 1];
        i += 2;
        continue;
      }
      if (ch === '"') inString = false;
      i += 1;
      continue;
    }
    if (ch === '"') {
      inString = true;
      cleaned += ch;
      i += 1;
      continue;
    }
    if (ch === ",") {
      let j = i + 1;
      while (j < out.length && /\s/.test(out[j])) j += 1;
      if (out[j] === "}" || out[j] === "]") {
        i += 1;
        continue;
      }
    }
    cleaned += ch;
    i += 1;
  }
  return JSON.parse(cleaned);
}
function assetMimeType(assetPath) {
  const base = posix.basename(assetPath);
  if (base === "_headers" || base === "_redirects") return "text/plain; charset=utf-8";
  const ext = extname(base).toLowerCase();
  return MIME_BY_EXT[ext] ?? "application/octet-stream";
}
function workerModuleMimeType(modulePath) {
  const ext = extname(modulePath).toLowerCase();
  if (ext === ".json") return "application/json";
  if (ext === ".mjs" || ext === ".js") return "application/javascript+module";
  throw new Error(`Unsupported Worker module extension: ${modulePath}`);
}
function validateSafeModuleName(name) {
  if (!name || name.length > 128 || name.startsWith("/") || name.startsWith(".") || name.includes("\\") || name.includes("..") || /[\x00-\x1f\x7f"]/.test(name) || name.split("/").some((seg) => !seg || seg === "." || seg === ".." || seg.toLowerCase() === ".git")) {
    throw new Error(`Unsafe Worker module path: ${name}`);
  }
}
function validateSafeAssetPath(assetPath) {
  if (!assetPath.startsWith("/") || assetPath.length > 512 || assetPath.includes("\\") || assetPath.includes("//") || /[\x00-\x1f\x7f"]/.test(assetPath) || assetPath.slice(1).split("/").some((seg) => !seg || seg === "." || seg === ".." || seg.toLowerCase() === ".git")) {
    throw new Error(`Unsafe static asset path: ${assetPath}`);
  }
}
function collectAssets(distDir) {
  assertNotSymlinkDir(distDir, "dist directory");
  const entries = [];
  const seen = /* @__PURE__ */ new Set();
  let totalBytes = 0;
  const walk = (dir) => {
    const dirEntries = readdirSync(dir, { withFileTypes: true }).sort(
      (a, b) => compareCodeUnits(a.name, b.name)
    );
    for (const entry of dirEntries) {
      const full = join(dir, entry.name);
      const st = lstatSync(full);
      if (st.isSymbolicLink()) {
        throw new Error(`Refusing symlink inside dist/: ${full}`);
      }
      if (st.isDirectory()) {
        walk(full);
        continue;
      }
      if (!st.isFile()) {
        throw new Error(`Unsupported entry inside dist/: ${full}`);
      }
      const rel = relative(distDir, full).split(sep).join("/");
      const assetPath = `/${rel}`;
      validateSafeAssetPath(assetPath);
      if (seen.has(assetPath)) {
        throw new Error(`Duplicate static asset path: ${assetPath}`);
      }
      seen.add(assetPath);
      const raw = readFileSync(full);
      if (raw.byteLength > MAX_ASSET_BYTES) {
        throw new Error(`Static asset exceeds ${MAX_ASSET_BYTES} bytes: ${assetPath}`);
      }
      totalBytes += raw.byteLength;
      if (totalBytes > MAX_ASSET_TOTAL_BYTES) {
        throw new Error(`Total static assets exceed ${MAX_ASSET_TOTAL_BYTES} bytes`);
      }
      if (entries.length >= MAX_ASSETS) {
        throw new Error(`Static assets exceed maximum count of ${MAX_ASSETS}`);
      }
      entries.push({
        path: assetPath,
        contentType: assetMimeType(assetPath),
        size: raw.byteLength,
        sha256: sha256Hex(raw),
        base64: raw.toString("base64")
      });
    }
  };
  walk(distDir);
  entries.sort((a, b) => compareCodeUnits(a.path, b.path));
  if (!entries.some((e) => e.path === "/index.html")) {
    throw new Error("Built dist/ is missing required /index.html");
  }
  return entries;
}
var IMPORT_SPECIFIER_RE = /(?:^|[\s;])(?:import|export)\s+(?:[^;'"`]*?\s+from\s+)?(['"])(\.{1,2}\/[^'"\r\n]+)\1/g;
function extractRelativeSpecifiers(source) {
  const specs = [];
  let re = new RegExp(IMPORT_SPECIFIER_RE.source, "g");
  let uncommented = "";
  let i = 0;
  let quote = null;
  while (i < source.length) {
    const ch = source[i];
    const next = source[i + 1];
    if (quote) {
      uncommented += ch;
      if (ch === "\\" && i + 1 < source.length) {
        uncommented += source[i + 1];
        i += 2;
        continue;
      }
      if (ch === quote) quote = null;
      i += 1;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === "`") {
      quote = ch;
      uncommented += ch;
      i += 1;
      continue;
    }
    if (ch === "/" && next === "/") {
      i += 2;
      while (i < source.length && source[i] !== "\n") i += 1;
      continue;
    }
    if (ch === "/" && next === "*") {
      i += 2;
      while (i + 1 < source.length && !(source[i] === "*" && source[i + 1] === "/")) {
        if (source[i] === "\n") uncommented += "\n";
        i += 1;
      }
      i += 2;
      continue;
    }
    uncommented += ch;
    i += 1;
  }
  let match;
  while ((match = re.exec(uncommented)) !== null) {
    const spec = match[2];
    if (!specs.includes(spec)) specs.push(spec);
  }
  return specs;
}
function collectWorkerModules(rootDir, srcDir, mainEntryAbs) {
  assertNotSymlinkDir(srcDir, "src directory");
  assertNotSymlinkFile(mainEntryAbs, "Worker main module");
  const mainRel = relative(srcDir, mainEntryAbs).split(sep).join("/");
  validateSafeModuleName(mainRel);
  const harborJsonAbs = join(rootDir, ".webseidon", "harbor.json");
  const modules = /* @__PURE__ */ new Map();
  const queue = [{ abs: mainEntryAbs, modName: mainRel }];
  const queued = /* @__PURE__ */ new Set([mainRel]);
  let harborIncluded = false;
  while (queue.length > 0) {
    const item = queue.shift();
    assertNotSymlinkFile(item.abs, `Worker module ${item.modName}`);
    if (item.modName === "harbor.json" && harborIncluded) {
      throw new Error("Module name collision: src/harbor.json conflicts with .webseidon/harbor.json");
    }
    if (item.modName.endsWith(".test.mjs") || item.modName.endsWith(".test.js")) {
      throw new Error(`Refusing test file inside Worker module graph: ${item.modName}`);
    }
    const contentType = workerModuleMimeType(item.modName);
    const rawBuf = readFileSync(item.abs);
    if (contentType === "application/json") {
      JSON.parse(rawBuf.toString("utf8"));
      modules.set(item.modName, { contentType, bytes: rawBuf });
      continue;
    }
    let text = rawBuf.toString("utf8");
    const specs = extractRelativeSpecifiers(text);
    for (const spec of specs) {
      const targetAbs = resolve(dirname(item.abs), spec);
      if (targetAbs === harborJsonAbs) {
        if (!existsSync(harborJsonAbs)) {
          throw new Error(`Worker module ${item.modName} imports missing .webseidon/harbor.json`);
        }
        assertNotSymlinkFile(harborJsonAbs, ".webseidon/harbor.json");
        const harborBuf = readFileSync(harborJsonAbs);
        JSON.parse(harborBuf.toString("utf8"));
        const targetModName = "harbor.json";
        if (!harborIncluded && (modules.has(targetModName) || queued.has(targetModName))) {
          throw new Error("Module name collision: src/harbor.json conflicts with .webseidon/harbor.json");
        }
        modules.set(targetModName, { contentType: "application/json", bytes: harborBuf });
        harborIncluded = true;
        const fromDir = posix.dirname(item.modName);
        let rewritten = posix.relative(fromDir === "." ? "" : fromDir, targetModName);
        if (!rewritten.startsWith(".")) rewritten = `./${rewritten}`;
        text = text.replaceAll(`'${spec}'`, `'${rewritten}'`).replaceAll(`"${spec}"`, `"${rewritten}"`);
        continue;
      }
      const relToSrc = relative(srcDir, targetAbs);
      if (relToSrc.startsWith("..") || relToSrc === "" || resolve(srcDir, relToSrc) !== targetAbs) {
        throw new Error(`Worker module ${item.modName} imports path outside src/: ${spec}`);
      }
      if (!existsSync(targetAbs)) {
        throw new Error(`Worker module ${item.modName} imports missing file: ${spec}`);
      }
      const depModName = relToSrc.split(sep).join("/");
      validateSafeModuleName(depModName);
      if (depModName === "harbor.json" && harborIncluded) {
        throw new Error("Module name collision: src/harbor.json conflicts with .webseidon/harbor.json");
      }
      if (!queued.has(depModName)) {
        queued.add(depModName);
        queue.push({ abs: targetAbs, modName: depModName });
      }
    }
    modules.set(item.modName, { contentType, bytes: Buffer.from(text, "utf8") });
  }
  let totalBytes = 0;
  const entries = [];
  for (const [modName, info] of [...modules.entries()].sort((a, b) => compareCodeUnits(a[0], b[0]))) {
    if (info.bytes.byteLength > MAX_WORKER_MODULE_BYTES) {
      throw new Error(`Worker module exceeds ${MAX_WORKER_MODULE_BYTES} bytes: ${modName}`);
    }
    totalBytes += info.bytes.byteLength;
    if (totalBytes > MAX_WORKER_TOTAL_BYTES) {
      throw new Error(`Total Worker modules exceed ${MAX_WORKER_TOTAL_BYTES} bytes`);
    }
    if (entries.length >= MAX_WORKER_MODULES) {
      throw new Error(`Worker modules exceed maximum count of ${MAX_WORKER_MODULES}`);
    }
    entries.push({
      path: modName,
      contentType: info.contentType,
      size: info.bytes.byteLength,
      sha256: sha256Hex(info.bytes),
      base64: info.bytes.toString("base64")
    });
  }
  if (!entries.some((e) => e.path === mainRel)) {
    throw new Error(`Worker mainModule missing from collected modules: ${mainRel}`);
  }
  return { mainModule: mainRel, workerModules: entries };
}
function packPublishArtifact(options) {
  const owner = validateOwner(options.owner);
  const repo = validateRepo(options.repo);
  const branch = validateBranch(options.branch);
  const commitSha = validateCommitSha(options.commitSha);
  const rootDir = resolve(options.dir);
  if (!existsSync(rootDir)) {
    throw new Error(`Source directory does not exist: ${rootDir}`);
  }
  assertNotSymlinkDir(rootDir, "source directory");
  const wranglerPath = join(rootDir, "wrangler.jsonc");
  if (!existsSync(wranglerPath)) {
    throw new Error(`Missing wrangler.jsonc in ${rootDir}`);
  }
  assertNotSymlinkFile(wranglerPath, "wrangler.jsonc");
  const rawWrangler = parseJsonc(readFileSync(wranglerPath, "utf8"));
  if (!rawWrangler || typeof rawWrangler !== "object" || Array.isArray(rawWrangler)) {
    throw new Error("wrangler.jsonc must contain a JSON object");
  }
  const wrangler = rawWrangler;
  for (const key of FORBIDDEN_PAID_BINDINGS) {
    if (Object.prototype.hasOwnProperty.call(wrangler, key) && wrangler[key] !== void 0 && wrangler[key] !== null) {
      throw new Error(`Refusing unauthorized paid binding "${key}" in wrangler.jsonc`);
    }
  }
  if (Array.isArray(wrangler.bindings)) {
    for (const binding of wrangler.bindings) {
      if (binding && typeof binding === "object" && !Array.isArray(binding)) {
        const bType = binding.type;
        if (bType !== "assets") {
          throw new Error(`Refusing unauthorized binding type "${String(bType)}" in wrangler.jsonc`);
        }
      }
    }
  }
  const assetsCfg = wrangler.assets;
  if (!assetsCfg || typeof assetsCfg !== "object" || Array.isArray(assetsCfg)) {
    throw new Error("wrangler.jsonc must define an assets object");
  }
  const assetsRec = assetsCfg;
  const runWorkerFirst = assetsRec.run_worker_first;
  if (!Array.isArray(runWorkerFirst) || runWorkerFirst.length !== REQUIRED_RUN_WORKER_FIRST.length || runWorkerFirst[0] !== REQUIRED_RUN_WORKER_FIRST[0] || runWorkerFirst[1] !== REQUIRED_RUN_WORKER_FIRST[1]) {
    throw new Error('wrangler.jsonc assets.run_worker_first must equal ["/mcp", "/api/*"]');
  }
  const compatibilityDate = wrangler.compatibility_date;
  if (typeof compatibilityDate !== "string" || !COMPAT_DATE_RE.test(compatibilityDate)) {
    throw new Error("wrangler.jsonc must include a valid YYYY-MM-DD compatibility_date");
  }
  let compatibilityFlags = [];
  if (wrangler.compatibility_flags !== void 0) {
    if (!Array.isArray(wrangler.compatibility_flags) || !wrangler.compatibility_flags.every((f) => typeof f === "string" && f.trim().length > 0)) {
      throw new Error("wrangler.jsonc compatibility_flags must be an array of non-empty strings");
    }
    compatibilityFlags = wrangler.compatibility_flags.map((f) => f.trim());
  }
  const mainRelSpec = typeof wrangler.main === "string" && wrangler.main.trim() ? wrangler.main.trim() : "./src/worker.mjs";
  const assetsDirSpec = typeof assetsRec.directory === "string" && assetsRec.directory.trim() ? assetsRec.directory.trim() : "./dist";
  const srcDir = join(rootDir, "src");
  const mainEntryAbs = resolve(rootDir, mainRelSpec);
  const relMainToSrc = relative(srcDir, mainEntryAbs);
  if (relMainToSrc.startsWith("..") || !existsSync(mainEntryAbs)) {
    throw new Error(`wrangler.jsonc main must resolve to an existing file under src/: ${mainRelSpec}`);
  }
  const distDir = resolve(rootDir, assetsDirSpec);
  const relDistToRoot = relative(rootDir, distDir);
  if (relDistToRoot.startsWith("..") || !existsSync(distDir)) {
    throw new Error(`wrangler.jsonc assets.directory must resolve inside project directory: ${assetsDirSpec}`);
  }
  let lockfileSha256 = null;
  const lockfilePath = join(rootDir, "package-lock.json");
  if (existsSync(lockfilePath)) {
    assertNotSymlinkFile(lockfilePath, "package-lock.json");
    lockfileSha256 = sha256Hex(readFileSync(lockfilePath));
    if (!SHA256_LOWER_RE.test(lockfileSha256)) {
      throw new Error("Computed invalid lockfile SHA-256");
    }
  }
  const { mainModule, workerModules } = collectWorkerModules(rootDir, srcDir, mainEntryAbs);
  const assets = collectAssets(distDir);
  const headersAsset = assets.find((a) => a.path === "/_headers");
  const headersSha256 = headersAsset ? headersAsset.sha256 : null;
  const unsigned = {
    schemaVersion: ARTIFACT_SCHEMA_VERSION,
    source: {
      owner,
      repo,
      branch,
      commitSha,
      lockfileSha256
    },
    config: {
      compatibilityDate,
      compatibilityFlags,
      runWorkerFirst: [...REQUIRED_RUN_WORKER_FIRST],
      paidBindings: []
    },
    mainModule,
    workerModules,
    assets,
    headersSha256
  };
  return {
    ...unsigned,
    artifactDigest: computeArtifactDigest(unsigned)
  };
}

// packages/cli/index.ts
var VALUE_FLAGS = /* @__PURE__ */ new Set(["--dir", "--url", "--class", "--client", "--out", "--file", "--site", "--repo", "--branch", "--commit"]);
var BOOL_FLAGS = /* @__PURE__ */ new Set(["--json", "--help", "-h", "--force", "--with-auth"]);
function parseSubArgs(args) {
  const flags = /* @__PURE__ */ new Map();
  const bools = /* @__PURE__ */ new Set();
  const positionals = [];
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (BOOL_FLAGS.has(arg)) {
      bools.add(arg);
      continue;
    }
    if (VALUE_FLAGS.has(arg)) {
      const next = args[i + 1];
      if (!next || next.startsWith("-")) {
        throw new Error(`Missing value for ${arg}`);
      }
      flags.set(arg, next);
      i += 1;
      continue;
    }
    if (arg.startsWith("-")) {
      throw new Error(`Unknown flag: ${arg}`);
    }
    positionals.push(arg);
  }
  return { flags, bools, positionals };
}
function formatHelp() {
  const clientIds = DESKTOP_CLIENTS.map((c) => c.id).join(", ");
  return [
    "Usage: webseidon <command> [options]",
    "",
    "Commands:",
    "  create [site-name] --url <https-site-origin> [--dir <empty-path>] [--class <site-class>] [--with-auth] [--json]",
    "      Generate a complete Astro + Worker site in an empty directory (static-only by default; pass --with-auth for opt-in D1 login and /account/ portal). Never overwrites existing files.",
    "  init [site-name] [--dir <path>] [--url <workers-url>] [--class <site-class>] [--force] [--json]",
    "      Create <dir>/.webseidon/harbor.json (schemaVersion 2) without overwriting existing progress unless --force.",
    "  pair [--client <id>] [--url <workers-url>] [--json]",
    `      Print Streamable HTTP /mcp setup snippet for any client (${clientIds}).`,
    "  bundle [--site <name>] [--url <workers-url>] [--out <file.zip>] [--json]",
    "      Generate 13-client Setup ZIP bundle (.mcp.json, M365 v1.4/v2.4, SKILL.md, harbor.json).",
    "  harbor [--file <path/to/harbor.json>] [--json]",
    "      Evaluate Harbor tier, Voyage %, 8 Adventures, and 5 Sea-Monster Boss shields.",
    "  pack-artifact --dir <path> --repo <owner/repo> --branch <branch> --commit <40-hex> [--out <file>] [--json]",
    "      Pack a reproducible source-bound Worker + dist/ PublishArtifact manifest for desktop publish."
  ].join("\n");
}
function requireSiteOrigin(raw) {
  if (!raw) throw new Error("create requires --url with your actual HTTPS site origin.");
  const origin = strictHttpsRootOrigin(raw);
  if (origin === null) {
    throw new Error("create requires an HTTPS root origin without credentials, path, query or fragment.");
  }
  return origin;
}
function scaffoldStarter(targetDir, siteName, origin, options = {}) {
  const withAuth = options.withAuth === true;
  if (existsSync2(targetDir) && (lstatSync2(targetDir).isSymbolicLink() || !lstatSync2(targetDir).isDirectory() || readdirSync2(targetDir).length > 0)) {
    throw new Error(`Site directory must be empty and not a symlink: ${targetDir}`);
  }
  const moduleDir = dirname2(realpathSync(fileURLToPath(import.meta.url)));
  const starter = [resolve2(moduleDir, "../starter"), resolve2(moduleDir, "../../starter")].find((candidate) => existsSync2(join2(candidate, "astro.config.mjs")));
  if (!starter) throw new Error("Complete starter is missing from the Webseidon installation.");
  const files = /* @__PURE__ */ new Map();
  const collect = (dir, prefix = "", skipDirs) => {
    for (const entry of readdirSync2(dir, { withFileTypes: true })) {
      if (skipDirs.has(entry.name)) continue;
      const relative2 = join2(prefix, entry.name);
      if (entry.isDirectory()) collect(join2(dir, entry.name), relative2, skipDirs);
      else if (entry.isFile()) files.set(relative2, readFileSync2(join2(dir, entry.name)));
      else throw new Error(`Unsupported starter entry: ${relative2}`);
    }
  };
  const baseSkip = /* @__PURE__ */ new Set(["node_modules", "dist", ".astro", ".git", ".wrangler", ".webseidon", "auth"]);
  collect(starter, "", baseSkip);
  if (withAuth) {
    const authOverlay = join2(starter, "auth");
    if (!existsSync2(join2(authOverlay, "migrations/0001_core_auth.sql"))) {
      throw new Error("Auth starter overlay is missing from the Webseidon installation.");
    }
    const authSkip = /* @__PURE__ */ new Set(["node_modules", "dist", ".astro", ".git", ".wrangler", ".webseidon"]);
    collect(authOverlay, "", authSkip);
  }
  files.set(".gitignore", Buffer.from("node_modules/\ndist/\n.astro/\n.wrangler/\n.env\n.env.*\n!.env.example\n.dev.vars\n.dev.vars.*\n"));
  for (const name of ["LICENSE", "NOTICE"]) files.set(name, readFileSync2(join2(starter, "..", name)));
  const manifest = JSON.parse(files.get("package.json").toString());
  manifest.name = siteName;
  if (withAuth) {
    manifest.scripts = {
      ...manifest.scripts,
      "db:migrate:local": "wrangler d1 migrations apply DB --local",
      "db:migrate:remote": "wrangler d1 migrations apply DB --remote"
    };
  }
  files.set("package.json", Buffer.from(`${JSON.stringify(manifest, null, 2)}
`));
  const lock = JSON.parse(files.get("package-lock.json").toString());
  lock.name = siteName;
  lock.packages[""].name = siteName;
  files.set("package-lock.json", Buffer.from(`${JSON.stringify(lock, null, 2)}
`));
  const wrangler = JSON.parse(files.get("wrangler.jsonc").toString());
  wrangler.name = siteName;
  if (withAuth) {
    wrangler.d1_databases = [
      {
        binding: "DB",
        database_name: `${siteName}-db`,
        database_id: "REPLACE_WITH_D1_DATABASE_ID",
        migrations_dir: "migrations"
      }
    ];
    wrangler.ratelimits = [
      {
        name: "AUTH_RATE_LIMIT",
        namespace_id: "1001",
        simple: { limit: 10, period: 60 }
      }
    ];
    wrangler.vars = {
      ...wrangler.vars ?? {},
      TURNSTILE_SITE_KEY: ""
    };
  }
  files.set("wrangler.jsonc", Buffer.from(`${JSON.stringify(wrangler, null, 2)}
`));
  const config = files.get("astro.config.mjs").toString();
  if (!config.includes("site: 'https://example.org'")) throw new Error("Starter site-origin configuration has changed.");
  files.set("astro.config.mjs", Buffer.from(config.replace("site: 'https://example.org'", `site: ${JSON.stringify(new URL(origin).origin)}`)));
  for (const [relative2, bytes] of files) {
    const dest = join2(targetDir, relative2);
    mkdirSync(dirname2(dest), { recursive: true });
    writeFileSync(dest, bytes, { flag: "wx" });
  }
}
function runCli(argv, cwd = process.cwd()) {
  const [sub, ...rest] = argv;
  if (!sub || sub === "--help" || sub === "-h" || sub === "help") {
    return { code: 0, stdout: formatHelp(), stderr: "" };
  }
  if (rest.includes("--help") || rest.includes("-h")) {
    return { code: 0, stdout: formatHelp(), stderr: "" };
  }
  let parsed;
  try {
    parsed = parseSubArgs(rest);
  } catch (err) {
    return { code: 2, stdout: "", stderr: `webseidon argument error: ${err instanceof Error ? err.message : String(err)}

${formatHelp()}` };
  }
  const asJson = parsed.bools.has("--json");
  const withAuth = parsed.bools.has("--with-auth");
  if (withAuth && sub !== "create") {
    return {
      code: 2,
      stdout: "",
      stderr: `webseidon argument error: --with-auth is only supported with create

${formatHelp()}`
    };
  }
  try {
    if (sub === "init" || sub === "create") {
      const rawSite = parsed.flags.get("--site") ?? parsed.positionals[0] ?? "my-webseidon-site";
      const siteName = sanitizeSiteSlug(rawSite);
      const targetDir = resolve2(cwd, parsed.flags.get("--dir") ?? (sub === "create" ? siteName : "."));
      const workersUrl = sub === "create" ? requireSiteOrigin(parsed.flags.get("--url")) : sanitizeWorkersUrl(parsed.flags.get("--url") ?? "https://webseidon-game.coloradostartups.workers.dev", siteName);
      if (sub === "create") scaffoldStarter(targetDir, siteName, workersUrl, { withAuth });
      const siteClass = parsed.flags.get("--class") ?? "startup";
      const state = normalizeState({ siteName, workersUrl, siteClass, ...sub === "create" ? { completedNodes: [] } : {} });
      const snapshot = exportHarborSnapshot(state);
      const outDir = join2(targetDir, ".webseidon");
      const outFile = join2(outDir, "harbor.json");
      mkdirSync(outDir, { recursive: true });
      const writeFlag = parsed.bools.has("--force") ? "w" : "wx";
      try {
        writeFileSync(outFile, `${JSON.stringify(snapshot, null, 2)}
`, { flag: writeFlag });
      } catch (err) {
        if (err?.code === "EEXIST") {
          return {
            code: 1,
            stdout: "",
            stderr: `Existing Harbor state preserved at ${outFile}. Pass --force to overwrite.`
          };
        }
        throw err;
      }
      const summary = {
        file: outFile,
        siteName: state.siteName,
        workersUrl: state.workersUrl,
        mcpEndpoint: `${state.workersUrl.replace(/\/+$/, "")}/mcp`,
        clientsSupported: DESKTOP_CLIENTS.length,
        harbor: snapshot,
        ...sub === "create" ? {
          directory: targetDir,
          ...withAuth ? { authEnabled: true } : {},
          nextSteps: withAuth ? ["npm install", "npm run db:migrate:local", "npm run build", "npm run preview"] : ["npm install", "npm run build", "npm run preview"]
        } : {}
      };
      return {
        code: 0,
        stdout: asJson ? JSON.stringify(summary, null, 2) : sub === "create" ? withAuth ? `Created auth-enabled site at ${targetDir}. In that directory, run npm install, npm run db:migrate:local, npm run build, then npm run preview. Set PASSWORD_PEPPER, RESEND_API_KEY, AUTH_FROM_EMAIL, PQ_KEM_PRIVATE_SEED, and PQ_SIGNING_PRIVATE_SEED with wrangler secret put before deploying (and if enabling Turnstile, set both build-time PUBLIC_TURNSTILE_SITE_KEY before npm run build and Worker secret TURNSTILE_SECRET_KEY).` : `Created complete site at ${targetDir}. In that directory, run npm install, npm run build, then npm run preview. Confirm your actual site origin before deploying.` : `Initialized ${outFile} (site=${state.siteName}, mcp=${summary.mcpEndpoint}, clients=${DESKTOP_CLIENTS.length})`,
        stderr: ""
      };
    }
    if (sub === "pair") {
      const clientId = parsed.flags.get("--client") ?? "antigravity";
      const url = sanitizeWorkersUrl(parsed.flags.get("--url") ?? "https://webseidon-game.coloradostartups.workers.dev");
      const snippet = buildMcpSnippet(url, clientId);
      const clientMeta = DESKTOP_CLIENTS.find((c) => c.id === snippet.clientId);
      const companionFile = snippet.clientId === "m365" ? {
        path: "mcp-configs/m365/mcp-plugin.json",
        config: buildM365PluginManifest(url)
      } : void 0;
      if (asJson) {
        const payload = companionFile ? { ...snippet, companionFile } : snippet;
        return { code: 0, stdout: JSON.stringify(payload, null, 2), stderr: "" };
      }
      const lines = [
        `${clientMeta?.label ?? snippet.clientId} (${snippet.clientId}) -> ${snippet.endpoint}`,
        `Config file: ${snippet.configPath}`,
        snippet.configText,
        ...companionFile ? ["", `Companion file: ${companionFile.path}`, JSON.stringify(companionFile.config, null, 2)] : []
      ];
      return { code: 0, stdout: lines.join("\n"), stderr: "" };
    }
    if (sub === "bundle") {
      const siteName = sanitizeSiteSlug(parsed.flags.get("--site") ?? parsed.positionals[0] ?? "my-webseidon-site");
      const workersUrl = sanitizeWorkersUrl(
        parsed.flags.get("--url") ?? "https://webseidon-game.coloradostartups.workers.dev",
        siteName
      );
      const hostname = new URL(workersUrl).hostname;
      if (isBlockedPrcDomain(hostname)) {
        throw new Error(`Blocked host: ${hostname}`);
      }
      const outPath = resolve2(cwd, parsed.flags.get("--out") ?? `${siteName}-webseidon-setup.zip`);
      const state = normalizeState({ siteName, workersUrl });
      const snapshot = exportHarborSnapshot(state);
      const endpoint = `${state.workersUrl.replace(/\/+$/, "")}/mcp`;
      const clientCount = DESKTOP_CLIENTS.length;
      const zipBytes = buildSetupBundle({
        siteName: state.siteName,
        workersUrl: state.workersUrl,
        harborSnapshot: snapshot
      });
      mkdirSync(dirname2(outPath), { recursive: true });
      writeFileSync(outPath, zipBytes);
      const summary = { outPath, endpoint, clientCount, byteLength: zipBytes.byteLength };
      return {
        code: 0,
        stdout: asJson ? JSON.stringify(summary, null, 2) : `Wrote ${outPath} (${zipBytes.byteLength} bytes, ${clientCount} AI clients)`,
        stderr: ""
      };
    }
    if (sub === "harbor") {
      const filePath = resolve2(cwd, parsed.flags.get("--file") ?? ".webseidon/harbor.json");
      if (!existsSync2(filePath)) {
        return { code: 1, stdout: "", stderr: `Harbor file not found: ${filePath}` };
      }
      const rawText = readFileSync2(filePath, "utf8");
      const evaluation = parseHarborSnapshot(rawText);
      if (asJson) {
        return { code: 0, stdout: JSON.stringify(evaluation, null, 2), stderr: "" };
      }
      return {
        code: 0,
        stdout: [
          `Site: ${evaluation.state.siteName} (${evaluation.state.siteClass})`,
          `Tier: ${evaluation.tier.label} | XP: ${evaluation.xp}/${evaluation.maxXp} | Voyage: ${evaluation.voyagePct}%`,
          `Adventures: ${evaluation.completedAdventures}/${evaluation.totalAdventures} | Cleared Bosses: ${evaluation.hullShields}/${evaluation.maxShields}`
        ].join("\n"),
        stderr: ""
      };
    }
    if (sub === "pack-artifact") {
      const dirArg = parsed.flags.get("--dir");
      const repoArg = parsed.flags.get("--repo");
      const branch = parsed.flags.get("--branch");
      const commitSha = parsed.flags.get("--commit");
      if (!dirArg || !repoArg || !branch || !commitSha) {
        return {
          code: 2,
          stdout: "",
          stderr: `webseidon argument error: pack-artifact requires --dir, --repo <owner/repo>, --branch, and --commit <40-hex>

${formatHelp()}`
        };
      }
      const parts = repoArg.trim().split("/");
      if (parts.length !== 2 || !parts[0] || !parts[1]) {
        return {
          code: 2,
          stdout: "",
          stderr: `webseidon argument error: --repo must use owner/repo format (got "${repoArg}")`
        };
      }
      const artifact = packPublishArtifact({
        dir: resolve2(cwd, dirArg),
        owner: parts[0],
        repo: parts[1],
        branch,
        commitSha
      });
      const outArg = parsed.flags.get("--out");
      if (outArg) {
        const outPath = resolve2(cwd, outArg);
        mkdirSync(dirname2(outPath), { recursive: true });
        writeFileSync(outPath, `${JSON.stringify(artifact, null, 2)}
`, "utf8");
        const summary = {
          outPath,
          artifactDigest: artifact.artifactDigest,
          source: artifact.source,
          mainModule: artifact.mainModule,
          workerModuleCount: artifact.workerModules.length,
          assetCount: artifact.assets.length,
          headersSha256: artifact.headersSha256
        };
        return {
          code: 0,
          stdout: asJson ? JSON.stringify(summary, null, 2) : `Wrote ${outPath} (digest=${artifact.artifactDigest}, modules=${artifact.workerModules.length}, assets=${artifact.assets.length})`,
          stderr: ""
        };
      }
      return {
        code: 0,
        stdout: asJson ? JSON.stringify(artifact, null, 2) : `Packed ${artifact.source.owner}/${artifact.source.repo}@${artifact.source.branch} (${artifact.source.commitSha}) digest=${artifact.artifactDigest} modules=${artifact.workerModules.length} assets=${artifact.assets.length}`,
        stderr: ""
      };
    }
    return { code: 2, stdout: "", stderr: `Unknown command: ${sub}

${formatHelp()}` };
  } catch (err) {
    return { code: 1, stdout: "", stderr: `webseidon error: ${err instanceof Error ? err.message : String(err)}` };
  }
}
function isCliEntry() {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(resolve2(process.argv[1])) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return resolve2(process.argv[1]) === fileURLToPath(import.meta.url);
  }
}
if (isCliEntry()) {
  const res = runCli(process.argv.slice(2));
  if (res.stdout) process.stdout.write(`${res.stdout}
`);
  if (res.stderr) process.stderr.write(`${res.stderr}
`);
  process.exitCode = res.code;
}
export {
  runCli
};
