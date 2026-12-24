/// <reference types="@webgpu/types" />

const SEGMENTS = 32;
const PAD = 2;
const GAP = 18;
const FALLBACK_ASPECT = 1.6;
const MAX_THETA = 0.94 * Math.acos(0.5965909090909091);
const SIN_MAX_THETA = Math.sin(MAX_THETA);
const COS_MAX_THETA = Math.cos(MAX_THETA);

export const WORK_GAP = GAP;
export const WORK_FALLBACK_ASPECT = FALLBACK_ASPECT;
export const WORK_MAX_THETA = MAX_THETA;

export type GalleryBackend = "webgpu" | "webgl2";

export type GalleryCardDraw = {
  centerS: number;
  width: number;
  height: number;
  radius: number;
  smoothing: number;
  axisX: number;
  rowOffsetY: number;
  bowY: number;
  radiusCyl: number;
  distance: number;
  textureKey: string | null;
};

export type GalleryTexture = {
  width: number;
  height: number;
  ready: boolean;
};

type GpuTexture = {
  texture: GPUTexture;
  bindGroup: GPUBindGroup | null;
  width: number;
  height: number;
};

type GlTexture = {
  texture: WebGLTexture;
  width: number;
  height: number;
};

type SharedGpu = {
  device: GPUDevice;
  format: GPUTextureFormat;
  pipeline: GPURenderPipeline;
  sampler: GPUSampler;
  mipPipeline: GPURenderPipeline;
  mipSampler: GPUSampler;
  bindGroupLayout: GPUBindGroupLayout;
};

let sharedGpuPromise: Promise<SharedGpu | null> | null = null;

const glVertex = /* glsl */ `
attribute vec2 aUv;
uniform vec4 uCard;
uniform vec4 uViewport;
uniform vec4 uCyl;
varying vec2 vUv;
varying vec2 vMediaUv;
const float MAX_THETA = ${MAX_THETA.toFixed(8)};
const float SIN_MAX_THETA = ${SIN_MAX_THETA.toFixed(8)};
const float COS_MAX_THETA = ${COS_MAX_THETA.toFixed(8)};
void main() {
  vUv = aUv;
  float cardW = uCard.y;
  float cardH = uCard.z;
  float pad = uCard.w;
  float fullW = cardW + 2.0 * pad;
  float fullH = cardH + 2.0 * pad;
  vMediaUv = (aUv * vec2(fullW, fullH) - pad) / vec2(cardW, cardH);
  float s = uCard.x + (aUv.x - 0.5) * fullW;
  float flatY = (0.5 - aUv.y) * fullH;
  float R = uCyl.x;
  float D = uCyl.y;
  float zoom = uCyl.z;
  float theta = s / R;
  float absTheta = abs(theta);
  float signTheta = theta < 0.0 ? -1.0 : 1.0;
  float cx;
  float cz;
  if (absTheta <= MAX_THETA) {
    cx = R * sin(theta);
    cz = R * (cos(theta) - 1.0);
  } else {
    float over = absTheta - MAX_THETA;
    cx = signTheta * (R * SIN_MAX_THETA + over * R * COS_MAX_THETA);
    cz = R * (COS_MAX_THETA - 1.0) - over * R * SIN_MAX_THETA;
  }
  float depth = max(D - cz, 1.0);
  float persp = (zoom * D) / depth;
  float screenX = uViewport.z + cx * persp;
  float viewY = uViewport.w + flatY * persp - uCyl.w * (1.0 - persp);
  vec2 ndc = vec2(
    screenX / (uViewport.x * 0.5) - 1.0,
    viewY / (uViewport.y * 0.5)
  );
  gl_Position = vec4(ndc, 0.0, 1.0);
}
`;

