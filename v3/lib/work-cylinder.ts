/// <reference types="@webgpu/types" />

import * as THREE from "three";

const SEGMENTS = 32;
const DEG = Math.PI / 180;

type Backend = "webgpu" | "webgl2";

type CardSource = {
  width: number;
  height: number;
  radiusPx: number;
  imageSrc?: string;
  video?: HTMLVideoElement;
};

export type CylinderCard = {
  arc: number;
  width: number;
  height: number;
  radiusPx: number;
  video: HTMLVideoElement | null;
  ready: boolean;
  texAspect: number;
  gpu?: GpuCard;
  mesh?: THREE.Mesh;
  material?: THREE.ShaderMaterial;
  texture?: THREE.Texture | null;
};

export type CylinderView = {
  backend: Backend;
  canvas: HTMLCanvasElement;
  cards: CylinderCard[];
  radius: number;
  pitch: number;
  lean: number;
  cssWidth: number;
  cssHeight: number;
  gpu?: GpuState;
  three?: ThreeState;
};

type GpuCard = {
  vertexBuffer: GPUBuffer;
  indexBuffer: GPUBuffer;
  indexCount: number;
  uniformBuffer: GPUBuffer;
  bindGroup: GPUBindGroup | null;
  texture: GPUTexture | null;
  sampler: GPUSampler;
};

type GpuState = {
  device: GPUDevice;
  context: GPUCanvasContext;
  format: GPUTextureFormat;
  pipeline: GPURenderPipeline;
  sampler: GPUSampler;
  depth: GPUTexture | null;
  mipPipeline: GPURenderPipeline;
  mipSampler: GPUSampler;
};

type ThreeState = {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  group: THREE.Group;
  maxAnisotropy: number;
};

type SharedGpu = {
  device: GPUDevice;
  format: GPUTextureFormat;
  pipeline: GPURenderPipeline;
  sampler: GPUSampler;
  mipPipeline: GPURenderPipeline;
  mipSampler: GPUSampler;
};

let sharedGpuPromise: Promise<SharedGpu | null> | null = null;

const glVertex = /* glsl */ `
  uniform float uRadius;
  uniform float uArc;
  varying vec2 vUv;
  varying vec2 vLocal;
  void main() {
    vUv = uv;
    vLocal = position.xy;
    float theta = (uArc + position.x) / uRadius;
    vec3 curved = vec3(
      uRadius * sin(theta),
      position.y,
      uRadius * cos(theta) - uRadius
    );
    gl_Position = projectionMatrix * modelViewMatrix * vec4(curved, 1.0);
  }
`;

const glFragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec2 uSize;
  uniform float uRadiusPx;
  uniform float uTexAspect;
  uniform float uReady;
  varying vec2 vUv;
  varying vec2 vLocal;
  float roundedBox(vec2 point, vec2 halfSize, float radius) {
    vec2 q = abs(point) - halfSize + radius;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
  }
  void main() {
    if (uReady < 0.5) discard;
    float cardAspect = uSize.x / max(uSize.y, 1.0);
    vec2 uv = vUv;
    if (uTexAspect > cardAspect) {
      uv.x = (uv.x - 0.5) * (cardAspect / uTexAspect) + 0.5;
    } else {
      uv.y = (uv.y - 0.5) * (uTexAspect / cardAspect) + 0.5;
    }
    vec4 color = texture2D(uMap, uv);
    float dist = roundedBox(vLocal, uSize * 0.5, uRadiusPx);
    float alpha = 1.0 - smoothstep(-1.0, 1.0, dist);
    if (alpha <= 0.01) discard;
    float border = smoothstep(-2.2, -0.6, dist);
    color.rgb = mix(color.rgb, vec3(0.067), border * 0.35);
    gl_FragColor = vec4(color.rgb, color.a * alpha);
  }
