# Starter & Remote `/mcp`

| Surface | Current contract |
|---|---|
| Website | `starter/` pairs Astro 7 static output with a remote `/mcp` endpoint on Cloudflare Workers |
| Registry | Official MCP Registry namespace `io.github.Colorado-Startups/webseidon` |
| New sites | Published CLI `@colorado-startups/webseidon@1.1.2`: `create` generates the complete static-only starter and requires an explicit HTTPS root origin; see [CLI usage](https://github.com/Colorado-Startups/webseidon/blob/main/README.md) |
| Opt-in auth | On `main` (PR #88 + WS-2 PR #91), `webseidon create --with-auth` layers `starter/auth/` onto the starter: `compatibility_flags: ["webcrypto_modern_algorithms"]`, HSTS preload, D1 `0001_core_auth.sql` + `0002_webauthn_totp.sql`, `/#join`, `/login/`, 6-tab `/account/` (`#security`), host-only dual cookies (`cs_session` + `cs_logged_in=1`), Passkeys (`COSE -49/-48/-50` + `EdDSA`/`ES256`), ML-KEM-768 encrypted TOTP with local `#001970` SVG QR and 10 recovery codes, nonce-bound `cs_mfa_pending` HttpOnly cookie + `X-MFA-Token` `ML-DSA-65` `v2.` pending MFA flow, `PQ_KEM_PRIVATE_SEED` / `PQ_SIGNING_PRIVATE_SEED`, `AUTH_RATE_LIMIT`, fail-closed Turnstile + Resend delivery, zero `/api/auth/me` calls for anonymous visitors, and zero third-party requests when `PUBLIC_TURNSTILE_SITE_KEY` is unset; omitting `--with-auth` keeps sites static-only |
| Existing sites | `init` retains its Harbor-state initialization behavior; it does not generate a complete website |

## MCP Tools Exposed at the Site's `/mcp`

| Tool | Purpose |
|---|---|
| `audit_harbor` | Compute Hull Shields, Tier, XP, Deck ranks and Site Clocks from supplied Harbor state |
| `get_voyage_status` | Return 5-Node Setup Voyage progress and Express Mode status |
| `suggest_next_node` | Surface the single next unblocked Voyage, Adventure step, or Boss action |
| `list_adventures` | Return the 8-Branch Adventure Skill Tree across Craft, Reach, and Fortress Wings |
| `export_blueprint` | Return client-specific desktop MCP config JSON and `.webseidon/harbor.json` |
| `get_preview_url` | Compute Cloudflare Workers Preview URL and pre-merge visual audit checklist |
| `ingest_boss_telemetry` | Normalize supplied Lighthouse / PageSpeed and Cloudflare Web Analytics telemetry as advisory-only (never awards verified shields; `webseidon#69`) |
| `audit_pq_edge` | Verify `X25519MLKEM768` TLS, HSTS preload, strict CSP (`script-src`, plus `script-src-elem`/`script-src-attr` when present), and `ML-DSA-65` signing for PQ Edge Boss Audits |
| `verify_bootstrap_handshake` | Record an observable self-reported desktop-client handshake receipt (`sessionId`, `nonce`, `client`, `clientVersion`, `clientOs`, `Mcp-Session-Id`, `bootstrapMode`, SHA-256 integrity digest) without asserting cryptographic client identity; rejects `curl`/probe user agents and fails closed on cancelled, expired, replayed, or wrong-session verification |

## Bootstrap Pairing Proof (`A1-03`)

`packages/mcp-worker/pairing.ts` defines the stateless `$0` pairing-session challenge and verifier (no KV, D1, or Durable Objects):

- `initialize` issues a stateless `Mcp-Session-Id` (`wsmcp.v1.<base64url>`) encoding the observed `clientInfo`, protocol version, and timestamp.
- Receipts declare `identityAssurance: "self-reported-unattested"` and `cryptographicClientIdentity: false`; receipts claiming cryptographic identity from a self-reported name are rejected.
- `curl` / HTTP probes, ZIP export, provider OAuth login, URL attachment, and non-tool-call MCP probes (`ping`, `initialize`, `tools/list` alone) earn zero pairing proof.
- Cancelled, expired, already-consumed, wrong-`sessionId`, wrong-`nonce`, wrong-endpoint, site-bound (`bootstrapMode: false`), non-HTTPS (outside explicit local loopback tests), and digest-tampered receipts fail closed.

```bash
# Local reference-client bootstrap handshake proof (ephemeral 127.0.0.1 Worker; also supports --client claude)
node tools/verify-bootstrap-handshake.ts --local-server --client opencode

# Live shared bootstrap HTTPS /mcp proof (after deploy-game.yml completes)
node tools/verify-bootstrap-handshake.ts --live --client opencode
```

## Packaging Across Connected AI Apps

`tools/package-directories.ts` delegates OpenAI plugin (`plugin.json`/`mcp.json`/`buildZip`) and M365 `v2.4` `aiPluginJson` generation (omitting object-valued `parameters` for Copilot `v2.4` schema compliance) to `@colorado-startups/character-kit/pack` (PR `#105`, `c85f5a9`), while AnythingLLM exports remain at `mcp-configs/anythingllm/anythingllm_mcp_servers.json` with `type: "streamable"`. `packages/core/zip.ts` stays browser-pure because `@colorado-startups/character-kit/pack` imports `node:*` modules.

```bash
# Emit AI client configs + OpenAI plugin ZIP (webseidon-openai-plugin.zip)
node tools/package-directories.ts --openai-zip
```
