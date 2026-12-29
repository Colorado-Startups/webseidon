// GENERATED FROM packages/mcp-worker/ via node packages/core/sync-targets.ts - DO NOT EDIT BY HAND.
// node_modules/@colorado-startups/character-kit/registry/workers-ai.json
var workers_ai_default = {
  schemaVersion: "1.0.0",
  checkedAt: "2026-12-16",
  provider: "cloudflare-workers-ai",
  freeTier: {
    neuronsPerDay: 1e4,
    resetUtc: "00:00",
    quotaExhaustedStatus: 429,
    costUsd: 0,
    docUrl: "https://developers.cloudflare.com/workers-ai/platform/pricing/"
  },
  excludedPrefixes: [
    "@cf/qwen/",
    "@cf/deepseek-ai/",
    "@cf/baai/"
  ],
  defaultModelIds: {
    text: "@cf/openai/gpt-oss-20b",
    multimodal: "@cf/meta/llama-4-scout-17b-16e-instruct",
    embedding: "@cf/google/embeddinggemma-2",
    image: "@cf/black-forest-labs/flux-2-klein-4b",
    speech: "@cf/openai/whisper-large-v3-turbo"
  },
  models: [
    {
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
    },
    {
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
    },
    {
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
    },
    {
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
    },
    {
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
    },
    {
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
    },
    {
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
    },
    {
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
    },
    {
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
    }
  ]
};

// node_modules/@colorado-startups/character-kit/registry/workers-ai.mjs
var REQUIRED_EXCLUDED_PREFIXES = Object.freeze(["@cf/qwen/", "@cf/deepseek-ai/", "@cf/baai/"]);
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
var WORKERS_AI_REGISTRY = deepFreeze(cloneJsonValue(workers_ai_default));
var WORKERS_AI_MODELS = WORKERS_AI_REGISTRY.models;
var MODEL_BY_ID = /* @__PURE__ */ new Map();
for (const model of WORKERS_AI_MODELS) {
  MODEL_BY_ID.set(model.id.toLowerCase(), model);
}

// node_modules/@colorado-startups/character-kit/packages/worker/ai.mjs
var DEFAULT_WORKERS_AI_AUDIO_BYTES = 10 * 1024 * 1024;
var WORKERS_AI_RETRY_AT_UTC = `${WORKERS_AI_REGISTRY.freeTier.resetUtc}Z`;

// node_modules/@colorado-startups/character-kit/packages/worker/gates.mjs
var DEFAULT_MAX_BODY_BYTES = 512 * 1024;
var encoder = new TextEncoder();

// node_modules/@colorado-startups/character-kit/packages/worker/auth.mjs
var enc = new TextEncoder();

// node_modules/@colorado-startups/character-kit/packages/worker/headers.mjs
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

// node_modules/@colorado-startups/character-kit/packages/worker/mcp.mjs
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

