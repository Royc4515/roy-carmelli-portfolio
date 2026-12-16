import { FLOATS } from '../../voxels';

/**
 * A small instanced-cube renderer: the same idea as the page's `engine.ts` (every model is a
 * list of cubes drawn in one call), without its shadows and weather. Stack needs a few dozen
 * models that come and go, which the page engine, built around one fixed world, does not do.
 */

export type Mat4 = Float32Array;
export type V3 = readonly [number, number, number];

export function multiply(a: Mat4, b: Mat4): Mat4 {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
      o[c * 4 + r] = s;
    }
  }
  return o;
}

export function perspective(fovY: number, aspect: number, near: number, far: number): Mat4 {
  const t = 1 / Math.tan(fovY / 2);
  const o = new Float32Array(16);
  o[0] = t / aspect;
  o[5] = t;
  o[10] = (far + near) / (near - far);
  o[11] = -1;
  o[14] = (2 * far * near) / (near - far);
  return o;
}

export function lookAt(eye: V3, target: V3): Mat4 {
  const norm = (v: number[]) => {
    const l = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  };
  const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a: number[], b: readonly number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const z = norm([eye[0] - target[0], eye[1] - target[1], eye[2] - target[2]]);
  const x = norm(cross([0, 1, 0], z));
  const y = cross(z, x);
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]);
}

/** Translate, turn about the vertical axis, scale. */
export function transform(x: number, y: number, z: number, yaw = 0, sx = 1, sy = 1, sz = 1): Mat4 {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return new Float32Array([c * sx, 0, -s * sx, 0, 0, sy, 0, 0, s * sz, 0, c * sz, 0, x, y, z, 1]);
}

/** Maps a world point to canvas pixels (CSS px, origin top left) for a `width` x `height` view. */
export function projector(viewProjection: Mat4, width: number, height: number) {
  const m = viewProjection;
  return (x: number, y: number, z: number): [number, number] => {
    const w = m[3] * x + m[7] * y + m[11] * z + m[15];
    const px = (m[0] * x + m[4] * y + m[8] * z + m[12]) / w;
    const py = (m[1] * x + m[5] * y + m[9] * z + m[13]) / w;
    return [(px * 0.5 + 0.5) * width, (1 - (py * 0.5 + 0.5)) * height];
  };
}

export interface Model {
  vao: WebGLVertexArrayObject;
  buffer: WebGLBuffer;
  count: number;
}

export interface Light {
  /** Colour of the directional light and of the ambient fill, 0..1 per channel. */
  key: V3;
  ambient: V3;
  /** What distant cubes fade into: the sky near the horizon. */
  fog: V3;
}