const glFragment = /* glsl */ `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uMap;
uniform vec4 uCard;
uniform vec4 uStyle;
uniform float uHasMedia;
varying vec2 vUv;
varying vec2 vMediaUv;
float sdSquircleBox(vec2 point, vec2 halfSize, float radius, float smoothing) {
  float r = min(radius, min(halfSize.x, halfSize.y));
  vec2 q = abs(point) - halfSize + r;
  if (q.x > 0.0 && q.y > 0.0) {
    float n = mix(2.0, 6.0, clamp(smoothing, 0.0, 1.0));
    vec2 c = q / max(r, 0.0001);
    float d = pow(pow(c.x, n) + pow(c.y, n), 1.0 / n);
    return (d - 1.0) * r;
  }
  return max(q.x, q.y) - r;
}
void main() {
  float cardW = uCard.y;
  float cardH = uCard.z;
  float pad = uCard.w;
  vec2 fullSize = vec2(cardW, cardH) + 2.0 * pad;
  vec2 local = (vUv - 0.5) * fullSize;
  float dist = sdSquircleBox(local, vec2(cardW, cardH) * 0.5, uStyle.x, uStyle.y);
  float aa = max(uStyle.z, 0.75);
  float alpha = 1.0 - smoothstep(-aa, aa, dist);
  if (alpha <= 0.001) discard;
  vec3 color = vec3(0.9216, 0.9216, 0.9255);
  if (uHasMedia > 0.5) {
    vec2 uv = clamp(vMediaUv, 0.0, 1.0);
    color = texture2D(uMap, uv).rgb;
  }
  float border = smoothstep(-1.6, -0.4, dist) * (1.0 - smoothstep(-0.4, 0.6, dist));
  color = mix(color, vec3(0.0), border * 0.05);
  gl_FragColor = vec4(color * alpha, alpha);
}
`;

