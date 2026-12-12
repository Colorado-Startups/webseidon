const GLTF_MAGIC = 0x46546c67;
const JSON_CHUNK_TYPE = 0x4e4f534a;
const BIN_CHUNK_TYPE = 0x004e4942;

const TYPE_COMPONENTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const COMPONENT_ARRAY = {
  5120: Int8Array,
  5121: Uint8Array,
  5122: Int16Array,
  5123: Uint16Array,
  5125: Uint32Array,
  5126: Float32Array,
};

function requireNonNegInt(value, label) {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error(`Invalid ${label}`);
  return value;
}

function readAccessorArray(gltf, binBytes, accessorIndex) {
  const acc = gltf.accessors?.[accessorIndex];
  if (!acc) throw new Error(`Missing accessor ${accessorIndex}`);
  const bv = gltf.bufferViews?.[acc.bufferView];
  if (!bv) throw new Error(`Missing bufferView ${acc.bufferView}`);
  const Typed = COMPONENT_ARRAY[acc.componentType];
  if (!Typed) throw new Error(`Unsupported componentType ${acc.componentType}`);
  const comps = TYPE_COMPONENTS[acc.type];
  if (!comps) throw new Error(`Unsupported accessor type ${acc.type}`);
  const bvOffset = requireNonNegInt(bv.byteOffset ?? 0, 'bufferView byteOffset');
  const accOffset = requireNonNegInt(acc.byteOffset ?? 0, 'accessor byteOffset');
  const bvLen = requireNonNegInt(bv.byteLength, 'bufferView byteLength');
  const accCount = requireNonNegInt(acc.count, 'accessor count');
  const offset = bvOffset + accOffset;
  const count = accCount * comps;
  const byteLen = count * Typed.BYTES_PER_ELEMENT;
  const end = offset + byteLen;
  if (!Number.isSafeInteger(end) || end < offset || accOffset + byteLen > bvLen || end > binBytes.byteLength) {
    throw new Error(`Accessor ${accessorIndex} exceeds BIN chunk bounds`);
  }
  const slice = binBytes.slice(offset, end);
  return new Typed(slice.buffer);
}

function readImageSlice(gltf, binBytes, material) {
  const texIndex = material?.pbrMetallicRoughness?.baseColorTexture?.index;
  const imgIndex = gltf.textures?.[texIndex]?.source;
  const img = gltf.images?.[imgIndex];
  if (!img || img.bufferView === undefined) return { bytes: null, mime: null };
  const bv = gltf.bufferViews?.[img.bufferView];
  if (!bv) throw new Error(`Missing image bufferView ${img.bufferView}`);
  const start = requireNonNegInt(bv.byteOffset ?? 0, 'image byteOffset');
  const byteLength = requireNonNegInt(bv.byteLength, 'image byteLength');
  const end = start + byteLength;
  if (!Number.isSafeInteger(end) || end < start || end > binBytes.byteLength) {
    throw new Error('Image bufferView exceeds BIN chunk bounds');
  }
  return { bytes: binBytes.slice(start, end), mime: img.mimeType ?? 'image/png' };
}

function computeBounds(positions, accessor) {
  if (Array.isArray(accessor?.min) && Array.isArray(accessor?.max)) {
    return { min: accessor.min, max: accessor.max };
  }
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      if (positions[i + k] < min[k]) min[k] = positions[i + k];
      if (positions[i + k] > max[k]) max[k] = positions[i + k];
    }
  }
  return { min, max };
}