const VERT = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec4 aCube;
layout(location=3) in vec3 aColor;
uniform mat4 uViewProjection, uModel;
out vec3 vColor, vNormal, vWorld;
void main() {
  vec4 world = uModel * vec4(aPos * aCube.w + aCube.xyz, 1.0);
  vColor = aColor;
  vNormal = mat3(uModel) * aNormal;
  vWorld = world.xyz;
  gl_Position = uViewProjection * world;
}`;

const FRAG = `#version 300 es
precision mediump float;
in vec3 vColor, vNormal, vWorld;
out vec4 outColor;
uniform vec3 uSun, uKey, uAmbient, uFog, uEye;
uniform float uFogNear, uFogFar, uGlow, uFogAmount;
void main() {
  vec3 n = normalize(vNormal);
  float lit = max(dot(n, uSun), 0.0);
  vec3 c = vColor * (uAmbient * (0.85 + 0.3 * max(n.y, 0.0)) + uKey * lit);
  c = mix(c, vColor, uGlow);
  float f = clamp((distance(vWorld, uEye) - uFogNear) / (uFogFar - uFogNear), 0.0, 1.0) * uFogAmount;
  outColor = vec4(mix(c, uFog, f), 1.0);
}`;

const UNIFORMS = ['uViewProjection', 'uModel', 'uSun', 'uKey', 'uAmbient', 'uFog', 'uEye', 'uFogNear', 'uFogFar', 'uGlow', 'uFogAmount'] as const;
type UniformName = (typeof UNIFORMS)[number];

/** 36 vertices (position, normal) of a unit cube centred on the origin. */
function cubeVertices(): Float32Array {
  const v: number[] = [];
  for (const n of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
    const u = [n[1], n[2], n[0]], w = [n[2], n[0], n[1]];
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
      v.push((n[0] + u[0] * a + w[0] * b) / 2, (n[1] + u[1] * a + w[1] * b) / 2, (n[2] + u[2] * a + w[2] * b) / 2, n[0], n[1], n[2]);
    }
  }
  return new Float32Array(v);
}

export class CubeRenderer {
  private program!: WebGLProgram;
  private cube!: WebGLBuffer;
  private uniforms = {} as Record<UniformName, WebGLUniformLocation | null>;

  private constructor(private readonly gl: WebGL2RenderingContext) {}

  /** `null` when the browser has no WebGL2 or the shaders do not build: the caller shows a still card. */
  static create(canvas: HTMLCanvasElement): CubeRenderer | null {
    let gl: WebGL2RenderingContext | null = null;
    try {
      gl = canvas.getContext('webgl2', { antialias: true, alpha: true });
    } catch {
      gl = null; // jsdom throws "not implemented"
    }
    if (!gl) return null;
    const renderer = new CubeRenderer(gl);
    try {
      renderer.build();
    } catch {
      return null;
    }
    return renderer;
  }

  /** (Re)creates the program and the cube. Also called after a restored context, when every GPU object is gone. */
  build(): void {
    const gl = this.gl;
    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type);
      if (!shader) throw new Error('shader');
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'shader');
      return shader;
    };
    const program = gl.createProgram();
    const cube = gl.createBuffer();
    if (!program || !cube) throw new Error('program');
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'link');
    for (const name of UNIFORMS) this.uniforms[name] = gl.getUniformLocation(program, name);
    gl.bindBuffer(gl.ARRAY_BUFFER, cube);
    gl.bufferData(gl.ARRAY_BUFFER, cubeVertices(), gl.STATIC_DRAW);
    this.program = program;
    this.cube = cube;
  }

  /** `data` is a `Voxels` array: x, y, z, size, r, g, b and one spare float per cube. */
  model(data: Float32Array): Model {
    const gl = this.gl;
    const vao = gl.createVertexArray();
    const buffer = gl.createBuffer();
    if (!vao || !buffer) throw new Error('model');
    const stride = FLOATS * 4;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.cube);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, stride, 0);
    gl.vertexAttribDivisor(2, 1);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 3, gl.FLOAT, false, stride, 16);
    gl.vertexAttribDivisor(3, 1);
    gl.bindVertexArray(null);
    return { vao, buffer, count: data.length / FLOATS };
  }

  free(model: Model | undefined): void {
    if (!model) return;
    this.gl.deleteVertexArray(model.vao);
    this.gl.deleteBuffer(model.buffer);
  }

  begin(viewProjection: Mat4, eye: V3, light: Light, fogNear: number, fogFar: number): void {
    const gl = this.gl, u = this.uniforms;
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clearColor(0, 0, 0, 0); // the sky is the CSS gradient behind the canvas
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(this.program);
    gl.uniformMatrix4fv(u.uViewProjection, false, viewProjection);
    gl.uniform3f(u.uSun, 0.42, 0.74, 0.52);
    gl.uniform3f(u.uKey, light.key[0], light.key[1], light.key[2]);
    gl.uniform3f(u.uAmbient, light.ambient[0], light.ambient[1], light.ambient[2]);
    gl.uniform3f(u.uFog, light.fog[0], light.fog[1], light.fog[2]);
    gl.uniform3f(u.uEye, eye[0], eye[1], eye[2]);
    gl.uniform1f(u.uFogNear, fogNear);
    gl.uniform1f(u.uFogFar, fogFar);
  }

  /** `glow` 0..1 lifts the model toward its unlit colour; `fog` 0 keeps it out of the haze (sun, stars). */
  draw(model: Model | undefined, matrix: Mat4, glow = 0, fog = 1): void {
    if (!model) return;
    const gl = this.gl, u = this.uniforms;
    gl.uniformMatrix4fv(u.uModel, false, matrix);
    gl.uniform1f(u.uGlow, glow);
    gl.uniform1f(u.uFogAmount, fog);
    gl.bindVertexArray(model.vao);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, model.count);
  }

  get lost(): boolean {
    return this.gl.isContextLost();
  }

  /**
   * Frees the GPU objects, then hands the context back: browsers cap how many a page may hold,
   * and the page's scene has one.
   */
  dispose(): void {
    const gl = this.gl;
    gl.deleteProgram(this.program);
    gl.deleteBuffer(this.cube);
    const canvas = gl.canvas;
    // don't touch / the wait and the check: React's StrictMode (dev) runs an effect, its cleanup
    // and the effect again on the SAME canvas. Losing the context in that cleanup left the second
    // run with a dead context, and the game showed its "needs WebGL2" card. Only a canvas that has
    // really left the page gives its context up.
    setTimeout(() => {
      if (canvas instanceof HTMLCanvasElement && !canvas.isConnected) gl.getExtension('WEBGL_lose_context')?.loseContext();
    }, 0);
  }
}
