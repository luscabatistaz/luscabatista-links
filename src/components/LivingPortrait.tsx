import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react';
import { FadeIn } from './FadeIn';
import { PortraitReaction } from '../data/links';
import { soundEngine } from '../utils/soundEngine';

const PORTRAIT_ASSETS = [
  'rest',
  'closed',
  'half',
  'left',
  'right',
  'up',
  'down',
  'upleft',
  'upright',
  'downleft',
  'downright',
  'wink',
  'shock',
  'ouch',
  'grin',
  'smug',
  'hearts',
  'cross',
  'lime_cap',
  'silver_cap',
  'tongue',
  'puff',
  'laugh',
  'angry',
  'dizzy',
  'kiss',
  'gum',
  'stars',
  'yawn',
  'sunglasses',
] as const;

export type PortraitKey = (typeof PORTRAIT_ASSETS)[number];
export type CapState = 'black' | 'lime' | 'silver';

export interface LivingPortraitHandle {
  cycleCap: () => void;
  toggleShades: () => void;
  triggerGum: () => void;
  triggerSurprise: () => void;
  triggerWelcomeBack: () => void;
  triggerParty: () => void;
  setCardHover: (reaction: PortraitReaction | null) => void;
}

interface LivingPortraitProps {
  onCapChange?: (cap: CapState) => void;
  onShadesChange?: (on: boolean) => void;
  onStatusToast?: (label: string) => void;
  lateNight?: boolean;
}

const RING_8 = [
  'right',
  'upright',
  'up',
  'upleft',
  'left',
  'downleft',
  'down',
  'downright',
] as const;

const CAPS: PortraitKey[] = ['lime_cap', 'silver_cap'];
const CAP_STATES: CapState[] = ['black', 'lime', 'silver'];

type ActStepExtra = {
  jolt?: [number, number, number, number, number];
  lean?: [number, number];
  call?: (now: number) => void;
};

type ActStep = [string, number, number, ActStepExtra?];

const pick = <T,>(arr: readonly T[]): T =>
  arr[Math.floor(Math.random() * arr.length)];

export const LivingPortrait = forwardRef<
  LivingPortraitHandle,
  LivingPortraitProps