// node_modules/@colorado-startups/character-kit/registry/ai-clients.json
var ai_clients_default = { clients: [{ id: "hermes", aliases: ["hermes-agent", "hermes-desktop"], name: "Hermes Desktop", configPath: "~/.hermes/config.yaml", configFormat: "yaml", remoteConfigKind: "hermesYaml", docUrl: "https://hermes-agent.org/docs", tier: "oss-team", oss: true }, { id: "goose", aliases: [], name: "Goose", configPath: "~/.config/goose/config.yaml", configFormat: "yaml", remoteConfigKind: "gooseYaml", docUrl: "https://block.github.io/goose/docs/getting-started/using-extensions", tier: "oss-team", oss: true }, { id: "openclaw", aliases: ["openclaw-desktop"], name: "OpenClaw Desktop", configPath: "~/.openclaw/openclaw.json", configFormat: "json", remoteConfigKind: "openclawMcp", docUrl: "https://openclaw.ai/docs/mcp", tier: "oss-team", oss: true }, { id: "openhands", aliases: ["agent-canvas"], name: "OpenHands Desktop (Agent Canvas)", configPath: "Settings > MCP Servers", configFormat: "portal", remoteConfigKind: "mcpServers", docUrl: "https://docs.openhands.dev", tier: "oss-team", oss: true }, { id: "opencode", aliases: [], name: "OpenCode", configPath: "~/.config/opencode/opencode.json", configFormat: "json", remoteConfigKind: "opencodeMcp", docUrl: "https://opencode.ai/docs/mcp-servers", tier: "oss-team", oss: true }, { id: "jan", aliases: ["jan-desktop"], name: "Jan Desktop", configPath: "~/jan/settings/mcp_config.json", configFormat: "json", remoteConfigKind: "mcpServers", docUrl: "https://jan.ai/docs", tier: "oss-local", oss: true }, { id: "anythingllm", aliases: ["anythingllm-desktop"], name: "AnythingLLM", configPath: "~/.config/anythingllm-desktop/storage/plugins/anythingllm_mcp_servers.json", configFormat: "json", remoteConfigKind: "anythingllmMcp", docUrl: "https://docs.anythingllm.com/mcp-compatibility/overview", tier: "oss-local", oss: true }, { id: "ollama", aliases: ["ollmcp"], name: "Ollama", configPath: "~/.ollama/mcp_config.json", configFormat: "json", remoteConfigKind: "mcpServers", docUrl: "https://ollama.com", tier: "oss-local", oss: true }, { id: "claude", aliases: ["claude-desktop", "claude-code", "cowork"], name: "Claude Desktop / Cowork / Code", configPath: "claude_desktop_config.json", configFormat: "json", remoteConfigKind: "mcpServers", docUrl: "https://support.claude.com", tier: "everyday", oss: false }, { id: "antigravity", aliases: ["gemini", "agy"], name: "Antigravity / Gemini", configPath: "~/.gemini/config/mcp_config.json", configFormat: "json", remoteConfigKind: "mcpServers", docUrl: "https://antigravity.google/docs", tier: "everyday", oss: false }, { id: "openai", aliases: ["chatgpt", "codex"], name: "OpenAI ChatGPT / Codex CLI", configPath: "~/.codex/config.toml", configFormat: "toml", remoteConfigKind: "tomlMcpServers", docUrl: "https://developers.openai.com/codex/mcp", tier: "everyday", oss: false }, { id: "m365-copilot", aliases: ["copilot"], name: "Microsoft 365 Copilot", configPath: "Teams Developer Portal", configFormat: "portal", remoteConfigKind: "mcpServers", docUrl: "https://learn.microsoft.com/microsoft-365-copilot/extensibility/", tier: "everyday", oss: false }, { id: "grok", aliases: ["grok-build"], name: "xAI Grok Build", configPath: "~/.grok/config.toml", configFormat: "toml", remoteConfigKind: "tomlMcpServers", docUrl: "https://docs.x.ai", tier: "everyday", oss: false }, { id: "zed", aliases: [], name: "Zed", configPath: "~/.config/zed/settings.json", configFormat: "json", remoteConfigKind: "zedContextServers", docUrl: "https://zed.dev/docs/assistant/model-context-protocol", tier: "ide", oss: true }, { id: "devin", aliases: [], name: "Devin Desktop", configPath: "~/.config/devin/mcp_config.json", configFormat: "json", remoteConfigKind: "mcpServers", docUrl: "https://docs.devin.ai", tier: "ide", oss: false }, { id: "github-copilot", aliases: ["vscode", "copilot-vscode"], name: "GitHub Copilot", configPath: ".vscode/mcp.json", configFormat: "json", remoteConfigKind: "vscodeServers", docUrl: "https://code.visualstudio.com/docs/copilot/chat/mcp-servers", tier: "ide", oss: false }, { id: "cursor", aliases: [], name: "Cursor", configPath: "~/.cursor/mcp.json", configFormat: "json", remoteConfigKind: "mcpServers", docUrl: "https://docs.cursor.com/context/model-context-protocol", tier: "ide", oss: false }, { id: "windsurf", aliases: [], name: "Windsurf", configPath: "~/.codeium/windsurf/mcp_config.json", configFormat: "json", remoteConfigKind: "windsurfServerUrl", docUrl: "https://docs.windsurf.com/windsurf/mcp", tier: "ide", oss: false }, { id: "lmstudio", aliases: [], name: "LM Studio", configPath: "~/.lmstudio/mcp.json", configFormat: "json", remoteConfigKind: "mcpServers", docUrl: "https://lmstudio.ai/docs/app/plugins/mcp", tier: "ide", oss: false }] };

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

