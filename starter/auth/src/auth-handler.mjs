// GENERATED FROM packages/starter-auth/ via node packages/core/sync-targets.ts - DO NOT EDIT BY HAND.
// node_modules/@colorado-startups/post-quantum-encrypted-logins/dist/packages/webauthn/cbor.js
var DEFAULT_MAX_BYTES = 65536;
var DEFAULT_MAX_DEPTH = 8;
var textEncoder = new TextEncoder();
var textDecoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
var CborReader = class {
  bytes;
  view;
  maxDepth;
  offset = 0;
  constructor(bytes, maxDepth) {
    this.bytes = bytes;
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    this.maxDepth = maxDepth;
  }
  ensure(count) {
    if (count < 0 || this.offset + count > this.bytes.byteLength) {
      throw new Error("CBOR input truncated");
    }
  }
  readUint(additionalInfo) {
    if (additionalInfo < 24)
      return additionalInfo;
    if (additionalInfo === 24) {
      this.ensure(1);
      const val = this.bytes[this.offset];
      this.offset += 1;
      return val;
    }
    if (additionalInfo === 25) {
      this.ensure(2);
      const val = this.view.getUint16(this.offset, false);
      this.offset += 2;
      return val;
    }
    if (additionalInfo === 26) {
      this.ensure(4);
      const val = this.view.getUint32(this.offset, false);
      this.offset += 4;
      return val;
    }
    if (additionalInfo === 27) {
      this.ensure(8);
      const val = this.view.getBigUint64(this.offset, false);
      this.offset += 8;
      if (val <= BigInt(Number.MAX_SAFE_INTEGER))
        return Number(val);
      return val;
    }
    if (additionalInfo === 31) {
      throw new Error("Indefinite-length CBOR items are not permitted");
    }
    throw new Error(`Invalid CBOR additional info: ${additionalInfo}`);
  }
  readLength(additionalInfo) {
    const raw = this.readUint(additionalInfo);
    if (typeof raw === "bigint" || raw < 0 || raw > this.bytes.byteLength) {
      throw new Error("CBOR length exceeds input size");
    }
    return raw;
  }
  readItem(depth) {
    if (depth > this.maxDepth) {
      throw new Error("CBOR nesting depth exceeded");
    }
    this.ensure(1);
    const initial = this.bytes[this.offset];
    this.offset += 1;
    const major = initial >> 5;
    const ai = initial & 31;
    switch (major) {
      case 0: {
        return this.readUint(ai);
      }
      case 1: {
        const mag = this.readUint(ai);
        if (typeof mag === "bigint")
          return -1n - mag;
        const val = -1 - mag;
        if (!Number.isSafeInteger(val))
          return -1n - BigInt(mag);
        return val;
      }
      case 2: {
        const len = this.readLength(ai);
        this.ensure(len);
        const slice = this.bytes.slice(this.offset, this.offset + len);
        this.offset += len;
        return slice;
      }
      case 3: {
        const len = this.readLength(ai);
        this.ensure(len);
        const slice = this.bytes.subarray(this.offset, this.offset + len);
        this.offset += len;
        return textDecoder.decode(slice);
      }
      case 4: {
        const len = this.readLength(ai);
        const arr = [];
        for (let i = 0; i < len; i++) {
          arr.push(this.readItem(depth + 1));
        }
        return arr;
      }
      case 5: {
        const len = this.readLength(ai);
        const map = /* @__PURE__ */ new Map();
        for (let i = 0; i < len; i++) {
          const key = this.readItem(depth + 1);
          const value = this.readItem(depth + 1);
          if (map.has(key)) {
            throw new Error("Duplicate CBOR map key");
          }
          map.set(key, value);
        }
        return map;
      }
      case 7: {
        if (ai === 20)
          return false;
        if (ai === 21)
          return true;
        if (ai === 22)
          return null;
        throw new Error(`Unsupported CBOR simple/float value: ${ai}`);
      }
      default:
        throw new Error(`Unsupported CBOR major type: ${major}`);
    }
  }
};
function decodeCborPrefix(bytes, options) {
  const maxBytes = options?.maxBytes ?? DEFAULT_MAX_BYTES;
  const maxDepth = options?.maxDepth ?? DEFAULT_MAX_DEPTH;
  if (bytes.byteLength === 0 || bytes.byteLength > maxBytes) {
    throw new Error("CBOR payload is empty or exceeds maximum allowed size");
  }
  const reader = new CborReader(bytes, maxDepth);
  const value = reader.readItem(0);
  return { value, bytesRead: reader.offset };
}
function decodeCbor(bytes, options) {
  const { value, bytesRead } = decodeCborPrefix(bytes, options);
  if (bytesRead !== bytes.byteLength) {
    throw new Error("Unexpected trailing bytes after CBOR item");
  }
  return value;
}

// node_modules/@colorado-startups/post-quantum-encrypted-logins/dist/packages/webauthn/cose.js
var COSE_ALG_ML_DSA_44 = -48;
var COSE_ALG_ML_DSA_65 = -49;
var COSE_ALG_ML_DSA_87 = -50;
var COSE_ALG_EDDSA = -8;
var COSE_ALG_ES256 = -7;
var COSE_KTY_OKP = 1;
var COSE_KTY_EC2 = 2;
var COSE_KTY_AKP = 7;
var COSE_CRV_P256 = 1;
var COSE_CRV_ED25519 = 6;
var DEFAULT_PUB_KEY_CRED_PARAMS = [
  { type: "public-key", alg: COSE_ALG_ML_DSA_65 },
  { type: "public-key", alg: COSE_ALG_ML_DSA_44 },
  { type: "public-key", alg: COSE_ALG_ML_DSA_87 },
  { type: "public-key", alg: COSE_ALG_EDDSA },
  { type: "public-key", alg: COSE_ALG_ES256 }
];
var POST_QUANTUM_ONLY_PUB_KEY_CRED_PARAMS = [
  { type: "public-key", alg: COSE_ALG_ML_DSA_65 },
  { type: "public-key", alg: COSE_ALG_ML_DSA_44 },
  { type: "public-key", alg: COSE_ALG_ML_DSA_87 }
];
var ML_DSA_PUBLIC_KEY_LENGTHS = {
  [COSE_ALG_ML_DSA_44]: 1312,
  [COSE_ALG_ML_DSA_65]: 1952,
  [COSE_ALG_ML_DSA_87]: 2592
};
var ML_DSA_WEBCRYPTO_NAMES = {
  [COSE_ALG_ML_DSA_44]: "ML-DSA-44",
  [COSE_ALG_ML_DSA_65]: "ML-DSA-65",
  [COSE_ALG_ML_DSA_87]: "ML-DSA-87"
};
function toOwnedBytes(bytes) {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy;
}
function isPostQuantumCoseAlg(alg) {
  return alg === COSE_ALG_ML_DSA_44 || alg === COSE_ALG_ML_DSA_65 || alg === COSE_ALG_ML_DSA_87;
}
function parseCosePublicKey(coseBytes) {
  const decoded = decodeCbor(coseBytes);
  if (!(decoded instanceof Map)) {
    throw new Error("COSE_Key must be a CBOR map");
  }
  const kty = decoded.get(1);
  const alg = decoded.get(3);
  if (kty === COSE_KTY_AKP) {
    if (decoded.has(-2)) {
      throw new Error("AKP COSE public key must not contain private seed parameter (-2)");
    }
    if (!isPostQuantumCoseAlg(typeof alg === "number" ? alg : Number.NaN)) {
      throw new Error(`Unsupported AKP ML-DSA COSE alg: ${String(alg)}`);
    }
    const pub = decoded.get(-1);
    const expectedLen = ML_DSA_PUBLIC_KEY_LENGTHS[alg];
    if (!(pub instanceof Uint8Array) || pub.byteLength !== expectedLen) {
      throw new Error(`Invalid AKP ML-DSA public key length: expected ${expectedLen} bytes`);
    }
    return {
      kty: COSE_KTY_AKP,
      alg,
      pub: toOwnedBytes(pub)
    };
  }
  if (kty === COSE_KTY_OKP) {
    if (decoded.has(-4)) {
      throw new Error("OKP COSE public key must not contain private parameter (-4)");
    }
    if (alg !== COSE_ALG_EDDSA) {
      throw new Error(`Unsupported OKP COSE alg: ${String(alg)}`);
    }
    const crv = decoded.get(-1);
    const x = decoded.get(-2);
    if (crv !== COSE_CRV_ED25519) {
      throw new Error(`Unsupported OKP curve: ${String(crv)}`);
    }
    if (!(x instanceof Uint8Array) || x.byteLength !== 32) {
      throw new Error("Ed25519 OKP public key x must be 32 bytes");
    }
    return {
      kty: COSE_KTY_OKP,
      alg: COSE_ALG_EDDSA,
      crv: COSE_CRV_ED25519,
      x: toOwnedBytes(x)
    };
  }
  if (kty === COSE_KTY_EC2) {
    if (decoded.has(-4)) {
      throw new Error("EC2 COSE public key must not contain private parameter (-4)");
    }
    if (alg !== COSE_ALG_ES256) {
      throw new Error(`Unsupported EC2 COSE alg: ${String(alg)}`);
    }
    const crv = decoded.get(-1);
    const x = decoded.get(-2);
    const y = decoded.get(-3);
    if (crv !== COSE_CRV_P256) {
      throw new Error(`Unsupported EC2 curve: ${String(crv)}`);
    }
    if (!(x instanceof Uint8Array) || x.byteLength !== 32 || !(y instanceof Uint8Array) || y.byteLength !== 32) {
      throw new Error("ES256 EC2 public key coordinates x and y must be 32 bytes each");
    }
    return {
      kty: COSE_KTY_EC2,
      alg: COSE_ALG_ES256,
      crv: COSE_CRV_P256,
      x: toOwnedBytes(x),
      y: toOwnedBytes(y)
    };
  }
  throw new Error(`Unsupported COSE key type: ${String(kty)}`);
}
function derEcdsaSigToP1363(der, componentBytes = 32) {
  let offset = 0;
  const readLen = () => {
    if (offset >= der.byteLength)
      throw new Error("Truncated DER length");
    const first = der[offset++];
    if ((first & 128) === 0)
      return first;
    const count = first & 127;
    if (count === 0 || count > 2 || offset + count > der.byteLength) {
      throw new Error("Invalid DER length encoding");
    }
    let len = 0;
    for (let i = 0; i < count; i++) {
      len = len << 8 | der[offset++];
    }
    if (len < 128)
      throw new Error("Non-minimal DER length encoding");
    return len;
  };
  if (der.byteLength < 8 || der[offset++] !== 48) {
    throw new Error("Invalid DER SEQUENCE tag");
  }
  const seqLen = readLen();
  if (offset + seqLen !== der.byteLength) {
    throw new Error("DER SEQUENCE length mismatch");
  }
  const readInt = () => {
    if (offset >= der.byteLength || der[offset++] !== 2) {
      throw new Error("Invalid DER INTEGER tag");
    }
    const len = readLen();
    if (len === 0 || offset + len > der.byteLength) {
      throw new Error("Invalid DER INTEGER length");
    }
    const slice = der.subarray(offset, offset + len);
    offset += len;
    if ((slice[0] & 128) !== 0)
      throw new Error("Negative DER INTEGER");
    if (len > 1 && slice[0] === 0 && (slice[1] & 128) === 0) {
      throw new Error("Non-minimal DER INTEGER padding");
    }
    let trimmed = slice;
    if (trimmed.byteLength === componentBytes + 1 && trimmed[0] === 0) {
      trimmed = trimmed.subarray(1);
    }
    if (trimmed.byteLength > componentBytes) {
      throw new Error("DER INTEGER exceeds component width");
    }
    if (trimmed.every((b) => b === 0)) {
      throw new Error("Zero DER ECDSA integer");
    }
    const out = new Uint8Array(componentBytes);
    out.set(trimmed, componentBytes - trimmed.byteLength);
    return out;
  };
  const r = readInt();
  const s = readInt();
  if (offset !== der.byteLength) {
    throw new Error("Trailing bytes in DER ECDSA signature");
  }
  const p1363 = new Uint8Array(componentBytes * 2);
  p1363.set(r, 0);
  p1363.set(s, componentBytes);
  return p1363;
}
async function importCosePublicKey(parsed) {
  if (parsed.kty === COSE_KTY_AKP) {
    const algName = ML_DSA_WEBCRYPTO_NAMES[parsed.alg];
    return await crypto.subtle.importKey("raw-public", parsed.pub, algName, true, ["verify"]);
  }
  if (parsed.kty === COSE_KTY_OKP) {
    return await crypto.subtle.importKey("raw", parsed.x, { name: "Ed25519" }, true, ["verify"]);
  }
  const uncompressed = new Uint8Array(65);
  uncompressed[0] = 4;
  uncompressed.set(parsed.x, 1);
  uncompressed.set(parsed.y, 33);
  return await crypto.subtle.importKey("raw", uncompressed, { name: "ECDSA", namedCurve: "P-256" }, true, ["verify"]);
}
async function verifyCoseSignature(parsed, signature, data) {
  const key = await importCosePublicKey(parsed);
  const ownedData = toOwnedBytes(data);
  if (parsed.kty === COSE_KTY_AKP) {
    const algName = ML_DSA_WEBCRYPTO_NAMES[parsed.alg];
    return await crypto.subtle.verify(algName, key, toOwnedBytes(signature), ownedData);
  }
  if (parsed.kty === COSE_KTY_OKP) {
    return await crypto.subtle.verify({ name: "Ed25519" }, key, toOwnedBytes(signature), ownedData);
  }
  let p1363;
  if (signature[0] === 48) {
    try {
      p1363 = derEcdsaSigToP1363(signature, 32);
    } catch {
      if (signature.byteLength !== 64) {
        throw new Error("Invalid DER ECDSA signature");
      }
      p1363 = toOwnedBytes(signature);
    }
  } else if (signature.byteLength === 64) {
    p1363 = toOwnedBytes(signature);
  } else {
    p1363 = derEcdsaSigToP1363(signature, 32);
  }
  return await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, p1363, ownedData);
}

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
var REQUIRED_WRANGLER_COMPATIBILITY_FLAG = "webcrypto_modern_algorithms";

// node_modules/@colorado-startups/post-quantum-encrypted-logins/dist/packages/core/pq-crypto.js
var ML_DSA_65_SEED_BYTES = 32;
var ML_DSA_65_SIGNATURE_BYTES = 3309;
var HMAC_SHA256_BYTES = 32;
var ML_KEM_768_SEED_BYTES = 64;
var ML_KEM_768_CIPHERTEXT_BYTES = 1088;
var AES_GCM_IV_BYTES = 12;
var AES_GCM_TAG_BYTES = 16;
var TOKEN_VERSION_V1 = "v1";
var TOKEN_VERSION_V2 = "v2";
var ENVELOPE_VERSION = "pqe1";
var DEFAULT_MAX_TOKEN_BYTES = 16384;
var DEFAULT_MAX_ENVELOPE_BYTES = 1048576;
var DEFAULT_CLOCK_SKEW_SECONDS = 30;
var DEFAULT_TOKEN_TTL_SECONDS = 300;
var DEFAULT_ALLOWED_PQ_TLS_GROUPS = [PQ_ALGORITHMS.tlsKeyExchangeGroup];
var KID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
var BASE64URL_PATTERN = /^[A-Za-z0-9_-]*$/;
var DANGEROUS_KEYS = /* @__PURE__ */ new Set(["__proto__", "constructor", "prototype"]);
var LOOPBACK_HOSTNAMES = /* @__PURE__ */ new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);
var textEncoder2 = new TextEncoder();
var textDecoder2 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
function getSubtle() {
  return crypto.subtle;
}
function toOwnedBytes2(bytes) {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy;
}
function assertValidKid(kid) {
  if (!KID_PATTERN.test(kid)) {
    throw new Error("Invalid key id: must match /^[A-Za-z0-9_-]{1,64}$/");
  }
}
function isPostQuantumWebCryptoSupported() {
  const subtle = getSubtle();
  const ctor = globalThis.SubtleCrypto;
  if (typeof ctor?.supports === "function") {
    try {
      return ctor.supports("sign", PQ_ALGORITHMS.signing) && ctor.supports("verify", PQ_ALGORITHMS.signing) && ctor.supports("encapsulateBits", PQ_ALGORITHMS.kem) && ctor.supports("decapsulateBits", PQ_ALGORITHMS.kem);
    } catch {
      return false;
    }
  }
  return typeof subtle.encapsulateBits === "function" && typeof subtle.decapsulateBits === "function";
}
function assertPostQuantumWebCryptoSupported() {
  if (!isPostQuantumWebCryptoSupported()) {
    throw new Error(`Post-quantum WebCrypto (${PQ_ALGORITHMS.signing} / ${PQ_ALGORITHMS.kem}) is unavailable. Enable compatibility_flags = ["${REQUIRED_WRANGLER_COMPATIBILITY_FLAG}"] in wrangler.jsonc or run on Node.js >= 26.`);
  }
}
function bytesToBase64Url(bytes) {
  let binary = "";
  const chunkSize = 32768;
  for (let i = 0; i < bytes.byteLength; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.byteLength));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}