>(({ onCapChange, onShadesChange, onStatusToast, lateNight = false }, ref) => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fallbackRef = useRef<HTMLImageElement>(null);
  const flyRef = useRef<SVGSVGElement>(null);
  const handRef = useRef<SVGSVGElement>(null);

  const apiRef = useRef<LivingPortraitHandle>({
    cycleCap: () => {},
    toggleShades: () => {},
    triggerGum: () => {},
    triggerSurprise: () => {},
    triggerWelcomeBack: () => {},
    triggerParty: () => {},
    setCardHover: () => {},
  });

  const callbacksRef = useRef({ onCapChange, onShadesChange, onStatusToast });
  callbacksRef.current = { onCapChange, onShadesChange, onStatusToast };

  useImperativeHandle(ref, () => ({
    cycleCap: () => apiRef.current.cycleCap(),
    toggleShades: () => apiRef.current.toggleShades(),
    triggerGum: () => apiRef.current.triggerGum(),
    triggerSurprise: () => apiRef.current.triggerSurprise(),
    triggerWelcomeBack: () => apiRef.current.triggerWelcomeBack(),
    triggerParty: () => apiRef.current.triggerParty(),
    setCardHover: (r) => apiRef.current.setCardHover(r),
  }));

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    const fallback = fallbackRef.current;
    const fly = flyRef.current;
    const hand = handRef.current;
    if (!wrap || !canvas || !fallback || !fly || !hand) return;

    const gl = canvas.getContext('webgl', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: true,
    });
    if (!gl) return;

    let disposed = false;
    let rafId = 0;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const OVER = 1.7;
    const N = 72;
    const M = N + 1;
    const SPAN = OVER / N;
    const ORIGIN = 0.5 - OVER / 2;
    const WOBBLE = 2.3 * 2 * Math.PI;
    const REACH = 0.085 / SPAN;
    const C = REACH * WOBBLE;
    const GAMMA = 2 * 0.14 * WOBBLE;
    const NU = 0.2 * C;

    const VS = `attribute vec2 a, d; attribute float s; varying vec2 vUv; varying float vS;
      uniform vec2 lean; uniform float overS;
      void main(){ vUv = a; vS = s; vec2 p = a + d + lean; gl_Position = vec4(vec2(p.x-.5, .5-p.y)*2./overS, 0., 1.); }`;
    const FS = `precision highp float; varying vec2 vUv; varying float vS;
      uniform sampler2D faceA, faceB, capTex, capMask, shadesTex, shadesMask;
      uniform float fade, capMix, shadesMix;
      void main(){
        if(vUv.x<0.||vUv.y<0.||vUv.x>1.||vUv.y>1.){ gl_FragColor = vec4(0.); return; }
        vec4 c = mix(texture2D(faceA,vUv), texture2D(faceB,vUv), fade);
        if(capMix > 0.001){
          float cm = texture2D(capMask, vUv).r * capMix;
          vec4 capC = texture2D(capTex, vUv);
          c = mix(c, capC, cm);
        }
        if(shadesMix > 0.001){
          float sm = texture2D(shadesMask, vUv).r * shadesMix;
          vec4 shC = texture2D(shadesTex, vUv);
          // Deepen polarized lens tint while preserving crisp 3D glass reflections
          float peak = max(shC.r, max(shC.g, shC.b));
          vec3 darkLens = shC.rgb * mix(0.42, 0.88, smoothstep(0.28, 0.65, peak));
          c = mix(c, vec4(darkLens, shC.a), sm);
        }
        if(c.a<.004){ gl_FragColor = vec4(0.); return; }
        gl_FragColor = vec4(c.rgb*vS, c.a);
      }`;

    const compileShader = (type: number, source: string) => {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      return shader;
    };

    const program = gl.createProgram();
    const vs = compileShader(gl.VERTEX_SHADER, VS);
    const fs = compileShader(gl.FRAGMENT_SHADER, FS);
    if (!program || !vs || !fs) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.useProgram(program);

    const U = {
      over_: gl.getUniformLocation(program, 'overS'),
      lean: gl.getUniformLocation(program, 'lean'),
      faceA: gl.getUniformLocation(program, 'faceA'),
      faceB: gl.getUniformLocation(program, 'faceB'),
      capTex: gl.getUniformLocation(program, 'capTex'),
      capMask: gl.getUniformLocation(program, 'capMask'),
      shadesTex: gl.getUniformLocation(program, 'shadesTex'),
      shadesMask: gl.getUniformLocation(program, 'shadesMask'),
      fade: gl.getUniformLocation(program, 'fade'),
      capMix: gl.getUniformLocation(program, 'capMix'),
      shadesMix: gl.getUniformLocation(program, 'shadesMix'),
    };
    gl.uniform1f(U.over_, OVER);
    gl.uniform1i(U.faceA, 0);
    gl.uniform1i(U.faceB, 1);
    gl.uniform1i(U.capTex, 2);
    gl.uniform1i(U.capMask, 3);
    gl.uniform1i(U.shadesTex, 4);
    gl.uniform1i(U.shadesMask, 5);

    // Damped wave-equation soft stretchy sheet
    const count = M * M;
    const ux = new Float32Array(count);
    const uy = new Float32Array(count);
    const vx = new Float32Array(count);
    const vy = new Float32Array(count);
    const rest = new Float32Array(count * 2);
    const dyn = new Float32Array(count * 3);
    const sx = new Float32Array(count);
    const sy = new Float32Array(count);

    for (let j = 0, k = 0; j < M; j++) {
      for (let i = 0; i < M; i++) {
        rest[k++] = ORIGIN + i * SPAN;
        rest[k++] = ORIGIN + j * SPAN;
      }
    }

    const idx = new Uint16Array(N * N * 6);
    for (let j = 0, k = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const a = j * M + i;
        const b = a + 1;
        const c = a + M;
        const d = c + 1;
        idx[k++] = a;
        idx[k++] = c;
        idx[k++] = b;
        idx[k++] = b;
        idx[k++] = c;
        idx[k++] = d;
      }
    }

    const restBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, restBuf);
    gl.bufferData(gl.ARRAY_BUFFER, rest, gl.STATIC_DRAW);
    const aa = gl.getAttribLocation(program, 'a');
    gl.enableVertexAttribArray(aa);
    gl.vertexAttribPointer(aa, 2, gl.FLOAT, false, 0, 0);

    const dynBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, dynBuf);
    gl.bufferData(gl.ARRAY_BUFFER, dyn, gl.DYNAMIC_DRAW);
    const ad = gl.getAttribLocation(program, 'd');
    const as = gl.getAttribLocation(program, 's');
    gl.enableVertexAttribArray(ad);
    gl.vertexAttribPointer(ad, 2, gl.FLOAT, false, 12, 0);
    gl.enableVertexAttribArray(as);
    gl.vertexAttribPointer(as, 1, gl.FLOAT, false, 12, 8);

    const idxBuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);

    type Brush = {
      u: number;
      v: number;
      list: [number, number, number, number][];
      px: number;
      py: number;
    };
    let brush: Brush | null = null;

    const takeHold = (u: number, v: number, radius = 0.22) => {
      const list: [number, number, number, number][] = [];
      for (let k = 0; k < count; k++) {
        const dx = rest[k * 2] + ux[k] - u;
        const dy = rest[k * 2 + 1] + uy[k] - v;
        const w = Math.exp(-(dx * dx + dy * dy) / (radius * radius));
        if (w > 0.02) list.push([k, w, ux[k], uy[k]]);
      }
      brush = { u, v, list, px: 0, py: 0 };
    };

    const GAP = SPAN * 0.34;
    const lineA = new Float32Array(M);
    const lineB = new Float32Array(M);
    const lineP = new Float32Array(M);
    const restX = new Float32Array(count);
    const restY = new Float32Array(count);
    for (let k = 0; k < count; k++) {
      restX[k] = rest[k * 2];
      restY[k] = rest[k * 2 + 1];
    }

    const order = (
      start: number,
      stride: number,
      field: Float32Array,
      base: Float32Array
    ) => {
      for (let i = 0; i < M; i++) {
        const k = start + i * stride;
        lineP[i] = base[k] + field[k];
      }
      lineA[0] = lineP[0];
      for (let i = 1; i < M; i++) {
        lineA[i] = Math.max(lineP[i], lineA[i - 1] + GAP);
      }
      lineB[N] = lineP[N];
      for (let i = N - 1; i >= 0; i--) {
        lineB[i] = Math.min(lineP[i], lineB[i + 1] - GAP);
      }
      for (let i = 0; i < M; i++) {
        const k = start + i * stride;
        field[k] = (lineA[i] + lineB[i]) / 2 - base[k];
      }
    };

    const untangle = () => {
      for (let pass = 0; pass < 2; pass++) {
        for (let j = 0; j < M; j++) order(j * M, 1, sx, restX);
        for (let i = 0; i < M; i++) order(i, M, sy, restY);
      }
    };

    const H = 1 / 240;
    let simLeft = 0;

    const step = (dt: number) => {
      const c2 = C * C;
      const wo2 = WOBBLE * WOBBLE;
      for (let j = 1; j < N; j++) {
        for (let i = 1; i < N; i++) {
          const k = j * M + i;
          const l = k - 1;
          const r = k + 1;
          const t = k - M;
          const b = k + M;
          const lx = ux[l] + ux[r] + ux[t] + ux[b] - 4 * ux[k];
          const ly = uy[l] + uy[r] + uy[t] + uy[b] - 4 * uy[k];
          const lvx = vx[l] + vx[r] + vx[t] + vx[b] - 4 * vx[k];
          const lvy = vy[l] + vy[r] + vy[t] + vy[b] - 4 * vy[k];
          vx[k] += (c2 * lx - wo2 * ux[k] - GAMMA * vx[k] + NU * lvx) * dt;
          vy[k] += (c2 * ly - wo2 * uy[k] - GAMMA * vy[k] + NU * lvy) * dt;
        }
      }
      if (brush) {
        for (const [k, w, u0, v0] of brush.list) {
          const K = 3000 * w;
          const D = 90 * w;
          vx[k] += ((u0 + brush.px * w - ux[k]) * K - vx[k] * D) * dt;
          vy[k] += ((v0 + brush.py * w - uy[k]) * K - vy[k] * D) * dt;
        }
      }
      for (let k = 0; k < count; k++) {
        ux[k] += vx[k] * dt;
        uy[k] += vy[k] * dt;
      }
    };

    const poke = (u: number, v: number, dx: number, dy: number, radius = 0.09) => {
      for (let k = 0; k < count; k++) {
        const ax = rest[k * 2] - u;
        const ay = rest[k * 2 + 1] - v;
        const w = Math.exp(-(ax * ax + ay * ay) / (radius * radius));
        vx[k] += dx * w;
        vy[k] += dy * w;
      }
    };

    // Texture loader
    const tex: Partial<Record<PortraitKey, WebGLTexture>> = {};
    let capMaskTex: WebGLTexture | null = null;
    let shadesMaskTex: WebGLTexture | null = null;

    const createBlankTex = () => {
      const t = gl.createTexture();
      if (!t) return null;
      gl.activeTexture(gl.TEXTURE6);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        1,
        1,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        new Uint8Array([0, 0, 0, 0])
      );
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      return t;
    };

    const blankTex = createBlankTex();
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);

    const loadImg = (name: PortraitKey): Promise<HTMLImageElement | null> =>
      new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = `/assets/portrait/${name}.png?v=4`;
      });

    const uploadTex = (name: PortraitKey, img: HTMLImageElement) => {
      if (disposed) return;
      const t = gl.createTexture();
      if (!t) return;
      gl.activeTexture(gl.TEXTURE6);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      tex[name] = t;
    };

    const uploadMaskCanvas = (sourceCanvas: HTMLCanvasElement) => {
      if (disposed) return null;
      const t = gl.createTexture();
      if (!t) return null;
      gl.activeTexture(gl.TEXTURE6);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        sourceCanvas
      );
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      return t;
    };

    const smoothstep = (edge0: number, edge1: number, x: number) => {
      const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
      return t * t * (3 - 2 * t);
    };

    const blurFloat = (src: Float32Array, size: number) => {
      const dst = new Float32Array(src.length);
      for (let y = 1; y < size - 1; y++) {
        for (let x = 1; x < size - 1; x++) {
          const i = y * size + x;
          dst[i] =
            (src[i] * 4 +
              src[i - 1] +
              src[i + 1] +
              src[i - size] +
              src[i + size] +
              src[i - size - 1] +
              src[i - size + 1] +
              src[i + size - 1] +
              src[i + size + 1]) /
            12;
        }
      }
      return dst;
    };

    // Pixel-exact cap mask derived from rest.png vs lime_cap.png
    const buildCapMask = (
      restImg: HTMLImageElement,
      limeImg: HTMLImageElement
    ) => {
      const S = 512;
      const cA = document.createElement('canvas');
      const cB = document.createElement('canvas');
      cA.width = cA.height = cB.width = cB.height = S;
      const ctxA = cA.getContext('2d', { willReadFrequently: true });
      const ctxB = cB.getContext('2d', { willReadFrequently: true });
      if (!ctxA || !ctxB) return;
      ctxA.drawImage(restImg, 0, 0, S, S);
      ctxB.drawImage(limeImg, 0, 0, S, S);
      const dA = ctxA.getImageData(0, 0, S, S).data;
      const dB = ctxB.getImageData(0, 0, S, S).data;

      let mask = new Float32Array(S * S);
      for (let y = 0; y < S; y++) {
        const v = y / S;
        if (v > 0.475) continue;
        const vFade = 1 - smoothstep(0.435, 0.475, v);
        for (let x = 0; x < S; x++) {
          const p = (y * S + x) * 4;
          const a = dB[p + 3] / 255;
          if (a < 0.05) continue;
          const dr = dB[p] - dA[p];
          const dg = dB[p + 1] - dA[p + 1];
          const db = dB[p + 2] - dA[p + 2];
          const dist = Math.hypot(dr, dg, db);
          // Also protect bright skin pixels just in case
          const restLum = (dA[p] + dA[p + 1] + dA[p + 2]) / 3;
          const darkCapGate = 1 - smoothstep(105, 150, restLum);
          mask[y * S + x] = smoothstep(26, 70, dist) * a * vFade * darkCapGate;
        }
      }
      mask = blurFloat(mask, S);

      const out = ctxA.createImageData(S, S);
      for (let i = 0; i < S * S; i++) {
        const val = Math.round(Math.max(0, Math.min(1, mask[i])) * 255);
        out.data[i * 4] = val;
        out.data[i * 4 + 1] = val;
        out.data[i * 4 + 2] = val;
        out.data[i * 4 + 3] = 255;
      }
      ctxA.putImageData(out, 0, 0);
      capMaskTex = uploadMaskCanvas(cA);
    };

    // 2D Andrew's monotone chain convex hull for hole-free rounded lens polygons
    const computeConvexHull = (points: [number, number][]) => {
      if (points.length <= 2) return points;
      const pts = [...points].sort((a, b) => (a[0] !== b[0] ? a[0] - b[0] : a[1] - b[1]));
      const cross = (
        o: [number, number],
        a: [number, number],
        b: [number, number]
      ) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
      const lower: [number, number][] = [];
      for (const p of pts) {
        while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
          lower.pop();
        }
        lower.push(p);
      }
      const upper: [number, number][] = [];
      for (let i = pts.length - 1; i >= 0; i--) {
        const p = pts[i];
        while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
          upper.pop();
        }
        upper.push(p);
      }
      lower.pop();
      upper.pop();
      return lower.concat(upper);
    };

    // Solid, hole-free sunglasses lens mask via per-lens convex hull derived from rest.png vs sunglasses.png
    const buildShadesMask = (
      restImg: HTMLImageElement,
      shadesImg: HTMLImageElement
    ) => {
      const S = 512;
      const cA = document.createElement('canvas');
      const cB = document.createElement('canvas');
      const cMask = document.createElement('canvas');
      cA.width = cA.height = cB.width = cB.height = cMask.width = cMask.height = S;
      const ctxA = cA.getContext('2d', { willReadFrequently: true });
      const ctxB = cB.getContext('2d', { willReadFrequently: true });
      const ctxM = cMask.getContext('2d', { willReadFrequently: true });
      if (!ctxA || !ctxB || !ctxM) return;

      ctxA.drawImage(restImg, 0, 0, S, S);
      ctxB.drawImage(shadesImg, 0, 0, S, S);
      const dA = ctxA.getImageData(0, 0, S, S).data;
      const dB = ctxB.getImageData(0, 0, S, S).data;

      ctxM.fillStyle = '#000000';
      ctxM.fillRect(0, 0, S, S);

      const lensRegions: [number, number][] = [
        [0.282, 0.468], // left lens
        [0.532, 0.718], // right lens
      ];

      const yStart = Math.floor(0.445 * S);
      const yEnd = Math.ceil(0.602 * S);

      for (const [uMin, uMax] of lensRegions) {
        const xStart = Math.floor(uMin * S);
        const xEnd = Math.ceil(uMax * S);
        const pts: [number, number][] = [];
        for (let y = yStart; y < yEnd; y++) {
          for (let x = xStart; x < xEnd; x++) {
            const p = (y * S + x) * 4;
            const lumA = (dA[p] + dA[p + 1] + dA[p + 2]) / 3;
            const lumB = (dB[p] + dB[p + 1] + dB[p + 2]) / 3;
            if (lumA - lumB > 34) {
              pts.push([x, y]);
            }
          }
        }
        const hull = computeConvexHull(pts);
        if (hull.length >= 3) {
          ctxM.beginPath();
          ctxM.moveTo(hull[0][0], hull[0][1]);
          for (let i = 1; i < hull.length; i++) {
            ctxM.lineTo(hull[i][0], hull[i][1]);
          }
          ctxM.closePath();
          ctxM.fillStyle = '#FFFFFF';
          ctxM.fill();
          // Tuck 1.5px cleanly under the dark black frame rim so there is zero edge gap
          ctxM.strokeStyle = '#FFFFFF';
          ctxM.lineWidth = 3;
          ctxM.lineJoin = 'round';
          ctxM.stroke();
        }
      }

      // Soft 1-pass anti-aliased feather on the rim edge
      const rawMask = ctxM.getImageData(0, 0, S, S);
      let mask = new Float32Array(S * S);
      for (let i = 0; i < S * S; i++) {
        mask[i] = rawMask.data[i * 4] / 255;
      }
      mask = blurFloat(mask, S);

      const out = ctxM.createImageData(S, S);
      for (let i = 0; i < S * S; i++) {
        const val = Math.round(Math.max(0, Math.min(1, mask[i])) * 255);
        out.data[i * 4] = val;
        out.data[i * 4 + 1] = val;
        out.data[i * 4 + 2] = val;
        out.data[i * 4 + 3] = 255;
      }
      ctxM.putImageData(out, 0, 0);
      shadesMaskTex = uploadMaskCanvas(cMask);
    };

    let alphaMap: Uint8ClampedArray | null = null;
    const buildHitMap = (img: HTMLImageElement) => {
      const a = document.createElement('canvas');
      a.width = 128;
      a.height = 128;
      const ac = a.getContext('2d', { willReadFrequently: true });
      if (!ac) return;
      ac.drawImage(img, 0, 0, 128, 128);
      alphaMap = ac.getImageData(0, 0, 128, 128).data;
    };

    // Detailed facial hit zones calibrated to Lucas's 3D head
    const SPOT = {
      nose: [0.5, 0.57] as [number, number],
      cheekR: [0.68, 0.62] as [number, number],
    };

    const zoneAt = (u: number, v: number) => {
      if (v < 0.405) return 'cap';
      if (v < 0.45) return 'brow';
      if (Math.abs(u - 0.5) < 0.045 && v >= 0.45 && v <= 0.535) return 'bridge';
      if (v >= 0.45 && v <= 0.585 && u > 0.28 && u < 0.46) return 'eyeL';
      if (v >= 0.45 && v <= 0.585 && u > 0.54 && u < 0.72) return 'eyeR';
      if (Math.abs(u - 0.5) < 0.068 && v > 0.535 && v < 0.65) return 'nose';
      if (v >= 0.65 && v <= 0.76 && Math.abs(u - 0.5) < 0.13) return 'mouth';
      return v > 0.76 ? 'chin' : 'cheek';
    };

    const ZONES = {
      hover: {
        eyeL: 'wink',
        eyeR: 'wink',
        nose: 'cross',
        mouth: 'kiss',
      } as Record<string, PortraitKey>,
      tap: {
        brow: 'angry',
        eyeL: 'ouch',
        eyeR: 'ouch',
        nose: 'act:sneeze',
        mouth: 'tongue',
        cheek: 'puff',
        chin: 'laugh',
      } as Record<string, string>,
    };

    // State (always starts with black cap: capI = -1, shadesOn = false)
    let ready = false;
    let tStart = 0;
    let last = performance.now();
    let pu = 0.5;
    let pv = 0.5;
    let onHead = false;
    let zone: string | null = null;
    let zoneSince = 0;
    let lastInput = -1e9;
    let awake = false;
    let pressed = false;
    let downAt = 0;
    let downU = 0;
    let downV = 0;
    let lastX = 0;
    let lastY = 0;
    let speed = 0;
    let shake = 0;
    let moodFace: PortraitKey | null = null;
    let moodUntil = 0;
    let cardMood: PortraitKey | null = null;
    let pulls: number[] = [];
    let lookAt: (() => [number, number]) | null = null;

    let act: ActStep[] | null = null;
    let actName: string | null = null;
    let actI = 0;
    let actT = 0;
    let rotation: string[] = [];
    let surpriseIdx = 0;
    let nextIdle = 26000;

    let faceA: PortraitKey = 'rest';
    let faceB: PortraitKey = 'rest';
    let fadeT = 0;
    let fadeMs = 1;
    let logical: PortraitKey = 'rest';
    let logicalMs = 70;
    let eyeNow: PortraitKey = 'rest';
    let eyeNowMs = 40;
    let nextBlink = 0;
    let blinkStep = -1;
    let blinkT = 0;
    let leanX = 0;
    let leanY = 0;
    let lvX = 0;
    let lvY = 0;
    let wantLean: [number, number] = [0, 0];
    let capI = -1; // -1 = black cap (default!), 0 = lime_cap, 1 = silver_cap
    let shadesOn = false;
    let capMixVal = 0;
    let shadesMixVal = 0;
    let lastCapKey: PortraitKey = 'lime_cap';
    let wantEyes: PortraitKey | null = null;

    let handHeld = false;
    let handGrip: false | 'on' | 'pull' | 'off' = false;
    let handFrom: [number, number] = [1.4, 0.9];
    let handTo: [number, number] = [1.4, 0.9];
    let flyFrom: [number, number] = [1.4, 0];
    let flyTo: [number, number] = [1.4, 0];
    let flyPos: [number, number] = [1.4, 0];
    let moveT = 0;
    let moveMs = 1;

    const place = (el: SVGSVGElement, u: number, v: number) => {
      el.style.left = `${(u - 0.5) * 100 + 50}%`;
      el.style.top = `${(v - 0.5) * 100 + 50}%`;
    };
    const moveHand = (u: number, v: number, ms: number) => (now: number) => {
      handFrom = handTo;
      handTo = [u, v];
      moveT = now;
      moveMs = ms;
    };
    const moveFly = (u: number, v: number, ms: number) => (now: number) => {
      flyFrom = flyTo;
      flyTo = [u, v];
      moveT = now;
      moveMs = ms;
    };

    const setFace = (n: PortraitKey, ms: number) => {
      logical = n;
      logicalMs = ms;
    };
    const setEye = (cell: PortraitKey, ms: number) => {
      if (tex[cell]) {
        eyeNow = cell;
        eyeNowMs = ms;
      }
    };

    const show = (n: PortraitKey, ms: number, now: number) => {
      if (!tex[n] || n === faceB) return;
      faceA = (now - fadeT) / fadeMs > 0.5 ? faceB : faceA;
      faceB = n;
      fadeT = now;
      fadeMs = Math.min(70, Math.max(1, ms));
    };

    const compose = (now: number) => {
      if (logical !== 'rest') show(logical, logicalMs, now);
      else show(eyeNow, eyeNowMs, now);
    };

    const ringFor = (dx: number, dy: number): PortraitKey => {
      const angle = (Math.atan2(-dy, dx) + Math.PI * 2) % (Math.PI * 2);
      const index = Math.round(angle / (Math.PI / 4)) % 8;
      return RING_8[index];
    };

    const flyAct = (): ActStep[] => {
      flyTo = [1.35, 0.05];
      fly.style.opacity = '1';
      lookAt = () => flyPos;
      const hop = (u: number, v: number, ms: number): ActStep => [
        'rest',
        40,
        ms,
        { call: moveFly(u, v, ms * 0.9) },
      ];
      return [
        hop(0.9, 0.24, 560),
        hop(0.12, 0.36, 600),
        hop(0.86, 0.65, 560),
        hop(...SPOT.nose, 480),
        ['cross', 70, 900, { jolt: [0.5, 0.57, 0, 0.28, 0.06] }],
        ['puff', 60, 380, { call: moveFly(1.5, -0.35, 520) }],
        ['smug', 70, 650],
      ];
    };

    const tugAct = (): ActStep[] => {
      handTo = [1.3, 0.86];
      hand.style.opacity = '1';
      hand.classList.remove('shut');
      const g = (
        u: number,
        v: number,
        ms: number,
        face: string,
        grip: false | 'on' | 'pull' | 'off'
      ): ActStep => [
        face,
        70,
        ms,
        {
          call: (now) => {
            moveHand(u, v, ms * 0.8)(now);
            handGrip = grip;
          },
        },
      ];
      return [
        g(...SPOT.cheekR, 700, 'eye:downright', false),
        g(...SPOT.cheekR, 240, 'shock', 'on'),
        g(0.95, 0.55, 540, 'ouch', 'pull'),
        g(0.86, 0.6, 240, 'ouch', 'pull'),
        g(0.96, 0.52, 240, 'ouch', 'pull'),
        g(1.4, 0.22, 850, 'dizzy', 'off'),
        ['angry', 70, 750],
      ];
    };

    const emitShockwave = (power = 1) => {
      window.dispatchEvent(
        new CustomEvent('portrait-shockwave', { detail: { power } })
      );
    };

    const STATIC_ACTS: Record<string, ActStep[]> = {
      gum: [
        ['puff', 70, 500],
        ['gum', 70, 1650],
        [
          'shock',
          45,
          520,
          {
            jolt: [0.5, 0.72, 0, -1.2, 0.28],
            call: () => {
              soundEngine.playPop();
              emitShockwave(1.25);
            },
          },
        ],
        ['laugh', 70, 820],
      ],
      sneeze: [
        ['half', 70, 260],
        ['cross', 60, 420, { lean: [0, -0.015] }],
        [
          'ouch',
          45,
          360,
          {
            jolt: [0.5, 0.62, 0, 1.45, 0.32],
            lean: [0, 0.03],
            call: () => {
              soundEngine.playSneeze();
              emitShockwave(1.15);
            },
          },
        ],
        ['dizzy', 70, 720],
        ['grin', 70, 520],
      ],
      yawn: [
        ['half', 70, 320],
        ['yawn', 70, 1200, { lean: [0, -0.012] }],
        ['closed', 70, 320],
        ['grin', 70, 460],
      ],
      welcomeBack: [
        ['shock', 45, 550, { jolt: [0.5, 0.48, 0, -0.75, 0.26] }],
        ['grin', 70, 900],
      ],
      party: [
        ['lime_cap', 55, 420, { jolt: [0.5, 0.35, 0.4, -0.4, 0.24], lean: [-0.014, -0.008] }],
        ['stars', 55, 420, { jolt: [0.5, 0.5, -0.4, 0.35, 0.24], lean: [0.014, 0.008] }],
        ['sunglasses', 55, 420, { jolt: [0.5, 0.45, 0.45, -0.3, 0.24], lean: [-0.014, 0.006] }],
        ['laugh', 55, 420, { jolt: [0.5, 0.55, -0.45, -0.35, 0.24], lean: [0.014, -0.008] }],
        ['silver_cap', 55, 420, { jolt: [0.5, 0.35, 0.4, 0.35, 0.24], lean: [-0.012, 0.008] }],
        ['tongue', 55, 420, { jolt: [0.5, 0.6, -0.4, -0.35, 0.24], lean: [0.012, -0.006] }],
        ['lime_cap', 55, 420, { jolt: [0.5, 0.35, 0.35, -0.45, 0.24], lean: [-0.014, -0.008] }],
        ['gum', 55, 520, { lean: [0, 0] }],
        [
          'shock',
          45,
          420,
          {
            jolt: [0.5, 0.7, 0, -1.25, 0.3],
            call: () => {
              soundEngine.playPop();
              emitShockwave(1.3);
            },
          },
        ],
        ['wink', 65, 560],
        ['grin', 70, 560],
      ],
      shifty: [
        ['eye:left', 60, 480],
        ['eye:right', 60, 520],
        ['eye:left', 60, 380],
        ['eye:rest', 60, 220],
      ],
      flirt: [
        ['smug', 70, 460],
        ['wink', 70, 460],
        ['kiss', 70, 680],
        ['hearts', 70, 760],
      ],
      cheeky: [
        ['wink', 70, 400],
        ['tongue', 70, 900],
        ['laugh', 70, 680],
      ],
      dizzy: [
        ['dizzy', 70, 1100, { jolt: [0.5, 0.5, 0.85, 0, 0.34] }],
        ['shock', 70, 420],
        ['laugh', 70, 600],
      ],
      wow: [
        ['stars', 70, 1100],
        ['grin', 70, 650],
      ],
      caps: [
        ['lime_cap', 70, 900],
        ['silver_cap', 70, 900],
        ['rest', 70, 260],
      ],
    };

    const ROTATION = [
      'gum',
      'fly',
      'yawn',
      'tug',
      'flirt',
      'shifty',
      'sneeze',
      'cheeky',
      'wow',
      'caps',
    ];
    const SURPRISE_LIST = [
      'gum',
      'fly',
      'tug',
      'sneeze',
      'yawn',
      'dizzy',
      'cheeky',
      'wow',
    ];

    const endAct = () => {
      act = null;
      actName = null;
      fly.style.opacity = '0';
      hand.style.opacity = '0';
      lookAt = null;
      wantEyes = null;
      wantLean = [0, 0];
      if (handHeld) {
        handHeld = false;
        handGrip = false;
        brush = null;
        hand.classList.remove('shut');
      }
    };

    const advance = (now: number) => {
      actI++;
      if (!act || actI >= act.length) {
        endAct();
        return;
      }
      const [showKey, fade, , extra] = act[actI];
      actT = now;
      if (showKey.startsWith('eye:')) {
        const cell = showKey.slice(4) as PortraitKey;
        setFace('rest', fade);
        setEye(cell, fade);
        wantEyes = cell;
      } else if (showKey === 'half' || showKey === 'closed') {
        setFace('rest', fade);
        setEye(showKey, fade);
        wantEyes = showKey;
      } else {
        wantEyes = null;
        setFace(showKey as PortraitKey, fade);
      }
      if (extra) {
        if (extra.jolt) poke(...extra.jolt);
        wantLean = extra.lean || [0, 0];
        if (extra.call) extra.call(now);
      } else {
        wantLean = [0, 0];
      }
    };

    const startAct = (name: string, now: number) => {
      endAct();
      actName = name;
      if (name === 'fly') act = flyAct();
      else if (name === 'tug') act = tugAct();
      else act = STATIC_ACTS[name] || null;
      actI = -1;
      actT = now;
      advance(now);
    };

    // Imperative external controls (Toy Bar + Social Cards)
    let wakeTimeout = 0;
    const wake = (now: number) => {
      lastInput = now;
      if (!awake) {
        awake = true;
        nextBlink = now + 1600;
        setEye('half', 70);
        wakeTimeout = window.setTimeout(() => {
          if (!disposed && awake) setEye('rest', 70);
        }, 110);
      }
      nextIdle = 24000 + Math.random() * 12000;
    };

    const cycleCapAction = () => {
      const now = performance.now();
      wake(now);
      endAct();
      soundEngine.playClick();
      capI = capI + 1 >= CAPS.length ? -1 : capI + 1;
      if (capI >= 0) lastCapKey = CAPS[capI];
      const state = CAP_STATES[capI + 1];
      callbacksRef.current.onCapChange?.(state);
      callbacksRef.current.onStatusToast?.(
        state === 'lime'
          ? pick(['Neon lime hits different.', 'Signature lime unlocked.'])
          : state === 'silver'
            ? pick(['Chrome edition. Clean.', 'Ice silver cap — sleek.'])
            : pick(['Back to classic black.', 'Stealth black cap.'])
      );
      poke(0.5, 0.28, 0, -0.45, 0.14);
    };

    const toggleShadesAction = () => {
      const now = performance.now();
      wake(now);
      endAct();
      soundEngine.playClick();
      shadesOn = !shadesOn;
      callbacksRef.current.onShadesChange?.(shadesOn);
      callbacksRef.current.onStatusToast?.(
        shadesOn
          ? pick(['Shades on. Too bright in here.', 'Studio boss mode activated.'])
          : pick(['Alright, eyes back out.', 'Clear vision restored.'])
      );
      poke(0.5, 0.5, 0, -0.35, 0.12);
    };

    const triggerGumAction = () => {
      const now = performance.now();
      wake(now);
      if (actName === 'gum' && act && actI <= 1) {
        // Pop the bubble immediately!
        actI = 1;
        advance(now);
        callbacksRef.current.onStatusToast?.('POP! Right in my face.');
        return;
      }
      soundEngine.playStretch();
      startAct('gum', now);
      callbacksRef.current.onStatusToast?.('Bet you can’t pop it — tap me.');
    };

    const triggerSurpriseAction = () => {
      const now = performance.now();
      wake(now);
      soundEngine.playClick();
      const name = SURPRISE_LIST[surpriseIdx % SURPRISE_LIST.length];
      surpriseIdx++;
      startAct(name, now);
      const labels: Record<string, string> = {
        gum: 'Bet you can’t pop it — tap me.',
        fly: 'Wait... is there a fly on my nose?',
        tug: 'Hey! Who’s pulling my cheek?!',
        sneeze: 'Achoo! Bless me.',
        yawn: 'Too much caffeine, too little sleep.',
        dizzy: 'Whoa... the room is spinning!',
        cheeky: 'Blehhh 😜',
        wow: 'Whoa, pure inspiration!',
      };
      callbacksRef.current.onStatusToast?.(labels[name] || 'Surprise!');
    };

    const triggerWelcomeBackAction = () => {
      const now = performance.now();
      wake(now);
      soundEngine.playWelcomeBack();
      startAct('welcomeBack', now);
      callbacksRef.current.onStatusToast?.('Hey, you came back! 👀');
    };

    const triggerPartyAction = () => {
      const now = performance.now();
      wake(now);
      soundEngine.playPartyChime();
      emitShockwave(1.1);
      startAct('party', now);
    };

    apiRef.current = {
      cycleCap: cycleCapAction,
      toggleShades: toggleShadesAction,
      triggerGum: triggerGumAction,
      triggerSurprise: triggerSurpriseAction,
      triggerWelcomeBack: triggerWelcomeBackAction,
      triggerParty: triggerPartyAction,
      setCardHover: (reaction) => {
        const now = performance.now();
        wake(now);
        if (reaction) {
          endAct();
          cardMood = reaction;
        } else {
          if (cardMood) {
            cardMood = null;
            moodFace = 'grin';
            moodUntil = now + 450;
          }
        }
      },
    };

    // Input mapping
    const toUv = (x: number, y: number): [number, number] => {
      const r = canvas.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return [0.5, 0.5];
      return [
        ((x - r.left) / r.width - 0.5) * OVER + 0.5,
        ((y - r.top) / r.height - 0.5) * OVER + 0.5,
      ];
    };

    const solid = (u: number, v: number) =>
      Boolean(
        alphaMap &&
          u >= 0 &&
          v >= 0 &&
          u < 1 &&
          v < 1 &&
          alphaMap[(((v * 128) | 0) * 128 + ((u * 128) | 0)) * 4 + 3] > 40
      );

    let lastCursorState: 'idle' | 'grab' | 'grabbing' = 'idle';
    const emitCursor = (next: 'idle' | 'grab' | 'grabbing') => {
      if (next === lastCursorState) return;
      lastCursorState = next;
      window.dispatchEvent(
        new CustomEvent('portrait-cursor', { detail: { state: next } })
      );
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      [pu, pv] = toUv(e.clientX, e.clientY);
      speed += Math.hypot(dx, dy) * 0.004;
      wake(now);

      onHead = solid(pu, pv);
      const z = onHead ? zoneAt(pu, pv) : null;
      if (z !== zone) {
        zone = z;
        zoneSince = now;
      }
      wrap.style.cursor = pressed ? 'grabbing' : onHead ? 'grab' : '';
      emitCursor(pressed ? 'grabbing' : onHead ? 'grab' : 'idle');

      if (onHead && !pressed) {
        poke(pu, pv, dx * 0.00038, dy * 0.00038, 0.075);
      }
      if (pressed && brush) {
        let px = pu - brush.u;
        let py = pv - brush.v;
        const L = Math.hypot(px, py);
        const lim = 0.24;
        if (L > 0) {
          const k = (lim * (1 - Math.exp(-L / lim))) / L;
          px *= k;
          py *= k;
        }
        brush.px = px;
        brush.py = py;
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      const now = performance.now();
      const [u, v] = toUv(e.clientX, e.clientY);
      if (!solid(u, v)) return;
      wake(now);

      // If bubblegum is inflated, tapping pops it!
      if (actName === 'gum' && act && actI <= 1) {
        actI = 1;
        advance(now);
        callbacksRef.current.onStatusToast?.('POP! Right in my face.');
        e.preventDefault();
        return;
      }

      endAct();
      pressed = true;
      emitCursor('grabbing');
      soundEngine.playStretch();
      downAt = now;
      downU = u;
      downV = v;
      takeHold(u, v);
      moodFace = null;
      try {
        wrap.setPointerCapture(e.pointerId);
      } catch {
        // ignore synthetic events
      }
      e.preventDefault();
    };

    let mouthTapCount = 0;

    const onRelease = () => {
      if (!pressed) return;
      const now = performance.now();
      const L = brush ? Math.hypot(brush.px, brush.py) : 0;
      const z = zoneAt(downU, downV);
      const held = now - downAt;
      pressed = false;
      brush = null;
      wrap.style.cursor = onHead ? 'grab' : '';
      emitCursor(onHead ? 'grab' : 'idle');
      pulls = pulls.filter((t) => now - t < 14000);

      if (L < 0.03 && held < 380) {
        if (z === 'cap') {
          cycleCapAction();
        } else if (z === 'bridge') {
          toggleShadesAction();
        } else if (z === 'mouth') {
          mouthTapCount++;
          if (mouthTapCount % 2 === 0) {
            triggerGumAction();
          } else {
            moodFace = 'tongue';
            moodUntil = now + 1150;
            poke(downU, downV, 0, 0.5, 0.07);
            callbacksRef.current.onStatusToast?.(
              pick(['Blehhh 😜', 'Tap again for a trick...'])
            );
          }
        } else {
          const reaction = ZONES.tap[z] || 'grin';
          if (reaction.startsWith('act:')) {
            startAct(reaction.slice(4), now);
            callbacksRef.current.onStatusToast?.('Achoo! Bless me.');
          } else {
            moodFace = reaction as PortraitKey;
            moodUntil = now + 1150;
            poke(downU, downV, 0, 0.55, 0.07);
            const tapLines: Record<string, string> = {
              brow: 'Hey, watch the forehead!',
              eyeL: 'Ouch! Right in the eye!',
              eyeR: 'Ouch! Right in the eye!',
              cheek: 'Holding my breath...',
              chin: 'Haha, that tickles!',
            };
            if (tapLines[z]) {
              callbacksRef.current.onStatusToast?.(tapLines[z]);
            }
          }
        }
        return;
      }

      pulls.push(now);
      const n = pulls.length;
      soundEngine.playBoing(0.75 + L * 3);
      if (L > 0.085) {
        emitShockwave(Math.min(1.5, 0.65 + L * 4));
      }
      moodFace =
        n >= 5 ? 'angry' : L > 0.16 ? 'dizzy' : L > 0.08 ? 'laugh' : 'smug';
      moodUntil = now + (n >= 5 ? 2200 : 900 + L * 2400);
      if (n >= 5) {
        callbacksRef.current.onStatusToast?.('Okay, okay! Hands off! 😤');
      } else if (L > 0.14) {
        callbacksRef.current.onStatusToast?.(
          pick(['Whoa, easy on the cheeks!', 'Careful, I’m stretchy!'])
        );
      }
    };

    const onPointerLeave = () => {
      zone = null;
      onHead = false;
      emitCursor('idle');
    };

    const onBtnEnter = () => {
      cardMood = 'hearts';
    };
    const onBtnLeave = () => {
      if (cardMood === 'hearts') {
        cardMood = null;
        moodFace = 'grin';
        moodUntil = performance.now() + 650;
      }
    };

    const ctaButtons = Array.from(document.querySelectorAll('.contact-btn'));
    ctaButtons.forEach((b) => {
      b.addEventListener('pointerenter', onBtnEnter);
      b.addEventListener('pointerleave', onBtnLeave);
    });

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    wrap.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onRelease);
    window.addEventListener('pointercancel', onRelease);
    window.addEventListener('pointerleave', onPointerLeave);

    let visible = true;
    const io = new IntersectionObserver(
      (es) => {
        visible = es[0]?.isIntersecting ?? true;
      },
      { threshold: 0 }
    );
    io.observe(canvas);

    const ro = new ResizeObserver(() => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
    });
    ro.observe(canvas);

    const frame = (now: number) => {
      if (disposed) return;
      rafId = requestAnimationFrame(frame);
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      if (!ready || !visible) return;

      const f = (r: number) => 1 - Math.exp(-dt * r);
      speed *= Math.exp(-dt * 6);
      shake += ((speed > 1.5 ? 1 : 0) - shake) * f(speed > 1.5 ? 1.25 : 0.9);

      if (act) {
        if (now - actT > act[actI][2]) advance(now);
      } else if (
        !reduced &&
        !pressed &&
        !cardMood &&
        tStart &&
        now - Math.max(lastInput, tStart) > nextIdle
      ) {
        if (!rotation.length) rotation = [...ROTATION];
        startAct(rotation.shift()!, now);
        lastInput = now;
        nextIdle = 24000 + Math.random() * 12000;
        if (!awake) wake(now);
      }

      // Moving props
      const mk = Math.min(1, (now - moveT) / moveMs);
      const me = mk * mk * (3 - 2 * mk);
      flyPos = [
        flyFrom[0] +
          (flyTo[0] - flyFrom[0]) * me +
          Math.sin(now * 0.02) * 0.012 * (1 - (mk >= 1 ? 0.85 : 0)),
        flyFrom[1] +
          (flyTo[1] - flyFrom[1]) * me +
          Math.cos(now * 0.027) * 0.012 * (1 - (mk >= 1 ? 0.85 : 0)),
      ];
      place(fly, flyPos[0], flyPos[1]);

      const hp: [number, number] = [
        handFrom[0] + (handTo[0] - handFrom[0]) * me,
        handFrom[1] + (handTo[1] - handFrom[1]) * me,
      ];
      place(hand, hp[0], hp[1]);
      if (handGrip === 'on' && !handHeld) {
        takeHold(hp[0], hp[1], 0.22);
        handHeld = true;
        hand.classList.add('shut');
        handGrip = 'pull';
      }
      if (handHeld && brush) {
        brush.px = hp[0] - brush.u;
        brush.py = hp[1] - brush.v;
      }
      if (handGrip === 'off' && handHeld) {
        handHeld = false;
        brush = null;
        hand.classList.remove('shut');
        handGrip = false;
      }

      // Expression state machine
      let want: PortraitKey | null = 'rest';
      const pull = brush ? Math.hypot(brush.px, brush.py) : 0;
      if (act) want = null;
      else if (pressed)
        want =
          pull > 0.14
            ? 'ouch'
            : pull > 0.02 || zoneAt(downU, downV) !== 'cap'
              ? 'shock'
              : 'rest';
      else if (cardMood) want = cardMood;
      else if (moodFace && now < moodUntil) want = moodFace;
      else if (shake > 0.62) want = 'dizzy';
      else if (zone && now - zoneSince > 80 && ZONES.hover[zone])
        want = ZONES.hover[zone];

      if (want) setFace(want, want === 'rest' ? 70 : 55);

      const neutral = logical === 'rest';
      if (neutral) {
        if (wantEyes) {
          setEye(wantEyes, 60);
        } else if (!awake) {
          setEye('closed', 70);
        } else if (blinkStep >= 0) {
          const s = ((now - blinkT) / 62) | 0;
          if (s !== blinkStep) {
            blinkStep = s;
            if (s === 0) setEye('half', 20);
            else if (s === 1) setEye('closed', 20);
            else if (s === 2) setEye('half', 20);
            else blinkStep = -1;
          }
        } else {
          const target: [number, number] = lookAt
            ? [lookAt()[0] - 0.5, lookAt()[1] - 0.5]
            : [pu - 0.5, pv - 0.5];
          setEye(
            Math.hypot(target[0], target[1]) < 0.13
              ? 'rest'
              : ringFor(target[0], target[1]),
            50
          );
          if (now > nextBlink) {
            blinkStep = 0;
            blinkT = now;
            setEye('half', 20);
            nextBlink = now + 2200 + Math.random() * 3400;
          }
        }
      }

      compose(now);

      // Head lean toward cursor/pull
      const tx =
        (pressed || handHeld
          ? brush
            ? brush.px * 0.16
            : 0
          : awake
            ? (pu - 0.5) * 0.014
            : 0) +
        wantLean[0] +
        Math.sin(now * 0.0009) * 0.0015;
      const ty =
        (pressed || handHeld
          ? brush
            ? brush.py * 0.16
            : 0
          : awake
            ? (pv - 0.5) * 0.01
            : 0) +
        wantLean[1] +
        Math.sin(now * 0.0013) * 0.0022;
      lvX += ((tx - leanX) * 70 - lvX * 8) * dt;
      lvY += ((ty - leanY) * 70 - lvY * 8) * dt;
      leanX += lvX * dt;
      leanY += lvY * dt;

      // Fixed 1/240s elastic physics step
      simLeft += dt;
      let steps = 0;
      while (simLeft >= H && steps < 9) {
        step(H);
        simLeft -= H;
        steps++;
      }
      if (steps === 9) simLeft = 0;

      for (let j = 0; j < M; j++) {
        for (let i = 0; i < M; i++) {
          const k = j * M + i;
          const edge = i === 0 || j === 0 || i === N || j === N;
          sx[k] = edge
            ? ux[k]
            : (ux[k] * 4 + ux[k - 1] + ux[k + 1] + ux[k - M] + ux[k + M]) / 8;
          sy[k] = edge
            ? uy[k]
            : (uy[k] * 4 + uy[k - 1] + uy[k + 1] + uy[k - M] + uy[k + M]) / 8;
        }
      }
      untangle();

      for (let k = 0, o = 0; k < count; k++) {
        dyn[o++] = sx[k];
        dyn[o++] = sy[k];
        const r = k % M;
        const c = (k / M) | 0;
        let sh = 1;
        if (r > 0 && r < N && c > 0 && c < N) {
          sh = Math.max(
            0.86,
            Math.min(
              1.16,
              1 - (sx[k + 1] - sx[k - 1] + (sy[k + M] - sy[k - M])) * 1.8
            )
          );
        }
        dyn[o++] = sh;
      }

      gl.bindBuffer(gl.ARRAY_BUFFER, dynBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, dyn);

      // Smooth real-time shader blend for persistent Cap color & Dark Shades
      const actOverridesCap =
        actName === 'party' || actName === 'caps';
      const wantCapMix =
        !actOverridesCap && capI >= 0 && capMaskTex && tex[CAPS[capI]] ? 1 : 0;
      // Keep persistent shades on during stretches, cap changes, mouth/cheek reactions, and idle;
      // only temporarily lift shades for eye-centric card hovers like stars/wink or party act
      const eyeShowcaseActive =
        cardMood === 'stars' ||
        cardMood === 'wink' ||
        actName === 'party';
      const wantShadesMix =
        shadesOn &&
        !eyeShowcaseActive &&
        shadesMaskTex &&
        tex.sunglasses
          ? 1
          : 0;
      capMixVal += (wantCapMix - capMixVal) * f(26);
      shadesMixVal += (wantShadesMix - shadesMixVal) * f(26);

      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex[faceA] || tex.rest || null);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, tex[faceB] || tex.rest || null);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(
        gl.TEXTURE_2D,
        (capI >= 0 ? tex[CAPS[capI]] : tex[lastCapKey]) || tex.rest || blankTex
      );
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, capMaskTex || blankTex);
      gl.activeTexture(gl.TEXTURE4);
      gl.bindTexture(gl.TEXTURE_2D, tex.sunglasses || tex.rest || blankTex);
      gl.activeTexture(gl.TEXTURE5);
      gl.bindTexture(gl.TEXTURE_2D, shadesMaskTex || blankTex);

      gl.uniform1f(U.fade, Math.min(1, (now - fadeT) / fadeMs));
      gl.uniform1f(U.capMix, capMixVal);
      gl.uniform1f(U.shadesMix, shadesMixVal);
      gl.uniform2f(U.lean, leanX, leanY);
      gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
    };

    (async () => {
      const base = await loadImg('rest');
      if (!base || disposed) return;
      uploadTex('rest', base);
      buildHitMap(base);

      const closedImg = await loadImg('closed');
      if (closedImg && !disposed) uploadTex('closed', closedImg);
      const halfImg = await loadImg('half');
      if (halfImg && !disposed) uploadTex('half', halfImg);

      if (disposed) return;
      fallback.style.visibility = 'hidden';
      ready = true;
      tStart = performance.now();
      rafId = requestAnimationFrame(frame);

      const remaining = PORTRAIT_ASSETS.filter(
        (n) => n !== 'rest' && n !== 'closed' && n !== 'half'
      );
      let cursor = 0;
      await Promise.all(
        Array.from({ length: 6 }, async () => {
          while (cursor < remaining.length && !disposed) {
            const name = remaining[cursor++];
            const img = await loadImg(name);
            if (img && !disposed) {
              uploadTex(name, img);
              if (name === 'lime_cap') buildCapMask(base, img);
              if (name === 'sunglasses') buildShadesMask(base, img);
            }
          }
        })
      );

      // Late Night Mode (00:00–05:59): open with a sleepy yawn once textures are loaded
      if (!disposed && lateNight && !pressed && !act) {
        startAct('yawn', performance.now());
      }
    })();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      clearTimeout(wakeTimeout);
      window.removeEventListener('pointermove', onPointerMove);
      wrap.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onRelease);
      window.removeEventListener('pointercancel', onRelease);
      window.removeEventListener('pointerleave', onPointerLeave);
      ctaButtons.forEach((b) => {
        b.removeEventListener('pointerenter', onBtnEnter);
        b.removeEventListener('pointerleave', onBtnLeave);
      });
      io.disconnect();
      ro.disconnect();
      fallback.style.visibility = 'visible';
    };
  }, []);

  return (
    <div className="hero-portrait-wrap" id="magnetWrap" ref={wrapRef}>
      <FadeIn delay={0.45} y={30} className="hero-portrait-inner">
        <img
          ref={fallbackRef}
          id="faceFallback"
          src="/assets/portrait/rest.png?v=4"
          alt="Lucas Batista interactive 3D portrait"
          draggable={false}
        />
        <canvas ref={canvasRef} id="faceGl" aria-hidden="true" />
        <div id="faceProps" aria-hidden="true">
          <svg ref={flyRef} id="faceFly" viewBox="0 0 32 32">
            <path
              className="wing"
              d="M15 15C12 9.500 4.500 8.500 2 13c2.500 4.500 10 4.500 13 2z"
            />
            <path
              className="wing r"
              d="M17 15c3-5.500 10.500-6.500 13-2-2.500 4.500-10 4.500-13 2z"
            />
            <ellipse cx="16" cy="19.500" rx="4" ry="6.500" />
            <circle cx="16" cy="11.500" r="3.300" />
          </svg>
          <svg ref={handRef} id="faceHand" viewBox="0 0 32 32">
            <path
              className="open"
              d="M10.500 16.500V8.200a1.800 1.800 0 0 1 3.600 0V14v-8a1.800 1.800 0 0 1 3.600 0V14 7a1.800 1.800 0 0 1 3.600 0v8-5a1.800 1.800 0 0 1 3.600 0v10.500c0 5-3.400 8.500-8.400 8.500-3.600 0-5.700-1.600-7.600-4.600l-3.500-5.600c-.6-1 .1-2.200 1.200-2.400 1-.2 1.900.2 2.600 1z"
            />
            <path
              className="grab"
              d="M10.500 17v-3.300a1.800 1.800 0 0 1 3.600 0V14v-1.800a1.800 1.800 0 0 1 3.600 0V14v-1.300a1.800 1.800 0 0 1 3.600 0V14v-.3a1.800 1.800 0 0 1 3.600 0v6.800c0 5-3.400 8.500-8.400 8.500-3.600 0-5.700-1.600-7.600-4.600l-2.300-3.700c-.6-1 .1-2.200 1.200-2.400 1-.2 1.900.2 2.700 1z"
            />
          </svg>
        </div>
      </FadeIn>
    </div>
  );
});

LivingPortrait.displayName = 'LivingPortrait';