/** Parse geometry, bounds, normals, UVs, indices, and baseColor texture from a glTF 2.0 GLB buffer. */
export function parseGlbScene(buffer) {
  const view = new DataView(buffer);
  if (buffer.byteLength < 28) throw new Error('File too small for glTF binary');
  if (view.getUint32(0, true) !== GLTF_MAGIC) throw new Error('Not a valid .glb binary');
  const jsonLen = view.getUint32(12, true);
  if (view.getUint32(16, true) !== JSON_CHUNK_TYPE) throw new Error('Missing glTF JSON chunk');
  if (20 + jsonLen + 8 > buffer.byteLength) throw new Error('Corrupt glTF JSON chunk length');
  const gltf = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, jsonLen)));
  const binLen = view.getUint32(20 + jsonLen, true);
  const binType = view.getUint32(24 + jsonLen, true);
  if (binType !== BIN_CHUNK_TYPE) throw new Error('Missing glTF BIN chunk');
  if (28 + jsonLen + binLen > buffer.byteLength) throw new Error('Corrupt glTF BIN chunk length');

  const binBytes = new Uint8Array(buffer, 28 + jsonLen, binLen);
  const prim = gltf.meshes?.[0]?.primitives?.[0];
  if (!prim || prim.attributes?.POSITION === undefined) {
    throw new Error('Mesh primitive missing POSITION attribute');
  }

  const positions = readAccessorArray(gltf, binBytes, prim.attributes.POSITION);
  const normals = prim.attributes.NORMAL !== undefined ? readAccessorArray(gltf, binBytes, prim.attributes.NORMAL) : null;
  const uvs = prim.attributes.TEXCOORD_0 !== undefined ? readAccessorArray(gltf, binBytes, prim.attributes.TEXCOORD_0) : null;
  const indices = prim.indices !== undefined ? readAccessorArray(gltf, binBytes, prim.indices) : null;
  const bounds = computeBounds(positions, gltf.accessors[prim.attributes.POSITION]);
  const mat = gltf.materials?.[prim.material ?? 0];
  const img = readImageSlice(gltf, binBytes, mat);

  return {
    version: view.getUint32(4, true),
    bytes: buffer.byteLength,
    meshes: (gltf.meshes ?? []).length,
    tris: indices ? Math.floor(indices.length / 3) : Math.floor(positions.length / 9),
    positions,
    normals,
    uvs,
    indices,
    bounds,
    baseColorFactor: mat?.pbrMetallicRoughness?.baseColorFactor ?? [1, 1, 1, 1],
    baseColorBytes: img.bytes,
    baseColorMime: img.mime,
  };
}

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(shader) || 'WebGL shader compile failed');
  }
  return shader;
}

function makeProgram(gl) {
  const vs = `attribute vec3 aPos;
attribute vec3 aNorm;
attribute vec2 aUv;
uniform vec3 uCenter;
uniform float uScale;
uniform float uYaw;
uniform float uPitch;
uniform float uAspect;
varying vec3 vNorm;
varying vec2 vUv;
void main() {
  vec3 p = (aPos - uCenter) * uScale;
  float cy = cos(uYaw); float sy = sin(uYaw);
  float cp = cos(uPitch); float sp = sin(uPitch);
  vec3 r1 = vec3(p.x * cy - p.z * sy, p.y, p.x * sy + p.z * cy);
  vec3 r2 = vec3(r1.x, r1.y * cp - r1.z * sp, r1.y * sp + r1.z * cp);
  vec3 n1 = vec3(aNorm.x * cy - aNorm.z * sy, aNorm.y, aNorm.x * sy + aNorm.z * cy);
  vNorm = normalize(vec3(n1.x, n1.y * cp - n1.z * sp, n1.y * sp + n1.z * cp));
  vUv = aUv;
  float zCam = 2.5 - r2.z;
  gl_Position = vec4((r2.x / uAspect) * 2.1, r2.y * 2.1, -r2.z * 0.35, zCam);
}`;
  const fs = `precision mediump float;
uniform sampler2D uTex;
uniform float uHasTex;
uniform vec4 uBaseFactor;
uniform vec3 uRimTint;
varying vec3 vNorm;
varying vec2 vUv;
void main() {
  vec4 albedo = mix(uBaseFactor, texture2D(uTex, vUv) * uBaseFactor, uHasTex);
  vec3 n = normalize(vNorm);
  float key = max(dot(n, normalize(vec3(0.55, 0.75, 0.85))), 0.0);
  float rim = max(dot(n, normalize(vec3(-0.6, 0.3, 0.4))), 0.0) * 0.42;
  vec3 lit = albedo.rgb * (0.36 + key * 0.72) + uRimTint * rim;
  gl_FragColor = vec4(lit, albedo.a);
}`;
  const prog = gl.createProgram();
  gl.attachShader(prog, compileShader(gl, gl.VERTEX_SHADER, vs));
  gl.attachShader(prog, compileShader(gl, gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(prog) || 'WebGL program link failed');
  }
  return prog;
}

function bindBuffer(gl, loc, data, comps, target = gl.ARRAY_BUFFER) {
  const buf = gl.createBuffer();
  gl.bindBuffer(target, buf);
  gl.bufferData(target, data, gl.STATIC_DRAW);
  if (loc >= 0) {
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, comps, gl.FLOAT, false, 0, 0);
  }
  return buf;
}