function base64UrlToBytes(input) {
  if (!BASE64URL_PATTERN.test(input) || input.length % 4 === 1)
    return null;
  const padded = input.replaceAll("-", "+").replaceAll("_", "/");
  const padLen = (4 - padded.length % 4) % 4;
  try {
    const binary = atob(padded + "=".repeat(padLen));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    if (bytesToBase64Url(bytes) !== input)
      return null;
    return bytes;
  } catch {
    return null;
  }
}
function constantTimeEqual(a, b) {
  if (a.byteLength !== b.byteLength)
    return false;
  const subtle = getSubtle();
  if (typeof subtle.timingSafeEqual === "function") {
    return subtle.timingSafeEqual(toOwnedBytes2(a), toOwnedBytes2(b));
  }
  let diff = 0;
  for (let i = 0; i < a.byteLength; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}
function decodeKeyInput(input) {
  if (typeof input === "string") {
    const decoded = base64UrlToBytes(input);
    if (!decoded)
      throw new Error("Invalid canonical base64url key input");
    return decoded;
  }
  return toOwnedBytes2(input);
}
function hasDangerousKeys(root) {
  const stack = [root];
  while (stack.length > 0) {
    const current = stack.pop();
    if (current === null || typeof current !== "object")
      continue;
    if (Array.isArray(current)) {
      for (const item of current)
        stack.push(item);
      continue;
    }
    for (const key of Object.keys(current)) {
      if (DANGEROUS_KEYS.has(key))
        return true;
      stack.push(current[key]);
    }
  }
  return false;
}
function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
async function importMlDsa65PrivateKey(input, options) {
  assertPostQuantumWebCryptoSupported();
  const extractable = options?.extractable ?? false;
  const format = options?.format ?? (typeof input === "string" || input instanceof Uint8Array ? "raw-seed" : "jwk");
  if (format === "jwk") {
    if (typeof input === "string" || input instanceof Uint8Array) {
      throw new Error("JWK format requires a JsonWebKey object");
    }
    return await getSubtle().importKey("jwk", input, PQ_ALGORITHMS.signing, extractable, ["sign"]);
  }
  if (!(typeof input === "string" || input instanceof Uint8Array)) {
    throw new Error(`Format "${format}" requires base64url string or Uint8Array input`);
  }
  const bytes = decodeKeyInput(input);
  if (format === "raw-seed" && bytes.byteLength !== ML_DSA_65_SEED_BYTES) {
    throw new Error(`${PQ_ALGORITHMS.signing} raw-seed must be ${ML_DSA_65_SEED_BYTES} bytes`);
  }
  return await getSubtle().importKey(format, bytes, PQ_ALGORITHMS.signing, extractable, ["sign"]);
}
async function deriveMlDsa65PublicKey(privateKey) {
  const subtle = getSubtle();
  if (typeof subtle.getPublicKey !== "function") {
    throw new Error("SubtleCrypto.getPublicKey is unavailable in this runtime");
  }
  return await subtle.getPublicKey(privateKey, ["verify"]);
}
function buildTokenClaims(payload, options) {
  const now = options?.nowSeconds ?? Math.floor(Date.now() / 1e3);
  const ttl = options?.ttlSeconds ?? DEFAULT_TOKEN_TTL_SECONDS;
  if (!Number.isFinite(now) || !Number.isFinite(ttl) || ttl <= 0) {
    throw new Error("nowSeconds must be finite and ttlSeconds must be positive");
  }
  const iat = typeof payload["iat"] === "number" && Number.isFinite(payload["iat"]) ? payload["iat"] : Math.floor(now);
  const exp = typeof payload["exp"] === "number" && Number.isFinite(payload["exp"]) ? payload["exp"] : Math.floor(iat + ttl);
  if (exp < iat) {
    throw new Error("Token exp must be greater than or equal to iat");
  }
  if (hasDangerousKeys(payload)) {
    throw new Error("Token payload contains disallowed object key");
  }
  return { ...payload, iat, exp };
}
async function importHmacKey(secret, usages) {
  if (secret instanceof CryptoKey)
    return secret;
  const raw = typeof secret === "string" ? textEncoder2.encode(secret) : toOwnedBytes2(secret);
  if (raw.byteLength === 0)
    throw new Error("HMAC secret must not be empty");
  return await getSubtle().importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, usages);
}
async function signTokenV2(payload, signingKey, options) {
  assertPostQuantumWebCryptoSupported();
  assertValidKid(signingKey.kid);
  const claims = buildTokenClaims(payload, options);
  const payloadB64 = bytesToBase64Url(textEncoder2.encode(JSON.stringify(claims)));
  const signingInput = `${TOKEN_VERSION_V2}.${signingKey.kid}.${payloadB64}`;
  const sig = await getSubtle().sign(PQ_ALGORITHMS.signing, signingKey.privateKey, textEncoder2.encode(signingInput));
  const token = `${signingInput}.${bytesToBase64Url(new Uint8Array(sig))}`;
  const maxBytes = options?.maxTokenBytes ?? DEFAULT_MAX_TOKEN_BYTES;
  if (token.length > maxBytes) {
    throw new Error(`Signed token exceeds maximum allowed size (${maxBytes} bytes)`);
  }
  return token;
}
async function signTokenV1Hmac(payload, hmacKey, options) {
  assertValidKid(hmacKey.kid);
  const claims = buildTokenClaims(payload, options);
  const payloadB64 = bytesToBase64Url(textEncoder2.encode(JSON.stringify(claims)));
  const signingInput = `${TOKEN_VERSION_V1}.${hmacKey.kid}.${payloadB64}`;
  const key = await importHmacKey(hmacKey.secret, ["sign"]);
  const mac = await getSubtle().sign("HMAC", key, textEncoder2.encode(signingInput));
  const token = `${signingInput}.${bytesToBase64Url(new Uint8Array(mac))}`;
  const maxBytes = options?.maxTokenBytes ?? DEFAULT_MAX_TOKEN_BYTES;
  if (token.length > maxBytes) {
    throw new Error(`Signed token exceeds maximum allowed size (${maxBytes} bytes)`);
  }
  return token;
}
function failToken(code, message) {
  return { ok: false, code, message };
}
function matchesAudience(aud, expected) {
  const allowed = typeof expected === "string" ? [expected] : expected;
  if (typeof aud === "string")
    return allowed.includes(aud);
  if (Array.isArray(aud)) {
    return aud.some((entry) => typeof entry === "string" && allowed.includes(entry));
  }
  return false;
}
async function verifyTokenDual(token, keyring, options) {
  const maxBytes = options?.maxTokenBytes ?? DEFAULT_MAX_TOKEN_BYTES;
  if (typeof token !== "string" || token.length === 0) {
    return failToken("MALFORMED_TOKEN", "Token must be a non-empty string");
  }
  if (token.length > maxBytes || textEncoder2.encode(token).byteLength > maxBytes) {
    return failToken("TOKEN_TOO_LARGE", "Token exceeds maximum allowed size");
  }
  const parts = token.split(".");
  if (parts.length !== 4) {
    return failToken("MALFORMED_TOKEN", "Token must contain exactly 4 dot-separated segments");
  }
  const [version, kid, payloadB64, sigB64] = parts;
  if (!KID_PATTERN.test(kid) || payloadB64.length === 0 || sigB64.length === 0) {
    return failToken("MALFORMED_TOKEN", "Token header or segment encoding is invalid");
  }
  const sigBytes = base64UrlToBytes(sigB64);
  if (!sigBytes) {
    return failToken("MALFORMED_TOKEN", "Token signature encoding is invalid");
  }
  const signingInput = textEncoder2.encode(`${version}.${kid}.${payloadB64}`);
  let algorithm;
  if (version === TOKEN_VERSION_V2) {
    assertPostQuantumWebCryptoSupported();
    const entry = keyring.mlDsa65Keys.find((k) => k.kid === kid);
    if (!entry) {
      return failToken("UNKNOWN_KID", "Unknown v2 signing key id");
    }
    if (sigBytes.byteLength !== ML_DSA_65_SIGNATURE_BYTES) {
      return failToken("INVALID_SIGNATURE", "Invalid v2 signature length");
    }
    const valid = await getSubtle().verify(PQ_ALGORITHMS.signing, entry.publicKey, sigBytes, signingInput);
    if (!valid) {
      return failToken("INVALID_SIGNATURE", "Invalid v2 signature");
    }
    algorithm = PQ_ALGORITHMS.signing;
  } else if (version === TOKEN_VERSION_V1) {
    if (options?.allowV1 === false) {
      return failToken("V1_DISABLED", "Legacy v1 HMAC tokens are disabled");
    }
    const entry = keyring.hmacV1Keys?.find((k) => k.kid === kid);
    if (!entry) {
      return failToken("UNKNOWN_KID", "Unknown v1 HMAC key id");
    }
    if (sigBytes.byteLength !== HMAC_SHA256_BYTES) {
      return failToken("INVALID_SIGNATURE", "Invalid v1 MAC length");
    }
    const hmacKey = await importHmacKey(entry.secret, ["verify"]);
    let valid;
    if (hmacKey.usages.includes("verify")) {
      valid = await getSubtle().verify("HMAC", hmacKey, sigBytes, signingInput);
    } else {
      const expectedMac = new Uint8Array(await getSubtle().sign("HMAC", hmacKey, signingInput));
      valid = constantTimeEqual(expectedMac, sigBytes);
    }
    if (!valid) {
      return failToken("INVALID_SIGNATURE", "Invalid v1 MAC");
    }
    algorithm = PQ_ALGORITHMS.legacyMac;
  } else {
    return failToken("UNSUPPORTED_VERSION", "Unsupported token version");
  }
  const payloadBytes = base64UrlToBytes(payloadB64);
  if (!payloadBytes) {
    return failToken("INVALID_PAYLOAD", "Token payload encoding is invalid");
  }
  let parsed;
  try {
    parsed = JSON.parse(textDecoder2.decode(payloadBytes));
  } catch {
    return failToken("INVALID_PAYLOAD", "Token payload is not valid UTF-8 JSON");
  }
  if (!isPlainObject(parsed) || hasDangerousKeys(parsed)) {
    return failToken("INVALID_PAYLOAD", "Token payload must be a safe JSON object");
  }
  const iat = parsed["iat"];
  const exp = parsed["exp"];
  if (typeof iat !== "number" || !Number.isFinite(iat) || typeof exp !== "number" || !Number.isFinite(exp)) {
    return failToken("MISSING_CLAIMS", "Token must include finite numeric iat and exp claims");
  }
  if (exp < iat) {
    return failToken("INVALID_PAYLOAD", "Token exp must not precede iat");
  }
  const now = options?.nowSeconds ?? Math.floor(Date.now() / 1e3);
  const skew = options?.clockSkewSeconds ?? DEFAULT_CLOCK_SKEW_SECONDS;
  if (exp <= now - skew) {
    return failToken("TOKEN_EXPIRED", "Token has expired");
  }
  if (iat > now + skew) {
    return failToken("TOKEN_FROM_FUTURE", "Token iat is in the future");
  }
  if (options?.expectedAud !== void 0 && !matchesAudience(parsed["aud"], options.expectedAud)) {
    return failToken("AUDIENCE_MISMATCH", "Token audience does not match");
  }
  if (options?.expectedIss !== void 0 && parsed["iss"] !== options.expectedIss) {
    return failToken("ISSUER_MISMATCH", "Token issuer does not match");
  }
  return {
    ok: true,
    version,
    algorithm,
    kid,
    payload: parsed
  };
}
async function importMlKem768PrivateKey(input, options) {
  assertPostQuantumWebCryptoSupported();
  const extractable = options?.extractable ?? false;
  const format = options?.format ?? (typeof input === "string" || input instanceof Uint8Array ? "raw-seed" : "jwk");
  const usages = ["decapsulateBits"];
  if (format === "jwk") {
    if (typeof input === "string" || input instanceof Uint8Array) {
      throw new Error("JWK format requires a JsonWebKey object");
    }
    return await getSubtle().importKey("jwk", input, PQ_ALGORITHMS.kem, extractable, usages);
  }
  if (!(typeof input === "string" || input instanceof Uint8Array)) {
    throw new Error(`Format "${format}" requires base64url string or Uint8Array input`);
  }
  const bytes = decodeKeyInput(input);
  if (format === "raw-seed" && bytes.byteLength !== ML_KEM_768_SEED_BYTES) {
    throw new Error(`${PQ_ALGORITHMS.kem} raw-seed must be ${ML_KEM_768_SEED_BYTES} bytes`);
  }
  return await getSubtle().importKey(format, bytes, PQ_ALGORITHMS.kem, extractable, usages);
}
async function deriveMlKem768PublicKey(privateKey) {
  const subtle = getSubtle();
  if (typeof subtle.getPublicKey !== "function") {
    throw new Error("SubtleCrypto.getPublicKey is unavailable in this runtime");
  }
  return await subtle.getPublicKey(privateKey, ["encapsulateBits"]);
}
async function deriveAesGcmKey(sharedSecret, iv, kid, usages) {
  const hkdfKey = await getSubtle().importKey("raw", sharedSecret, "HKDF", false, ["deriveKey"]);
  return await getSubtle().deriveKey({
    name: "HKDF",
    hash: "SHA-256",
    salt: iv,
    info: textEncoder2.encode(`${ENVELOPE_VERSION}-aes256gcm|${kid}`)
  }, hkdfKey, { name: "AES-GCM", length: 256 }, false, usages);
}
function buildEnvelopeAad(kid, kemCtB64, ivB64, contextAad) {
  return textEncoder2.encode(`${ENVELOPE_VERSION}|${kid}|${kemCtB64}|${ivB64}|${contextAad ?? ""}`);
}
async function encryptEnvelope(plaintext, recipient, options) {
  assertPostQuantumWebCryptoSupported();
  assertValidKid(recipient.kid);
  const subtle = getSubtle();
  if (typeof subtle.encapsulateBits !== "function") {
    throw new Error("SubtleCrypto.encapsulateBits is unavailable in this runtime");
  }
  const { ciphertext: kemCt, sharedKey } = await subtle.encapsulateBits(PQ_ALGORITHMS.kem, recipient.publicKey);
  const iv = new Uint8Array(AES_GCM_IV_BYTES);
  crypto.getRandomValues(iv);
  const aesKey = await deriveAesGcmKey(sharedKey, iv, recipient.kid, ["encrypt"]);
  const kemCtB64 = bytesToBase64Url(new Uint8Array(kemCt));
  const ivB64 = bytesToBase64Url(iv);
  const additionalData = buildEnvelopeAad(recipient.kid, kemCtB64, ivB64, options?.aad);
  const data = typeof plaintext === "string" ? textEncoder2.encode(plaintext) : toOwnedBytes2(plaintext);
  const aesCt = await subtle.encrypt({ name: "AES-GCM", iv, additionalData }, aesKey, data);
  const envelope = `${ENVELOPE_VERSION}.${recipient.kid}.${kemCtB64}.${ivB64}.${bytesToBase64Url(new Uint8Array(aesCt))}`;
  const maxBytes = options?.maxEnvelopeBytes ?? DEFAULT_MAX_ENVELOPE_BYTES;
  if (envelope.length > maxBytes) {
    throw new Error(`Envelope exceeds maximum allowed size (${maxBytes} bytes)`);
  }
  return envelope;
}
async function decryptEnvelope(envelope, keyring, options) {
  assertPostQuantumWebCryptoSupported();
  const maxBytes = options?.maxEnvelopeBytes ?? DEFAULT_MAX_ENVELOPE_BYTES;
  if (typeof envelope !== "string" || envelope.length > maxBytes) {
    throw new Error("Envelope is invalid or exceeds maximum allowed size");
  }
  const parts = envelope.split(".");
  if (parts.length !== 5) {
    throw new Error("Envelope must contain exactly 5 dot-separated segments");
  }
  const [version, kid, kemCtB64, ivB64, aesCtB64] = parts;
  if (version !== ENVELOPE_VERSION || !KID_PATTERN.test(kid)) {
    throw new Error("Unsupported envelope version or invalid key id");
  }
  const entry = keyring.find((k) => k.kid === kid);
  if (!entry) {
    throw new Error("No decryption key found for envelope key id");
  }
  const kemCt = base64UrlToBytes(kemCtB64);
  const iv = base64UrlToBytes(ivB64);
  const aesCt = base64UrlToBytes(aesCtB64);
  if (!kemCt || !iv || !aesCt) {
    throw new Error("Envelope segment encoding is invalid");
  }
  if (kemCt.byteLength !== ML_KEM_768_CIPHERTEXT_BYTES || iv.byteLength !== AES_GCM_IV_BYTES || aesCt.byteLength < AES_GCM_TAG_BYTES) {
    throw new Error("Envelope segment length is invalid");
  }
  const subtle = getSubtle();
  if (typeof subtle.decapsulateBits !== "function") {
    throw new Error("SubtleCrypto.decapsulateBits is unavailable in this runtime");
  }
  const sharedKey = await subtle.decapsulateBits(PQ_ALGORITHMS.kem, entry.privateKey, kemCt);
  const aesKey = await deriveAesGcmKey(sharedKey, iv, kid, ["decrypt"]);
  const additionalData = buildEnvelopeAad(kid, kemCtB64, ivB64, options?.aad);
  const decrypted = await subtle.decrypt({ name: "AES-GCM", iv, additionalData }, aesKey, aesCt);
  return new Uint8Array(decrypted);
}
async function decryptEnvelopeToString(envelope, keyring, options) {
  const bytes = await decryptEnvelope(envelope, keyring, options);
  return textDecoder2.decode(bytes);
}
function readCfMetadata(request) {
  return request.cf;
}
function isLocalhostRequestWithoutCf(request) {
  if (readCfMetadata(request) !== void 0)
    return false;
  if (!(request instanceof Request))
    return false;
  try {
    return LOOPBACK_HOSTNAMES.has(new URL(request.url).hostname);
  } catch {
    return false;
  }
}
function inspectEdgeTls(request, options) {
  const cf = readCfMetadata(request);
  const group = typeof cf?.tlsClientKeyExchangeGroup === "string" ? cf.tlsClientKeyExchangeGroup : null;
  const tlsVersion = typeof cf?.tlsVersion === "string" ? cf.tlsVersion : null;
  const tlsCipher = typeof cf?.tlsCipher === "string" ? cf.tlsCipher : null;
  const allowedGroups = options?.allowedGroups ?? DEFAULT_ALLOWED_PQ_TLS_GROUPS;
  if (!group) {
    return { classification: "unavailable", isPostQuantum: false, keyExchangeGroup: null, tlsVersion, tlsCipher };
  }
  if (allowedGroups.includes(group)) {
    return { classification: "pq", isPostQuantum: true, keyExchangeGroup: group, tlsVersion, tlsCipher };
  }
  if (group === "UNK") {
    return { classification: "unknown", isPostQuantum: false, keyExchangeGroup: group, tlsVersion, tlsCipher };
  }
  return { classification: "classical", isPostQuantum: false, keyExchangeGroup: group, tlsVersion, tlsCipher };
}
function enforcePostQuantumTls(request, options) {
  const mode = options?.mode ?? "observe";
  const inspection = inspectEdgeTls(request, options?.allowedGroups ? { allowedGroups: options.allowedGroups } : void 0);
  const headerValue = inspection.isPostQuantum ? `pq:${inspection.keyExchangeGroup}` : `${inspection.classification}:${inspection.keyExchangeGroup ?? "none"}`;
  if (mode === "observe" || inspection.isPostQuantum) {
    return { allowed: true, inspection, headerName: "X-PQ-TLS-Status", headerValue };
  }
  if (options?.allowLocalhost === true && isLocalhostRequestWithoutCf(request)) {
    return { allowed: true, inspection, headerName: "X-PQ-TLS-Status", headerValue: "localhost-bypass" };
  }
  return {
    allowed: false,
    inspection,
    headerName: "X-PQ-TLS-Status",
    headerValue,
    response: new Response(JSON.stringify({
      error: "post_quantum_tls_required",
      required_group: PQ_ALGORITHMS.tlsKeyExchangeGroup,
      status: inspection.classification
    }), {
      status: 426,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        "X-PQ-TLS-Status": headerValue
      }
    })
  };
}

// node_modules/@colorado-startups/post-quantum-encrypted-logins/dist/packages/webauthn/ceremony.js
var FLAG_UP = 1;
var FLAG_UV = 4;
var FLAG_BE = 8;
var FLAG_BS = 16;
var FLAG_AT = 64;
var textEncoder3 = new TextEncoder();
var textDecoder3 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
function toOwnedBytes3(bytes) {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy;
}
function bytesToHex(bytes) {
  let out = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    out += bytes[i].toString(16).padStart(2, "0");
  }
  return out;
}
function formatUuid(bytes) {
  const h = bytesToHex(bytes);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
}
async function sha256Bytes(bytes) {
  const digest = await crypto.subtle.digest("SHA-256", toOwnedBytes3(bytes));
  return new Uint8Array(digest);
}
function generateWebAuthnChallenge(byteLength = 32) {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return bytesToBase64Url(bytes);
}
function createRegistrationOptions(input) {
  const challenge = input.challenge ?? generateWebAuthnChallenge(32);
  const residentKey = input.residentKey ?? "preferred";
  const userVerification = input.userVerification ?? "preferred";
  const params = input.requirePostQuantum ? [...POST_QUANTUM_ONLY_PUB_KEY_CRED_PARAMS] : [...DEFAULT_PUB_KEY_CRED_PARAMS];
  const options = {
    challenge,
    rp: { id: input.rpId, name: input.rpName },
    user: {
      id: bytesToBase64Url(textEncoder3.encode(input.userId)),
      name: input.userName,
      displayName: input.userDisplayName
    },
    pubKeyCredParams: params,
    timeout: input.timeoutMs ?? 6e4,
    attestation: "none",
    authenticatorSelection: {
      residentKey,
      requireResidentKey: residentKey === "required",
      userVerification
    }
  };
  if (input.excludeCredentialIds && input.excludeCredentialIds.length > 0) {
    options.excludeCredentials = input.excludeCredentialIds.map((id) => ({
      type: "public-key",
      id
    }));
  }
  return options;
}
function createAuthenticationOptions(input) {
  const options = {
    challenge: input.challenge ?? generateWebAuthnChallenge(32),
    rpId: input.rpId,
    timeout: input.timeoutMs ?? 6e4,
    userVerification: input.userVerification ?? "preferred"
  };
  if (input.allowCredentialIds && input.allowCredentialIds.length > 0) {
    options.allowCredentials = input.allowCredentialIds.map((id) => ({
      type: "public-key",
      id
    }));
  }
  return options;
}
function parseAuthenticatorData(authData) {
  if (authData.byteLength < 37) {
    throw new Error("authenticatorData must be at least 37 bytes");
  }
  const view = new DataView(authData.buffer, authData.byteOffset, authData.byteLength);
  const rpIdHash = authData.slice(0, 32);
  const flags = authData[32];
  const signCount = view.getUint32(33, false);
  const userPresent = (flags & FLAG_UP) !== 0;
  const userVerified = (flags & FLAG_UV) !== 0;
  const backupEligible = (flags & FLAG_BE) !== 0;
  const backupState = (flags & FLAG_BS) !== 0;
  const attestedCredentialDataIncluded = (flags & FLAG_AT) !== 0;
  let aaguid = null;
  let credentialId = null;
  let credentialPublicKeyCose = null;
  if (attestedCredentialDataIncluded) {
    if (authData.byteLength < 55) {
      throw new Error("Truncated attested credential data");
    }
    aaguid = formatUuid(authData.subarray(37, 53));
    const credIdLen = view.getUint16(53, false);
    const credIdStart = 55;
    const credIdEnd = credIdStart + credIdLen;
    if (credIdLen === 0 || credIdEnd >= authData.byteLength) {
      throw new Error("Invalid credentialId length in authenticatorData");
    }
    credentialId = authData.slice(credIdStart, credIdEnd);
    const keySlice = authData.subarray(credIdEnd);
    const { bytesRead } = decodeCborPrefix(keySlice);
    credentialPublicKeyCose = keySlice.slice(0, bytesRead);
  }
  return {
    rpIdHash,
    flags,
    userPresent,
    userVerified,
    backupEligible,
    backupState,
    attestedCredentialDataIncluded,
    signCount,
    aaguid,
    credentialId,
    credentialPublicKeyCose
  };
}
function validateClientData(clientDataB64, expectedType, expectedChallenge, expectedOrigin) {
  const bytes = base64UrlToBytes(clientDataB64);
  if (!bytes || bytes.byteLength === 0 || bytes.byteLength > 8192) {
    return { ok: false, code: "INVALID_CLIENT_DATA", message: "Malformed clientDataJSON encoding" };
  }
  let parsed;
  try {
    parsed = JSON.parse(textDecoder3.decode(bytes));
  } catch {
    return { ok: false, code: "INVALID_CLIENT_DATA", message: "clientDataJSON is not valid UTF-8 JSON" };
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, code: "INVALID_CLIENT_DATA", message: "clientDataJSON must be an object" };
  }
  const obj = parsed;
  if (obj["type"] !== expectedType) {
    return { ok: false, code: "INVALID_CLIENT_DATA", message: `Expected type ${expectedType}` };
  }
  if (obj["crossOrigin"] === true) {
    return { ok: false, code: "CROSS_ORIGIN_REJECTED", message: "Cross-origin WebAuthn ceremonies are rejected" };
  }
  if (typeof obj["origin"] !== "string" || obj["origin"] !== expectedOrigin) {
    return { ok: false, code: "ORIGIN_MISMATCH", message: "WebAuthn origin does not match expected origin" };
  }
  const receivedChallenge = typeof obj["challenge"] === "string" ? base64UrlToBytes(obj["challenge"]) : null;
  const expectedChallengeBytes = base64UrlToBytes(expectedChallenge);
  if (!receivedChallenge || !expectedChallengeBytes || !constantTimeEqual(receivedChallenge, expectedChallengeBytes)) {
    return { ok: false, code: "CHALLENGE_MISMATCH", message: "WebAuthn challenge mismatch" };
  }
  return { ok: true, data: { bytes } };
}
async function verifyRegistrationResponse(input) {
  if (input.response?.type !== "public-key" || !input.response.id || !input.response.response || typeof input.response.response !== "object" || typeof input.response.response.clientDataJSON !== "string" || typeof input.response.response.attestationObject !== "string") {
    return { ok: false, code: "INVALID_RESPONSE", message: "Invalid registration response shape" };
  }
  if (input.response.rawId && input.response.rawId !== input.response.id) {
    return { ok: false, code: "CREDENTIAL_ID_MISMATCH", message: "rawId does not match id" };
  }
  const cdCheck = validateClientData(input.response.response.clientDataJSON, "webauthn.create", input.expectedChallenge, input.expectedOrigin);
  if (!cdCheck.ok)
    return cdCheck;
  const attBytes = base64UrlToBytes(input.response.response.attestationObject);
  if (!attBytes) {
    return { ok: false, code: "INVALID_RESPONSE", message: "Malformed attestationObject encoding" };
  }
  let authDataBytes;
  try {
    const attObj = decodeCbor(attBytes);
    if (!(attObj instanceof Map)) {
      return { ok: false, code: "INVALID_RESPONSE", message: "attestationObject must be a CBOR map" };
    }
    const rawAuthData = attObj.get("authData");
    if (!(rawAuthData instanceof Uint8Array)) {
      return { ok: false, code: "INVALID_RESPONSE", message: "attestationObject missing authData" };
    }
    authDataBytes = rawAuthData;
  } catch (err) {
    return {
      ok: false,
      code: "INVALID_RESPONSE",
      message: err instanceof Error ? err.message : "Invalid attestationObject CBOR"
    };
  }
  let authData;
  try {
    authData = parseAuthenticatorData(authDataBytes);
  } catch (err) {
    return {
      ok: false,
      code: "INVALID_RESPONSE",
      message: err instanceof Error ? err.message : "Invalid authenticatorData"
    };
  }
  const expectedRpHash = await sha256Bytes(textEncoder3.encode(input.expectedRpId));
  if (!constantTimeEqual(authData.rpIdHash, expectedRpHash)) {
    return { ok: false, code: "RP_ID_MISMATCH", message: "authenticatorData rpIdHash mismatch" };
  }
  if (!authData.userPresent) {
    return { ok: false, code: "USER_PRESENCE_REQUIRED", message: "User presence flag (UP) is not set" };
  }
  if (input.requireUserVerification && !authData.userVerified) {
    return { ok: false, code: "USER_VERIFICATION_REQUIRED", message: "User verification flag (UV) is not set" };
  }
  if (!authData.attestedCredentialDataIncluded || !authData.credentialId || !authData.credentialPublicKeyCose) {
    return { ok: false, code: "MISSING_ATTESTED_CREDENTIAL", message: "Attested credential data missing" };
  }
  const credIdB64 = bytesToBase64Url(authData.credentialId);
  if (credIdB64 !== input.response.id) {
    return { ok: false, code: "CREDENTIAL_ID_MISMATCH", message: "Credential ID does not match authData" };
  }
  let parsedKey;
  try {
    parsedKey = parseCosePublicKey(authData.credentialPublicKeyCose);
  } catch (err) {
    return {
      ok: false,
      code: "INVALID_COSE_KEY",
      message: err instanceof Error ? err.message : "Unsupported or malformed COSE public key"
    };
  }
  const isPq = isPostQuantumCoseAlg(parsedKey.alg);
  if (input.requirePostQuantum && !isPq) {
    return {
      ok: false,
      code: "POST_QUANTUM_REQUIRED",
      message: "Policy requires a post-quantum ML-DSA passkey (-49, -48, or -50)"
    };
  }
  return {
    ok: true,
    credentialId: credIdB64,
    coseAlg: parsedKey.alg,
    isPostQuantum: isPq,
    publicKeyCose: bytesToBase64Url(authData.credentialPublicKeyCose),
    parsedKey,
    signCount: authData.signCount,
    aaguid: authData.aaguid,
    backupEligible: authData.backupEligible,
    backupState: authData.backupState,
    transports: Array.isArray(input.response.response.transports) ? input.response.response.transports.filter((t) => typeof t === "string").slice(0, 8) : []
  };
}
async function verifyAuthenticationResponse(input) {
  if (input.response?.type !== "public-key" || !input.response.id || !input.response.response || typeof input.response.response !== "object" || typeof input.response.response.clientDataJSON !== "string" || typeof input.response.response.authenticatorData !== "string" || typeof input.response.response.signature !== "string") {
    return { ok: false, code: "INVALID_RESPONSE", message: "Invalid authentication response shape" };
  }
  if (input.response.rawId && input.response.rawId !== input.response.id) {
    return { ok: false, code: "INVALID_RESPONSE", message: "rawId does not match id" };
  }
  const cdCheck = validateClientData(input.response.response.clientDataJSON, "webauthn.get", input.expectedChallenge, input.expectedOrigin);
  if (!cdCheck.ok)
    return cdCheck;
  const authDataBytes = base64UrlToBytes(input.response.response.authenticatorData);
  const sigBytes = base64UrlToBytes(input.response.response.signature);
  const coseBytes = base64UrlToBytes(input.storedPublicKeyCose);
  if (!authDataBytes || !sigBytes || !coseBytes) {
    return { ok: false, code: "INVALID_RESPONSE", message: "Malformed assertion encoding" };
  }
  let authData;
  try {
    authData = parseAuthenticatorData(authDataBytes);
  } catch (err) {
    return {
      ok: false,
      code: "INVALID_RESPONSE",
      message: err instanceof Error ? err.message : "Invalid authenticatorData"
    };
  }
  const expectedRpHash = await sha256Bytes(textEncoder3.encode(input.expectedRpId));
  if (!constantTimeEqual(authData.rpIdHash, expectedRpHash)) {
    return { ok: false, code: "RP_ID_MISMATCH", message: "authenticatorData rpIdHash mismatch" };
  }
  if (!authData.userPresent) {
    return { ok: false, code: "USER_PRESENCE_REQUIRED", message: "User presence flag (UP) is not set" };
  }
  if (input.requireUserVerification && !authData.userVerified) {
    return { ok: false, code: "USER_VERIFICATION_REQUIRED", message: "User verification flag (UV) is not set" };
  }
  if ((input.storedSignCount > 0 || authData.signCount > 0) && authData.signCount <= input.storedSignCount) {
    return { ok: false, code: "SIGN_COUNT_REPLAY", message: "Authenticator signCount did not advance" };
  }
  let parsedKey;
  try {
    parsedKey = parseCosePublicKey(coseBytes);
  } catch (err) {
    return {
      ok: false,
      code: "INVALID_COSE_KEY",
      message: err instanceof Error ? err.message : "Stored COSE key is invalid"
    };
  }
  const clientDataHash = await sha256Bytes(cdCheck.data.bytes);
  const signedData = new Uint8Array(authDataBytes.byteLength + clientDataHash.byteLength);
  signedData.set(authDataBytes, 0);
  signedData.set(clientDataHash, authDataBytes.byteLength);
  let valid = false;
  try {
    valid = await verifyCoseSignature(parsedKey, sigBytes, signedData);
  } catch {
    return { ok: false, code: "INVALID_SIGNATURE", message: "Signature verification failed" };
  }
  if (!valid) {
    return { ok: false, code: "INVALID_SIGNATURE", message: "Invalid assertion signature" };
  }
  return {
    ok: true,
    credentialId: input.response.id,
    signCount: authData.signCount,
    backupEligible: authData.backupEligible,
    backupState: authData.backupState
  };
}

// node_modules/@colorado-startups/post-quantum-encrypted-logins/dist/packages/cloudflare-d1/password.js
var PBKDF2_ITERATIONS = 1e5;
var PBKDF2_HASH_BITS = 256;
var PBKDF2_HASH_BYTES = PBKDF2_HASH_BITS / 8;
var PASSWORD_HASH_VERSION = "v1";
var PASSWORD_HASH_ALG = "pbkdf2-sha256";
var DUMMY_PASSWORD_HASH = `${PASSWORD_HASH_VERSION}$${PASSWORD_HASH_ALG}$${PBKDF2_ITERATIONS}$${"A".repeat(22)}$${"A".repeat(43)}`;
var textEncoder4 = new TextEncoder();