const wgsl = /* wgsl */ `
struct Uniforms {
  card: vec4f,
  viewport: vec4f,
  cyl: vec4f,
  style: vec4f,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var samp: sampler;
@group(0) @binding(2) var map: texture_2d<f32>;

struct VSOut {
  @builtin(position) position: vec4f,
  @location(0) uv: vec2f,
  @location(1) mediaUv: vec2f,
};

const MAX_THETA: f32 = ${MAX_THETA.toFixed(8)};
const SIN_MAX_THETA: f32 = ${SIN_MAX_THETA.toFixed(8)};
const COS_MAX_THETA: f32 = ${COS_MAX_THETA.toFixed(8)};

@vertex fn vs(@location(0) uv: vec2f) -> VSOut {
  var out: VSOut;
  let cardW = u.card.y;
  let cardH = u.card.z;
  let pad = u.card.w;
  let fullW = cardW + 2.0 * pad;
  let fullH = cardH + 2.0 * pad;
  out.uv = uv;
  out.mediaUv = (uv * vec2f(fullW, fullH) - pad) / vec2f(cardW, cardH);
  let s = u.card.x + (uv.x - 0.5) * fullW;
  let flatY = (0.5 - uv.y) * fullH;
  let R = u.cyl.x;
  let D = u.cyl.y;
  let zoom = u.cyl.z;
  let theta = s / R;
  let absTheta = abs(theta);
  let signTheta = select(1.0, -1.0, theta < 0.0);
  var cx = 0.0;
  var cz = 0.0;
  if (absTheta <= MAX_THETA) {
    cx = R * sin(theta);
    cz = R * (cos(theta) - 1.0);
  } else {
    let over = absTheta - MAX_THETA;
    cx = signTheta * (R * SIN_MAX_THETA + over * R * COS_MAX_THETA);
    cz = R * (COS_MAX_THETA - 1.0) - over * R * SIN_MAX_THETA;
  }
  let depth = max(D - cz, 1.0);
  let persp = (zoom * D) / depth;
  let screenX = u.viewport.z + cx * persp;
  let viewY = u.viewport.w + flatY * persp - u.cyl.w * (1.0 - persp);
  let ndc = vec2f(
    screenX / (u.viewport.x * 0.5) - 1.0,
    viewY / (u.viewport.y * 0.5)
  );
  out.position = vec4f(ndc, 0.0, 1.0);
  return out;
}

fn sdSquircleBox(point: vec2f, halfSize: vec2f, radius: f32, smoothing: f32) -> f32 {
  let r = min(radius, min(halfSize.x, halfSize.y));
  let q = abs(point) - halfSize + vec2f(r);
  if (q.x > 0.0 && q.y > 0.0) {
    let n = mix(2.0, 6.0, clamp(smoothing, 0.0, 1.0));
    let c = q / max(r, 0.0001);
    let d = pow(pow(c.x, n) + pow(c.y, n), 1.0 / n);
    return (d - 1.0) * r;
  }
  return max(q.x, q.y) - r;
}

@fragment fn fs(in: VSOut) -> @location(0) vec4f {
  let cardW = u.card.y;
  let cardH = u.card.z;
  let pad = u.card.w;
  let fullSize = vec2f(cardW, cardH) + vec2f(2.0 * pad);
  let local = (in.uv - 0.5) * fullSize;
  let dist = sdSquircleBox(local, vec2f(cardW, cardH) * 0.5, u.style.x, u.style.y);
  let aa = max(u.style.z, 0.75);
  let alpha = 1.0 - smoothstep(-aa, aa, dist);
  if (alpha <= 0.001) { discard; }
  var color = vec3f(0.9216, 0.9216, 0.9255);
  if (u.style.w > 0.5) {
    let uv = clamp(in.mediaUv, vec2f(0.0), vec2f(1.0));
    color = textureSample(map, samp, uv).rgb;
  }
  let border = smoothstep(-1.6, -0.4, dist) * (1.0 - smoothstep(-0.4, 0.6, dist));
  color = mix(color, vec3f(0.0), border * 0.05);
  return vec4f(color * alpha, alpha);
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

function pixelRatio() {
  return Math.min(window.devicePixelRatio || 1, 2);
}

function textureUrl(src: string) {
  return `/api/work-texture?src=${encodeURIComponent(src)}`;
}

function mipCount(width: number, height: number) {
  return Math.floor(Math.log2(Math.max(width, height))) + 1;
}

function buildMesh() {
  const vertices = new Float32Array((SEGMENTS + 1) * 2 * 2);
  let offset = 0;
  for (let y = 0; y <= 1; y++) {
    for (let x = 0; x <= SEGMENTS; x++) {
      vertices[offset++] = x / SEGMENTS;
      vertices[offset++] = y;
    }
  }
  const indices = new Uint16Array(SEGMENTS * 6);
  let i = 0;
  for (let x = 0; x < SEGMENTS; x++) {
    const a = x;
    const b = x + SEGMENTS + 1;
    const c = x + 1;
    const d = x + 1 + SEGMENTS + 1;
    indices[i++] = a;
    indices[i++] = b;
    indices[i++] = c;
    indices[i++] = c;
    indices[i++] = b;
    indices[i++] = d;
  }
  return { vertices, indices };
}

async function createSharedGpu(): Promise<SharedGpu | null> {
  if (!navigator.gpu) return null;
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) return null;
  const device = await adapter.requestDevice();
  const format = navigator.gpu.getPreferredCanvasFormat();
  const shader = device.createShaderModule({ code: wgsl });
  const pipelineLayout = device.createBindGroupLayout({
    entries: [
      {
        binding: 0,
        visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
        buffer: { type: "uniform", hasDynamicOffset: true },
      },
      {
        binding: 1,
        visibility: GPUShaderStage.FRAGMENT,
        sampler: { type: "filtering" },
      },
      {
        binding: 2,
        visibility: GPUShaderStage.FRAGMENT,
        texture: { sampleType: "float" },
      },
    ],
  });
  const pipeline = device.createRenderPipeline({
    layout: device.createPipelineLayout({ bindGroupLayouts: [pipelineLayout] }),
    vertex: {
      module: shader,
      entryPoint: "vs",
      buffers: [
        {
          arrayStride: 8,
          attributes: [{ shaderLocation: 0, offset: 0, format: "float32x2" }],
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
              srcFactor: "one",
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
  return {
    device,
    format,
    pipeline,
    sampler,
    mipPipeline,
    mipSampler,
    bindGroupLayout: pipelineLayout,
  };
}

async function acquireSharedGpu() {
  if (!sharedGpuPromise) sharedGpuPromise = createSharedGpu();
  const shared = await sharedGpuPromise;
  if (!shared) sharedGpuPromise = null;
  return shared;
}

function compile(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("shader");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(log || "compile");
  }
  return shader;
}

export function cylinderConstants(axisX: number, viewW: number, firstCardW: number) {
  const k = Math.max(axisX, viewW - axisX, 1.2 * firstCardW, 1);
  return { k, radius: 2.1 * k, distance: 1.42 * k };
}

export function uniformCylinder(gutterX: number, viewW: number, cardH: number) {
  const refW = cardH * FALLBACK_ASPECT;
  const baseAxisX = gutterX + refW / 2;
  const cyl = cylinderConstants(baseAxisX, viewW, refW);
  const leftS = -refW / 2;
  const theta = leftS / cyl.radius;
  const cx = cyl.radius * Math.sin(theta);
  const cz = cyl.radius * (Math.cos(theta) - 1);
  const persp = cyl.distance / Math.max(cyl.distance - cz, 1);
  const axisX = gutterX - cx * persp;
  return { axisX, refW, radius: cyl.radius, distance: cyl.distance };
}

export function layoutStrip(aspects: number[], cardH: number) {
  const widths = aspects.map((aspect) => cardH * (aspect > 0 ? aspect : FALLBACK_ASPECT));
  const starts: number[] = [];
  let cursor = 0;
  for (const width of widths) {
    starts.push(cursor);
    cursor += width + GAP;
  }
  return { widths, starts, loopLen: Math.max(cursor, 1) };
}

export class WorkGalleryRenderer {
  backend: GalleryBackend;
  canvas: HTMLCanvasElement;
  viewW = 1;
  viewH = 1;
  canvasH = 1;
  dpr = 1;
  private gpu: SharedGpu | null = null;
  private contextGpu: GPUCanvasContext | null = null;
  private gl: WebGL2RenderingContext | null = null;
  private glProgram: WebGLProgram | null = null;
  private glVao: WebGLVertexArrayObject | null = null;
  private glUniforms: Record<string, WebGLUniformLocation | null> = {};
  private mesh = buildMesh();
  private gpuVertex: GPUBuffer | null = null;
  private gpuIndex: GPUBuffer | null = null;
  private gpuUniform: GPUBuffer | null = null;
  private gpuUniformData = new Float32Array(0);
  private gpuUniformCapacity = 0;
  private gpuUniformStride = 256;
  private gpuBind: GPUBindGroup | null = null;
  private gpuPipelineLayout: GPUBindGroupLayout | null = null;
  private fallbackGpu: GPUTexture | null = null;
  private fallbackGl: WebGLTexture | null = null;
  private gpuTextures = new Map<string, GpuTexture>();
  private glTextures = new Map<string, GlTexture>();
  private videoTimes = new Map<string, number>();
  private maxAniso = 1;

  private constructor(
    backend: GalleryBackend,
    canvas: HTMLCanvasElement,
  ) {
    this.backend = backend;
    this.canvas = canvas;
  }

  static async create(
    canvas: HTMLCanvasElement,
    forceWebGl2 = false,
  ): Promise<{ renderer: WorkGalleryRenderer; canvas: HTMLCanvasElement }> {
    let taken = false;
    if (!forceWebGl2) {
      try {
        const shared = await acquireSharedGpu();
        if (shared) {
          const context = canvas.getContext("webgpu");
          if (context) {
            taken = true;
            context.configure({
              device: shared.device,
              format: shared.format,
              alphaMode: "premultiplied",
            });
            const renderer = new WorkGalleryRenderer("webgpu", canvas);
            renderer.gpu = shared;
            renderer.contextGpu = context;
            renderer.initGpuMesh();
            return { renderer, canvas };
          }
        }
      } catch {
        taken = true;
      }
    }

    let target = canvas;
    if (taken) {
      const replacement = canvas.cloneNode(false) as HTMLCanvasElement;
      replacement.className = canvas.className;
      canvas.replaceWith(replacement);
      target = replacement;
    }
    const renderer = new WorkGalleryRenderer("webgl2", target);
    renderer.initGl();
    return { renderer, canvas: target };
  }

  private initGpuMesh() {
    const gpu = this.gpu!;
    this.gpuVertex = gpu.device.createBuffer({
      size: this.mesh.vertices.byteLength,
      usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
    });
    this.gpuIndex = gpu.device.createBuffer({
      size: this.mesh.indices.byteLength,
      usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST,
    });
    this.gpuPipelineLayout = gpu.bindGroupLayout;
    this.gpuUniformStride = Math.max(
      256,
      gpu.device.limits.minUniformBufferOffsetAlignment,
    );
    this.ensureGpuUniforms(128);
    gpu.device.queue.writeBuffer(this.gpuVertex, 0, this.mesh.vertices);
    gpu.device.queue.writeBuffer(this.gpuIndex, 0, this.mesh.indices);
    this.fallbackGpu = this.createGpuTexture(1, 1, false);
    gpu.device.queue.writeTexture(
      { texture: this.fallbackGpu },
      new Uint8Array([235, 235, 236, 255]),
      { bytesPerRow: 4 },
      [1, 1],
    );
  }

  private initGl() {
    const gl = this.canvas.getContext("webgl2", {
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
    });
    if (!gl) throw new Error("webgl2");
    const vs = compile(gl, gl.VERTEX_SHADER, glVertex);
    const fs = compile(gl, gl.FRAGMENT_SHADER, glFragment);
    const program = gl.createProgram();
    if (!program) throw new Error("program");
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.bindAttribLocation(program, 0, "aUv");
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program) || "link");
    }
    const vao = gl.createVertexArray();
    const vbo = gl.createBuffer();
    const ibo = gl.createBuffer();
    if (!vao || !vbo || !ibo) throw new Error("buffers");
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, this.mesh.vertices, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this.mesh.indices, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    this.gl = gl;
    this.glProgram = program;
    this.glVao = vao;
    this.glUniforms = {
      uCard: gl.getUniformLocation(program, "uCard"),
      uViewport: gl.getUniformLocation(program, "uViewport"),
      uCyl: gl.getUniformLocation(program, "uCyl"),
      uStyle: gl.getUniformLocation(program, "uStyle"),
      uHasMedia: gl.getUniformLocation(program, "uHasMedia"),
      uMap: gl.getUniformLocation(program, "uMap"),
    };
    const aniso =
      gl.getExtension("EXT_texture_filter_anisotropic") ||
      gl.getExtension("WEBKIT_EXT_texture_filter_anisotropic");
    this.maxAniso = aniso
      ? Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number)
      : 1;
    this.fallbackGl = this.createGlTexture(1, 1, new Uint8Array([235, 235, 236, 255]), false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.DEPTH_TEST);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
  }

  resize(viewW: number, viewH: number, canvasH = viewH): boolean {
    this.viewW = Math.max(1, viewW);
    this.viewH = Math.max(1, viewH);
    this.canvasH = Math.max(1, canvasH);
    this.dpr = pixelRatio();
    const width = Math.max(1, Math.round(this.viewW * this.dpr));
    const height = Math.max(1, Math.round(this.canvasH * this.dpr));
    let resized = false;
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
      resized = true;
      if (this.contextGpu && this.gpu) {
        this.contextGpu.configure({
          device: this.gpu.device,
          format: this.gpu.format,
          alphaMode: "premultiplied",
        });
      }
    }
    if (this.gl) this.gl.viewport(0, 0, width, height);
    return resized;
  }

  hasTexture(key: string) {
    return this.backend === "webgpu"
      ? this.gpuTextures.has(key)
      : this.glTextures.has(key);
  }

  async loadImage(
    key: string,
    src: string,
  ): Promise<{ width: number; height: number } | null> {
    if (this.hasTexture(key)) return null;
    const response = await fetch(textureUrl(src));
    if (!response.ok) throw new Error("texture");
    const blob = await response.blob();
    const bitmap = await createImageBitmap(blob);
    const size = { width: bitmap.width, height: bitmap.height };
    this.uploadSource(key, bitmap, true);
    bitmap.close();
    return size;
  }

  uploadVideo(key: string, video: HTMLVideoElement) {
    if (video.readyState < 2 || video.videoWidth < 1 || video.videoHeight < 1) {
      return false;
    }
    const time = video.currentTime;
    if (this.hasTexture(key) && this.videoTimes.get(key) === time) {
      return false;
    }
    this.videoTimes.set(key, time);
    this.uploadSource(key, video, false);
    return true;
  }

  private uploadSource(
    key: string,
    source: ImageBitmap | HTMLCanvasElement | HTMLVideoElement,
    mipmaps: boolean,
  ) {
    if (this.backend === "webgpu") this.uploadGpu(key, source, mipmaps);
    else this.uploadGl(key, source, mipmaps);
  }

  private sourceSize(source: ImageBitmap | HTMLCanvasElement | HTMLVideoElement) {
    if (source instanceof HTMLVideoElement) {
      return { width: source.videoWidth, height: source.videoHeight };
    }
    return { width: source.width, height: source.height };
  }

  private createGpuTexture(width: number, height: number, mipmaps: boolean) {
    const gpu = this.gpu!;
    return gpu.device.createTexture({
      size: [width, height],
      format: "rgba8unorm",
      mipLevelCount: mipmaps ? mipCount(width, height) : 1,
      usage:
        GPUTextureUsage.TEXTURE_BINDING |
        GPUTextureUsage.COPY_DST |
        GPUTextureUsage.RENDER_ATTACHMENT,
    });
  }

  private ensureGpuUniforms(count: number) {
    const gpu = this.gpu!;
    const stride = this.gpuUniformStride;
    if (this.gpuUniform && this.gpuUniformCapacity >= count) return;
    this.gpuUniform?.destroy();
    this.gpuUniformCapacity = Math.max(32, count);
    this.gpuUniformData = new Float32Array(
      (this.gpuUniformCapacity * stride) / 4,
    );
    this.gpuUniform = gpu.device.createBuffer({
      size: this.gpuUniformCapacity * stride,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    this.gpuBind = null;
    for (const entry of this.gpuTextures.values()) entry.bindGroup = null;
  }

  private gpuBindGroup(texture: GPUTexture) {
    const gpu = this.gpu!;
    return gpu.device.createBindGroup({
      layout: this.gpuPipelineLayout ?? gpu.bindGroupLayout,
      entries: [
        {
          binding: 0,
          resource: { buffer: this.gpuUniform!, size: this.gpuUniformStride },
        },
        { binding: 1, resource: gpu.sampler },
        { binding: 2, resource: texture.createView() },
      ],
    });
  }

  private generateMips(texture: GPUTexture) {
    const gpu = this.gpu!;
    if (texture.mipLevelCount < 2) return;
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

  private uploadGpu(
    key: string,
    source: ImageBitmap | HTMLCanvasElement | HTMLVideoElement,
    mipmaps: boolean,
  ) {
    const gpu = this.gpu!;
    const { width, height } = this.sourceSize(source);
    let entry = this.gpuTextures.get(key);
    if (!entry || entry.width !== width || entry.height !== height) {
      entry?.texture.destroy();
      const texture = this.createGpuTexture(width, height, mipmaps);
      entry = { texture, bindGroup: null, width, height };
      this.gpuTextures.set(key, entry);
    }
    gpu.device.queue.copyExternalImageToTexture(
      { source },
      { texture: entry.texture },
      [width, height],
    );
    if (mipmaps) this.generateMips(entry.texture);
    entry.bindGroup = this.gpuBindGroup(entry.texture);
  }

  private createGlTexture(
    width: number,
    height: number,
    pixels: Uint8Array | null,
    mipmaps: boolean,
  ) {
    const gl = this.gl!;
    const texture = gl.createTexture();
    if (!texture) throw new Error("texture");
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      mipmaps ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR,
    );
    const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
    if (aniso && this.maxAniso > 1) {
      gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, this.maxAniso);
    }
    if (pixels) {
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        width,
        height,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        pixels,
      );
    }
    return texture;
  }

  private uploadGl(
    key: string,
    source: ImageBitmap | HTMLCanvasElement | HTMLVideoElement,
    mipmaps: boolean,
  ) {
    const gl = this.gl!;
    const { width, height } = this.sourceSize(source);
    let entry = this.glTextures.get(key);
    if (!entry) {
      entry = {
        texture: this.createGlTexture(width, height, null, mipmaps),
        width,
        height,
      };
      this.glTextures.set(key, entry);
    }
    gl.bindTexture(gl.TEXTURE_2D, entry.texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    if (mipmaps) gl.generateMipmap(gl.TEXTURE_2D);
    entry.width = width;
    entry.height = height;
  }

  draw(cards: GalleryCardDraw[]) {
    if (this.backend === "webgpu") this.drawGpu(cards);
    else this.drawGl(cards);
  }

  private fillUniforms(
    out: Float32Array,
    base: number,
    card: GalleryCardDraw,
    hasMedia: boolean,
  ) {
    out[base] = card.centerS;
    out[base + 1] = card.width;
    out[base + 2] = card.height;
    out[base + 3] = PAD;
    out[base + 4] = this.viewW;
    out[base + 5] = this.canvasH;
    out[base + 6] = card.axisX;
    out[base + 7] = card.rowOffsetY;
    out[base + 8] = card.radiusCyl;
    out[base + 9] = card.distance;
    out[base + 10] = 1;
    out[base + 11] = card.bowY;
    out[base + 12] = card.radius;
    out[base + 13] = card.smoothing;
    out[base + 14] = 1;
    out[base + 15] = hasMedia ? 1 : 0;
  }

  private drawGpu(cards: GalleryCardDraw[]) {
    const gpu = this.gpu;
    const context = this.contextGpu;
    if (!gpu || !context || !this.gpuVertex || !this.gpuIndex || !this.gpuUniform) {
      return;
    }
    if (!this.fallbackGpu) return;
    this.ensureGpuUniforms(Math.max(cards.length, 1));
    if (!this.gpuUniform) return;
    if (!this.gpuBind) this.gpuBind = this.gpuBindGroup(this.fallbackGpu);
    const floatsPerCard = this.gpuUniformStride / 4;
    for (let index = 0; index < cards.length; index++) {
      const card = cards[index];
      const texture = card.textureKey ? this.gpuTextures.get(card.textureKey) : null;
      if (texture && !texture.bindGroup) {
        texture.bindGroup = this.gpuBindGroup(texture.texture);
      }
      this.fillUniforms(
        this.gpuUniformData,
        index * floatsPerCard,
        card,
        Boolean(texture),
      );
    }
    if (cards.length > 0) {
      gpu.device.queue.writeBuffer(
        this.gpuUniform,
        0,
        this.gpuUniformData.buffer,
        0,
        cards.length * this.gpuUniformStride,
      );
    }
    const encoder = gpu.device.createCommandEncoder();
    const pass = encoder.beginRenderPass({
      colorAttachments: [
        {
          view: context.getCurrentTexture().createView(),
          clearValue: { r: 0, g: 0, b: 0, a: 0 },
          loadOp: "clear",
          storeOp: "store",
        },
      ],
    });
    pass.setPipeline(gpu.pipeline);
    pass.setVertexBuffer(0, this.gpuVertex);
    pass.setIndexBuffer(this.gpuIndex, "uint16");
    for (let index = 0; index < cards.length; index++) {
      const card = cards[index];
      const texture = card.textureKey ? this.gpuTextures.get(card.textureKey) : null;
      const offset = index * this.gpuUniformStride;
      pass.setBindGroup(0, texture?.bindGroup ?? this.gpuBind, [offset]);
      pass.drawIndexed(this.mesh.indices.length);
    }
    pass.end();
    gpu.device.queue.submit([encoder.finish()]);
  }

  private drawGl(cards: GalleryCardDraw[]) {
    const gl = this.gl;
    if (!gl || !this.glProgram || !this.glVao) return;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(this.glProgram);
    gl.bindVertexArray(this.glVao);
    gl.uniform1i(this.glUniforms.uMap, 0);
    gl.activeTexture(gl.TEXTURE0);
    for (const card of cards) {
      const texture = card.textureKey ? this.glTextures.get(card.textureKey) : null;
      gl.uniform4f(this.glUniforms.uCard, card.centerS, card.width, card.height, PAD);
      gl.uniform4f(
        this.glUniforms.uViewport,
        this.viewW,
        this.canvasH,
        card.axisX,
        card.rowOffsetY,
      );
      gl.uniform4f(
        this.glUniforms.uCyl,
        card.radiusCyl,
        card.distance,
        1,
        card.bowY,
      );
      gl.uniform4f(this.glUniforms.uStyle, card.radius, card.smoothing, 1, 0);
      gl.uniform1f(this.glUniforms.uHasMedia, texture ? 1 : 0);
      gl.bindTexture(gl.TEXTURE_2D, texture?.texture ?? this.fallbackGl);
      gl.drawElements(gl.TRIANGLES, this.mesh.indices.length, gl.UNSIGNED_SHORT, 0);
    }
    gl.bindVertexArray(null);
  }

  dispose() {
    for (const entry of this.gpuTextures.values()) entry.texture.destroy();
    this.gpuTextures.clear();
    this.fallbackGpu?.destroy();
    this.gpuVertex?.destroy();
    this.gpuIndex?.destroy();
    this.gpuUniform?.destroy();
    this.contextGpu?.unconfigure();
    if (this.gl) {
      for (const entry of this.glTextures.values()) {
        this.gl.deleteTexture(entry.texture);
      }
      if (this.fallbackGl) this.gl.deleteTexture(this.fallbackGl);
      if (this.glProgram) this.gl.deleteProgram(this.glProgram);
    }
  }
}