async function decodeTexture(bytes, mime) {
  if (!bytes || typeof createImageBitmap !== 'function') return null;
  const blob = new Blob([bytes], { type: mime || 'image/jpeg' });
  return await createImageBitmap(blob, { imageOrientation: 'flipY' });
}

function defaultNormals(vertCount) {
  const arr = new Float32Array(vertCount * 3);
  for (let i = 2; i < arr.length; i += 3) arr[i] = 1;
  return arr;
}

/** Create an interactive WebGL renderer for a parsed GLB scene inside an existing canvas element. */
export async function createGlbRenderer(canvas, buffer) {
  const scene = parseGlbScene(buffer);
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true })
    || canvas.getContext('webgl', { alpha: true, antialias: true });
  if (!gl) throw new Error('WebGL context unavailable in this browser');
  const isWebGL2 = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
  if (scene.indices instanceof Uint32Array && !isWebGL2 && !gl.getExtension('OES_element_index_uint')) {
    throw new Error('Browser WebGL context lacks 32-bit index support');
  }

  const prog = makeProgram(gl);
  gl.useProgram(prog);

  const buffers = [];
  buffers.push(bindBuffer(gl, gl.getAttribLocation(prog, 'aPos'), scene.positions, 3));
  const normData = scene.normals ?? defaultNormals(scene.positions.length / 3);
  buffers.push(bindBuffer(gl, gl.getAttribLocation(prog, 'aNorm'), normData, 3));
  const uvData = scene.uvs ?? new Float32Array((scene.positions.length / 3) * 2);
  buffers.push(bindBuffer(gl, gl.getAttribLocation(prog, 'aUv'), uvData, 2));

  let indexType = null;
  if (scene.indices) {
    buffers.push(bindBuffer(gl, -1, scene.indices, 0, gl.ELEMENT_ARRAY_BUFFER));
    indexType = scene.indices instanceof Uint32Array
      ? gl.UNSIGNED_INT
      : (scene.indices instanceof Uint8Array ? gl.UNSIGNED_BYTE : gl.UNSIGNED_SHORT);
  }

  const tex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  let hasTex = 0;
  try {
    const bmp = await decodeTexture(scene.baseColorBytes, scene.baseColorMime);
    if (bmp) {
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bmp);
      bmp.close?.();
      hasTex = 1;
    } else {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
    }
  } catch (err) {
    console.warn('Webseidon GLB texture decode failed; using material base factor:', err);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
  }

  const { min, max } = scene.bounds;
  const center = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
  const span = Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2], 0.001);
  const scale = 1.65 / span;

  const TIER_RIMS = {
    tidepool: [0.14, 0.20, 0.28],
    cove: [0.10, 0.32, 0.56],
    breakwater: [0.06, 0.42, 0.78],
    drydock: [0.00, 0.48, 0.88],
    bastion: [0.76, 0.08, 0.22],
    citadel: [0.85, 0.58, 0.12],
  };

  const uLoc = (n) => gl.getUniformLocation(prog, n);
  gl.uniform3fv(uLoc('uCenter'), center);
  gl.uniform1f(uLoc('uScale'), scale);
  gl.uniform1i(uLoc('uTex'), 0);
  gl.uniform1f(uLoc('uHasTex'), hasTex);
  gl.uniform4fv(uLoc('uBaseFactor'), scene.baseColorFactor);
  gl.uniform3fv(uLoc('uRimTint'), TIER_RIMS.tidepool);

  function render(angle, pitch = -0.14, tierId = 'tidepool') {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(uLoc('uYaw'), angle);
    gl.uniform1f(uLoc('uPitch'), pitch);
    gl.uniform1f(uLoc('uAspect'), canvas.width / Math.max(canvas.height, 1));
    gl.uniform3fv(uLoc('uRimTint'), TIER_RIMS[tierId] || TIER_RIMS.tidepool);
    if (scene.indices) {
      gl.drawElements(gl.TRIANGLES, scene.indices.length, indexType, 0);
    } else {
      gl.drawArrays(gl.TRIANGLES, 0, scene.positions.length / 3);
    }
  }

  function dispose() {
    for (const b of buffers) gl.deleteBuffer(b);
    gl.deleteTexture(tex);
    gl.deleteProgram(prog);
  }

  return { scene, render, dispose };
}