// node_modules/@colorado-startups/post-quantum-encrypted-logins/dist/packages/cloudflare-d1/schema.js
var COMPATIBLE_TABLE_SET = new Set(COMPATIBLE_D1_AUTH_TABLES);
var ISOLATED_TABLE_SET = new Set(ISOLATED_TENANT_TABLES);

// node_modules/@colorado-startups/post-quantum-encrypted-logins/dist/packages/cloudflare-d1/security.js
var MAX_AUTH_JSON_BYTES = 16 * 1024;
var textEncoder5 = new TextEncoder();
var textDecoder4 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
async function sha256Hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", textEncoder5.encode(text));
  const bytes = new Uint8Array(digest);
  let hex = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    hex += bytes[i].toString(16).padStart(2, "0");
  }
  return hex;
}

// node_modules/@colorado-startups/post-quantum-encrypted-logins/dist/packages/cloudflare-d1/step-up.js
var STEP_UP_TOKEN_PURPOSE = "step_up";
var STEP_UP_METHODS = ["totp", "recovery_code", "passkey", "password"];
var DEFAULT_STEP_UP_MAX_AGE_SECONDS = 300;
var MIN_STEP_UP_MAX_AGE_SECONDS = 1;
var MAX_STEP_UP_MAX_AGE_SECONDS = 900;
var CONTROL_OR_WS_PATTERN = /[\s\u0000-\u001f\u007f]/;
var STEP_UP_METHOD_SET = new Set(STEP_UP_METHODS);
var textEncoder6 = new TextEncoder();
function isValidStepUpIdentifier(value) {
  return typeof value === "string" && value.length > 0 && value.length <= 128 && !CONTROL_OR_WS_PATTERN.test(value);
}
function isStepUpMethod(value) {
  return typeof value === "string" && STEP_UP_METHOD_SET.has(value);
}
function assertValidMaxAge(seconds) {
  if (!Number.isInteger(seconds) || seconds < MIN_STEP_UP_MAX_AGE_SECONDS || seconds > MAX_STEP_UP_MAX_AGE_SECONDS) {
    throw new Error(`Step-up max age must be an integer between ${MIN_STEP_UP_MAX_AGE_SECONDS} and ${MAX_STEP_UP_MAX_AGE_SECONDS} seconds`);
  }
  return seconds;
}
async function issueStepUpToken(input, signingKey, options) {
  if (!isValidStepUpIdentifier(input.memberId)) {
    throw new Error("Invalid memberId for step-up token");
  }
  if (!isValidStepUpIdentifier(input.sessionTokenHash)) {
    throw new Error("Invalid sessionTokenHash for step-up token");
  }
  if (!isStepUpMethod(input.method)) {
    throw new Error("Invalid step-up method");
  }
  const ttlSeconds = assertValidMaxAge(options?.ttlSeconds ?? DEFAULT_STEP_UP_MAX_AGE_SECONDS);
  const nowSeconds = options?.nowSeconds !== void 0 ? Math.floor(options.nowSeconds) : Math.floor((options?.now ?? /* @__PURE__ */ new Date()).getTime() / 1e3);
  if (!Number.isFinite(nowSeconds)) {
    throw new Error("nowSeconds must be finite");
  }
  const jtiBytes = new Uint8Array(16);
  crypto.getRandomValues(jtiBytes);
  const jti = bytesToBase64Url(jtiBytes);
  const token = await signTokenV2({
    purpose: STEP_UP_TOKEN_PURPOSE,
    sub: input.memberId,
    sid: input.sessionTokenHash,
    method: input.method,
    jti
  }, signingKey, {
    nowSeconds,
    ttlSeconds,
    ...options?.maxTokenBytes !== void 0 ? { maxTokenBytes: options.maxTokenBytes } : {}
  });
  return {
    token,
    expiresAt: new Date((nowSeconds + ttlSeconds) * 1e3).toISOString(),
    method: input.method
  };
}

// node_modules/@colorado-startups/post-quantum-encrypted-logins/dist/packages/webauthn/store.js
var DEFAULT_CHALLENGE_TTL_SECONDS = 300;
async function createWebAuthnChallenge(db, input) {
  const challengeHash = await sha256Hex(input.challenge);
  const now = input.now ?? /* @__PURE__ */ new Date();
  const expiresAt = new Date(now.getTime() + (input.ttlSeconds ?? DEFAULT_CHALLENGE_TTL_SECONDS) * 1e3).toISOString();
  await db.prepare(`INSERT INTO member_webauthn_challenges
         (challenge_hash, member_id, ceremony, rp_id, expected_origin, require_post_quantum, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).bind(challengeHash, input.memberId ?? null, input.ceremony, input.rpId, input.expectedOrigin, input.requirePostQuantum ? 1 : 0, expiresAt, now.toISOString()).run();
  return { challengeHash, expiresAt };
}
async function consumeWebAuthnChallenge(db, challenge, ceremony, now = /* @__PURE__ */ new Date(), memberId, expected) {
  if (!challenge || challenge.length < 16 || challenge.length > 256)
    return null;
  const challengeHash = await sha256Hex(challenge);
  const nowIso = now.toISOString();
  const clauses = [
    "challenge_hash = ?",
    "ceremony = ?",
    "consumed_at IS NULL",
    "expires_at > ?"
  ];
  const bindings = [nowIso, challengeHash, ceremony, nowIso];
  if (memberId !== void 0) {
    clauses.push("member_id = ?");
    bindings.push(memberId);
  }
  if (expected?.rpId !== void 0) {
    clauses.push("rp_id = ?");
    bindings.push(expected.rpId);
  }
  if (expected?.expectedOrigin !== void 0) {
    clauses.push("expected_origin = ?");
    bindings.push(expected.expectedOrigin);
  }
  const row = await db.prepare(`UPDATE member_webauthn_challenges
       SET consumed_at = ?
       WHERE ${clauses.join(" AND ")}
       RETURNING *`).bind(...bindings).first();
  return row ?? null;
}
async function savePasskey(db, input) {
  const nowIso = (input.now ?? /* @__PURE__ */ new Date()).toISOString();
  const transportsJson = input.transports && input.transports.length > 0 ? JSON.stringify(input.transports) : null;
  await db.prepare(`INSERT INTO member_passkeys
         (credential_id, member_id, cose_alg, public_key_cose, sign_count, aaguid, transports,
          backup_eligible, backup_state, nickname, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).bind(input.credentialId, input.memberId, input.coseAlg, input.publicKeyCose, input.signCount, input.aaguid ?? null, transportsJson, input.backupEligible ? 1 : 0, input.backupState ? 1 : 0, input.nickname ?? null, nowIso, nowIso).run();
}
async function getPasskeyById(db, credentialId) {
  return await db.prepare("SELECT * FROM member_passkeys WHERE credential_id = ?").bind(credentialId).first();
}
async function listMemberPasskeys(db, memberId) {
  const res = await db.prepare("SELECT * FROM member_passkeys WHERE member_id = ? ORDER BY created_at DESC").bind(memberId).all();
  return res.results ?? [];
}
async function updatePasskeySignCountAtomic(db, credentialId, newSignCount, backupState, now = /* @__PURE__ */ new Date()) {
  const nowIso = now.toISOString();
  const res = await db.prepare(`UPDATE member_passkeys
       SET sign_count = ?, backup_state = ?, last_used_at = ?, updated_at = ?
       WHERE credential_id = ? AND ((? = 0 AND sign_count = 0) OR ? > sign_count)`).bind(newSignCount, backupState ? 1 : 0, nowIso, nowIso, credentialId, newSignCount, newSignCount).run();
  return (res.meta.changes ?? 0) > 0;
}
function toSafePasskey(row) {
  let transports = [];
  if (row.transports) {
    try {
      const parsed = JSON.parse(row.transports);
      if (Array.isArray(parsed)) {
        transports = parsed.filter((item) => typeof item === "string");
      }
    } catch {
      transports = [];
    }
  }
  return {
    credential_id: row.credential_id,
    cose_alg: row.cose_alg,
    post_quantum: isPostQuantumCoseAlg(row.cose_alg),
    aaguid: row.aaguid,
    transports,
    backup_eligible: row.backup_eligible === 1,
    backup_state: row.backup_state === 1,
    nickname: row.nickname,
    created_at: row.created_at,
    updated_at: row.updated_at,
    last_used_at: row.last_used_at
  };
}
async function deletePasskeyWithLockoutGuard(db, memberId, credentialId, opts) {
  const target = await db.prepare("SELECT credential_id FROM member_passkeys WHERE member_id = ? AND credential_id = ?").bind(memberId, credentialId).first();
  if (!target) {
    return { ok: false, code: "not_found" };
  }
  const allowEmailMagicLinkFallback = opts?.allowEmailMagicLinkFallback ?? true;
  const allowOAuthAsFallback = opts?.allowOAuthAsFallback ?? true;
  const allowTotpAsFallback = opts?.allowTotpAsFallback ?? false;
  const requirePostQuantum = opts?.requirePostQuantum ?? false;
  const fallbackClauses = [
    allowEmailMagicLinkFallback ? `EXISTS (SELECT 1 FROM community_members WHERE id = ? AND (password_hash IS NOT NULL OR email_verified_at IS NOT NULL))` : `EXISTS (SELECT 1 FROM community_members WHERE id = ? AND password_hash IS NOT NULL)`,
    requirePostQuantum ? `(SELECT COUNT(*) FROM member_passkeys WHERE member_id = ? AND credential_id != ? AND cose_alg IN (?, ?, ?)) > 0` : `(SELECT COUNT(*) FROM member_passkeys WHERE member_id = ? AND credential_id != ?) > 0`
  ];
  const bindings = requirePostQuantum ? [
    target.credential_id,
    memberId,
    memberId,
    memberId,
    target.credential_id,
    COSE_ALG_ML_DSA_44,
    COSE_ALG_ML_DSA_65,
    COSE_ALG_ML_DSA_87
  ] : [target.credential_id, memberId, memberId, memberId, target.credential_id];
  if (allowOAuthAsFallback) {
    fallbackClauses.push(`EXISTS (SELECT 1 FROM member_oauth_identities o INNER JOIN community_members m ON m.id = o.member_id WHERE o.member_id = ? AND m.email_verified_at IS NOT NULL)`);
    bindings.push(memberId);
  }
  if (allowTotpAsFallback) {
    fallbackClauses.push(`EXISTS (SELECT 1 FROM member_totp_factors WHERE member_id = ? AND verified_at IS NOT NULL)`);
    bindings.push(memberId);
  }
  const del = await db.prepare(`DELETE FROM member_passkeys
       WHERE credential_id = ? AND member_id = ?
         AND (${fallbackClauses.join(" OR ")})`).bind(...bindings).run();
  if ((del.meta.changes ?? 0) === 0) {
    return { ok: false, code: "last_login_method" };
  }
  return { ok: true, deleted: target.credential_id };
}

// node_modules/@colorado-startups/post-quantum-encrypted-logins/dist/packages/totp/totp.js
var BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
var textEncoder7 = new TextEncoder();
function base32Encode(bytes) {
  let bits = 0;
  let value = 0;
  let out = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    value = value << 8 | bytes[i];
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      out += BASE32_ALPHABET[value >>> bits & 31];
    }
  }
  if (bits > 0) {
    out += BASE32_ALPHABET[value << 5 - bits & 31];
  }
  return out;
}
function base32Decode(input) {
  const cleaned = input.replace(/[\s=-]+/g, "").toUpperCase();
  if (cleaned.length === 0)
    return null;
  let bits = 0;
  let value = 0;
  const out = [];
  for (let i = 0; i < cleaned.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(cleaned[i]);
    if (idx < 0)
      return null;
    value = value << 5 | idx;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      out.push(value >>> bits & 255);
    }
  }
  return new Uint8Array(out);
}
function generateTotpSecret(byteLength = 20) {
  if (!Number.isInteger(byteLength) || byteLength < 16 || byteLength > 64) {
    throw new Error("TOTP secret byteLength must be between 16 and 64");
  }
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return { bytes, base32: base32Encode(bytes) };
}
function buildOtpAuthUri(input) {
  const algorithm = input.algorithm ?? "SHA-1";
  const digits = input.digits ?? 6;
  const period = input.period ?? 30;
  const label = `${encodeURIComponent(input.issuer)}:${encodeURIComponent(input.accountName)}`;
  const params = new URLSearchParams({
    secret: input.secretBase32,
    issuer: input.issuer,
    algorithm: algorithm.replace("-", ""),
    digits: String(digits),
    period: String(period)
  });
  return `otpauth://totp/${label}?${params.toString()}`;
}
function computeTotpStep(timestampSeconds, period = 30) {
  if (!Number.isFinite(timestampSeconds) || !Number.isInteger(period) || period <= 0) {
    throw new Error("Invalid timestamp or period");
  }
  return Math.floor(timestampSeconds / period);
}
async function generateHotp(secretBytes, counter, algorithm, digits) {
  const ownedSecret = new Uint8Array(secretBytes.byteLength);
  ownedSecret.set(secretBytes);
  const key = await crypto.subtle.importKey("raw", ownedSecret, { name: "HMAC", hash: algorithm }, false, ["sign"]);
  const counterBytes = new Uint8Array(8);
  const view = new DataView(counterBytes.buffer);
  const big = BigInt(counter);
  view.setUint32(0, Number(big >> 32n), false);
  view.setUint32(4, Number(big & 0xffffffffn), false);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, counterBytes));
  const offset = mac[mac.byteLength - 1] & 15;
  const binary = (mac[offset] & 127) << 24 | (mac[offset + 1] & 255) << 16 | (mac[offset + 2] & 255) << 8 | mac[offset + 3] & 255;
  const mod = 10 ** digits;
  return String(binary % mod).padStart(digits, "0");
}
async function verifyTotpCode(secret, providedCode, options) {
  const secretBytes = typeof secret === "string" ? base32Decode(secret) : secret;
  if (!secretBytes || secretBytes.byteLength === 0) {
    return { valid: false, matchedStep: null };
  }
  const digits = options?.digits ?? 6;
  const normalized = providedCode.replace(/\s+/g, "");
  if (normalized.length !== digits || !/^\d+$/.test(normalized)) {
    return { valid: false, matchedStep: null };
  }
  const period = options?.period ?? 30;
  const algorithm = options?.algorithm ?? "SHA-1";
  const window = options?.window ?? 1;
  const timestampSeconds = options?.timestampSeconds ?? Math.floor(Date.now() / 1e3);
  const currentStep = computeTotpStep(timestampSeconds, period);
  const providedBytes = textEncoder7.encode(normalized);
  let matchedStep = null;
  for (let delta = -window; delta <= window; delta++) {
    const candidateStep = currentStep + delta;
    if (candidateStep < 0)
      continue;
    const expected = await generateHotp(secretBytes, candidateStep, algorithm, digits);
    const match = constantTimeEqual(textEncoder7.encode(expected), providedBytes);
    if (match && (options?.lastUsedStep === null || options?.lastUsedStep === void 0 || candidateStep > options.lastUsedStep)) {
      if (matchedStep === null || candidateStep > matchedStep) {
        matchedStep = candidateStep;
      }
    }
  }
  return { valid: matchedStep !== null, matchedStep };
}

// node_modules/@colorado-startups/post-quantum-encrypted-logins/dist/packages/totp/encrypted-totp.js
function buildTotpAad(memberId) {
  if (!memberId || memberId.length > 128) {
    throw new Error("Valid memberId is required for TOTP AAD binding");
  }
  return `member:${memberId}:totp_seed`;
}
async function enrollEncryptedTotp(input) {
  const algorithm = input.algorithm ?? "SHA-1";
  const digits = input.digits ?? 6;
  const period = input.period ?? 30;
  const secret = generateTotpSecret(20);
  const encryptedSecret = await encryptEnvelope(secret.base32, input.recipient, {
    aad: buildTotpAad(input.memberId)
  });
  const otpauthUri = buildOtpAuthUri({
    secretBase32: secret.base32,
    accountName: input.accountName,
    issuer: input.issuer,
    algorithm,
    digits,
    period
  });
  return {
    secretBase32: secret.base32,
    otpauthUri,
    encryptedSecret,
    algorithm,
    digits,
    period
  };
}
async function verifyEncryptedTotp(input) {
  let secretBase32;
  try {
    secretBase32 = await decryptEnvelopeToString(input.encryptedSecret, input.keyring, {
      aad: buildTotpAad(input.memberId)
    });
  } catch {
    return { valid: false, matchedStep: null };
  }
  return await verifyTotpCode(secretBase32, input.code, {
    algorithm: input.algorithm,
    digits: input.digits,
    period: input.period,
    timestampSeconds: input.timestampSeconds,
    window: input.window,
    lastUsedStep: input.lastUsedStep
  });
}

// node_modules/@colorado-startups/post-quantum-encrypted-logins/dist/packages/totp/recovery-codes.js
var RECOVERY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
var textEncoder8 = new TextEncoder();
function generateRecoveryCodes(count = 10) {
  if (!Number.isInteger(count) || count < 1 || count > 24) {
    throw new Error("Recovery code count must be an integer between 1 and 24");
  }
  const codes = [];
  for (let i = 0; i < count; i++) {
    const raw = new Uint8Array(12);
    crypto.getRandomValues(raw);
    let chars = "";
    for (let j = 0; j < 12; j++) {
      chars += RECOVERY_ALPHABET[raw[j] & 31];
    }
    codes.push(`${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}`);
  }
  return codes;
}
function normalizeRecoveryCode(raw) {
  return raw.replace(/[\s-]+/g, "").toUpperCase();
}
async function hashRecoveryCode(memberId, code, pepper) {
  if (!pepper)
    throw new Error("PASSWORD_PEPPER is required for recovery code hashing");
  if (!memberId)
    throw new Error("memberId is required for recovery code hashing");
  const normalized = normalizeRecoveryCode(code);
  if (normalized.length < 8) {
    throw new Error("Invalid recovery code format");
  }
  const key = await crypto.subtle.importKey("raw", textEncoder8.encode(pepper), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, textEncoder8.encode(`recovery-v1:${memberId}:${normalized}`));
  return bytesToBase64Url(new Uint8Array(sig));
}

// node_modules/@colorado-startups/post-quantum-encrypted-logins/dist/packages/totp/store.js
async function verifyMemberTotp(db, input) {
  const row = await db.prepare("SELECT * FROM member_totp_factors WHERE member_id = ? AND verified_at IS NOT NULL").bind(input.memberId).first();
  if (!row)
    return { valid: false, matchedStep: null };
  const checked = await verifyEncryptedTotp({
    memberId: input.memberId,
    encryptedSecret: row.encrypted_secret,
    code: input.code,
    keyring: input.keyring,
    algorithm: row.algorithm,
    digits: row.digits,
    period: row.period,
    timestampSeconds: input.timestampSeconds,
    window: input.window,
    lastUsedStep: row.last_used_step
  });
  if (!checked.valid || checked.matchedStep === null) {
    return { valid: false, matchedStep: null };
  }
  const nowIso = (input.now ?? /* @__PURE__ */ new Date()).toISOString();
  const res = await db.prepare(`UPDATE member_totp_factors
       SET last_used_step = ?, updated_at = ?
       WHERE member_id = ? AND (last_used_step IS NULL OR last_used_step < ?)`).bind(checked.matchedStep, nowIso, input.memberId, checked.matchedStep).run();
  if ((res.meta.changes ?? 0) === 0) {
    return { valid: false, matchedStep: null };
  }
  return { valid: true, matchedStep: checked.matchedStep };
}
async function confirmPendingMemberTotpWithRecoveryCodes(db, input) {
  const row = await db.prepare("SELECT * FROM member_totp_factors WHERE member_id = ?").bind(input.memberId).first();
  if (!row)
    return { confirmed: false, code: "not_enrolled" };
  if (row.verified_at !== null)
    return { confirmed: false, code: "already_verified" };
  const checked = await verifyEncryptedTotp({
    memberId: input.memberId,
    encryptedSecret: row.encrypted_secret,
    code: input.code,
    keyring: input.keyring,
    algorithm: row.algorithm,
    digits: row.digits,
    period: row.period,
    timestampSeconds: input.timestampSeconds,
    window: input.window,
    lastUsedStep: row.last_used_step
  });
  if (!checked.valid || checked.matchedStep === null) {
    return { confirmed: false, code: "invalid_code" };
  }
  const recoveryCodes = generateRecoveryCodes(input.recoveryCodeCount ?? 10);
  const hashes = await Promise.all(recoveryCodes.map((code) => hashRecoveryCode(input.memberId, code, input.pepper)));
  const nowIso = (input.now ?? /* @__PURE__ */ new Date()).toISOString();
  const results = await db.batch([
    db.prepare(`DELETE FROM member_recovery_codes
         WHERE member_id = ?
           AND EXISTS (
             SELECT 1 FROM member_totp_factors
             WHERE member_id = ?
               AND encrypted_secret = ?
               AND verified_at IS NULL
               AND (last_used_step IS NULL OR last_used_step < ?)
           )`).bind(input.memberId, input.memberId, row.encrypted_secret, checked.matchedStep),
    ...hashes.map((hash) => db.prepare(`INSERT INTO member_recovery_codes (id, member_id, code_hash, created_at)
           SELECT ?, ?, ?, ?
           WHERE EXISTS (
             SELECT 1 FROM member_totp_factors
             WHERE member_id = ?
               AND encrypted_secret = ?
               AND verified_at IS NULL
               AND (last_used_step IS NULL OR last_used_step < ?)
           )`).bind(crypto.randomUUID(), input.memberId, hash, nowIso, input.memberId, row.encrypted_secret, checked.matchedStep)),
    db.prepare(`UPDATE member_totp_factors
         SET verified_at = ?,
             last_used_step = ?,
             updated_at = ?
         WHERE member_id = ?
           AND encrypted_secret = ?
           AND verified_at IS NULL
           AND (last_used_step IS NULL OR last_used_step < ?)`).bind(nowIso, checked.matchedStep, nowIso, input.memberId, row.encrypted_secret, checked.matchedStep)
  ]);
  if ((results[results.length - 1]?.meta.changes ?? 0) === 0) {
    return { confirmed: false, code: "invalid_code" };
  }
  return { confirmed: true, matchedStep: checked.matchedStep, recoveryCodes };
}
async function disableMemberTotpWithLockoutGuard(db, memberId, opts) {
  const existing = await db.prepare("SELECT member_id FROM member_totp_factors WHERE member_id = ?").bind(memberId).first();
  if (!existing) {
    return { ok: false, code: "not_found" };
  }
  const allowEmailMagicLinkFallback = opts?.allowEmailMagicLinkFallback ?? true;
  const allowPasskeyAsFallback = opts?.allowPasskeyAsFallback ?? true;
  const allowOAuthAsFallback = opts?.allowOAuthAsFallback ?? true;
  const fallbackClauses = [
    allowEmailMagicLinkFallback ? `EXISTS (SELECT 1 FROM community_members WHERE id = ? AND (password_hash IS NOT NULL OR email_verified_at IS NOT NULL))` : `EXISTS (SELECT 1 FROM community_members WHERE id = ? AND password_hash IS NOT NULL)`
  ];
  const deleteBindings = [memberId, memberId];
  if (allowPasskeyAsFallback) {
    fallbackClauses.push(`EXISTS (SELECT 1 FROM member_passkeys WHERE member_id = ?)`);
    deleteBindings.push(memberId);
  }
  if (allowOAuthAsFallback) {
    fallbackClauses.push(`EXISTS (SELECT 1 FROM member_oauth_identities o INNER JOIN community_members m ON m.id = o.member_id WHERE o.member_id = ? AND m.email_verified_at IS NOT NULL)`);
    deleteBindings.push(memberId);
  }
  const results = await db.batch([
    db.prepare(`DELETE FROM member_totp_factors
         WHERE member_id = ?
           AND (verified_at IS NULL OR ${fallbackClauses.join(" OR ")})`).bind(...deleteBindings),
    db.prepare(`DELETE FROM member_recovery_codes
         WHERE member_id = ?
           AND NOT EXISTS (SELECT 1 FROM member_totp_factors WHERE member_id = ?)`).bind(memberId, memberId)
  ]);
  if ((results[0]?.meta.changes ?? 0) === 0) {
    return { ok: false, code: "last_login_method" };
  }
  return { ok: true };
}
async function replaceVerifiedMemberRecoveryCodes(db, memberId, pepper, options) {
  const codes = generateRecoveryCodes(options?.count ?? 10);
  const nowIso = (options?.now ?? /* @__PURE__ */ new Date()).toISOString();
  const hashes = await Promise.all(codes.map((code) => hashRecoveryCode(memberId, code, pepper)));
  const results = await db.batch([
    db.prepare(`DELETE FROM member_recovery_codes
         WHERE member_id = ?
           AND EXISTS (
             SELECT 1 FROM member_totp_factors
             WHERE member_id = ? AND verified_at IS NOT NULL
           )`).bind(memberId, memberId),
    ...hashes.map((hash) => db.prepare(`INSERT INTO member_recovery_codes (id, member_id, code_hash, created_at)
           SELECT ?, ?, ?, ?
           WHERE EXISTS (
             SELECT 1 FROM member_totp_factors
             WHERE member_id = ? AND verified_at IS NOT NULL
           )`).bind(crypto.randomUUID(), memberId, hash, nowIso, memberId))
  ]);
  if ((results[1]?.meta.changes ?? 0) === 0) {
    return null;
  }
  return codes;
}
async function redeemMemberRecoveryCode(db, memberId, code, pepper, now = /* @__PURE__ */ new Date()) {
  if (normalizeRecoveryCode(code).length < 8)
    return false;
  let codeHash;
  try {
    codeHash = await hashRecoveryCode(memberId, code, pepper);
  } catch {
    return false;
  }
  const row = await db.prepare(`UPDATE member_recovery_codes
       SET consumed_at = ?
       WHERE member_id = ? AND code_hash = ? AND consumed_at IS NULL
       RETURNING id`).bind(now.toISOString(), memberId, codeHash).first();
  return row !== null;
}
async function countRemainingRecoveryCodes(db, memberId) {
  const row = await db.prepare("SELECT COUNT(*) AS cnt FROM member_recovery_codes WHERE member_id = ? AND consumed_at IS NULL").bind(memberId).first();
  return row?.cnt ?? 0;
}