// node_modules/@colorado-startups/character-kit/registry/index.mjs
var REGISTRY_VERSION = ai_clients_default.schemaVersion;
var CHECKED_AT = ai_clients_default.checkedAt;
var AI_CLIENTS = Object.freeze(ai_clients_default.clients);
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
var CLIENT_TIERS = Object.freeze(["oss-team", "oss-local", "everyday", "ide"]);
var VALID_TIERS = new Set(CLIENT_TIERS);
function buildLookup(clients) {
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
var DEFAULT_LOOKUP = buildLookup(AI_CLIENTS);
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

// node_modules/@colorado-startups/character-kit/packages/worker/server-card.mjs
var SERVER_CARD_CORS_HEADERS = Object.freeze([
  Object.freeze(["access-control-allow-origin", "*"]),
  Object.freeze(["access-control-allow-methods", "GET, HEAD, OPTIONS"]),
  Object.freeze(["access-control-allow-headers", "Accept, Content-Type, If-None-Match"]),
  Object.freeze(["access-control-expose-headers", "ETag"])
]);

// packages/core/clients.ts
var PRC_BLOCKED_DOMAINS2 = Object.freeze([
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
  "baidubce.com",
  "bcebos.com",
  "tencent.com",
  "qcloud.com",
  "huaweicloud.com",
  "sensetime.com",
  "lingyiwanwu.com",
  "gitee.com",
  "doubao.com",
  "qwen.ai",
  "trae.ai"
]);
var AI_CLIENTS2 = ai_clients_default.clients;
function getClient(rawId) {
  const key = rawId.trim().toLowerCase();
  if (!key) return null;
  for (const entry of AI_CLIENTS2) {
    if (entry.id.toLowerCase() === key || entry.aliases.some((a) => a.toLowerCase() === key)) {
      return entry;
    }
  }
  return null;
}
function basenameOf(pathStr) {
  const idx = pathStr.lastIndexOf("/");
  return idx >= 0 ? pathStr.slice(idx + 1) : pathStr;
}
function isBlockedPrcDomain(hostname) {
  const host = hostname.trim().toLowerCase().replace(/\.+$/, "");
  return PRC_BLOCKED_DOMAINS2.some((domain) => host === domain || host.endsWith(`.${domain}`));
}
function buildClientDescriptors() {
  const descriptors = [];
  const extraDescriptors = /* @__PURE__ */ new Map();
  const kitIdMap = /* @__PURE__ */ new Map();
  const localAliasMap = /* @__PURE__ */ new Map();
  const cursorEntry = getClient("cursor");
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
  for (const entry of AI_CLIENTS2) {
    if (entry.id.startsWith("oll") || entry.id === "cursor" || entry.remoteConfigKind === "windsurfServerUrl" || entry.remoteConfigKind === "hermesYaml" || entry.remoteConfigKind === "openclawMcp" || entry.configPath.startsWith("~/jan/") || entry.configFormat === "portal" && entry.tier === "oss-team") continue;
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
      if (cursorEntry) localAliasMap.set(cursorEntry.id, entry.id);
      push(
        entry.id,
        `${entry.name} / ${cursorEntry?.name ?? "Cursor"}`,
        "ide",
        (cursorEntry?.configPath ?? ".cursor/mcp.json").replace(/^~\//, ""),
        "json",
        cursorEntry?.remoteConfigKind ?? "mcpServers",
        true,
        void 0,
        entry.oss
      );
      const tomlAlias = entry.aliases[0];
      if (tomlAlias) {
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
    } else if (entry.remoteConfigKind === "opencodeMcp") {
      kitIdMap.set(entry.id, entry.id);
      push(entry.id, entry.name, "desktop", base, "json", entry.remoteConfigKind, true, new URL(entry.docUrl).origin, entry.oss);
    } else if (entry.remoteConfigKind === "gooseYaml") {
      kitIdMap.set(entry.id, entry.id);
      push(entry.id, entry.name, "desktop", `mcp-configs/${entry.id}/${base}`, "yaml", entry.remoteConfigKind, true, void 0, entry.oss);
    } else if (entry.configFormat === "json" && entry.configPath.includes("/storage/plugins/")) {
      kitIdMap.set(entry.id, entry.id);
      push(entry.id, entry.name, "desktop", `mcp-configs/${entry.id}/${base}`, "json", entry.remoteConfigKind, true, void 0, entry.oss);
    } else if (entry.configPath.includes(".gemini")) {
      kitIdMap.set(entry.id, entry.id);
      push(entry.id, entry.name, "desktop", `mcp-configs/${entry.id}/${base}`, "json", "windsurfServerUrl", true, void 0, entry.oss);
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
  if (!key) return null;
  if (DESCRIPTOR_BY_ID.has(key) || REGISTRY_STATE.extraDescriptors.has(key)) return key;
  const localMapped = REGISTRY_STATE.localAliasMap.get(key);
  if (localMapped && DESCRIPTOR_BY_ID.has(localMapped)) return localMapped;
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
var textEncoder = new TextEncoder();
var textDecoder = new TextDecoder();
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
function bytesToBase64Url(bytes) {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
function base64UrlToBytes(b64url) {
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
  return SESSION_PREFIX + bytesToBase64Url(textEncoder.encode(JSON.stringify(payload)));
}
function decodeMcpSessionId(raw) {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith(SESSION_PREFIX) || trimmed.length > 512) return null;
  if (!/^[A-Za-z0-9._-]+$/.test(trimmed)) return null;
  const bytes = base64UrlToBytes(trimmed.slice(SESSION_PREFIX.length));
  if (!bytes) return null;
  let parsed;
  try {
    parsed = JSON.parse(textDecoder.decode(bytes));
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
  const digestBuf = await crypto.subtle.digest("SHA-256", textEncoder.encode(canonical));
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
function jsonResponse2(data, status = 200, extraHeaders = {}) {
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
      return jsonResponse2({ jsonrpc: "2.0", id, error: { code: -32600, message: "Invalid JSON-RPC request" } }, 400, defaultHeaders);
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
      return jsonResponse2(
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
      return jsonResponse2({ jsonrpc: "2.0", id, result: {} }, 200, mcpHeaders);
    }
    if (rpc.method === "notifications/initialized") {
      return withSecurityHeaders(new Response(null, { status: 202, headers: mcpHeaders }));
    }
    if (rpc.method === "tools/list") {
      return jsonResponse2({ jsonrpc: "2.0", id, result: { tools: MCP_TOOLS } }, 200, mcpHeaders);
    }
    if (rpc.method === "tools/call") {
      if (!isPlainObject2(rpc.params) || typeof rpc.params.name !== "string") {
        return jsonResponse2({ jsonrpc: "2.0", id, error: { code: -32602, message: "Invalid params object" } }, 400, mcpHeaders);
      }
      const rawArgs = rpc.params.arguments === void 0 ? {} : rpc.params.arguments;
      if (!isPlainObject2(rawArgs)) {
        return jsonResponse2({ jsonrpc: "2.0", id, error: { code: -32602, message: "Tool arguments must be an object" } }, 400, mcpHeaders);
      }
      const name = rpc.params.name;
      const clientErr = name === "ingest_boss_telemetry" ? isPlainObject2(rawArgs.harborState) ? validateClientParam(rawArgs.harborState) : null : validateClientParam(rawArgs);
      if (clientErr) {
        return jsonResponse2({ jsonrpc: "2.0", id, error: { code: -32602, message: clientErr } }, 400, mcpHeaders);
      }
      const identityErr = STATE_TOOLS.has(name) ? siteIdentityError(name === "ingest_boss_telemetry" ? isPlainObject2(rawArgs.harborState) ? rawArgs.harborState : {} : rawArgs) : null;
      if (identityErr) {
        return jsonResponse2({ jsonrpc: "2.0", id, error: { code: -32602, message: identityErr } }, 400, mcpHeaders);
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
          return jsonResponse2(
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
          return jsonResponse2({ jsonrpc: "2.0", id, error: { code: -32602, message: "Invalid pairing sessionId format (expected wspair_<hex>)." } }, 400, mcpHeaders);
        }
        if (!PAIRING_NONCE_RE.test(nonce)) {
          return jsonResponse2({ jsonrpc: "2.0", id, error: { code: -32602, message: "Invalid pairing nonce format (expected hex)." } }, 400, mcpHeaders);
        }
        if (!resolvedClient) {
          return jsonResponse2(
            { jsonrpc: "2.0", id, error: { code: -32602, message: `Unsupported client "${rawClient}". Provide a supported desktop client ID.` } },
            400,
            mcpHeaders
          );
        }
        if (!clientVersion || !clientOs) {
          return jsonResponse2(
            { jsonrpc: "2.0", id, error: { code: -32602, message: "clientVersion and clientOs are required non-empty observed values." } },
            400,
            mcpHeaders
          );
        }
        if (decodedSession && isDisallowedProbeClientName(decodedSession.clientName)) {
          return jsonResponse2(
            { jsonrpc: "2.0", id, error: { code: -32602, message: "MCP initialize clientInfo identified a disallowed probe client." } },
            400,
            mcpHeaders
          );
        }
        const reqNormalized = request ? normalizeBootstrapMcpEndpoint(new URL(request.url).origin + "/mcp", { allowLoopbackHttp: true }) : null;
        if (!reqNormalized) {
          return jsonResponse2(
            { jsonrpc: "2.0", id, error: { code: -32602, message: "Bootstrap handshake requires HTTPS /mcp (or loopback HTTP in local tests)." } },
            400,
            mcpHeaders
          );
        }
        if (rawArgs.expectedEndpoint !== void 0) {
          const expectedNormalized = normalizeBootstrapMcpEndpoint(rawArgs.expectedEndpoint, { allowLoopbackHttp: true });
          if (!expectedNormalized || expectedNormalized.endpoint !== reqNormalized.endpoint) {
            return jsonResponse2(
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
          return jsonResponse2(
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
          return jsonResponse2({ jsonrpc: "2.0", id, error: { code: -32602, message: err instanceof Error ? err.message : "Invalid telemetry" } }, 400, mcpHeaders);
        }
      } else {
        return jsonResponse2({ jsonrpc: "2.0", id, error: { code: -32601, message: `Unknown tool: ${name}` } }, 404, mcpHeaders);
      }
      return jsonResponse2(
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
    return jsonResponse2({ jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${rpc.method}` } }, 404, mcpHeaders);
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
      return jsonResponse2({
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
        return jsonResponse2({ error: "Invalid JSON body" }, 400);
      }
      if (!isPlainObject2(body)) {
        return jsonResponse2({ error: "JSON body must be an object" }, 400);
      }
      const identityErr = siteIdentityError(body);
      if (identityErr) {
        return jsonResponse2({ error: identityErr }, 400);
      }
      const safeBody = { ...body };
      delete safeBody.verifiedEvidence;
      delete safeBody.pqEdge;
      return jsonResponse2(evaluateHarbor2(withSiteDefaults(safeBody)));
    }
    if (url.pathname === "/api/mcp" && request.method === "GET") {
      return jsonResponse2({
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
          return jsonResponse2({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, 400, mcpHeaders);
        }
        const isInit = isPlainObject2(rpc) && rpc.method === "initialize";
        if (hasExplicitHeader && !isSupportedHeader && !isInit) {
          return jsonResponse2(
            { jsonrpc: "2.0", id: isPlainObject2(rpc) ? rpc.id ?? null : null, error: { code: -32600, message: `Unsupported Mcp-Protocol-Version: ${rawHeaderVersion}` } },
            400,
            mcpHeaders
          );
        }
        return await handleMcp(rpc, protocolVersion, isSupportedHeader, request);
      }
      return jsonResponse2({ error: "Method not allowed; use POST /mcp or GET /api/mcp" }, 405, { allow: "POST, OPTIONS", ...mcpHeaders });
    }
    if (env.ASSETS?.fetch) {
      return withSecurityHeaders(await env.ASSETS.fetch(request), request);
    }
    return jsonResponse2({ error: "Not found" }, 404);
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