`;

const wgsl = /* wgsl */ `
struct Uniforms {
  mvp: mat4x4f,
  radius: f32,
  arc: f32,
  corner: f32,
  texAspect: f32,
  size: vec2f,
  ready: f32,
  pad: f32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var samp: sampler;
@group(0) @binding(2) var map: texture_2d<f32>;

struct VSOut {
  @builtin(position) position: vec4f,
  @location(0) uv: vec2f,
  @location(1) local: vec2f,
};

@vertex fn vs(@location(0) position: vec2f, @location(1) uv: vec2f) -> VSOut {
  var out: VSOut;
  let theta = (u.arc + position.x) / u.radius;
  let curved = vec3f(u.radius * sin(theta), position.y, u.radius * cos(theta) - u.radius);
  out.position = u.mvp * vec4f(curved, 1.0);
  out.uv = uv;
  out.local = position;
  return out;
}

fn roundedBox(point: vec2f, halfSize: vec2f, radius: f32) -> f32 {
  let q = abs(point) - halfSize + vec2f(radius);
  return length(max(q, vec2f(0.0))) + min(max(q.x, q.y), 0.0) - radius;
}

@fragment fn fs(in: VSOut) -> @location(0) vec4f {
  if (u.ready < 0.5) { discard; }
  let cardAspect = u.size.x / max(u.size.y, 1.0);
  var uv = in.uv;
  if (u.texAspect > cardAspect) {
    uv.x = (uv.x - 0.5) * (cardAspect / u.texAspect) + 0.5;
  } else {
    uv.y = (uv.y - 0.5) * (u.texAspect / cardAspect) + 0.5;
  }
  var color = textureSample(map, samp, uv);
  let dist = roundedBox(in.local, u.size * 0.5, u.corner);
  let alpha = 1.0 - smoothstep(-1.0, 1.0, dist);
  if (alpha <= 0.01) { discard; }
  let border = smoothstep(-2.2, -0.6, dist);
  color = vec4f(mix(color.rgb, vec3f(0.067), border * 0.35), color.a * alpha);
  return color;
}
`;

const mipWgsl = /* wgsl */ `
@group(0) @binding(0) var samp: sampler;
@group(0) @binding(1) var src: texture_2d<f32>;
struct VSOut { @builtin(position) position: vec4f, @location(0) uv: vec2f };
@vertex fn vs(@builtin(vertex_index) index: u32) -> VSOut {
  var pos = array<vec2f, 3>(vec2f(-1.0, -1.0), vec2f(3.0, -1.0), vec2f(-1.0, 3.0));
  var out: VSOut;
  out.position = vec4f(pos[index], 0.0, 1.0);
  out.uv = vec2f(pos[index].x * 0.5 + 0.5, 1.0 - (pos[index].y * 0.5 + 0.5));
  return out;
}
@fragment fn fs(in: VSOut) -> @location(0) vec4f {
  return textureSample(src, samp, in.uv);
}
`;

function textureUrl(src: string) {
  return `/api/work-texture?src=${encodeURIComponent(src)}`;
}

function pixelRatio() {
  return Math.min(window.devicePixelRatio || 1, 3);
}

function identity(): Float32Array {
  return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
}

function multiply(a: Float32Array, b: Float32Array) {
  const out = new Float32Array(16);
  for (let col = 0; col < 4; col++) {
    for (let row = 0; row < 4; row++) {
      out[col * 4 + row] =
        a[row] * b[col * 4] +
        a[4 + row] * b[col * 4 + 1] +
        a[8 + row] * b[col * 4 + 2] +
        a[12 + row] * b[col * 4 + 3];
    }
  }
  return out;
}

function perspective(fovDeg: number, aspect: number, near: number, far: number) {
  const f = 1 / Math.tan((fovDeg * DEG) / 2);
  const out = new Float32Array(16);
  out[0] = f / aspect;
  out[5] = f;
  out[10] = far / (near - far);
  out[11] = -1;
  out[14] = (far * near) / (near - far);
  return out;
}

function translation(z: number) {
  const out = identity();
  out[14] = z;
  return out;
}

function rotationX(deg: number) {
  const c = Math.cos(deg * DEG);
  const s = Math.sin(deg * DEG);
  const out = identity();
  out[5] = c;
  out[6] = s;
  out[9] = -s;
  out[10] = c;
  return out;
}

function rotationY(deg: number) {
  const c = Math.cos(deg * DEG);
  const s = Math.sin(deg * DEG);
  const out = identity();
  out[0] = c;
  out[2] = -s;
  out[8] = s;
  out[10] = c;
  return out;
}

function cylinderMvp(view: CylinderView) {
  const aspect = view.cssWidth / Math.max(view.cssHeight, 1);
  const distance =
    view.cssHeight / 2 / Math.tan((32 * DEG) / 2);
  const proj = perspective(32, aspect, 1, 8000);
  const eye = translation(-distance);
  const model = multiply(rotationY(view.lean), rotationX(view.pitch));
  return multiply(proj, multiply(eye, model));
}

function buildMesh(width: number, height: number) {
  const cols = SEGMENTS + 1;
  const rows = 2;
  const vertices = new Float32Array(cols * rows * 4);
  let offset = 0;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const u = x / SEGMENTS;
      const v = y;
      vertices[offset++] = (u - 0.5) * width;
      vertices[offset++] = (0.5 - v) * height;
      vertices[offset++] = u;
      vertices[offset++] = v;
    }
  }
  const indices = new Uint16Array(SEGMENTS * 6);
  let i = 0;
  for (let x = 0; x < SEGMENTS; x++) {
    const a = x;
    const b = x + cols;
    const c = x + 1;
    const d = x + 1 + cols;
    indices[i++] = a;
    indices[i++] = b;
    indices[i++] = c;
    indices[i++] = c;
    indices[i++] = b;
    indices[i++] = d;
  }
  return { vertices, indices };
}

function mipCount(width: number, height: number) {
  return Math.floor(Math.log2(Math.max(width, height))) + 1;
}

async function createSharedGpu(): Promise<SharedGpu | null> {
  if (!navigator.gpu) return null;
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) return null;
  const device = await adapter.requestDevice();
  const format = navigator.gpu.getPreferredCanvasFormat();
  const shader = device.createShaderModule({ code: wgsl });
  const pipeline = device.createRenderPipeline({
    layout: "auto",
    vertex: {
      module: shader,
      entryPoint: "vs",
      buffers: [
        {
          arrayStride: 16,
          attributes: [
            { shaderLocation: 0, offset: 0, format: "float32x2" },
            { shaderLocation: 1, offset: 8, format: "float32x2" },
          ],
        },
      ],
    },
    fragment: {
      module: shader,
      entryPoint: "fs",
      targets: [
        {
          format,
          blend: {
            color: {
              srcFactor: "src-alpha",
              dstFactor: "one-minus-src-alpha",
            },
            alpha: {
              srcFactor: "one",
              dstFactor: "one-minus-src-alpha",
            },
          },
        },
      ],
    },
    primitive: { topology: "triangle-list", cullMode: "none" },
    depthStencil: {
      format: "depth24plus",
      depthWriteEnabled: true,
      depthCompare: "less",
    },
  });

  const mipModule = device.createShaderModule({ code: mipWgsl });
  const mipPipeline = device.createRenderPipeline({
    layout: "auto",
    vertex: { module: mipModule, entryPoint: "vs" },
    fragment: {
      module: mipModule,
      entryPoint: "fs",
      targets: [{ format: "rgba8unorm" }],
    },
    primitive: { topology: "triangle-list" },
  });

  const adapterLimits = adapter.limits as GPUSupportedLimits & {
    maxAnisotropy?: number;
  };
  const maxAnisotropy = Math.min(16, adapterLimits.maxAnisotropy ?? 1);
  const sampler = device.createSampler({
    magFilter: "linear",
    minFilter: "linear",
    mipmapFilter: "linear",
    maxAnisotropy,
  });
  const mipSampler = device.createSampler({
    magFilter: "linear",
    minFilter: "linear",
  });

  device.lost.then(() => {
    sharedGpuPromise = null;
  });

  return { device, format, pipeline, sampler, mipPipeline, mipSampler };
}

async function acquireSharedGpu() {
  if (!sharedGpuPromise) sharedGpuPromise = createSharedGpu();
  const shared = await sharedGpuPromise;
  if (!shared) sharedGpuPromise = null;
  return shared;
}

async function createWebGpuView(
  canvas: HTMLCanvasElement,
  onContext: () => void,
): Promise<CylinderView | null> {
  const shared = await acquireSharedGpu();
  if (!shared) return null;
  const context = canvas.getContext("webgpu");
  if (!context) return null;
  onContext();
  context.configure({
    device: shared.device,
    format: shared.format,
    alphaMode: "premultiplied",
  });

  return {
    backend: "webgpu",
    canvas,
    cards: [],
    radius: 1,
    pitch: 0,
    lean: 0,
    cssWidth: 1,
    cssHeight: 1,
    gpu: {
      device: shared.device,
      context,
      format: shared.format,
      pipeline: shared.pipeline,
      sampler: shared.sampler,
      depth: null,
      mipPipeline: shared.mipPipeline,
      mipSampler: shared.mipSampler,
    },
  };
}

function createWebGl2View(canvas: HTMLCanvasElement): CylinderView {
  const context = canvas.getContext("webgl2", {
    alpha: true,
    antialias: true,
    premultipliedAlpha: true,
    preserveDrawingBuffer: true,
  });
  if (!context) throw new Error("webgl2");
  const renderer = new THREE.WebGLRenderer({
    canvas,
    context,
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
  });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(pixelRatio());
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 1, 8000);
  const group = new THREE.Group();
  scene.add(group);
  return {
    backend: "webgl2",
    canvas,
    cards: [],
    radius: 1,
    pitch: 0,
    lean: 0,
    cssWidth: 1,
    cssHeight: 1,
    three: {
      renderer,
      scene,
      camera,
      group,
      maxAnisotropy: renderer.capabilities.getMaxAnisotropy(),
    },
  };
}

export async function createCylinderView(
  canvas: HTMLCanvasElement,
  forceWebGl2 = false,
): Promise<{
  view: CylinderView;
  canvas: HTMLCanvasElement;
}> {
  let webGpuContextTaken = false;
  if (!forceWebGl2) {
    try {
      const gpuView = await createWebGpuView(canvas, () => {
        webGpuContextTaken = true;
      });
      if (gpuView) return { view: gpuView, canvas };
    } catch {
      webGpuContextTaken = true;
    }
  }

  let target = canvas;
  if (webGpuContextTaken) {
    const replacement = canvas.cloneNode(false) as HTMLCanvasElement;
    replacement.className = canvas.className;
    canvas.replaceWith(replacement);
    target = replacement;
  }
  return { view: createWebGl2View(target), canvas: target };
}

function ensureDepth(view: CylinderView) {
  const gpu = view.gpu;
  if (!gpu) return;
  const width = Math.max(1, view.canvas.width);
  const height = Math.max(1, view.canvas.height);
  if (gpu.depth && gpu.depth.width === width && gpu.depth.height === height) {
    return;
  }
  gpu.depth?.destroy();
  gpu.depth = gpu.device.createTexture({
    size: [width, height],
    format: "depth24plus",
    usage: GPUTextureUsage.RENDER_ATTACHMENT,
  });
}

export function resizeCylinderView(
  view: CylinderView,
  width: number,
  height: number,
) {
  view.cssWidth = Math.max(1, width);
  view.cssHeight = Math.max(1, height);
  const dpr = pixelRatio();
  const pixelWidth = Math.max(1, Math.round(view.cssWidth * dpr));
  const pixelHeight = Math.max(1, Math.round(view.cssHeight * dpr));
  const resized =
    view.canvas.width !== pixelWidth || view.canvas.height !== pixelHeight;
  if (resized) {
    view.canvas.width = pixelWidth;
    view.canvas.height = pixelHeight;
  }
  if (view.three) {
    view.three.renderer.setPixelRatio(dpr);
    view.three.renderer.setSize(view.cssWidth, view.cssHeight, false);
    view.three.camera.aspect = view.cssWidth / view.cssHeight;
    const distance =
      view.cssHeight / 2 / Math.tan(THREE.MathUtils.degToRad(32) / 2);
    view.three.camera.position.set(0, 0, distance);
    view.three.camera.lookAt(0, 0, 0);
    view.three.camera.updateProjectionMatrix();
  } else if (view.gpu) {
    if (resized) {
      view.gpu.context.configure({
        device: view.gpu.device,
        format: view.gpu.format,
        alphaMode: "premultiplied",
      });
    }
    ensureDepth(view);
  }
}

function destroyGpuCard(card: CylinderCard) {
  card.gpu?.vertexBuffer.destroy();
  card.gpu?.indexBuffer.destroy();
  card.gpu?.uniformBuffer.destroy();
  card.gpu?.texture?.destroy();
}

export function clearCylinderCards(view: CylinderView) {
  for (const card of view.cards) {
    if (card.mesh && view.three) {
      view.three.group.remove(card.mesh);
      card.mesh.geometry.dispose();
      card.material?.dispose();
      card.texture?.dispose();
    }
    destroyGpuCard(card);
  }
  view.cards = [];
}

function writeUniforms(view: CylinderView, card: CylinderCard) {
  if (!view.gpu || !card.gpu) return;
  const data = new ArrayBuffer(96);
  const floats = new Float32Array(data);
  floats.set(cylinderMvp(view), 0);
  floats[16] = view.radius;
  floats[17] = card.arc;
  floats[18] = card.radiusPx;
  floats[19] = card.texAspect;
  floats[20] = card.width;
  floats[21] = card.height;
  floats[22] = card.ready ? 1 : 0;
  view.gpu.device.queue.writeBuffer(card.gpu.uniformBuffer, 0, data);
}

function bindGpuTexture(view: CylinderView, card: CylinderCard, texture: GPUTexture) {
  if (!view.gpu || !card.gpu) return;
  card.gpu.texture?.destroy();
  card.gpu.texture = texture;
  card.gpu.bindGroup = view.gpu.device.createBindGroup({
    layout: view.gpu.pipeline.getBindGroupLayout(0),
    entries: [
      { binding: 0, resource: { buffer: card.gpu.uniformBuffer } },
      { binding: 1, resource: view.gpu.sampler },
      { binding: 2, resource: texture.createView() },
    ],
  });
}

function generateMips(view: CylinderView, texture: GPUTexture) {
  const gpu = view.gpu;
  if (!gpu || texture.mipLevelCount < 2) return;
  const encoder = gpu.device.createCommandEncoder();
  for (let level = 1; level < texture.mipLevelCount; level++) {
    const bindGroup = gpu.device.createBindGroup({
      layout: gpu.mipPipeline.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: gpu.mipSampler },
        {
          binding: 1,
          resource: texture.createView({
            baseMipLevel: level - 1,
            mipLevelCount: 1,
          }),
        },
      ],
    });
    const pass = encoder.beginRenderPass({
      colorAttachments: [
        {
          view: texture.createView({ baseMipLevel: level, mipLevelCount: 1 }),
          loadOp: "clear",
          storeOp: "store",
        },
      ],
    });
    pass.setPipeline(gpu.mipPipeline);
    pass.setBindGroup(0, bindGroup);
    pass.draw(3);
    pass.end();
  }
  gpu.device.queue.submit([encoder.finish()]);
}

async function loadBitmap(src: string) {
  const response = await fetch(textureUrl(src));
  if (!response.ok) throw new Error("texture");
  const blob = await response.blob();
  return createImageBitmap(blob);
}

function snapshotVideo(video: HTMLVideoElement) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, video.videoWidth);
  canvas.height = Math.max(1, video.videoHeight);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("video");
  context.drawImage(video, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function uploadBitmap(
  view: CylinderView,
  bitmap: ImageBitmap | HTMLCanvasElement,
  mipmaps: boolean,
) {
  const width = bitmap.width;
  const height = bitmap.height;
  const gpu = view.gpu!;
  const levels = mipmaps ? mipCount(width, height) : 1;
  const texture = gpu.device.createTexture({
    size: [width, height],
    format: "rgba8unorm",
    mipLevelCount: levels,
    usage:
      GPUTextureUsage.TEXTURE_BINDING |
      GPUTextureUsage.COPY_DST |
      GPUTextureUsage.RENDER_ATTACHMENT,
  });
  gpu.device.queue.copyExternalImageToTexture(
    { source: bitmap },
    { texture },
    [width, height],
  );
  if (mipmaps) generateMips(view, texture);
  return texture;
}

async function waitForGpu(view: CylinderView) {
  if (view.gpu) await view.gpu.device.queue.onSubmittedWorkDone();
}

function applyThreeTexture(
  view: CylinderView,
  card: CylinderCard,
  texture: THREE.Texture,
  video: boolean,
) {
  const three = view.three!;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = three.maxAnisotropy;
  texture.magFilter = THREE.LinearFilter;
  if (video) {
    texture.minFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;
  } else {
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
  }
  texture.needsUpdate = true;
  card.texture = texture;
  card.material!.uniforms.uMap.value = texture;
  const image = texture.image as { width?: number; height?: number } | undefined;
  card.texAspect = (image?.width || card.width) / Math.max(image?.height || card.height, 1);
  card.material!.uniforms.uTexAspect.value = card.texAspect;
  card.material!.uniforms.uReady.value = 1;
  card.ready = true;
}

export async function addCylinderCard(
  view: CylinderView,
  options: CardSource,
): Promise<CylinderCard> {
  const card: CylinderCard = {
    arc: 0,
    width: options.width,
    height: options.height,
    radiusPx: options.radiusPx,
    video: options.video ?? null,
    ready: false,
    texAspect: options.width / Math.max(options.height, 1),
  };
  view.cards.push(card);

  if (view.gpu) {
    const mesh = buildMesh(options.width, options.height);
    const vertexBuffer = view.gpu.device.createBuffer({
      size: mesh.vertices.byteLength,
      usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
    });
    const indexBuffer = view.gpu.device.createBuffer({
      size: mesh.indices.byteLength,
      usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST,
    });
    const uniformBuffer = view.gpu.device.createBuffer({
      size: 96,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    view.gpu.device.queue.writeBuffer(vertexBuffer, 0, mesh.vertices);
    view.gpu.device.queue.writeBuffer(indexBuffer, 0, mesh.indices);
    card.gpu = {
      vertexBuffer,
      indexBuffer,
      indexCount: mesh.indices.length,
      uniformBuffer,
      bindGroup: null,
      texture: null,
      sampler: view.gpu.sampler,
    };
  } else if (view.three) {
    const geometry = new THREE.PlaneGeometry(
      options.width,
      options.height,
      SEGMENTS,
      1,
    );
    const material = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: null },
        uSize: { value: new THREE.Vector2(options.width, options.height) },
        uRadiusPx: { value: options.radiusPx },
        uTexAspect: { value: card.texAspect },
        uReady: { value: 0 },
        uRadius: { value: 1 },
        uArc: { value: 0 },
      },
      vertexShader: glVertex,
      fragmentShader: glFragment,
      transparent: true,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geometry, material);
    view.three.group.add(mesh);
    card.mesh = mesh;
    card.material = material;
    card.texture = null;
  }

  if (options.video) {
    const video = options.video;
    video.crossOrigin = "anonymous";
    if (!video.src.includes("/api/work-texture?")) {
      video.src = textureUrl(video.currentSrc || video.src);
    }
    await new Promise<void>((resolve, reject) => {
      if (video.readyState >= 2) {
        resolve();
        return;
      }
      video.addEventListener("loadeddata", () => resolve(), { once: true });
      video.addEventListener("error", () => reject(new Error("video")), {
        once: true,
      });
    });
    card.texAspect = video.videoWidth / Math.max(video.videoHeight, 1);
    if (view.gpu) {
      bindGpuTexture(view, card, uploadBitmap(view, snapshotVideo(video), false));
      await waitForGpu(view);
      card.ready = true;
    } else {
      applyThreeTexture(view, card, new THREE.VideoTexture(video), true);
    }
    return card;
  }

  const bitmap = await loadBitmap(options.imageSrc || "");
  card.texAspect = bitmap.width / Math.max(bitmap.height, 1);
  if (view.gpu) {
    bindGpuTexture(view, card, uploadBitmap(view, bitmap, true));
    await waitForGpu(view);
    card.ready = true;
  } else {
    // Chrome ignores UNPACK_FLIP_Y for ImageBitmap, so upload through a canvas
    // and keep Three's default flipY. That matches VideoTexture orientation.
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("texture");
    context.drawImage(bitmap, 0, 0);
    bitmap.close();
    applyThreeTexture(view, card, new THREE.CanvasTexture(canvas), false);
    return card;
  }
  bitmap.close();
  return card;
}

export function updateCylinderCard(
  view: CylinderView,
  card: CylinderCard,
  radius: number,
  arc: number,
) {
  view.radius = radius;
  card.arc = arc;
  if (card.material) {
    card.material.uniforms.uRadius.value = radius;
    card.material.uniforms.uArc.value = arc;
    if (card.video && card.texture) card.texture.needsUpdate = true;
  }
}

export function setCylinderPose(
  view: CylinderView,
  pitchDeg: number,
  leanDeg: number,
) {
  view.pitch = pitchDeg;
  view.lean = leanDeg;
  if (view.three) {
    view.three.group.rotation.x = pitchDeg * DEG;
    view.three.group.rotation.y = leanDeg * DEG;
  }
}

function refreshVideoTexture(view: CylinderView, card: CylinderCard) {
  const video = card.video;
  if (!video || video.readyState < 2 || !view.gpu || !card.gpu) return;
  const width = video.videoWidth;
  const height = video.videoHeight;
  if (!width || !height) return;
  let texture = card.gpu.texture;
  if (!texture || texture.width !== width || texture.height !== height) {
    texture = view.gpu.device.createTexture({
      size: [width, height],
      format: "rgba8unorm",
      usage:
        GPUTextureUsage.TEXTURE_BINDING |
        GPUTextureUsage.COPY_DST |
        GPUTextureUsage.RENDER_ATTACHMENT,
    });
    bindGpuTexture(view, card, texture);
  }
  view.gpu.device.queue.copyExternalImageToTexture(
    { source: snapshotVideo(video) },
    { texture },
    [width, height],
  );
}

export function renderCylinder(view: CylinderView) {
  if (view.three) {
    view.three.renderer.render(view.three.scene, view.three.camera);
    return;
  }
  const gpu = view.gpu;
  if (!gpu) return;
  ensureDepth(view);
  const encoder = gpu.device.createCommandEncoder();
  const pass = encoder.beginRenderPass({
    colorAttachments: [
      {
        view: gpu.context.getCurrentTexture().createView(),
        clearValue: { r: 0, g: 0, b: 0, a: 0 },
        loadOp: "clear",
        storeOp: "store",
      },
    ],
    depthStencilAttachment: {
      view: gpu.depth!.createView(),
      depthClearValue: 1,
      depthLoadOp: "clear",
      depthStoreOp: "store",
    },
  });
  pass.setPipeline(gpu.pipeline);
  for (const card of view.cards) {
    if (!card.gpu) continue;
    refreshVideoTexture(view, card);
    if (!card.gpu.bindGroup) continue;
    writeUniforms(view, card);
    pass.setBindGroup(0, card.gpu.bindGroup);
    pass.setVertexBuffer(0, card.gpu.vertexBuffer);
    pass.setIndexBuffer(card.gpu.indexBuffer, "uint16");
    pass.drawIndexed(card.gpu.indexCount);
  }
  pass.end();
  gpu.device.queue.submit([encoder.finish()]);
}

export function disposeCylinderView(view: CylinderView) {
  clearCylinderCards(view);
  if (view.three) {
    view.three.renderer.dispose();
    view.three.renderer.forceContextLoss();
  }
  if (view.gpu) {
    view.gpu.depth?.destroy();
    view.gpu.context.unconfigure();
  }
}