// packages/starter-auth/password.ts
var PBKDF2_ITERATIONS2 = 1e5;
var PBKDF2_SALT_BYTES2 = 16;
var PBKDF2_HASH_BITS2 = 256;
var PBKDF2_HASH_BYTES2 = PBKDF2_HASH_BITS2 / 8;
var PASSWORD_HASH_VERSION2 = "v1";
var PASSWORD_HASH_ALG2 = "pbkdf2-sha256";
var MIN_PASSWORD_LENGTH2 = 10;
var MAX_PASSWORD_LENGTH2 = 256;
var BASE64URL_PATTERN2 = /^[A-Za-z0-9_-]*$/;
var textEncoder9 = new TextEncoder();
var DUMMY_PASSWORD_HASH2 = `${PASSWORD_HASH_VERSION2}$${PASSWORD_HASH_ALG2}$${PBKDF2_ITERATIONS2}$${"A".repeat(22)}$${"A".repeat(43)}`;
function bytesToBase64Url2(bytes) {
  let binary = "";
  const chunkSize = 32768;
  for (let i = 0; i < bytes.byteLength; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.byteLength));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}
function base64UrlToBytes2(input) {
  if (!BASE64URL_PATTERN2.test(input) || input.length % 4 === 1) return null;
  const padded = input.replaceAll("-", "+").replaceAll("_", "/");
  const padLen = (4 - padded.length % 4) % 4;
  try {
    const binary = atob(padded + "=".repeat(padLen));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytesToBase64Url2(bytes) === input ? bytes : null;
  } catch {
    return null;
  }
}
function constantTimeEqual2(a, b) {
  if (a.byteLength !== b.byteLength) return false;
  let diff = 0;
  for (let i = 0; i < a.byteLength; i += 1) {
    diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  }
  return diff === 0;
}
function isValidPassword2(raw) {
  return typeof raw === "string" && raw.length >= MIN_PASSWORD_LENGTH2 && raw.length <= MAX_PASSWORD_LENGTH2;
}
async function hmacPepperPassword(password, pepper) {
  const key = await crypto.subtle.importKey(
    "raw",
    textEncoder9.encode(pepper),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, textEncoder9.encode(password));
  return new Uint8Array(sig);
}
async function derivePbkdf2(prehash, salt, iterations) {
  const keyMaterial = await crypto.subtle.importKey("raw", prehash, { name: "PBKDF2" }, false, [
    "deriveBits"
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    keyMaterial,
    PBKDF2_HASH_BITS2
  );
  return new Uint8Array(bits);
}
async function hashPassword2(password, pepper, iterations = PBKDF2_ITERATIONS2) {
  if (!pepper) {
    throw new Error("PASSWORD_PEPPER is required");
  }
  if (!Number.isInteger(iterations) || iterations !== PBKDF2_ITERATIONS2) {
    throw new Error(`PBKDF2 iterations must equal ${PBKDF2_ITERATIONS2}`);
  }
  const salt = new Uint8Array(PBKDF2_SALT_BYTES2);
  crypto.getRandomValues(salt);
  const prehash = await hmacPepperPassword(password, pepper);
  const derived = await derivePbkdf2(prehash, salt, iterations);
  return `${PASSWORD_HASH_VERSION2}$${PASSWORD_HASH_ALG2}$${iterations}$${bytesToBase64Url2(salt)}$${bytesToBase64Url2(derived)}`;
}
async function verifyPassword2(password, storedHash, pepper) {
  if (!pepper || typeof password !== "string" || typeof storedHash !== "string") {
    return false;
  }
  const parts = storedHash.split("$");
  if (parts.length !== 5) return false;
  const [version, alg, iterStr, saltB64, hashB64] = parts;
  if (version !== PASSWORD_HASH_VERSION2 || alg !== PASSWORD_HASH_ALG2) return false;
  if (iterStr !== String(PBKDF2_ITERATIONS2)) return false;
  const salt = base64UrlToBytes2(saltB64);
  const expected = base64UrlToBytes2(hashB64);
  if (!salt || !expected) return false;
  if (salt.byteLength !== PBKDF2_SALT_BYTES2 || expected.byteLength !== PBKDF2_HASH_BYTES2) {
    return false;
  }
  const prehash = await hmacPepperPassword(password, pepper);
  const actual = await derivePbkdf2(prehash, salt, PBKDF2_ITERATIONS2);
  return constantTimeEqual2(actual, expected);
}

// packages/starter-auth/security.ts
var HOST_ONLY_COOKIES2 = {
  session: "cs_session",
  loggedInHint: "cs_logged_in"
};
var SESSION_TTL_SECONDS2 = 2592e3;
var AUTH_TOKEN_TTL_SECONDS2 = 3600;
var MAX_AUTH_JSON_BYTES2 = 16 * 1024;
var DEFAULT_CONSENT_VERSION2 = "2026-12-27";
var RESEND_EMAILS_URL = "https://api.resend.com/emails";
var RESEND_TIMEOUT_MS = 8e3;
var TURNSTILE_SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
var DANGEROUS_KEYS2 = /* @__PURE__ */ new Set(["__proto__", "constructor", "prototype"]);
var COOKIE_NAME_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
var EMAIL_PATTERN = /^[^\s@<>(),;:\\"[\]]+@[^\s@<>(),;:\\"[\]]+\.[^\s@<>(),;:\\"[\]]{2,}$/;
var SECURITY_RESPONSE_HEADERS = {
  "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Cache-Control": "no-store"
};
var textEncoder10 = new TextEncoder();
var textDecoder5 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
function singleLine2(raw) {
  return raw.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim();
}
function normalizeEmail2(raw) {
  return singleLine2(raw).toLowerCase();
}
function isValidEmail2(email) {
  if (email.length === 0 || email.length > 254) return false;
  if (/[\s\u0000-\u001f\u007f]/.test(email)) return false;
  return EMAIL_PATTERN.test(email);
}
function isSafeHttpUrl2(raw) {
  if (!raw || raw.length > 300 || /[\s\u0000-\u001f\u007f]/.test(raw)) return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}
async function sha256Hex2(text) {
  const digest = await crypto.subtle.digest("SHA-256", textEncoder10.encode(text));
  const bytes = new Uint8Array(digest);
  let hex = "";
  for (let i = 0; i < bytes.byteLength; i += 1) {
    hex += (bytes[i] ?? 0).toString(16).padStart(2, "0");
  }
  return hex;
}
function generateOpaqueToken2(byteLength = 32) {
  if (!Number.isInteger(byteLength) || byteLength < 16 || byteLength > 128) {
    throw new Error("Token byteLength must be an integer between 16 and 128");
  }
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return bytesToBase64Url2(bytes);
}
function hasDangerousKeys2(root) {
  const stack = [root];
  while (stack.length > 0) {
    const current = stack.pop();
    if (current === null || typeof current !== "object") continue;
    if (Array.isArray(current)) {
      for (const item of current) stack.push(item);
      continue;
    }
    for (const key of Object.keys(current)) {
      if (DANGEROUS_KEYS2.has(key)) return true;
      stack.push(current[key]);
    }
  }
  return false;
}
async function readBodyCapped2(request, maxBytes = MAX_AUTH_JSON_BYTES2) {
  if (!Number.isInteger(maxBytes) || maxBytes <= 0) return null;
  const contentLengthHeader = request.headers.get("Content-Length");
  if (contentLengthHeader !== null) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > maxBytes) return null;
  }
  if (!request.body) return new Uint8Array(0);
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {
        });
        return null;
      }
      chunks.push(value);
    }
  } catch {
    return null;
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged;
}
async function readJsonBodyCapped2(request, maxBytes = MAX_AUTH_JSON_BYTES2, options) {
  const bytes = await readBodyCapped2(request, maxBytes);
  if (!bytes) return { ok: false };
  try {
    const rawText = textDecoder5.decode(bytes);
    if (options?.allowEmpty && rawText.trim().length === 0) {
      return { ok: true, data: {} };
    }
    const data = JSON.parse(rawText);
    if (hasDangerousKeys2(data)) return { ok: false };
    return { ok: true, data };
  } catch {
    return { ok: false };
  }
}
function checkSameOriginCsrf2(request) {
  let reqOrigin;
  try {
    reqOrigin = new URL(request.url).origin;
  } catch {
    return false;
  }
  const secFetchSite = request.headers.get("Sec-Fetch-Site")?.trim().toLowerCase();
  if (secFetchSite && secFetchSite !== "same-origin") {
    return false;
  }
  const origin = request.headers.get("Origin")?.trim();
  if (origin) {
    try {
      return new URL(origin).origin === reqOrigin;
    } catch {
      return false;
    }
  }
  return secFetchSite === "same-origin";
}
function assertSafeCookieName(name) {
  if (!COOKIE_NAME_PATTERN.test(name)) {
    throw new Error("Invalid cookie name");
  }
  return name;
}
function buildSessionCookieHeaders2(token, options) {
  if (!token || /[\s;\u0000-\u001f\u007f]/.test(token)) {
    throw new Error("Invalid session cookie token");
  }
  const sessionName = assertSafeCookieName(options?.sessionCookieName ?? HOST_ONLY_COOKIES2.session);
  const hintName = assertSafeCookieName(options?.loggedInCookieName ?? HOST_ONLY_COOKIES2.loggedInHint);
  const maxAge = options?.maxAgeSeconds ?? SESSION_TTL_SECONDS2;
  if (!Number.isInteger(maxAge) || maxAge < 0) {
    throw new Error("maxAgeSeconds must be a non-negative integer");
  }
  const secureFlag = options?.secure === false ? "" : "; Secure";
  return [
    `${sessionName}=${token}; Path=/; HttpOnly${secureFlag}; SameSite=Lax; Max-Age=${maxAge}`,
    `${hintName}=1; Path=/${secureFlag}; SameSite=Lax; Max-Age=${maxAge}`
  ];
}
function buildClearSessionCookieHeaders2(options) {
  const sessionName = assertSafeCookieName(options?.sessionCookieName ?? HOST_ONLY_COOKIES2.session);
  const hintName = assertSafeCookieName(options?.loggedInCookieName ?? HOST_ONLY_COOKIES2.loggedInHint);
  const secureFlag = options?.secure === false ? "" : "; Secure";
  return [
    `${sessionName}=; Path=/; HttpOnly${secureFlag}; SameSite=Lax; Max-Age=0`,
    `${hintName}=; Path=/${secureFlag}; SameSite=Lax; Max-Age=0`
  ];
}
function readCookie2(request, name) {
  const header = request.headers.get("Cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const eq = part.indexOf("=");
    if (eq < 0) continue;
    const key = part.slice(0, eq).trim();
    if (key === name) {
      const value = part.slice(eq + 1).trim();
      return value.length > 0 ? value : null;
    }
  }
  return null;
}
function jsonResponse2(body, status, extra) {
  const headers = new Headers(extra);
  headers.set("Content-Type", "application/json; charset=utf-8");
  for (const [k, v] of Object.entries(SECURITY_RESPONSE_HEADERS)) {
    headers.set(k, v);
  }
  return new Response(JSON.stringify(body), { status, headers });
}
function jsonWithCookies2(body, status, cookies, extra) {
  const headers = new Headers(extra);
  headers.set("Content-Type", "application/json; charset=utf-8");
  for (const [k, v] of Object.entries(SECURITY_RESPONSE_HEADERS)) {
    headers.set(k, v);
  }
  for (const cookie of cookies) {
    headers.append("Set-Cookie", cookie);
  }
  return new Response(JSON.stringify(body), { status, headers });
}
function buildRateLimitKey2(request, routePath) {
  const ip = request.headers.get("CF-Connecting-IP")?.trim() || "unknown";
  return `${ip}:${routePath}`;
}
async function isRateLimited2(limiter, key, options) {
  if (!limiter) return false;
  try {
    const { success } = await limiter.limit({ key });
    return !success;
  } catch {
    return options?.failClosed === true;
  }
}
function createMemoryRateLimiter2(options) {
  const now = options.now ?? (() => Date.now());
  const buckets = /* @__PURE__ */ new Map();
  return {
    async limit({ key }) {
      const ts = now();
      const existing = buckets.get(key);
      if (!existing || ts >= existing.resetAt) {
        buckets.set(key, { count: 1, resetAt: ts + options.windowMs });
        return { success: options.limit >= 1 };
      }
      if (existing.count >= options.limit) {
        return { success: false };
      }
      existing.count += 1;
      return { success: true };
    }
  };
}
async function verifyTurnstile(token, secret, ip, fetchImpl = fetch) {
  if (!token || !secret) return false;
  const body = new FormData();
  body.append("secret", secret);
  body.append("response", token);
  if (ip) body.append("remoteip", ip);
  try {
    const res = await fetchImpl(TURNSTILE_SITEVERIFY, { method: "POST", body });
    const data = await res.json();
    return data.success === true;
  } catch {
    return false;
  }
}
async function sendAuthEmailViaResendDetailed(dispatch, config) {
  const apiKey = config.apiKey.trim();
  const from = config.from.trim();
  if (!apiKey || !from) return { ok: false, reason: "misconfigured" };
  const cleanOrigin = config.siteOrigin.replace(/\/+$/, "");
  const param = dispatch.purpose === "verify_email" ? "verify" : dispatch.purpose === "magic_login" ? "magic" : "reset";
  const link = `${cleanOrigin}/account/?${param}=${encodeURIComponent(dispatch.token)}`;
  const siteLabel = singleLine2(config.siteName || "Account").slice(0, 80) || "Account";
  const subject = dispatch.purpose === "verify_email" ? `Verify your email for ${siteLabel}` : dispatch.purpose === "magic_login" ? `Your one-time sign-in link for ${siteLabel}` : `Reset your password for ${siteLabel}`;
  const greeting = dispatch.displayName ? `Hi ${singleLine2(dispatch.displayName)},` : "Hello,";
  const actionLine = dispatch.purpose === "verify_email" ? "Confirm your email address to activate your account:" : dispatch.purpose === "magic_login" ? "Use this one-time link to sign in:" : "Use this one-time link to set a new password:";
  const text = `${greeting}

${actionLine}
${link}

This link expires at ${dispatch.expiresAt}. If you did not request it, you can ignore this email.
`;
  try {
    const fetchFn = config.fetchImpl ?? fetch;
    const res = await fetchFn(RESEND_EMAILS_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      body: JSON.stringify({
        from,
        to: [dispatch.email],
        subject,
        text
      }),
      signal: AbortSignal.timeout(RESEND_TIMEOUT_MS)
    });
    if (res.ok) return { ok: true, status: res.status };
    res.body?.cancel().catch(() => {
    });
    return { ok: false, status: res.status, reason: "http_error" };
  } catch {
    return { ok: false, reason: "network_error" };
  }
}
async function sendAuthEmailViaResend(dispatch, config) {
  const result = await sendAuthEmailViaResendDetailed(dispatch, config);
  return result.ok;
}

// packages/starter-auth/pq.ts
var MFA_PENDING_COOKIE = "cs_mfa_pending";
var MFA_PENDING_HEADER = "x-mfa-token";
var MFA_PENDING_TTL_SECONDS = 300;
var FALLBACK_HMAC_KID = "mfa-hmac-v1";
var textEncoder11 = new TextEncoder();
function normalizeKid(raw, fallback) {
  const trimmed = typeof raw === "string" ? raw.trim() : "";
  return /^[A-Za-z0-9_-]{1,64}$/.test(trimmed) ? trimmed : fallback;
}
async function tryLoadKemKeyring(env) {
  const seed = typeof env.PQ_KEM_PRIVATE_SEED === "string" ? env.PQ_KEM_PRIVATE_SEED.trim() : "";
  if (!seed || !isPostQuantumWebCryptoSupported()) return null;
  try {
    const kid = normalizeKid(env.PQ_KEM_KEY_ID, "kem-v1");
    const privateKey = await importMlKem768PrivateKey(seed, { format: "raw-seed", extractable: false });
    const publicKey = await deriveMlKem768PublicKey(privateKey);
    return {
      recipient: { kid, publicKey },
      keyring: [{ kid, privateKey }]
    };
  } catch {
    return null;
  }
}
async function tryLoadSigningKeyring(env) {
  const seed = typeof env.PQ_SIGNING_PRIVATE_SEED === "string" ? env.PQ_SIGNING_PRIVATE_SEED.trim() : "";
  if (!seed || !isPostQuantumWebCryptoSupported()) return null;
  try {
    const kid = normalizeKid(env.PQ_SIGNING_KEY_ID, "sig-v1");
    const privateKey = await importMlDsa65PrivateKey(seed, { format: "raw-seed", extractable: false });
    const publicKey = await deriveMlDsa65PublicKey(privateKey);
    return {
      signingKey: { kid, privateKey },
      verifyKeyring: { mlDsa65Keys: [{ kid, publicKey }] }
    };
  } catch {
    return null;
  }
}
function buildMfaPendingCookieHeader(token, secure, maxAgeSeconds = MFA_PENDING_TTL_SECONDS) {
  const parts = [
    `${MFA_PENDING_COOKIE}=${token}`,
    "HttpOnly",
    "SameSite=Lax",
    "Path=/api/auth",
    `Max-Age=${maxAgeSeconds}`
  ];
  if (secure) parts.push("Secure");
  return parts.join("; ");
}
function buildClearMfaPendingCookie(secure) {
  const parts = [
    `${MFA_PENDING_COOKIE}=`,
    "HttpOnly",
    "SameSite=Lax",
    "Path=/api/auth",
    "Max-Age=0"
  ];
  if (secure) parts.push("Secure");
  return parts.join("; ");
}
async function issueMfaPendingCookie(env, memberId, passwordHash, secure, now = /* @__PURE__ */ new Date()) {
  const nonce = generateOpaqueToken2(32);
  const nonceHash = await sha256Hex2(nonce);
  const pwFp = (await sha256Hex2(passwordHash)).slice(0, 24);
  const claims = { purpose: "mfa_login", sub: memberId, pw_fp: pwFp, nonce_hash: nonceHash };
  const nowSeconds = Math.floor(now.getTime() / 1e3);
  const pqKeys = await tryLoadSigningKeyring(env);
  if (pqKeys) {
    const token2 = await signTokenV2(claims, pqKeys.signingKey, {
      nowSeconds,
      ttlSeconds: MFA_PENDING_TTL_SECONDS
    });
    return {
      cookie: buildMfaPendingCookieHeader(nonce, secure),
      token: token2,
      version: "v2",
      algorithm: "ML-DSA-65"
    };
  }
  const pepper = typeof env.PASSWORD_PEPPER === "string" ? env.PASSWORD_PEPPER.trim() : "";
  if (!pepper) return null;
  const token = await signTokenV1Hmac(
    claims,
    { kid: FALLBACK_HMAC_KID, secret: `mfa-pending:${pepper}` },
    { nowSeconds, ttlSeconds: MFA_PENDING_TTL_SECONDS }
  );
  return {
    cookie: buildMfaPendingCookieHeader(nonce, secure),
    token,
    version: "v1",
    algorithm: "HMAC-SHA256"
  };
}
async function verifyMfaPendingCookie(request, env, now = /* @__PURE__ */ new Date()) {
  const nonce = readCookie2(request, MFA_PENDING_COOKIE);
  const rawToken = request.headers.get(MFA_PENDING_HEADER)?.trim() ?? "";
  if (!nonce || nonce.length < 16 || nonce.length > 256) return null;
  if (!rawToken || rawToken.length < 16 || rawToken.length > 16384) return null;
  const pqKeys = await tryLoadSigningKeyring(env);
  const pepper = typeof env.PASSWORD_PEPPER === "string" ? env.PASSWORD_PEPPER.trim() : "";
  const keyring = pqKeys ? pqKeys.verifyKeyring : {
    mlDsa65Keys: [],
    ...pepper ? { hmacV1Keys: [{ kid: FALLBACK_HMAC_KID, secret: `mfa-pending:${pepper}` }] } : {}
  };
  const result = await verifyTokenDual(rawToken, keyring, {
    nowSeconds: Math.floor(now.getTime() / 1e3),
    allowV1: !pqKeys
  });
  if (!result.ok) return null;
  if (result.payload.purpose !== "mfa_login") return null;
  if (typeof result.payload.sub !== "string" || typeof result.payload.pw_fp !== "string" || typeof result.payload.nonce_hash !== "string") {
    return null;
  }
  const actualNonceHash = await sha256Hex2(nonce);
  if (!constantTimeEqual(textEncoder11.encode(actualNonceHash), textEncoder11.encode(result.payload.nonce_hash))) {
    return null;
  }
  return {
    memberId: result.payload.sub,
    pwFp: result.payload.pw_fp,
    version: result.version,
    algorithm: result.algorithm
  };
}
function resolveRpConfig(request, options) {
  const reqUrl = new URL(request.url);
  let expectedOrigin = reqUrl.origin;
  if (options.siteOrigin) {
    try {
      const configured = new URL(options.siteOrigin);
      if (configured.host === reqUrl.host) {
        expectedOrigin = configured.origin;
      }
    } catch {
    }
  }
  const rpId = options.rpId?.trim() || new URL(expectedOrigin).hostname;
  return { expectedOrigin, rpId };
}
function withPqTlsObservation(request, response) {
  const tls = enforcePostQuantumTls(request, { mode: "observe" });
  const headers = new Headers(response.headers);
  headers.set(tls.headerName, tls.headerValue);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}
function encodeUserIdBase64Url(memberId) {
  return bytesToBase64Url(new TextEncoder().encode(memberId));
}

// packages/starter-auth/store.ts
var SOURCE_CHANNEL_PATTERN = /[^a-z0-9_-]/gi;
var QUEST_ID_PATTERN = /^[a-z0-9_-]{1,64}$/;
var MAX_JOIN_QUESTS2 = 32;
function toSafeMember2(row) {
  return {
    id: row.id,
    email: row.email,
    display_name: row.display_name,
    company: row.company,
    role: row.role,
    region: row.region,
    bio: row.bio,
    website_url: row.website_url,
    linkedin_url: row.linkedin_url,
    email_verified: row.email_verified_at !== null,
    email_verified_at: row.email_verified_at,
    has_password: row.password_hash !== null,
    created_at: row.created_at,
    last_login_at: row.last_login_at
  };
}
async function hashEmailForSuppression2(email) {
  return await sha256Hex2(normalizeEmail2(email));
}
async function isEmailSuppressed2(db, email) {
  const hash = await hashEmailForSuppression2(email);
  const row = await db.prepare("SELECT 1 AS hit FROM email_suppressions WHERE email_sha256 = ?").bind(hash).first();
  return row !== null;
}
async function recordEmailSuppression2(db, email, reason, now = /* @__PURE__ */ new Date()) {
  const hash = await hashEmailForSuppression2(email);
  const safeReason = singleLine2(reason).slice(0, 64) || "opt_out";
  const res = await db.prepare("INSERT OR IGNORE INTO email_suppressions (email_sha256, reason, created_at) VALUES (?, ?, ?)").bind(hash, safeReason, now.toISOString()).run();
  return (res.meta.changes ?? 0) > 0;
}
async function deriveSessionId(tokenHash) {
  return (await sha256Hex2(`session-ui:${tokenHash}`)).slice(0, 16);
}
async function createMemberSession2(db, memberId, now = /* @__PURE__ */ new Date(), ttlSeconds = SESSION_TTL_SECONDS2) {
  const token = generateOpaqueToken2(32);
  const tokenHash = await sha256Hex2(token);
  const nowIso = now.toISOString();
  const expiresAt = new Date(now.getTime() + ttlSeconds * 1e3).toISOString();
  await db.prepare(
    "INSERT INTO member_sessions (token_hash, member_id, created_at, expires_at, last_seen_at) VALUES (?, ?, ?, ?, ?)"
  ).bind(tokenHash, memberId, nowIso, expiresAt, nowIso).run();
  return { token, tokenHash, expiresAt };
}
async function readSessionMember2(db, request, options) {
  const cookieName = options?.cookieName ?? HOST_ONLY_COOKIES2.session;
  const rawToken = readCookie2(request, cookieName);
  if (!rawToken || rawToken.length < 16 || rawToken.length > 256) return null;
  const tokenHash = await sha256Hex2(rawToken);
  const nowIso = (options?.now ?? /* @__PURE__ */ new Date()).toISOString();
  const row = await db.prepare(
    `SELECT m.*, s.token_hash AS token_hash, s.expires_at AS session_expires_at
       FROM member_sessions s
       INNER JOIN community_members m ON m.id = s.member_id
       WHERE s.token_hash = ? AND s.expires_at > ?`
  ).bind(tokenHash, nowIso).first();
  return row ?? null;
}
async function revokeMemberSession2(db, tokenHash) {
  const res = await db.prepare("DELETE FROM member_sessions WHERE token_hash = ?").bind(tokenHash).run();
  return res.meta.changes ?? 0;
}
async function revokeAllMemberSessions2(db, memberId) {
  const res = await db.prepare("DELETE FROM member_sessions WHERE member_id = ?").bind(memberId).run();
  return res.meta.changes ?? 0;
}
async function revokeOtherMemberSessions(db, memberId, keepTokenHash) {
  const res = await db.prepare("DELETE FROM member_sessions WHERE member_id = ? AND token_hash != ?").bind(memberId, keepTokenHash).run();
  return res.meta.changes ?? 0;
}
async function listMemberSessions(db, memberId, currentTokenHash, now = /* @__PURE__ */ new Date()) {
  const rows = await db.prepare(
    `SELECT token_hash, created_at, expires_at, last_seen_at
       FROM member_sessions
       WHERE member_id = ? AND expires_at > ?
       ORDER BY last_seen_at DESC`
  ).bind(memberId, now.toISOString()).all();
  return await Promise.all(
    (rows.results ?? []).map(async (row) => ({
      session_id: await deriveSessionId(row.token_hash),
      is_current: row.token_hash === currentTokenHash,
      created_at: row.created_at,
      expires_at: row.expires_at,
      last_seen_at: row.last_seen_at
    }))
  );
}
async function revokeMemberSessionByDerivedId(db, memberId, derivedId, currentTokenHash, now = /* @__PURE__ */ new Date()) {
  const rows = await db.prepare("SELECT token_hash FROM member_sessions WHERE member_id = ? AND expires_at > ?").bind(memberId, now.toISOString()).all();
  let matchedHash = null;
  for (const row of rows.results ?? []) {
    if (await deriveSessionId(row.token_hash) === derivedId) {
      matchedHash = row.token_hash;
      break;
    }
  }
  if (!matchedHash) return { found: false, signedOut: false };
  await revokeMemberSession2(db, matchedHash);
  return { found: true, signedOut: matchedHash === currentTokenHash };
}
async function createAuthToken2(db, memberId, purpose, ttlSeconds = AUTH_TOKEN_TTL_SECONDS2, now = /* @__PURE__ */ new Date()) {
  const token = generateOpaqueToken2(32);
  const tokenHash = await sha256Hex2(token);
  const nowIso = now.toISOString();
  const expiresAt = new Date(now.getTime() + ttlSeconds * 1e3).toISOString();
  await db.prepare(
    "INSERT INTO member_auth_tokens (token_hash, member_id, purpose, expires_at, created_at) VALUES (?, ?, ?, ?, ?)"
  ).bind(tokenHash, memberId, purpose, expiresAt, nowIso).run();
  return { token, tokenHash, expiresAt };
}
function sanitizeOptionalText(value, maxLen) {
  if (!value) return null;
  const cleaned = singleLine2(value).slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : null;
}
function sanitizeOptionalUrl(value) {
  if (!value) return null;
  const cleaned = singleLine2(value);
  return isSafeHttpUrl2(cleaned) ? cleaned : null;
}
async function joinMember2(db, input, options) {
  const email = normalizeEmail2(input.email);
  if (!isValidEmail2(email)) {
    throw new Error("Invalid email address");
  }
  const hasPassword = typeof input.password === "string" && input.password.length > 0;
  if (hasPassword) {
    if (!isValidPassword2(input.password)) {
      throw new Error("Password length out of allowed range");
    }
    if (!options?.pepper) {
      throw new Error("PASSWORD_PEPPER is required when joining with a password");
    }
  }
  const now = options?.now ?? /* @__PURE__ */ new Date();
  const nowIso = now.toISOString();
  const existing = await db.prepare("SELECT id, email_verified_at, display_name FROM community_members WHERE email = ?").bind(email).first();
  if (existing) {
    if (hasPassword && options?.pepper) {
      await verifyPassword2(input.password, DUMMY_PASSWORD_HASH2, options.pepper);
    }
    if (existing.email_verified_at === null) {
      const retryToken = generateOpaqueToken2(32);
      const retryTokenHash = await sha256Hex2(retryToken);
      const ttlSeconds = options?.tokenTtlSeconds ?? AUTH_TOKEN_TTL_SECONDS2;
      const expiresAt = new Date(now.getTime() + ttlSeconds * 1e3).toISOString();
      await db.batch([
        db.prepare(
          "DELETE FROM member_auth_tokens WHERE member_id = ? AND purpose = 'verify_email' AND consumed_at IS NULL"
        ).bind(existing.id),
        db.prepare(
          "INSERT INTO member_auth_tokens (token_hash, member_id, purpose, expires_at, created_at) VALUES (?, ?, ?, ?, ?)"
        ).bind(retryTokenHash, existing.id, "verify_email", expiresAt, nowIso)
      ]);
      return {
        created: false,
        neutral: true,
        retryVerification: {
          memberId: existing.id,
          email,
          displayName: existing.display_name,
          token: retryToken,
          expiresAt
        }
      };
    }
    return { created: false, neutral: true };
  }
  let passwordHash = null;
  if (hasPassword && options?.pepper) {
    passwordHash = await hashPassword2(input.password, options.pepper);
  }
  const suppressed = await isEmailSuppressed2(db, email);
  const newsletterOptIn = input.newsletterOptIn === true && !suppressed;
  const syncStatus = suppressed ? "suppressed" : "pending";
  const displayName = sanitizeOptionalText(input.displayName, 120);
  const company = sanitizeOptionalText(input.company, 120);
  const role = sanitizeOptionalText(input.role, 80);
  const region = sanitizeOptionalText(input.region, 80);
  const websiteUrl = sanitizeOptionalUrl(input.websiteUrl);
  const linkedinUrl = sanitizeOptionalUrl(input.linkedinUrl);
  const consentTermsAt = input.consentTerms === true ? nowIso : null;
  const consentPrivacyAt = input.consentPrivacy === true ? nowIso : null;
  const consentVersion = consentTermsAt || consentPrivacyAt ? input.consentVersion ?? DEFAULT_CONSENT_VERSION2 : null;
  const sourceChannel = input.sourceChannel ? singleLine2(input.sourceChannel).replace(SOURCE_CHANNEL_PATTERN, "_").toLowerCase().slice(0, 64) || "site_join" : "site_join";
  const sourceDetail = sanitizeOptionalText(input.sourceDetail, 120);
  const memberId = crypto.randomUUID();
  const questIds = [
    ...new Set((input.completedQuests ?? []).filter((q) => QUEST_ID_PATTERN.test(q)))
  ].slice(0, MAX_JOIN_QUESTS2);
  try {
    await db.batch([
      db.prepare(
        `INSERT INTO community_members
             (id, email, password_hash, display_name, company, role, region, website_url, linkedin_url,
              consent_terms_at, consent_privacy_at, consent_version, resend_sync_status, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        memberId,
        email,
        passwordHash,
        displayName,
        company,
        role,
        region,
        websiteUrl,
        linkedinUrl,
        consentTermsAt,
        consentPrivacyAt,
        consentVersion,
        syncStatus,
        nowIso,
        nowIso
      ),
      db.prepare(
        `INSERT INTO member_preferences
             (member_id, newsletter_opt_in, product_updates_opt_in, events_opt_in, profile_visibility, updated_at)
           VALUES (?, ?, 0, 0, 'private', ?)`
      ).bind(memberId, newsletterOptIn ? 1 : 0, nowIso),
      db.prepare(
        `INSERT OR IGNORE INTO member_sources (member_id, source_channel, source_detail, recorded_at)
           VALUES (?, ?, ?, ?)`
      ).bind(memberId, sourceChannel, sourceDetail, nowIso),
      ...questIds.map(
        (questId) => db.prepare("INSERT OR IGNORE INTO member_quests (member_id, quest_id, completed_at) VALUES (?, ?, ?)").bind(memberId, questId, nowIso)
      )
    ]);
  } catch (err) {
    if (/UNIQUE constraint/i.test(err instanceof Error ? err.message : String(err))) {
      return { created: false, neutral: true };
    }
    throw err;
  }
  const tokenPurpose = hasPassword ? "verify_email" : "magic_login";
  const createdToken = await createAuthToken2(
    db,
    memberId,
    tokenPurpose,
    options?.tokenTtlSeconds ?? AUTH_TOKEN_TTL_SECONDS2,
    now
  );
  return {
    created: true,
    neutral: false,
    memberId,
    email,
    displayName,
    suppressed,
    newsletterOptIn,
    tokenPurpose,
    token: createdToken.token,
    tokenExpiresAt: createdToken.expiresAt
  };
}
async function requestMagicLink2(db, email, options) {
  const normalized = normalizeEmail2(email);
  if (!isValidEmail2(normalized)) return { issued: false };
  const member = await db.prepare("SELECT id, display_name FROM community_members WHERE email = ?").bind(normalized).first();
  if (!member) return { issued: false };
  const created = await createAuthToken2(
    db,
    member.id,
    "magic_login",
    options?.tokenTtlSeconds ?? AUTH_TOKEN_TTL_SECONDS2,
    options?.now ?? /* @__PURE__ */ new Date()
  );
  return {
    issued: true,
    memberId: member.id,
    email: normalized,
    displayName: member.display_name,
    token: created.token,
    expiresAt: created.expiresAt
  };
}
function isMissingTableError(err) {
  return err instanceof Error && /no such table/i.test(err.message);
}
async function hasConfirmedTotp(db, memberId) {
  try {
    const row = await db.prepare("SELECT 1 AS hit FROM member_totp_factors WHERE member_id = ? AND verified_at IS NOT NULL").bind(memberId).first();
    return row !== null;
  } catch (err) {
    if (isMissingTableError(err)) return false;
    throw err;
  }
}
async function authenticateWithPassword2(db, email, password, pepper, options) {
  const normalized = normalizeEmail2(email);
  if (!isValidEmail2(normalized) || !pepper || typeof password !== "string" || password.length === 0) {
    return { ok: false, code: "invalid_credentials" };
  }
  const member = await db.prepare("SELECT * FROM community_members WHERE email = ?").bind(normalized).first();
  if (!member || !member.password_hash || member.email_verified_at === null) {
    await verifyPassword2(password, DUMMY_PASSWORD_HASH2, pepper);
    return { ok: false, code: "invalid_credentials" };
  }
  const valid = await verifyPassword2(password, member.password_hash, pepper);
  if (!valid) {
    return { ok: false, code: "invalid_credentials" };
  }
  const totpEnabled = await hasConfirmedTotp(db, member.id);
  if (totpEnabled) {
    return { ok: true, mfaRequired: true, memberId: member.id, passwordHash: member.password_hash };
  }
  const now = options?.now ?? /* @__PURE__ */ new Date();
  const nowIso = now.toISOString();
  const sessionToken = generateOpaqueToken2(32);
  const tokenHash = await sha256Hex2(sessionToken);
  const sessionExpiresAt = new Date(
    now.getTime() + (options?.sessionTtlSeconds ?? SESSION_TTL_SECONDS2) * 1e3
  ).toISOString();
  let insertChanges = 0;
  try {
    const insert = await db.prepare(
      `INSERT INTO member_sessions (token_hash, member_id, created_at, expires_at, last_seen_at)
         SELECT ?, id, ?, ?, ? FROM community_members
         WHERE id = ? AND password_hash = ? AND email_verified_at IS NOT NULL
           AND NOT EXISTS (
             SELECT 1 FROM member_totp_factors
             WHERE member_id = community_members.id AND verified_at IS NOT NULL
           )`
    ).bind(tokenHash, nowIso, sessionExpiresAt, nowIso, member.id, member.password_hash).run();
    insertChanges = insert.meta.changes ?? 0;
  } catch (err) {
    if (!isMissingTableError(err)) throw err;
    const fallbackInsert = await db.prepare(
      `INSERT INTO member_sessions (token_hash, member_id, created_at, expires_at, last_seen_at)
         SELECT ?, id, ?, ?, ? FROM community_members
         WHERE id = ? AND password_hash = ? AND email_verified_at IS NOT NULL`
    ).bind(tokenHash, nowIso, sessionExpiresAt, nowIso, member.id, member.password_hash).run();
    insertChanges = fallbackInsert.meta.changes ?? 0;
  }
  if (insertChanges === 0) {
    if (await hasConfirmedTotp(db, member.id)) {
      return { ok: true, mfaRequired: true, memberId: member.id, passwordHash: member.password_hash };
    }
    return { ok: false, code: "invalid_credentials" };
  }
  await db.prepare("UPDATE community_members SET last_login_at = ?, updated_at = ? WHERE id = ?").bind(nowIso, nowIso, member.id).run();
  return {
    ok: true,
    mfaRequired: false,
    member: toSafeMember2({ ...member, last_login_at: nowIso, updated_at: nowIso }),
    sessionToken,
    sessionExpiresAt
  };
}
async function verifyAuthTokenAndCreateSession2(db, rawToken, options) {
  if (!rawToken || rawToken.length < 16 || rawToken.length > 256) {
    return { ok: false, code: "invalid_token" };
  }
  const now = options?.now ?? /* @__PURE__ */ new Date();
  const nowIso = now.toISOString();
  const tokenHash = await sha256Hex2(rawToken);
  const sessionToken = generateOpaqueToken2(32);
  const sessionTokenHash = await sha256Hex2(sessionToken);
  const sessionExpiresAt = new Date(
    now.getTime() + (options?.sessionTtlSeconds ?? SESSION_TTL_SECONDS2) * 1e3
  ).toISOString();
  const [p1, p2] = options?.purpose ? [options.purpose, options.purpose] : ["verify_email", "magic_login"];
  const results = await db.batch([
    db.prepare(
      `DELETE FROM member_sessions
         WHERE member_id IN (
           SELECT t.member_id
           FROM member_auth_tokens t
           INNER JOIN community_members m ON m.id = t.member_id
           WHERE t.token_hash = ?
             AND t.purpose IN (?, ?)
             AND t.consumed_at IS NULL
             AND t.expires_at > ?
             AND m.email_verified_at IS NULL
         )`
    ).bind(tokenHash, p1, p2, nowIso),
    db.prepare(
      `DELETE FROM member_oauth_identities
         WHERE email_verified = 0
           AND member_id IN (
             SELECT t.member_id
             FROM member_auth_tokens t
             INNER JOIN community_members m ON m.id = t.member_id
             WHERE t.token_hash = ?
               AND t.purpose = 'magic_login'
               AND t.purpose IN (?, ?)
               AND t.consumed_at IS NULL
               AND t.expires_at > ?
               AND m.email_verified_at IS NULL
           )`
    ).bind(tokenHash, p1, p2, nowIso),
    db.prepare(
      `DELETE FROM member_auth_tokens
         WHERE purpose = 'verify_email'
           AND consumed_at IS NULL
           AND token_hash != ?
           AND member_id IN (
             SELECT t.member_id
             FROM member_auth_tokens t
             INNER JOIN community_members m ON m.id = t.member_id
             WHERE t.token_hash = ?
               AND t.purpose = 'magic_login'
               AND t.purpose IN (?, ?)
               AND t.consumed_at IS NULL
               AND t.expires_at > ?
               AND m.email_verified_at IS NULL
           )`
    ).bind(tokenHash, tokenHash, p1, p2, nowIso),
    db.prepare(
      `UPDATE community_members
         SET password_hash = CASE
               WHEN email_verified_at IS NULL AND EXISTS (
                 SELECT 1 FROM member_auth_tokens t
                 WHERE t.token_hash = ?
                   AND t.member_id = community_members.id
                   AND t.purpose = 'magic_login'
                   AND t.purpose IN (?, ?)
                   AND t.consumed_at IS NULL
                   AND t.expires_at > ?
               ) THEN NULL
               ELSE password_hash
             END,
             email_verified_at = COALESCE(email_verified_at, ?),
             last_login_at = ?,
             updated_at = ?
         WHERE id IN (
           SELECT member_id FROM member_auth_tokens
           WHERE token_hash = ?
             AND purpose IN (?, ?)
             AND consumed_at IS NULL
             AND expires_at > ?
         )
         RETURNING *`
    ).bind(tokenHash, p1, p2, nowIso, nowIso, nowIso, nowIso, tokenHash, p1, p2, nowIso),
    db.prepare(
      `INSERT INTO member_sessions (token_hash, member_id, created_at, expires_at, last_seen_at)
         SELECT ?, t.member_id, ?, ?, ?
         FROM member_auth_tokens t
         INNER JOIN community_members m ON m.id = t.member_id
         WHERE t.token_hash = ?
           AND t.purpose IN (?, ?)
           AND t.consumed_at IS NULL
           AND t.expires_at > ?`
    ).bind(sessionTokenHash, nowIso, sessionExpiresAt, nowIso, tokenHash, p1, p2, nowIso),
    db.prepare(
      `UPDATE member_auth_tokens
         SET consumed_at = ?
         WHERE token_hash = ?
           AND purpose IN (?, ?)
           AND consumed_at IS NULL
           AND expires_at > ?
         RETURNING member_id, purpose`
    ).bind(nowIso, tokenHash, p1, p2, nowIso)
  ]);
  const member = results[3]?.results?.[0] ?? null;
  const sessionInserted = (results[4]?.meta.changes ?? 0) > 0;
  const consumedRow = results[5]?.results?.[0] ?? null;
  if (!member || !sessionInserted || !consumedRow) {
    return { ok: false, code: "invalid_token" };
  }
  return {
    ok: true,
    purpose: consumedRow.purpose,
    member: toSafeMember2(member),
    sessionToken,
    sessionExpiresAt
  };
}
async function requestPasswordReset2(db, email, options) {
  const normalized = normalizeEmail2(email);
  if (!isValidEmail2(normalized)) return { issued: false };
  const member = await db.prepare("SELECT id, display_name FROM community_members WHERE email = ?").bind(normalized).first();
  if (!member) return { issued: false };
  const created = await createAuthToken2(
    db,
    member.id,
    "password_reset",
    options?.tokenTtlSeconds ?? AUTH_TOKEN_TTL_SECONDS2,
    options?.now ?? /* @__PURE__ */ new Date()
  );
  return {
    issued: true,
    memberId: member.id,
    email: normalized,
    displayName: member.display_name,
    token: created.token,
    expiresAt: created.expiresAt
  };
}
async function confirmPasswordReset2(db, rawToken, newPassword, pepper, options) {
  if (!isValidPassword2(newPassword)) {
    return { ok: false, code: "invalid_password" };
  }
  if (!pepper) {
    throw new Error("PASSWORD_PEPPER is required");
  }
  if (!rawToken || rawToken.length < 16 || rawToken.length > 256) {
    return { ok: false, code: "invalid_token" };
  }
  const now = options?.now ?? /* @__PURE__ */ new Date();
  const nowIso = now.toISOString();
  const passwordHash = await hashPassword2(newPassword, pepper);
  const tokenHash = await sha256Hex2(rawToken);
  const results = await db.batch([
    db.prepare(
      `DELETE FROM member_oauth_identities
         WHERE email_verified = 0
           AND member_id IN (
             SELECT m.id
             FROM community_members m
             INNER JOIN member_auth_tokens t ON t.member_id = m.id
             WHERE t.token_hash = ?
               AND t.purpose = 'password_reset'
               AND t.consumed_at IS NULL
               AND t.expires_at > ?
               AND m.email_verified_at IS NULL
           )`
    ).bind(tokenHash, nowIso),
    db.prepare(
      `UPDATE community_members
         SET password_hash = ?,
             email_verified_at = COALESCE(email_verified_at, ?),
             updated_at = ?
         WHERE id IN (
           SELECT member_id FROM member_auth_tokens
           WHERE token_hash = ?
             AND purpose = 'password_reset'
             AND consumed_at IS NULL
             AND expires_at > ?
         )`
    ).bind(passwordHash, nowIso, nowIso, tokenHash, nowIso),
    db.prepare(
      `DELETE FROM member_sessions
         WHERE member_id IN (
           SELECT member_id FROM member_auth_tokens
           WHERE token_hash = ?
             AND purpose = 'password_reset'
             AND consumed_at IS NULL
             AND expires_at > ?
         )`
    ).bind(tokenHash, nowIso),
    db.prepare(
      `DELETE FROM member_auth_tokens
         WHERE token_hash != ?
           AND consumed_at IS NULL
           AND member_id IN (
             SELECT member_id FROM member_auth_tokens
             WHERE token_hash = ?
               AND purpose = 'password_reset'
               AND consumed_at IS NULL
               AND expires_at > ?
           )`
    ).bind(tokenHash, tokenHash, nowIso),
    db.prepare(
      `UPDATE member_auth_tokens
         SET consumed_at = ?
         WHERE token_hash = ?
           AND purpose = 'password_reset'
           AND consumed_at IS NULL
           AND expires_at > ?
         RETURNING member_id`
    ).bind(nowIso, tokenHash, nowIso)
  ]);
  const updatedMember = (results[1]?.meta.changes ?? 0) > 0;
  const consumedRow = results[4]?.results?.[0] ?? null;
  if (!updatedMember || !consumedRow) {
    return { ok: false, code: "invalid_token" };
  }
  return { ok: true, memberId: consumedRow.member_id, sessionsRevoked: results[2]?.meta.changes ?? 0 };
}
async function getMemberPreferences(db, memberId, email, now = /* @__PURE__ */ new Date()) {
  const [row, suppressed] = await Promise.all([
    db.prepare(
      `SELECT newsletter_opt_in, product_updates_opt_in, events_opt_in, profile_visibility, reopted_in_at, updated_at
         FROM member_preferences
         WHERE member_id = ?`
    ).bind(memberId).first(),
    isEmailSuppressed2(db, email)
  ]);
  if (!row) {
    return {
      newsletter_opt_in: false,
      product_updates_opt_in: false,
      events_opt_in: false,
      profile_visibility: "private",
      reopted_in_at: null,
      suppressed,
      updated_at: now.toISOString()
    };
  }
  return {
    newsletter_opt_in: row.newsletter_opt_in === 1 && !suppressed,
    product_updates_opt_in: row.product_updates_opt_in === 1 && !suppressed,
    events_opt_in: row.events_opt_in === 1 && !suppressed,
    profile_visibility: row.profile_visibility === "community" ? "community" : "private",
    reopted_in_at: row.reopted_in_at,
    suppressed,
    updated_at: row.updated_at
  };
}
async function updateMemberPreferences(db, memberId, email, patch, now = /* @__PURE__ */ new Date()) {
  const current = await getMemberPreferences(db, memberId, email, now);
  const nowIso = now.toISOString();
  const nextNewsletter = current.suppressed ? false : patch.newsletter_opt_in ?? current.newsletter_opt_in;
  const nextProduct = current.suppressed ? false : patch.product_updates_opt_in ?? current.product_updates_opt_in;
  const nextEvents = current.suppressed ? false : patch.events_opt_in ?? current.events_opt_in;
  const nextVisibility = patch.profile_visibility ?? current.profile_visibility;
  const reoptedInAt = !current.newsletter_opt_in && nextNewsletter ? nowIso : current.reopted_in_at;
  await db.prepare(
    `INSERT INTO member_preferences
         (member_id, newsletter_opt_in, product_updates_opt_in, events_opt_in, profile_visibility, reopted_in_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(member_id) DO UPDATE SET
         newsletter_opt_in = excluded.newsletter_opt_in,
         product_updates_opt_in = excluded.product_updates_opt_in,
         events_opt_in = excluded.events_opt_in,
         profile_visibility = excluded.profile_visibility,
         reopted_in_at = excluded.reopted_in_at,
         updated_at = excluded.updated_at`
  ).bind(
    memberId,
    nextNewsletter ? 1 : 0,
    nextProduct ? 1 : 0,
    nextEvents ? 1 : 0,
    nextVisibility,
    reoptedInAt,
    nowIso
  ).run();
  return {
    newsletter_opt_in: nextNewsletter,
    product_updates_opt_in: nextProduct,
    events_opt_in: nextEvents,
    profile_visibility: nextVisibility,
    reopted_in_at: reoptedInAt,
    suppressed: current.suppressed,
    updated_at: nowIso
  };
}
async function getMemberProfile(db, memberId) {
  const row = await db.prepare("SELECT * FROM community_members WHERE id = ?").bind(memberId).first();
  return row ? toSafeMember2(row) : null;
}
async function updateMemberProfile(db, member, patch, now = /* @__PURE__ */ new Date()) {
  let websiteUrl = member.website_url;
  if (patch.website_url !== void 0) {
    const trimmed = patch.website_url === null ? "" : singleLine2(patch.website_url);
    if (trimmed && !isSafeHttpUrl2(trimmed)) return { ok: false, code: "invalid_url" };
    websiteUrl = trimmed || null;
  }
  let linkedinUrl = member.linkedin_url;
  if (patch.linkedin_url !== void 0) {
    const trimmed = patch.linkedin_url === null ? "" : singleLine2(patch.linkedin_url);
    if (trimmed && !isSafeHttpUrl2(trimmed)) return { ok: false, code: "invalid_url" };
    linkedinUrl = trimmed || null;
  }
  const displayName = patch.display_name !== void 0 ? sanitizeOptionalText(patch.display_name, 120) : member.display_name;
  const company = patch.company !== void 0 ? sanitizeOptionalText(patch.company, 120) : member.company;
  const role = patch.role !== void 0 ? sanitizeOptionalText(patch.role, 80) : member.role;
  const region = patch.region !== void 0 ? sanitizeOptionalText(patch.region, 80) : member.region;
  const bio = patch.bio !== void 0 ? patch.bio === null ? null : patch.bio.trim().slice(0, 500) || null : member.bio;
  const nowIso = now.toISOString();
  await db.prepare(
    `UPDATE community_members
       SET display_name = ?, company = ?, role = ?, region = ?, bio = ?, website_url = ?, linkedin_url = ?, updated_at = ?
       WHERE id = ?`
  ).bind(displayName, company, role, region, bio, websiteUrl, linkedinUrl, nowIso, member.id).run();
  const updated = await getMemberProfile(db, member.id);
  return {
    ok: true,
    profile: updated ?? toSafeMember2({
      ...member,
      display_name: displayName,
      company,
      role,
      region,
      bio,
      website_url: websiteUrl,
      linkedin_url: linkedinUrl,
      updated_at: nowIso
    })
  };
}
async function listMemberOAuthIdentities(db, memberId) {
  const rows = await db.prepare(
    `SELECT id, provider, provider_username, provider_email, email_verified, ai_client_id, created_at, last_used_at
       FROM member_oauth_identities
       WHERE member_id = ?
       ORDER BY created_at ASC`
  ).bind(memberId).all();
  return (rows.results ?? []).map((row) => ({
    id: row.id,
    provider: row.provider,
    username: row.provider_username,
    email: row.provider_email,
    email_verified: row.email_verified === 1,
    ai_client_id: row.ai_client_id,
    created_at: row.created_at,
    last_used_at: row.last_used_at
  }));
}
async function listMemberQuests(db, memberId) {
  const rows = await db.prepare("SELECT quest_id, completed_at FROM member_quests WHERE member_id = ? ORDER BY completed_at ASC").bind(memberId).all();
  return rows.results ?? [];
}
async function exportMemberData2(db, member, now = /* @__PURE__ */ new Date()) {
  const [preferences, sources, quests, sessions, authTokens, oauthIdentities, suppressed] = await Promise.all([
    db.prepare(
      `SELECT newsletter_opt_in, product_updates_opt_in, events_opt_in, profile_visibility, reopted_in_at, updated_at
           FROM member_preferences WHERE member_id = ?`
    ).bind(member.id).first(),
    db.prepare("SELECT source_channel, source_detail, recorded_at FROM member_sources WHERE member_id = ? ORDER BY recorded_at ASC").bind(member.id).all(),
    db.prepare("SELECT quest_id, completed_at FROM member_quests WHERE member_id = ? ORDER BY completed_at ASC").bind(member.id).all(),
    db.prepare("SELECT created_at, expires_at, last_seen_at FROM member_sessions WHERE member_id = ? ORDER BY created_at DESC").bind(member.id).all(),
    db.prepare("SELECT purpose, created_at, expires_at, consumed_at FROM member_auth_tokens WHERE member_id = ? ORDER BY created_at DESC").bind(member.id).all(),
    db.prepare(
      `SELECT provider, provider_username, ai_client_id, email_verified, created_at, last_used_at
           FROM member_oauth_identities WHERE member_id = ? ORDER BY created_at ASC`
    ).bind(member.id).all(),
    isEmailSuppressed2(db, member.email)
  ]);
  let passkeys = [];
  let totpEnabled = false;
  let recoveryCodesRemaining = 0;
  try {
    const pkRows = await db.prepare(
      `SELECT credential_id, cose_alg, nickname, aaguid, backup_eligible, backup_state, created_at, last_used_at
         FROM member_passkeys WHERE member_id = ? ORDER BY created_at ASC`
    ).bind(member.id).all();
    passkeys = (pkRows.results ?? []).map((row) => ({
      credential_id: row.credential_id,
      cose_alg: row.cose_alg,
      post_quantum: row.cose_alg === -48 || row.cose_alg === -49 || row.cose_alg === -50,
      nickname: row.nickname ?? null,
      aaguid: row.aaguid ?? null,
      backup_eligible: row.backup_eligible === 1,
      backup_state: row.backup_state === 1,
      created_at: row.created_at,
      last_used_at: row.last_used_at ?? null
    }));
  } catch (err) {
    if (!isMissingTableError(err)) throw err;
  }
  try {
    totpEnabled = await hasConfirmedTotp(db, member.id);
    const rcRow = await db.prepare("SELECT COUNT(*) AS cnt FROM member_recovery_codes WHERE member_id = ? AND consumed_at IS NULL").bind(member.id).first();
    recoveryCodesRemaining = Number(rcRow?.cnt ?? 0);
  } catch (err) {
    if (!isMissingTableError(err)) throw err;
  }
  return {
    exported_at: now.toISOString(),
    member: toSafeMember2(member),
    email_suppressed: suppressed,
    preferences: preferences ?? null,
    sources: sources.results ?? [],
    quests: quests.results ?? [],
    sessions: sessions.results ?? [],
    auth_tokens: authTokens.results ?? [],
    oauth_identities: oauthIdentities.results ?? [],
    passkeys,
    security: {
      totp_enabled: totpEnabled,
      recovery_codes_remaining: recoveryCodesRemaining
    }
  };
}
async function deleteMemberPreservingSuppression2(db, memberId, options) {
  const member = await db.prepare("SELECT email FROM community_members WHERE id = ?").bind(memberId).first();
  if (!member) {
    return { deleted: false, suppressed: false };
  }
  const prefs = await db.prepare("SELECT newsletter_opt_in FROM member_preferences WHERE member_id = ?").bind(memberId).first();
  const wasOptedOut = prefs !== null && prefs.newsletter_opt_in === 0;
  const shouldSuppress = options?.suppressRequested === true ? true : options?.suppressRequested === false ? false : wasOptedOut;
  const nowIso = (options?.now ?? /* @__PURE__ */ new Date()).toISOString();
  if (shouldSuppress) {
    const emailHash = await hashEmailForSuppression2(member.email);
    const safeReason = singleLine2(options?.reason ?? "account_deleted").slice(0, 64) || "account_deleted";
    const results = await db.batch([
      db.prepare("INSERT OR IGNORE INTO email_suppressions (email_sha256, reason, created_at) VALUES (?, ?, ?)").bind(emailHash, safeReason, nowIso),
      db.prepare("DELETE FROM community_members WHERE id = ?").bind(memberId)
    ]);
    return {
      suppressed: (results[0]?.meta.changes ?? 0) > 0,
      deleted: (results[1]?.meta.changes ?? 0) > 0
    };
  }
  const del = await db.prepare("DELETE FROM community_members WHERE id = ?").bind(memberId).run();
  return {
    suppressed: false,
    deleted: (del.meta.changes ?? 0) > 0
  };
}

// packages/starter-auth/index.ts
var SESSION_UI_ID_PATTERN = /^[0-9a-f]{16}$/;
var CREDENTIAL_ID_CONTROL_PATTERN = /[\s\u0000-\u001f\u007f]/;
var TOTP_STEP_UP_TTL_SECONDS = 300;
function isNonEmptyString(value) {
  return typeof value === "string" && value.length > 0;
}
function isRegistrationPayload(value) {
  if (!isPlainObject2(value)) return false;
  if (value["type"] !== "public-key" || !isNonEmptyString(value["id"])) return false;
  if (value["rawId"] !== void 0 && !isNonEmptyString(value["rawId"])) return false;
  const nested = value["response"];
  if (!isPlainObject2(nested)) return false;
  if (!isNonEmptyString(nested["clientDataJSON"]) || !isNonEmptyString(nested["attestationObject"])) return false;
  const transports = nested["transports"];
  if (transports !== void 0 && (!Array.isArray(transports) || !transports.every((t) => typeof t === "string"))) {
    return false;
  }
  return true;
}
function isAuthenticationPayload(value) {
  if (!isPlainObject2(value)) return false;
  if (value["type"] !== "public-key" || !isNonEmptyString(value["id"])) return false;
  if (value["rawId"] !== void 0 && !isNonEmptyString(value["rawId"])) return false;
  const nested = value["response"];
  if (!isPlainObject2(nested)) return false;
  if (!isNonEmptyString(nested["clientDataJSON"]) || !isNonEmptyString(nested["authenticatorData"]) || !isNonEmptyString(nested["signature"])) {
    return false;
  }
  const userHandle = nested["userHandle"];
  if (userHandle !== void 0 && userHandle !== null && typeof userHandle !== "string") return false;
  return true;
}
function isValidCredentialId(raw) {
  return typeof raw === "string" && raw.length > 0 && raw.length <= 512 && !raw.includes("/") && !raw.includes("\\") && !CREDENTIAL_ID_CONTROL_PATTERN.test(raw);
}
function isPlainObject2(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function optionalString(obj, key, maxLen) {
  const val = obj[key];
  if (val === void 0 || val === null) return void 0;
  if (typeof val !== "string" || val.length > maxLen) return void 0;
  return val;
}
function optionalNullableString(obj, key, maxLen) {
  if (!(key in obj) || obj[key] === void 0) return { ok: true, value: void 0 };
  const val = obj[key];
  if (val === null) return { ok: true, value: null };
  if (typeof val !== "string" || val.length > maxLen) return { ok: false };
  return { ok: true, value: val };
}
function resolveSecureCookies(request, explicit) {
  if (explicit !== void 0) return explicit;
  try {
    return new URL(request.url).protocol === "https:";
  } catch {
    return true;
  }
}
function hasResendConfig(env) {
  return typeof env.RESEND_API_KEY === "string" && env.RESEND_API_KEY.trim().length > 0 && typeof env.AUTH_FROM_EMAIL === "string" && env.AUTH_FROM_EMAIL.trim().length > 0;
}
var LOOPBACK_HOSTS = /* @__PURE__ */ new Set(["127.0.0.1", "localhost", "[::1]"]);
function isLoopbackHost(hostname) {
  return LOOPBACK_HOSTS.has(hostname.toLowerCase());
}
function parseExactLoopbackHttpOrigin(raw) {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== "http:") return null;
  if (!isLoopbackHost(parsed.hostname)) return null;
  if (parsed.username !== "" || parsed.password !== "") return null;
  if (parsed.pathname !== "/" || parsed.search !== "" || parsed.hash !== "") return null;
  if (trimmed !== parsed.origin && trimmed !== `${parsed.origin}/`) return null;
  return parsed.origin;
}
function resolveEmailSiteOrigin(options, env, request) {
  let requestUrl = null;
  try {
    requestUrl = new URL(request.url);
  } catch {
    requestUrl = null;
  }
  const previewCandidate = parseExactLoopbackHttpOrigin(
    options.previewOrigin ?? env.AUTH_PREVIEW_ORIGIN
  );
  if (previewCandidate && requestUrl && (requestUrl.protocol === "http:" || requestUrl.protocol === "https:") && isLoopbackHost(requestUrl.hostname)) {
    return previewCandidate;
  }
  if (options.siteOrigin) {
    try {
      const parsedSite = new URL(options.siteOrigin);
      if (parsedSite.protocol === "https:") {
        return parsedSite.origin;
      }
    } catch {
    }
  }
  return requestUrl ? requestUrl.origin : null;
}
async function dispatchEmail(options, env, request, dispatch, ctx) {
  const reportFailure = (reason, status) => {
    const info = status !== void 0 ? { purpose: dispatch.purpose, reason, status } : { purpose: dispatch.purpose, reason };
    console.warn("[starter-auth] auth email delivery failed", info);
    options.onEmailDeliveryError?.(info);
  };
  const send = async () => {
    if (options.onSendAuthEmail) {
      await options.onSendAuthEmail(dispatch);
      return;
    }
    if (!hasResendConfig(env)) {
      reportFailure("misconfigured");
      return;
    }
    const siteOrigin = resolveEmailSiteOrigin(options, env, request);
    if (!siteOrigin) {
      reportFailure("misconfigured");
      return;
    }
    const result = await sendAuthEmailViaResendDetailed(dispatch, {
      apiKey: env.RESEND_API_KEY,
      from: env.AUTH_FROM_EMAIL,
      siteOrigin,
      siteName: options.siteName,
      fetchImpl: options.fetchImpl
    });
    if (!result.ok) {
      reportFailure(result.reason ?? "http_error", result.status);
    }
  };
  const task = Promise.resolve().then(send).catch(() => {
  });
  if (ctx) {
    ctx.waitUntil(task);
    return;
  }
  await task;
}
function formatSettings(email, displayName, visibility, hasPassword, emailVerifiedAt, resendSyncStatus, createdAt, lastLoginAt) {
  return {
    email,
    display_name: displayName,
    profile_visibility: visibility,
    has_password: hasPassword,
    email_verified: emailVerifiedAt !== null,
    email_verified_at: emailVerifiedAt,
    resend_sync_status: resendSyncStatus,
    created_at: createdAt,
    last_login_at: lastLoginAt
  };
}
function isAuthPath(pathname) {
  return pathname.startsWith("/api/auth/") || pathname.startsWith("/api/account/") || pathname === "/api/community/join";
}
function methodNotAllowed(allow) {
  return jsonResponse2({ error: "method_not_allowed" }, 405, { Allow: allow });
}
function createAuthHandlers(options = {}) {
  const prefix = (options.routePrefix ?? "/api/auth").replace(/\/+$/, "");
  const sessionTtl = options.sessionTtlSeconds ?? SESSION_TTL_SECONDS2;
  const tokenTtl = options.tokenTtlSeconds ?? AUTH_TOKEN_TTL_SECONDS2;
  const consentVersion = options.consentVersion ?? DEFAULT_CONSENT_VERSION2;
  const sessionCookieName = options.sessionCookieName ?? HOST_ONLY_COOKIES2.session;
  const loggedInCookieName = options.loggedInCookieName ?? HOST_ONLY_COOKIES2.loggedInHint;
  const maxJsonBytes = options.maxJsonBytes ?? MAX_AUTH_JSON_BYTES2;
  const rateLimitFailClosed = options.rateLimitFailClosed ?? false;
  const getNow = options.now ?? (() => /* @__PURE__ */ new Date());
  const turnstileCheck = options.verifyTurnstile ?? verifyTurnstile;
  const cookieOptsFor = (request) => ({
    sessionCookieName,
    loggedInCookieName,
    maxAgeSeconds: sessionTtl,
    secure: resolveSecureCookies(request, options.secureCookies)
  });
  const hasEmailDelivery = (env) => Boolean(options.onSendAuthEmail) || hasResendConfig(env);
  function requireDb(env) {
    if (!env.DB) return jsonResponse2({ error: "unavailable" }, 503);
    return env.DB;
  }
  async function guardMutation(request, env, routeKey) {
    if (!checkSameOriginCsrf2(request)) {
      return jsonResponse2({ error: "forbidden" }, 403);
    }
    const limited = await isRateLimited2(
      env.AUTH_RATE_LIMIT,
      buildRateLimitKey2(request, routeKey),
      { failClosed: rateLimitFailClosed }
    );
    if (limited) {
      return jsonResponse2({ error: "rate-limit" }, 429, { "Retry-After": "60" });
    }
    return null;
  }
  async function handleJoin(request, env, ctx, routeKey = `${prefix}/join`) {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const blocked = await guardMutation(request, env, routeKey);
    if (blocked) return blocked;
    const body = await readJsonBodyCapped2(request, maxJsonBytes);
    if (!body.ok || !isPlainObject2(body.data)) {
      return jsonResponse2({ error: "invalid" }, 400);
    }
    const hp = body.data["website_hp"];
    if (typeof hp === "string" && hp.length > 0) {
      return jsonResponse2({ ok: true, status: "accepted" }, 200);
    }
    if (!hasEmailDelivery(env)) {
      return jsonResponse2({ error: "unavailable" }, 503);
    }
    const siteKey = typeof env.TURNSTILE_SITE_KEY === "string" ? env.TURNSTILE_SITE_KEY.trim() : "";
    const secretKey = typeof env.TURNSTILE_SECRET_KEY === "string" ? env.TURNSTILE_SECRET_KEY.trim() : "";
    if (siteKey && !secretKey) {
      return jsonResponse2({ error: "unavailable" }, 503);
    }
    if (secretKey) {
      const token = optionalString(body.data, "turnstile_token", 4096) ?? optionalString(body.data, "cf-turnstile-response", 4096) ?? "";
      const ip = request.headers.get("CF-Connecting-IP")?.trim() || null;
      const verified = await turnstileCheck(token, secretKey, ip);
      if (!verified) {
        return jsonResponse2({ error: "verification" }, 403);
      }
    }
    if (body.data["consent_terms"] !== true || body.data["consent_privacy"] !== true) {
      return jsonResponse2({ error: "invalid" }, 400);
    }
    const rawEmail = optionalString(body.data, "email", 254);
    if (!rawEmail) return jsonResponse2({ error: "invalid" }, 400);
    const email = normalizeEmail2(rawEmail);
    if (!isValidEmail2(email)) return jsonResponse2({ error: "invalid" }, 400);
    const rawPassword = body.data["password"];
    let password;
    if (rawPassword !== void 0 && rawPassword !== null && rawPassword !== "") {
      if (!isValidPassword2(rawPassword)) return jsonResponse2({ error: "invalid" }, 400);
      if (!env.PASSWORD_PEPPER) return jsonResponse2({ error: "unavailable" }, 503);
      password = rawPassword;
    }
    const rawQuests = body.data["completed_quests"];
    const completedQuests = Array.isArray(rawQuests) ? [
      ...new Set(
        rawQuests.filter((item) => typeof item === "string" && item.length <= 64)
      )
    ].slice(0, MAX_JOIN_QUESTS2) : void 0;
    const result = await joinMember2(
      db,
      {
        email,
        password,
        displayName: optionalString(body.data, "display_name", 120),
        company: optionalString(body.data, "company", 120),
        role: optionalString(body.data, "role", 80),
        region: optionalString(body.data, "region", 80),
        websiteUrl: optionalString(body.data, "website_url", 300),
        linkedinUrl: optionalString(body.data, "linkedin_url", 300),
        newsletterOptIn: body.data["newsletter_opt_in"] === true,
        consentTerms: true,
        consentPrivacy: true,
        consentVersion,
        sourceChannel: optionalString(body.data, "source_channel", 64),
        sourceDetail: optionalString(body.data, "source_detail", 120),
        completedQuests
      },
      {
        pepper: env.PASSWORD_PEPPER,
        now: getNow(),
        tokenTtlSeconds: tokenTtl,
        consentVersion
      }
    );
    if (result.created) {
      await dispatchEmail(
        options,
        env,
        request,
        {
          purpose: result.tokenPurpose,
          email: result.email,
          memberId: result.memberId,
          displayName: result.displayName,
          token: result.token,
          expiresAt: result.tokenExpiresAt
        },
        ctx
      );
    } else if (result.retryVerification) {
      await dispatchEmail(
        options,
        env,
        request,
        {
          purpose: "verify_email",
          email: result.retryVerification.email,
          memberId: result.retryVerification.memberId,
          displayName: result.retryVerification.displayName,
          token: result.retryVerification.token,
          expiresAt: result.retryVerification.expiresAt
        },
        ctx
      );
    }
    return jsonResponse2({ ok: true, status: "accepted" }, 200);
  }
  async function handleLogin(request, env, ctx) {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const blocked = await guardMutation(request, env, `${prefix}/login`);
    if (blocked) return blocked;
    const body = await readJsonBodyCapped2(request, maxJsonBytes);
    if (!body.ok || !isPlainObject2(body.data)) {
      return jsonResponse2({ error: "invalid" }, 400);
    }
    const rawEmail = optionalString(body.data, "email", 254);
    if (!rawEmail) return jsonResponse2({ error: "invalid" }, 400);
    const email = normalizeEmail2(rawEmail);
    if (!isValidEmail2(email)) return jsonResponse2({ error: "invalid" }, 400);
    const mode = body.data["mode"];
    const rawPassword = body.data["password"];
    if (mode !== void 0 && mode !== "password" && mode !== "magic") {
      return jsonResponse2({ error: "invalid" }, 400);
    }
    if (rawPassword !== void 0 && typeof rawPassword !== "string") {
      return jsonResponse2({ error: "invalid" }, 400);
    }
    if (typeof rawPassword === "string" && rawPassword.length > MAX_PASSWORD_LENGTH2) {
      return jsonResponse2({ error: "invalid" }, 400);
    }
    if (mode === "password" && (!rawPassword || rawPassword.length === 0)) {
      return jsonResponse2({ error: "invalid" }, 400);
    }
    const useMagic = mode === "magic" || mode === void 0 && rawPassword === void 0;
    if (useMagic) {
      if (!hasEmailDelivery(env)) {
        return jsonResponse2({ error: "unavailable" }, 503);
      }
      const issued = await requestMagicLink2(db, email, {
        now: getNow(),
        tokenTtlSeconds: tokenTtl
      });
      if (issued.issued) {
        await dispatchEmail(
          options,
          env,
          request,
          {
            purpose: "magic_login",
            email: issued.email,
            memberId: issued.memberId,
            displayName: issued.displayName,
            token: issued.token,
            expiresAt: issued.expiresAt
          },
          ctx
        );
      }
      return jsonResponse2(
        { ok: true, mode: "magic", message: "If an account exists, a sign-in link has been sent." },
        202
      );
    }
    if (!env.PASSWORD_PEPPER) {
      return jsonResponse2({ error: "unavailable" }, 503);
    }
    const auth = await authenticateWithPassword2(db, email, rawPassword, env.PASSWORD_PEPPER, {
      now: getNow(),
      sessionTtlSeconds: sessionTtl
    });
    if (!auth.ok) {
      return jsonResponse2({ error: auth.code }, 401);
    }
    if (auth.mfaRequired) {
      const pending = await issueMfaPendingCookie(
        env,
        auth.memberId,
        auth.passwordHash,
        resolveSecureCookies(request, options.secureCookies),
        getNow()
      );
      if (!pending) {
        return jsonResponse2({ error: "unavailable" }, 503);
      }
      return jsonWithCookies2(
        {
          ok: true,
          mode: "mfa_required",
          mfa_required: true,
          methods: ["totp", "recovery_code"],
          mfa_token: pending.token,
          mfa_token_version: pending.version,
          mfa_token_algorithm: pending.algorithm
        },
        200,
        [pending.cookie]
      );
    }
    return jsonWithCookies2(
      { ok: true, mode: "password", member: auth.member },
      200,
      buildSessionCookieHeaders2(auth.sessionToken, cookieOptsFor(request))
    );
  }
  async function handleVerify(request, env) {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const blocked = await guardMutation(request, env, `${prefix}/verify`);
    if (blocked) return blocked;
    const body = await readJsonBodyCapped2(request, maxJsonBytes);
    if (!body.ok || !isPlainObject2(body.data)) {
      return jsonResponse2({ error: "invalid" }, 400);
    }
    const token = body.data["token"];
    if (typeof token !== "string" || token.length < 16 || token.length > 256) {
      return jsonResponse2({ error: "invalid" }, 400);
    }
    const rawPurpose = body.data["purpose"];
    let purpose;
    if (rawPurpose !== void 0) {
      if (rawPurpose !== "verify_email" && rawPurpose !== "magic_login") {
        return jsonResponse2({ error: "invalid" }, 400);
      }
      purpose = rawPurpose;
    }
    const result = await verifyAuthTokenAndCreateSession2(db, token, {
      purpose,
      now: getNow(),
      sessionTtlSeconds: sessionTtl
    });
    if (!result.ok) {
      return jsonResponse2({ error: result.code }, 400);
    }
    return jsonWithCookies2(
      { ok: true, purpose: result.purpose, member: result.member },
      200,
      buildSessionCookieHeaders2(result.sessionToken, cookieOptsFor(request))
    );
  }
  async function handleLogout(request, env) {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const blocked = await guardMutation(request, env, `${prefix}/logout`);
    if (blocked) return blocked;
    const rawToken = readCookie2(request, sessionCookieName);
    if (rawToken && rawToken.length >= 16 && rawToken.length <= 256) {
      const tokenHash = await sha256Hex2(rawToken);
      await revokeMemberSession2(db, tokenHash);
    }
    return jsonWithCookies2({ ok: true }, 200, buildClearSessionCookieHeaders2(cookieOptsFor(request)));
  }
  async function handleMe(request, env) {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const member = await readSessionMember2(db, request, {
      now: getNow(),
      cookieName: sessionCookieName
    });
    if (!member) {
      return jsonResponse2({ error: "unauthorized" }, 401);
    }
    return jsonResponse2({ member: toSafeMember2(member) }, 200);
  }
  async function handleReset(request, env, ctx) {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const blocked = await guardMutation(request, env, `${prefix}/reset`);
    if (blocked) return blocked;
    const body = await readJsonBodyCapped2(request, maxJsonBytes);
    if (!body.ok || !isPlainObject2(body.data)) {
      return jsonResponse2({ error: "invalid" }, 400);
    }
    if (body.data["token"] !== void 0) {
      if (!env.PASSWORD_PEPPER) return jsonResponse2({ error: "unavailable" }, 503);
      const token = body.data["token"];
      const password = body.data["password"];
      if (typeof token !== "string" || token.length < 16 || token.length > 256 || typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH2 || password.length > MAX_PASSWORD_LENGTH2) {
        return jsonResponse2({ error: "invalid" }, 400);
      }
      const result = await confirmPasswordReset2(db, token, password, env.PASSWORD_PEPPER, {
        now: getNow()
      });
      if (!result.ok) {
        return jsonResponse2({ error: result.code }, 400);
      }
      return jsonWithCookies2(
        { ok: true, reset: true, sessions_revoked: result.sessionsRevoked },
        200,
        buildClearSessionCookieHeaders2(cookieOptsFor(request))
      );
    }
    const rawEmail = optionalString(body.data, "email", 254);
    if (!rawEmail) return jsonResponse2({ error: "invalid" }, 400);
    const email = normalizeEmail2(rawEmail);
    if (!isValidEmail2(email)) return jsonResponse2({ error: "invalid" }, 400);
    if (!hasEmailDelivery(env)) {
      return jsonResponse2({ error: "unavailable" }, 503);
    }
    const issued = await requestPasswordReset2(db, email, {
      now: getNow(),
      tokenTtlSeconds: tokenTtl
    });
    if (issued.issued) {
      await dispatchEmail(
        options,
        env,
        request,
        {
          purpose: "password_reset",
          email: issued.email,
          memberId: issued.memberId,
          displayName: issued.displayName,
          token: issued.token,
          expiresAt: issued.expiresAt
        },
        ctx
      );
    }
    return jsonResponse2(
      { ok: true, message: "If an account exists, a password reset link has been sent." },
      202
    );
  }
  async function handleAccountSettings(request, env, ctx) {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const member = await readSessionMember2(db, request, { now: getNow(), cookieName: sessionCookieName });
    if (!member) return jsonResponse2({ error: "unauthorized" }, 401);
    const readVisibility = async () => {
      const row = await db.prepare("SELECT profile_visibility FROM member_preferences WHERE member_id = ?").bind(member.id).first();
      return row?.profile_visibility === "community" ? "community" : "private";
    };
    if (request.method === "GET") {
      const [visibility, oauthIdentities] = await Promise.all([
        readVisibility(),
        listMemberOAuthIdentities(db, member.id)
      ]);
      return jsonResponse2(
        {
          settings: formatSettings(
            member.email,
            member.display_name,
            visibility,
            member.password_hash !== null,
            member.email_verified_at,
            member.resend_sync_status,
            member.created_at,
            member.last_login_at
          ),
          oauth_identities: oauthIdentities
        },
        200
      );
    }
    if (request.method !== "PATCH") return methodNotAllowed("GET, PATCH");
    const blocked = await guardMutation(request, env, "/api/account/settings");
    if (blocked) return blocked;
    const body = await readJsonBodyCapped2(request, maxJsonBytes);
    if (!body.ok || !isPlainObject2(body.data)) {
      return jsonResponse2({ error: "invalid" }, 400);
    }
    const visibilityRaw = body.data["profile_visibility"];
    let nextVisibility;
    if (visibilityRaw !== void 0) {
      if (visibilityRaw !== "private" && visibilityRaw !== "community") {
        return jsonResponse2({ error: "invalid" }, 400);
      }
      nextVisibility = visibilityRaw;
    }
    const displayNameRes = optionalNullableString(body.data, "display_name", 120);
    if (!displayNameRes.ok) return jsonResponse2({ error: "invalid" }, 400);
    const newPassword = body.data["new_password"];
    const currentPassword = body.data["current_password"];
    const resendVerification = body.data["resend_verification"] === true;
    if (nextVisibility === void 0 && displayNameRes.value === void 0 && newPassword === void 0 && !resendVerification) {
      return jsonResponse2({ error: "invalid" }, 400);
    }
    if (resendVerification && member.email_verified_at === null && !hasEmailDelivery(env)) {
      return jsonResponse2({ error: "unavailable" }, 503);
    }
    const now = getNow();
    const nowIso = now.toISOString();
    let updatedDisplayName = member.display_name;
    let hasPassword = member.password_hash !== null;
    let verificationSent = false;
    if (newPassword !== void 0) {
      if (!isValidPassword2(newPassword)) return jsonResponse2({ error: "invalid" }, 400);
      if (!env.PASSWORD_PEPPER) return jsonResponse2({ error: "unavailable" }, 503);
      if (member.password_hash !== null) {
        if (typeof currentPassword !== "string" || currentPassword.length === 0) {
          return jsonResponse2({ error: "invalid_credentials" }, 401);
        }
        const ok = await verifyPassword2(currentPassword, member.password_hash, env.PASSWORD_PEPPER);
        if (!ok) {
          return jsonResponse2({ error: "invalid_credentials" }, 401);
        }
      } else {
        await verifyPassword2(newPassword, DUMMY_PASSWORD_HASH2, env.PASSWORD_PEPPER);
      }
      const nextHash = await hashPassword2(newPassword, env.PASSWORD_PEPPER);
      await db.batch([
        db.prepare("UPDATE community_members SET password_hash = ?, updated_at = ? WHERE id = ?").bind(nextHash, nowIso, member.id),
        db.prepare("DELETE FROM member_sessions WHERE member_id = ? AND token_hash != ?").bind(member.id, member.token_hash),
        db.prepare("DELETE FROM member_auth_tokens WHERE member_id = ? AND consumed_at IS NULL").bind(member.id)
      ]);
      hasPassword = true;
    }
    if (displayNameRes.value !== void 0) {
      updatedDisplayName = displayNameRes.value ? singleLine2(displayNameRes.value).slice(0, 120) || null : null;
      await db.prepare("UPDATE community_members SET display_name = ?, updated_at = ? WHERE id = ?").bind(updatedDisplayName, nowIso, member.id).run();
    }
    let finalVisibility = await readVisibility();
    if (nextVisibility !== void 0) {
      const updatedPrefs = await updateMemberPreferences(
        db,
        member.id,
        member.email,
        { profile_visibility: nextVisibility },
        now
      );
      finalVisibility = updatedPrefs.profile_visibility;
    }
    if (resendVerification && member.email_verified_at === null) {
      const created = await createAuthToken2(db, member.id, "verify_email", tokenTtl, now);
      await dispatchEmail(
        options,
        env,
        request,
        {
          purpose: "verify_email",
          email: member.email,
          memberId: member.id,
          displayName: updatedDisplayName,
          token: created.token,
          expiresAt: created.expiresAt
        },
        ctx
      );
      verificationSent = true;
    }
    return jsonResponse2(
      {
        ok: true,
        ...verificationSent ? { verification_sent: true } : {},
        settings: formatSettings(
          member.email,
          updatedDisplayName,
          finalVisibility,
          hasPassword,
          member.email_verified_at,
          member.resend_sync_status,
          member.created_at,
          member.last_login_at
        )
      },
      200
    );
  }
  async function handleAccountProfile(request, env) {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const member = await readSessionMember2(db, request, { now: getNow(), cookieName: sessionCookieName });
    if (!member) return jsonResponse2({ error: "unauthorized" }, 401);
    if (request.method === "GET") {
      return jsonResponse2({ profile: toSafeMember2(member) }, 200);
    }
    if (request.method !== "PATCH") return methodNotAllowed("GET, PATCH");
    const blocked = await guardMutation(request, env, "/api/account/profile");
    if (blocked) return blocked;
    const body = await readJsonBodyCapped2(request, maxJsonBytes);
    if (!body.ok || !isPlainObject2(body.data)) {
      return jsonResponse2({ error: "invalid" }, 400);
    }
    const fields = {
      display_name: optionalNullableString(body.data, "display_name", 120),
      company: optionalNullableString(body.data, "company", 120),
      role: optionalNullableString(body.data, "role", 80),
      region: optionalNullableString(body.data, "region", 80),
      bio: optionalNullableString(body.data, "bio", 500),
      website_url: optionalNullableString(body.data, "website_url", 300),
      linkedin_url: optionalNullableString(body.data, "linkedin_url", 300)
    };
    if (Object.values(fields).some((f) => !f.ok)) {
      return jsonResponse2({ error: "invalid" }, 400);
    }
    const result = await updateMemberProfile(
      db,
      member,
      {
        display_name: fields.display_name.ok ? fields.display_name.value : void 0,
        company: fields.company.ok ? fields.company.value : void 0,
        role: fields.role.ok ? fields.role.value : void 0,
        region: fields.region.ok ? fields.region.value : void 0,
        bio: fields.bio.ok ? fields.bio.value : void 0,
        website_url: fields.website_url.ok ? fields.website_url.value : void 0,
        linkedin_url: fields.linkedin_url.ok ? fields.linkedin_url.value : void 0
      },
      getNow()
    );
    if (!result.ok) return jsonResponse2({ error: "invalid" }, 400);
    return jsonResponse2({ ok: true, profile: result.profile }, 200);
  }
  async function handleAccountPreferences(request, env) {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const member = await readSessionMember2(db, request, { now: getNow(), cookieName: sessionCookieName });
    if (!member) return jsonResponse2({ error: "unauthorized" }, 401);
    if (request.method === "GET") {
      const preferences2 = await getMemberPreferences(db, member.id, member.email, getNow());
      return jsonResponse2({ preferences: preferences2 }, 200);
    }
    if (request.method !== "PATCH") return methodNotAllowed("GET, PATCH");
    const blocked = await guardMutation(request, env, "/api/account/preferences");
    if (blocked) return blocked;
    const body = await readJsonBodyCapped2(request, maxJsonBytes);
    if (!body.ok || !isPlainObject2(body.data)) {
      return jsonResponse2({ error: "invalid" }, 400);
    }
    const newsletterRaw = body.data["newsletter_opt_in"];
    const productRaw = body.data["product_updates_opt_in"];
    const eventsRaw = body.data["events_opt_in"];
    const visibilityRaw = body.data["profile_visibility"];
    if (newsletterRaw !== void 0 && typeof newsletterRaw !== "boolean" || productRaw !== void 0 && typeof productRaw !== "boolean" || eventsRaw !== void 0 && typeof eventsRaw !== "boolean" || visibilityRaw !== void 0 && visibilityRaw !== "private" && visibilityRaw !== "community") {
      return jsonResponse2({ error: "invalid" }, 400);
    }
    const preferences = await updateMemberPreferences(
      db,
      member.id,
      member.email,
      {
        newsletter_opt_in: newsletterRaw,
        product_updates_opt_in: productRaw,
        events_opt_in: eventsRaw,
        profile_visibility: visibilityRaw
      },
      getNow()
    );
    return jsonResponse2({ ok: true, preferences }, 200);
  }
  async function handleAccountQuests(request, env) {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const member = await readSessionMember2(db, request, { now: getNow(), cookieName: sessionCookieName });
    if (!member) return jsonResponse2({ error: "unauthorized" }, 401);
    if (request.method !== "GET") return methodNotAllowed("GET");
    const quests = await listMemberQuests(db, member.id);
    return jsonResponse2({ quests }, 200);
  }
  async function handleAccountSessions(request, env) {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const member = await readSessionMember2(db, request, { now: getNow(), cookieName: sessionCookieName });
    if (!member) return jsonResponse2({ error: "unauthorized" }, 401);
    if (request.method === "GET") {
      const sessions = await listMemberSessions(db, member.id, member.token_hash, getNow());
      return jsonResponse2({ sessions }, 200);
    }
    if (request.method !== "POST") return methodNotAllowed("GET, POST");
    const blocked = await guardMutation(request, env, "/api/account/sessions");
    if (blocked) return blocked;
    const body = await readJsonBodyCapped2(request, maxJsonBytes);
    if (!body.ok || !isPlainObject2(body.data)) {
      return jsonResponse2({ error: "invalid" }, 400);
    }
    const action = body.data["action"];
    if (action === "revoke_others") {
      const revokedCount = await revokeOtherMemberSessions(db, member.id, member.token_hash);
      return jsonResponse2({ ok: true, revoked_count: revokedCount }, 200);
    }
    if (action === "revoke") {
      const sessionId = body.data["session_id"];
      if (typeof sessionId !== "string" || !SESSION_UI_ID_PATTERN.test(sessionId)) {
        return jsonResponse2({ error: "invalid" }, 400);
      }
      const res = await revokeMemberSessionByDerivedId(
        db,
        member.id,
        sessionId,
        member.token_hash,
        getNow()
      );
      if (!res.found) return jsonResponse2({ error: "not_found" }, 404);
      if (res.signedOut) {
        return jsonWithCookies2(
          { ok: true, revoked: true, signed_out: true },
          200,
          buildClearSessionCookieHeaders2(cookieOptsFor(request))
        );
      }
      return jsonResponse2({ ok: true, revoked: true, signed_out: false }, 200);
    }
    return jsonResponse2({ error: "invalid" }, 400);
  }
  async function handleAccountExport(request, env) {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const member = await readSessionMember2(db, request, { now: getNow(), cookieName: sessionCookieName });
    if (!member) return jsonResponse2({ error: "unauthorized" }, 401);
    if (request.method !== "GET") return methodNotAllowed("GET");
    const payload = await exportMemberData2(db, member, getNow());
    return jsonResponse2(payload, 200, {
      "Content-Disposition": 'attachment; filename="account-export.json"'
    });
  }
  async function handleAccountDelete(request, env) {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const blocked = await guardMutation(request, env, "/api/account/delete");
    if (blocked) return blocked;
    const member = await readSessionMember2(db, request, { now: getNow(), cookieName: sessionCookieName });
    if (!member) return jsonResponse2({ error: "unauthorized" }, 401);
    const body = await readJsonBodyCapped2(request, maxJsonBytes, { allowEmpty: true });
    if (!body.ok || !isPlainObject2(body.data)) {
      return jsonResponse2({ error: "invalid" }, 400);
    }
    if (body.data["suppress_email"] !== void 0 && typeof body.data["suppress_email"] !== "boolean") {
      return jsonResponse2({ error: "invalid" }, 400);
    }
    const suppressRequested = body.data["suppress_email"];
    await deleteMemberPreservingSuppression2(db, member.id, {
      suppressRequested,
      reason: "account_deleted",
      now: getNow()
    });
    return jsonWithCookies2(
      { ok: true, deleted: true },
      200,
      buildClearSessionCookieHeaders2(cookieOptsFor(request))
    );
  }
  async function handlePasskeyList(request, env) {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const member = await readSessionMember2(db, request, { now: getNow(), cookieName: sessionCookieName });
    if (!member) return jsonResponse2({ error: "unauthorized" }, 401);
    const { rpId } = resolveRpConfig(request, options);
    const rows = await listMemberPasskeys(db, member.id);
    return jsonResponse2(
      {
        passkeys: rows.map(toSafePasskey),
        rp_id: rpId,
        user_id: encodeUserIdBase64Url(member.id)
      },
      200
    );
  }
  async function handlePasskeyRegisterOptions(request, env) {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const blocked = await guardMutation(request, env, `${prefix}/passkey/register/options`);
    if (blocked) return blocked;
    const member = await readSessionMember2(db, request, { now: getNow(), cookieName: sessionCookieName });
    if (!member) return jsonResponse2({ error: "unauthorized" }, 401);
    const { rpId, expectedOrigin } = resolveRpConfig(request, options);
    const existing = await listMemberPasskeys(db, member.id);
    const creation = createRegistrationOptions({
      rpId,
      rpName: options.siteName || rpId,
      userId: member.id,
      userName: member.email,
      userDisplayName: member.display_name || member.email,
      requirePostQuantum: options.requirePostQuantumPasskeys,
      residentKey: "required",
      userVerification: "preferred",
      excludeCredentialIds: existing.map((k) => k.credential_id)
    });
    await createWebAuthnChallenge(db, {
      challenge: creation.challenge,
      memberId: member.id,
      ceremony: "registration",
      rpId,
      expectedOrigin,
      requirePostQuantum: options.requirePostQuantumPasskeys,
      now: getNow()
    });
    return jsonResponse2({ options: creation }, 200);
  }
  async function handlePasskeyRegisterVerify(request, env) {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const blocked = await guardMutation(request, env, `${prefix}/passkey/register/verify`);
    if (blocked) return blocked;
    const member = await readSessionMember2(db, request, { now: getNow(), cookieName: sessionCookieName });
    if (!member) return jsonResponse2({ error: "unauthorized" }, 401);
    const body = await readJsonBodyCapped2(request, maxJsonBytes);
    if (!body.ok || !isPlainObject2(body.data)) return jsonResponse2({ error: "invalid" }, 400);
    const challenge = body.data["challenge"];
    const response = body.data["response"];
    const nicknameRaw = optionalString(body.data, "nickname", 64);
    const nickname = nicknameRaw ? singleLine2(nicknameRaw).slice(0, 64) || null : null;
    if (!isNonEmptyString(challenge) || !isRegistrationPayload(response)) {
      return jsonResponse2({ error: "invalid" }, 400);
    }
    const { rpId, expectedOrigin } = resolveRpConfig(request, options);
    const now = getNow();
    const challengeRow = await consumeWebAuthnChallenge(db, challenge, "registration", now, member.id, {
      rpId,
      expectedOrigin
    });
    if (!challengeRow || challengeRow.rp_id !== rpId || challengeRow.expected_origin !== expectedOrigin) {
      return jsonResponse2({ error: "invalid_challenge" }, 400);
    }
    const verified = await verifyRegistrationResponse({
      response,
      expectedChallenge: challenge,
      expectedOrigin: challengeRow.expected_origin,
      expectedRpId: challengeRow.rp_id,
      requireUserVerification: false,
      requirePostQuantum: Boolean(options.requirePostQuantumPasskeys) || challengeRow.require_post_quantum === 1
    });
    if (!verified.ok) return jsonResponse2({ error: verified.code }, 400);
    try {
      await savePasskey(db, {
        credentialId: verified.credentialId,
        memberId: member.id,
        coseAlg: verified.coseAlg,
        publicKeyCose: verified.publicKeyCose,
        signCount: verified.signCount,
        aaguid: verified.aaguid,
        transports: verified.transports,
        backupEligible: verified.backupEligible,
        backupState: verified.backupState,
        nickname,
        now
      });
    } catch {
      return jsonResponse2({ error: "conflict" }, 409);
    }
    return jsonResponse2(
      {
        ok: true,
        credential_id: verified.credentialId,
        cose_alg: verified.coseAlg,
        post_quantum: verified.isPostQuantum
      },
      201
    );
  }
  async function handlePasskeyAuthenticateOptions(request, env) {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const blocked = await guardMutation(request, env, `${prefix}/passkey/authenticate/options`);
    if (blocked) return blocked;
    const { rpId, expectedOrigin } = resolveRpConfig(request, options);
    const reqOptions = createAuthenticationOptions({ rpId, userVerification: "preferred" });
    await createWebAuthnChallenge(db, {
      challenge: reqOptions.challenge,
      memberId: null,
      ceremony: "authentication",
      rpId,
      expectedOrigin,
      requirePostQuantum: options.requirePostQuantumPasskeys,
      now: getNow()
    });
    return jsonResponse2({ options: reqOptions }, 200);
  }
  async function handlePasskeyAuthenticateVerify(request, env) {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const blocked = await guardMutation(request, env, `${prefix}/passkey/authenticate/verify`);
    if (blocked) return blocked;
    const body = await readJsonBodyCapped2(request, maxJsonBytes);
    if (!body.ok || !isPlainObject2(body.data)) return jsonResponse2({ error: "invalid" }, 400);
    const challenge = body.data["challenge"];
    const response = body.data["response"];
    if (!isNonEmptyString(challenge) || !isAuthenticationPayload(response)) {
      return jsonResponse2({ error: "invalid" }, 400);
    }
    const { rpId, expectedOrigin } = resolveRpConfig(request, options);
    const now = getNow();
    const challengeRow = await consumeWebAuthnChallenge(db, challenge, "authentication", now, void 0, {
      rpId,
      expectedOrigin
    });
    if (!challengeRow || challengeRow.rp_id !== rpId || challengeRow.expected_origin !== expectedOrigin) {
      return jsonResponse2({ error: "invalid_challenge" }, 400);
    }
    const passkey = await getPasskeyById(db, response.id);
    if (!passkey) return jsonResponse2({ error: "invalid_credentials" }, 401);
    const requirePq = Boolean(options.requirePostQuantumPasskeys) || challengeRow.require_post_quantum === 1;
    if (requirePq && !isPostQuantumCoseAlg(passkey.cose_alg)) {
      return jsonResponse2({ error: "POST_QUANTUM_REQUIRED" }, 401);
    }
    const verified = await verifyAuthenticationResponse({
      response,
      expectedChallenge: challenge,
      expectedOrigin: challengeRow.expected_origin,
      expectedRpId: challengeRow.rp_id,
      storedPublicKeyCose: passkey.public_key_cose,
      storedSignCount: passkey.sign_count,
      requireUserVerification: false
    });
    if (!verified.ok) return jsonResponse2({ error: verified.code }, 401);
    const updated = await updatePasskeySignCountAtomic(
      db,
      passkey.credential_id,
      verified.signCount,
      verified.backupState,
      now
    );
    if (!updated) return jsonResponse2({ error: "SIGN_COUNT_REPLAY" }, 401);
    const memberRow = await db.prepare("SELECT * FROM community_members WHERE id = ?").bind(passkey.member_id).first();
    if (!memberRow) return jsonResponse2({ error: "invalid_credentials" }, 401);
    const nowIso = now.toISOString();
    const session = await createMemberSession2(db, memberRow.id, now, sessionTtl);
    await db.prepare("UPDATE community_members SET last_login_at = ?, updated_at = ? WHERE id = ?").bind(nowIso, nowIso, memberRow.id).run();
    let stepUpFields;
    const pqSigning = await tryLoadSigningKeyring(env);
    if (pqSigning) {
      const issued = await issueStepUpToken(
        { memberId: memberRow.id, sessionTokenHash: session.tokenHash, method: "passkey" },
        pqSigning.signingKey,
        { ttlSeconds: TOTP_STEP_UP_TTL_SECONDS, now }
      );
      stepUpFields = { step_up_token: issued.token, step_up_expires_at: issued.expiresAt };
    }
    return jsonWithCookies2(
      {
        ok: true,
        member: toSafeMember2({ ...memberRow, last_login_at: nowIso, updated_at: nowIso }),
        cose_alg: passkey.cose_alg,
        post_quantum: isPostQuantumCoseAlg(passkey.cose_alg),
        ...stepUpFields ?? {}
      },
      200,
      buildSessionCookieHeaders2(session.token, cookieOptsFor(request))
    );
  }
  async function handlePasskeyRename(request, env) {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const blocked = await guardMutation(request, env, `${prefix}/passkey/rename`);
    if (blocked) return blocked;
    const member = await readSessionMember2(db, request, { now: getNow(), cookieName: sessionCookieName });
    if (!member) return jsonResponse2({ error: "unauthorized" }, 401);
    const body = await readJsonBodyCapped2(request, maxJsonBytes);
    if (!body.ok || !isPlainObject2(body.data)) return jsonResponse2({ error: "invalid" }, 400);
    const credentialId = body.data["credential_id"];
    if (!isValidCredentialId(credentialId)) return jsonResponse2({ error: "invalid" }, 400);
    const nickRes = optionalNullableString(body.data, "nickname", 64);
    if (!nickRes.ok || nickRes.value === void 0) return jsonResponse2({ error: "invalid" }, 400);
    const nickname = nickRes.value === null ? null : singleLine2(nickRes.value).slice(0, 64) || null;
    const nowIso = getNow().toISOString();
    const res = await db.prepare("UPDATE member_passkeys SET nickname = ?, updated_at = ? WHERE credential_id = ? AND member_id = ?").bind(nickname, nowIso, credentialId, member.id).run();
    if ((res.meta.changes ?? 0) === 0) return jsonResponse2({ error: "not_found" }, 404);
    return jsonResponse2({ ok: true, credential_id: credentialId, nickname }, 200);
  }
  async function handlePasskeyDelete(request, env, pathCredentialId) {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const blocked = await guardMutation(request, env, `${prefix}/passkey/delete`);
    if (blocked) return blocked;
    const member = await readSessionMember2(db, request, { now: getNow(), cookieName: sessionCookieName });
    if (!member) return jsonResponse2({ error: "unauthorized" }, 401);
    let credentialId = pathCredentialId;
    if (credentialId === void 0) {
      const body = await readJsonBodyCapped2(request, maxJsonBytes);
      if (!body.ok || !isPlainObject2(body.data)) return jsonResponse2({ error: "invalid" }, 400);
      credentialId = body.data["credential_id"];
    }
    if (!isValidCredentialId(credentialId)) return jsonResponse2({ error: "invalid" }, 400);
    const deleted = await deletePasskeyWithLockoutGuard(db, member.id, credentialId, {
      allowEmailMagicLinkFallback: true,
      allowOAuthAsFallback: true,
      allowTotpAsFallback: true,
      requirePostQuantum: options.requirePostQuantumPasskeys
    });
    if (!deleted.ok) {
      return jsonResponse2({ error: deleted.code }, deleted.code === "not_found" ? 404 : 409);
    }
    return jsonResponse2({ ok: true, deleted: deleted.deleted }, 200);
  }
  async function handleTotpStatus(request, env) {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const member = await readSessionMember2(db, request, { now: getNow(), cookieName: sessionCookieName });
    if (!member) return jsonResponse2({ error: "unauthorized" }, 401);
    const [factor, remaining, totalRow, kemKeys, sigKeys] = await Promise.all([
      db.prepare("SELECT algorithm, digits, period, verified_at FROM member_totp_factors WHERE member_id = ?").bind(member.id).first(),
      countRemainingRecoveryCodes(db, member.id),
      db.prepare("SELECT COUNT(*) AS cnt FROM member_recovery_codes WHERE member_id = ?").bind(member.id).first(),
      tryLoadKemKeyring(env),
      tryLoadSigningKeyring(env)
    ]);
    return jsonResponse2(
      {
        configured: kemKeys !== null,
        enabled: factor !== null && factor.verified_at !== null,
        pending: factor !== null && factor.verified_at === null,
        verified_at: factor?.verified_at ?? null,
        algorithm: factor?.algorithm ?? null,
        digits: factor?.digits ?? null,
        period: factor?.period ?? null,
        recovery_codes_remaining: remaining,
        recovery_codes_total: Number(totalRow?.cnt ?? 0),
        pq_token_signing: sigKeys !== null
      },
      200
    );
  }
  async function handleTotpEnroll(request, env) {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const blocked = await guardMutation(request, env, `${prefix}/totp/enroll`);
    if (blocked) return blocked;
    const member = await readSessionMember2(db, request, { now: getNow(), cookieName: sessionCookieName });
    if (!member) return jsonResponse2({ error: "unauthorized" }, 401);
    if (await isRateLimited2(env.AUTH_RATE_LIMIT, `member:${member.id}:${prefix}/verify`, {
      failClosed: rateLimitFailClosed
    })) {
      return jsonResponse2({ error: "rate-limit" }, 429, { "Retry-After": "60" });
    }
    const kem = await tryLoadKemKeyring(env);
    if (!kem) return jsonResponse2({ error: "unavailable" }, 503);
    const existing = await db.prepare("SELECT verified_at FROM member_totp_factors WHERE member_id = ?").bind(member.id).first();
    if (existing?.verified_at !== null && existing?.verified_at !== void 0) {
      return jsonResponse2({ error: "already_enrolled" }, 409);
    }
    const { rpId } = resolveRpConfig(request, options);
    const enrolled = await enrollEncryptedTotp({
      memberId: member.id,
      accountName: member.email,
      issuer: options.siteName || rpId,
      recipient: kem.recipient,
      algorithm: "SHA-1",
      digits: 6,
      period: 30
    });
    const nowIso = getNow().toISOString();
    const res = await db.prepare(
      `INSERT INTO member_totp_factors
           (member_id, encrypted_secret, algorithm, digits, period, verified_at, last_used_step, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, NULL, NULL, ?, ?)
         ON CONFLICT(member_id) DO UPDATE SET
           encrypted_secret = excluded.encrypted_secret,
           algorithm = excluded.algorithm,
           digits = excluded.digits,
           period = excluded.period,
           verified_at = NULL,
           last_used_step = NULL,
           updated_at = excluded.updated_at
         WHERE member_totp_factors.verified_at IS NULL`
    ).bind(member.id, enrolled.encryptedSecret, enrolled.algorithm, enrolled.digits, enrolled.period, nowIso, nowIso).run();
    if ((res.meta.changes ?? 0) === 0) {
      return jsonResponse2({ error: "already_enrolled" }, 409);
    }
    return jsonResponse2(
      {
        ok: true,
        secret: enrolled.secretBase32,
        otpauth_uri: enrolled.otpauthUri,
        algorithm: enrolled.algorithm,
        digits: enrolled.digits,
        period: enrolled.period
      },
      201
    );
  }
  async function handleTotpConfirm(request, env) {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const blocked = await guardMutation(request, env, `${prefix}/totp/confirm`);
    if (blocked) return blocked;
    const member = await readSessionMember2(db, request, { now: getNow(), cookieName: sessionCookieName });
    if (!member) return jsonResponse2({ error: "unauthorized" }, 401);
    if (await isRateLimited2(env.AUTH_RATE_LIMIT, `member:${member.id}:${prefix}/verify`, {
      failClosed: rateLimitFailClosed
    })) {
      return jsonResponse2({ error: "rate-limit" }, 429, { "Retry-After": "60" });
    }
    const kem = await tryLoadKemKeyring(env);
    if (!kem || !env.PASSWORD_PEPPER) return jsonResponse2({ error: "unavailable" }, 503);
    const body = await readJsonBodyCapped2(request, maxJsonBytes);
    if (!body.ok || !isPlainObject2(body.data)) return jsonResponse2({ error: "invalid" }, 400);
    const rawCode = body.data["code"];
    if (typeof rawCode !== "string") return jsonResponse2({ error: "invalid" }, 400);
    const code = rawCode.trim();
    if (code.length === 0 || code.length > 32) return jsonResponse2({ error: "invalid" }, 400);
    const now = getNow();
    const result = await confirmPendingMemberTotpWithRecoveryCodes(db, {
      memberId: member.id,
      code,
      pepper: env.PASSWORD_PEPPER,
      keyring: kem.keyring,
      recoveryCodeCount: 10,
      timestampSeconds: Math.floor(now.getTime() / 1e3),
      now
    });
    if (!result.confirmed) {
      const status = result.code === "not_enrolled" ? 404 : result.code === "already_verified" ? 409 : 400;
      return jsonResponse2({ error: result.code }, status);
    }
    return jsonResponse2(
      {
        ok: true,
        verified: true,
        recovery_codes: result.recoveryCodes,
        remaining_recovery_codes: result.recoveryCodes.length
      },
      200
    );
  }
  async function verifyFactorForMember(db, env, memberId, payload, now) {
    const hasCode = Object.prototype.hasOwnProperty.call(payload, "code") && payload["code"] !== void 0;
    const hasRecovery = Object.prototype.hasOwnProperty.call(payload, "recovery_code") && payload["recovery_code"] !== void 0;
    if (hasCode === hasRecovery) {
      return { ok: false, status: 400, code: "invalid" };
    }
    if (hasCode) {
      const rawCode = payload["code"];
      if (typeof rawCode !== "string") return { ok: false, status: 400, code: "invalid" };
      const code = rawCode.trim();
      if (code.length === 0 || code.length > 32) return { ok: false, status: 400, code: "invalid" };
      const kem = await tryLoadKemKeyring(env);
      if (!kem) return { ok: false, status: 503, code: "unavailable" };
      const verified = await verifyMemberTotp(db, {
        memberId,
        code,
        keyring: kem.keyring,
        timestampSeconds: Math.floor(now.getTime() / 1e3),
        now
      });
      if (!verified.valid) return { ok: false, status: 401, code: "invalid_code" };
      return { ok: true, method: "totp" };
    }
    const rawRecovery = payload["recovery_code"];
    if (typeof rawRecovery !== "string") return { ok: false, status: 400, code: "invalid" };
    const recoveryCode = rawRecovery.trim();
    if (recoveryCode.length === 0 || recoveryCode.length > 64) return { ok: false, status: 400, code: "invalid" };
    if (!env.PASSWORD_PEPPER) return { ok: false, status: 503, code: "unavailable" };
    const redeemed = await redeemMemberRecoveryCode(db, memberId, recoveryCode, env.PASSWORD_PEPPER, now);
    if (!redeemed) return { ok: false, status: 401, code: "invalid_code" };
    const remaining = await countRemainingRecoveryCodes(db, memberId);
    return { ok: true, method: "recovery_code", remaining };
  }
  async function handleTotpVerify(request, env) {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const blocked = await guardMutation(request, env, `${prefix}/totp/verify`);
    if (blocked) return blocked;
    const now = getNow();
    const hasMfaHeader = request.headers.has(MFA_PENDING_HEADER);
    const pending = hasMfaHeader ? await verifyMfaPendingCookie(request, env, now) : null;
    if (hasMfaHeader && !pending) {
      return jsonWithCookies2({ error: "unauthorized" }, 401, [
        buildClearMfaPendingCookie(resolveSecureCookies(request, options.secureCookies))
      ]);
    }
    const sessionMember = pending ? null : await readSessionMember2(db, request, { now, cookieName: sessionCookieName });
    if (!sessionMember && !pending) return jsonResponse2({ error: "unauthorized" }, 401);
    const body = await readJsonBodyCapped2(request, maxJsonBytes);
    if (!body.ok || !isPlainObject2(body.data)) return jsonResponse2({ error: "invalid" }, 400);
    if (sessionMember) {
      if (await isRateLimited2(env.AUTH_RATE_LIMIT, `member:${sessionMember.id}:${prefix}/verify`, {
        failClosed: rateLimitFailClosed
      })) {
        return jsonResponse2({ error: "rate-limit" }, 429, { "Retry-After": "60" });
      }
      const check2 = await verifyFactorForMember(db, env, sessionMember.id, body.data, now);
      if (!check2.ok) return jsonResponse2({ error: check2.code }, check2.status);
      let stepUpFields;
      const pqSigning = await tryLoadSigningKeyring(env);
      if (pqSigning) {
        const issued = await issueStepUpToken(
          { memberId: sessionMember.id, sessionTokenHash: sessionMember.token_hash, method: check2.method },
          pqSigning.signingKey,
          { ttlSeconds: TOTP_STEP_UP_TTL_SECONDS, now }
        );
        stepUpFields = { step_up_token: issued.token, step_up_expires_at: issued.expiresAt };
      }
      return jsonResponse2(
        {
          ok: true,
          method: check2.method,
          ...check2.method === "recovery_code" ? { remaining_recovery_codes: check2.remaining } : {},
          ...stepUpFields ?? {}
        },
        200
      );
    }
    const pendingMember = await db.prepare("SELECT * FROM community_members WHERE id = ?").bind(pending.memberId).first();
    if (!pendingMember || !pendingMember.password_hash || pendingMember.email_verified_at === null) {
      return jsonWithCookies2({ error: "unauthorized" }, 401, [
        buildClearMfaPendingCookie(resolveSecureCookies(request, options.secureCookies))
      ]);
    }
    const enc = new TextEncoder();
    const currentPwFp = (await sha256Hex2(pendingMember.password_hash)).slice(0, 24);
    if (!constantTimeEqual(enc.encode(currentPwFp), enc.encode(pending.pwFp))) {
      return jsonWithCookies2({ error: "unauthorized" }, 401, [
        buildClearMfaPendingCookie(resolveSecureCookies(request, options.secureCookies))
      ]);
    }
    if (await isRateLimited2(env.AUTH_RATE_LIMIT, `member:${pendingMember.id}:${prefix}/verify`, {
      failClosed: rateLimitFailClosed
    })) {
      return jsonResponse2({ error: "rate-limit" }, 429, { "Retry-After": "60" });
    }
    const check = await verifyFactorForMember(db, env, pendingMember.id, body.data, now);
    if (!check.ok) return jsonResponse2({ error: check.code }, check.status);
    const nowIso = now.toISOString();
    const session = await createMemberSession2(db, pendingMember.id, now, sessionTtl);
    await db.prepare("UPDATE community_members SET last_login_at = ?, updated_at = ? WHERE id = ?").bind(nowIso, nowIso, pendingMember.id).run();
    const clearPending = buildClearMfaPendingCookie(resolveSecureCookies(request, options.secureCookies));
    return jsonWithCookies2(
      {
        ok: true,
        method: check.method,
        member: toSafeMember2({ ...pendingMember, last_login_at: nowIso, updated_at: nowIso }),
        ...check.method === "recovery_code" ? { remaining_recovery_codes: check.remaining } : {}
      },
      200,
      [clearPending, ...buildSessionCookieHeaders2(session.token, cookieOptsFor(request))]
    );
  }
  async function handleTotpRotateRecoveryCodes(request, env) {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const blocked = await guardMutation(request, env, `${prefix}/totp/recovery-codes/rotate`);
    if (blocked) return blocked;
    const member = await readSessionMember2(db, request, { now: getNow(), cookieName: sessionCookieName });
    if (!member) return jsonResponse2({ error: "unauthorized" }, 401);
    if (!env.PASSWORD_PEPPER) return jsonResponse2({ error: "unavailable" }, 503);
    if (await isRateLimited2(env.AUTH_RATE_LIMIT, `member:${member.id}:${prefix}/verify`, {
      failClosed: rateLimitFailClosed
    })) {
      return jsonResponse2({ error: "rate-limit" }, 429, { "Retry-After": "60" });
    }
    const body = await readJsonBodyCapped2(request, maxJsonBytes);
    if (!body.ok || !isPlainObject2(body.data)) return jsonResponse2({ error: "invalid" }, 400);
    const now = getNow();
    const check = await verifyFactorForMember(db, env, member.id, body.data, now);
    if (!check.ok) return jsonResponse2({ error: check.code }, check.status);
    const recoveryCodes = await replaceVerifiedMemberRecoveryCodes(db, member.id, env.PASSWORD_PEPPER, {
      count: 10,
      now
    });
    if (!recoveryCodes) return jsonResponse2({ error: "totp_not_enabled" }, 404);
    return jsonResponse2(
      { ok: true, recovery_codes: recoveryCodes, remaining_recovery_codes: recoveryCodes.length },
      200
    );
  }
  async function handleTotpDisable(request, env) {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const blocked = await guardMutation(request, env, `${prefix}/totp/disable`);
    if (blocked) return blocked;
    const member = await readSessionMember2(db, request, { now: getNow(), cookieName: sessionCookieName });
    if (!member) return jsonResponse2({ error: "unauthorized" }, 401);
    const factor = await db.prepare("SELECT verified_at FROM member_totp_factors WHERE member_id = ?").bind(member.id).first();
    if (!factor) return jsonResponse2({ error: "not_found" }, 404);
    if (factor.verified_at === null) {
      const [delFactor] = await db.batch([
        db.prepare("DELETE FROM member_totp_factors WHERE member_id = ? AND verified_at IS NULL").bind(member.id),
        db.prepare(
          "DELETE FROM member_recovery_codes WHERE member_id = ? AND NOT EXISTS (SELECT 1 FROM member_totp_factors WHERE member_id = ?)"
        ).bind(member.id, member.id)
      ]);
      if ((delFactor?.meta.changes ?? 0) === 0) {
        return jsonResponse2({ error: "already_verified" }, 409);
      }
      return jsonResponse2({ ok: true, disabled: true }, 200);
    }
    const body = await readJsonBodyCapped2(request, maxJsonBytes);
    if (!body.ok || !isPlainObject2(body.data)) return jsonResponse2({ error: "invalid" }, 400);
    if (await isRateLimited2(env.AUTH_RATE_LIMIT, `member:${member.id}:${prefix}/verify`, {
      failClosed: rateLimitFailClosed
    })) {
      return jsonResponse2({ error: "rate-limit" }, 429, { "Retry-After": "60" });
    }
    const check = await verifyFactorForMember(db, env, member.id, body.data, getNow());
    if (!check.ok) return jsonResponse2({ error: check.code }, check.status);
    const disabled = await disableMemberTotpWithLockoutGuard(db, member.id, {
      allowEmailMagicLinkFallback: true,
      allowPasskeyAsFallback: true,
      allowOAuthAsFallback: true
    });
    if (!disabled.ok) {
      return jsonResponse2({ error: disabled.code }, disabled.code === "not_found" ? 404 : 409);
    }
    return jsonResponse2({ ok: true, disabled: true }, 200);
  }
  async function dispatchAuthRoute(request, env, ctx) {
    const pathname = new URL(request.url).pathname;
    if (!isAuthPath(pathname)) return null;
    if (pathname === "/api/auth/join" || pathname === "/api/community/join") {
      if (request.method !== "POST") return methodNotAllowed("POST");
      return await handleJoin(request, env, ctx, pathname);
    }
    if (pathname === "/api/auth/login") {
      if (request.method !== "POST") return methodNotAllowed("POST");
      return await handleLogin(request, env, ctx);
    }
    if (pathname === "/api/auth/verify") {
      if (request.method !== "POST") return methodNotAllowed("POST");
      return await handleVerify(request, env);
    }
    if (pathname === "/api/auth/logout") {
      if (request.method !== "POST") return methodNotAllowed("POST");
      return await handleLogout(request, env);
    }
    if (pathname === "/api/auth/me") {
      if (request.method !== "GET") return methodNotAllowed("GET");
      return await handleMe(request, env);
    }
    if (pathname === "/api/auth/reset") {
      if (request.method !== "POST") return methodNotAllowed("POST");
      return await handleReset(request, env, ctx);
    }
    if (pathname === "/api/auth/passkey/list") {
      if (request.method !== "GET") return methodNotAllowed("GET");
      return await handlePasskeyList(request, env);
    }
    if (pathname === "/api/auth/passkey/register/options") {
      if (request.method !== "POST") return methodNotAllowed("POST");
      return await handlePasskeyRegisterOptions(request, env);
    }
    if (pathname === "/api/auth/passkey/register/verify") {
      if (request.method !== "POST") return methodNotAllowed("POST");
      return await handlePasskeyRegisterVerify(request, env);
    }
    if (pathname === "/api/auth/passkey/authenticate/options") {
      if (request.method !== "POST") return methodNotAllowed("POST");
      return await handlePasskeyAuthenticateOptions(request, env);
    }
    if (pathname === "/api/auth/passkey/authenticate/verify") {
      if (request.method !== "POST") return methodNotAllowed("POST");
      return await handlePasskeyAuthenticateVerify(request, env);
    }
    if (pathname === "/api/auth/passkey/rename") {
      if (request.method !== "PATCH") return methodNotAllowed("PATCH");
      return await handlePasskeyRename(request, env);
    }
    if (pathname === "/api/auth/passkey/delete") {
      if (request.method !== "POST") return methodNotAllowed("POST");
      return await handlePasskeyDelete(request, env);
    }
    if (pathname.startsWith("/api/auth/passkey/") && pathname.slice("/api/auth/passkey/".length).indexOf("/") === -1) {
      if (request.method !== "DELETE") return methodNotAllowed("DELETE");
      let credId;
      try {
        credId = decodeURIComponent(pathname.slice("/api/auth/passkey/".length));
      } catch {
        return jsonResponse2({ error: "invalid" }, 400);
      }
      return await handlePasskeyDelete(request, env, credId);
    }
    if (pathname === "/api/auth/totp/status") {
      if (request.method !== "GET") return methodNotAllowed("GET");
      return await handleTotpStatus(request, env);
    }
    if (pathname === "/api/auth/totp/enroll") {
      if (request.method !== "POST") return methodNotAllowed("POST");
      return await handleTotpEnroll(request, env);
    }
    if (pathname === "/api/auth/totp/confirm") {
      if (request.method !== "POST") return methodNotAllowed("POST");
      return await handleTotpConfirm(request, env);
    }
    if (pathname === "/api/auth/totp/verify") {
      if (request.method !== "POST") return methodNotAllowed("POST");
      return await handleTotpVerify(request, env);
    }
    if (pathname === "/api/auth/totp/recovery-codes/rotate") {
      if (request.method !== "POST") return methodNotAllowed("POST");
      return await handleTotpRotateRecoveryCodes(request, env);
    }
    if (pathname === "/api/auth/totp/disable") {
      if (request.method !== "POST") return methodNotAllowed("POST");
      return await handleTotpDisable(request, env);
    }
    if (pathname === "/api/auth/totp") {
      if (request.method !== "DELETE") return methodNotAllowed("DELETE");
      return await handleTotpDisable(request, env);
    }
    if (pathname === "/api/account/settings") {
      return await handleAccountSettings(request, env, ctx);
    }
    if (pathname === "/api/account/profile") {
      return await handleAccountProfile(request, env);
    }
    if (pathname === "/api/account/preferences") {
      return await handleAccountPreferences(request, env);
    }
    if (pathname === "/api/account/quests") {
      return await handleAccountQuests(request, env);
    }
    if (pathname === "/api/account/sessions") {
      return await handleAccountSessions(request, env);
    }
    if (pathname === "/api/account/export") {
      return await handleAccountExport(request, env);
    }
    if (pathname === "/api/account/delete") {
      if (request.method !== "POST") return methodNotAllowed("POST");
      return await handleAccountDelete(request, env);
    }
    return jsonResponse2({ error: "not_found" }, 404);
  }
  async function handleRequest(request, env, ctx) {
    const res = await dispatchAuthRoute(request, env, ctx);
    return res ? withPqTlsObservation(request, res) : null;
  }
  return {
    handleJoin,
    handleLogin,
    handleVerify,
    handleLogout,
    handleMe,
    handleReset,
    handlePasskeyList,
    handlePasskeyRegisterOptions,
    handlePasskeyRegisterVerify,
    handlePasskeyAuthenticateOptions,
    handlePasskeyAuthenticateVerify,
    handlePasskeyRename,
    handlePasskeyDelete,
    handleTotpStatus,
    handleTotpEnroll,
    handleTotpConfirm,
    handleTotpVerify,
    handleTotpRotateRecoveryCodes,
    handleTotpDisable,
    handleAccountSettings,
    handleAccountProfile,
    handleAccountPreferences,
    handleAccountQuests,
    handleAccountSessions,
    handleAccountExport,
    handleAccountDelete,
    handleRequest
  };
}
function createStarterAuthWorker(harbor, site, createMcpWorkerFn, authOptions = {}) {
  const siteMeta = isPlainObject2(site) ? site : {};
  const defaultOrigin = typeof siteMeta["workersUrl"] === "string" && siteMeta["workersUrl"].startsWith("https://") ? siteMeta["workersUrl"] : void 0;
  const defaultSiteName = typeof siteMeta["siteName"] === "string" && siteMeta["siteName"].trim().length > 0 ? siteMeta["siteName"].trim() : void 0;
  const mcpWorker = createMcpWorkerFn(harbor, site);
  const auth = createAuthHandlers({
    siteOrigin: defaultOrigin,
    siteName: defaultSiteName,
    ...authOptions
  });
  return {
    async fetch(request, env = {}, ctx) {
      const authResponse = await auth.handleRequest(request, env, ctx);
      if (authResponse) return authResponse;
      return await mcpWorker.fetch(request, env, ctx);
    }
  };
}
export {
  AUTH_TOKEN_TTL_SECONDS2 as AUTH_TOKEN_TTL_SECONDS,
  DEFAULT_CONSENT_VERSION2 as DEFAULT_CONSENT_VERSION,
  DUMMY_PASSWORD_HASH2 as DUMMY_PASSWORD_HASH,
  HOST_ONLY_COOKIES2 as HOST_ONLY_COOKIES,
  MAX_AUTH_JSON_BYTES2 as MAX_AUTH_JSON_BYTES,
  MAX_JOIN_QUESTS2 as MAX_JOIN_QUESTS,
  MAX_PASSWORD_LENGTH2 as MAX_PASSWORD_LENGTH,
  MFA_PENDING_COOKIE,
  MFA_PENDING_HEADER,
  MFA_PENDING_TTL_SECONDS,
  MIN_PASSWORD_LENGTH2 as MIN_PASSWORD_LENGTH,
  PASSWORD_HASH_ALG2 as PASSWORD_HASH_ALG,
  PASSWORD_HASH_VERSION2 as PASSWORD_HASH_VERSION,
  PBKDF2_HASH_BITS2 as PBKDF2_HASH_BITS,
  PBKDF2_HASH_BYTES2 as PBKDF2_HASH_BYTES,
  PBKDF2_ITERATIONS2 as PBKDF2_ITERATIONS,
  PBKDF2_SALT_BYTES2 as PBKDF2_SALT_BYTES,
  SESSION_TTL_SECONDS2 as SESSION_TTL_SECONDS,
  authenticateWithPassword2 as authenticateWithPassword,
  base64UrlToBytes2 as base64UrlToBytes,
  buildClearMfaPendingCookie,
  buildClearSessionCookieHeaders2 as buildClearSessionCookieHeaders,
  buildMfaPendingCookieHeader,
  buildRateLimitKey2 as buildRateLimitKey,
  buildSessionCookieHeaders2 as buildSessionCookieHeaders,
  bytesToBase64Url2 as bytesToBase64Url,
  checkSameOriginCsrf2 as checkSameOriginCsrf,
  confirmPasswordReset2 as confirmPasswordReset,
  constantTimeEqual2 as constantTimeEqual,
  createAuthHandlers,
  createAuthToken2 as createAuthToken,
  createMemberSession2 as createMemberSession,
  createMemoryRateLimiter2 as createMemoryRateLimiter,
  createStarterAuthWorker,
  deleteMemberPreservingSuppression2 as deleteMemberPreservingSuppression,
  deriveSessionId,
  encodeUserIdBase64Url,
  exportMemberData2 as exportMemberData,
  generateOpaqueToken2 as generateOpaqueToken,
  getMemberPreferences,
  getMemberProfile,
  hasConfirmedTotp,
  hashEmailForSuppression2 as hashEmailForSuppression,
  hashPassword2 as hashPassword,
  isEmailSuppressed2 as isEmailSuppressed,
  isRateLimited2 as isRateLimited,
  isSafeHttpUrl2 as isSafeHttpUrl,
  isValidEmail2 as isValidEmail,
  isValidPassword2 as isValidPassword,
  issueMfaPendingCookie,
  joinMember2 as joinMember,
  jsonResponse2 as jsonResponse,
  jsonWithCookies2 as jsonWithCookies,
  listMemberOAuthIdentities,
  listMemberQuests,
  listMemberSessions,
  normalizeEmail2 as normalizeEmail,
  readBodyCapped2 as readBodyCapped,
  readCookie2 as readCookie,
  readJsonBodyCapped2 as readJsonBodyCapped,
  readSessionMember2 as readSessionMember,
  recordEmailSuppression2 as recordEmailSuppression,
  requestMagicLink2 as requestMagicLink,
  requestPasswordReset2 as requestPasswordReset,
  resolveRpConfig,
  revokeAllMemberSessions2 as revokeAllMemberSessions,
  revokeMemberSession2 as revokeMemberSession,
  revokeMemberSessionByDerivedId,
  revokeOtherMemberSessions,
  sendAuthEmailViaResend,
  sendAuthEmailViaResendDetailed,
  sha256Hex2 as sha256Hex,
  singleLine2 as singleLine,
  toSafeMember2 as toSafeMember,
  tryLoadKemKeyring,
  tryLoadSigningKeyring,
  updateMemberPreferences,
  updateMemberProfile,
  verifyAuthTokenAndCreateSession2 as verifyAuthTokenAndCreateSession,
  verifyMfaPendingCookie,
  verifyPassword2 as verifyPassword,
  verifyTurnstile,
  withPqTlsObservation
};
