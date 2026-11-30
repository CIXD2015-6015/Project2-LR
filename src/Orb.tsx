import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import * as THREE from "three";
import {
  displayedHue,
  dampedRippleResponse,
  energyResponse,
  energyAnimationRate,
  glbPulseDurationSeconds,
  interpretMood,
  shapeFormResponse,
  shapeMotionResponse,
  type MoodSettings,
} from "./mood";

const vertexShader = `
uniform float uLiquidTime;
uniform float uShapeTime;
uniform float uShape;
uniform float uShapeMotion;
uniform float uEnergy;
varying vec3 vPosition;
varying vec3 vLocal;
varying vec3 vSurfaceNormal;
float hash(vec3 p) {
  p = fract(p * .3183099 + vec3(.1,.2,.3));
  p *= 17.0;
  return fract(p.x*p.y*p.z*(p.x+p.y+p.z));
}
float noise(vec3 p) {
  vec3 i=floor(p), f=fract(p);
  f=f*f*(3.0-2.0*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),
    mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
    mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),
    mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
}
vec3 deform(vec3 p) {
  float liquidTime=uLiquidTime;
  float shapePhase=uShapeTime;
  vec3 shapeOffset=vec3(shapePhase*.12,-shapePhase*.16,shapePhase*.14);
  float baseVariation=noise(p*2.4+shapeOffset);
  float formSignal=5.19*abs(p.x*p.y*p.z)*mix(.78,1.0,baseVariation);
  float form=pow(max(formSignal,0.0),1.0+uShape*5.0);
  float detailFrequency=mix(2.5,5.5,uShape);
  float detailNoise=noise(p*detailFrequency+vec3(-shapePhase*.12,shapePhase*.15,-shapePhase*.13));
  float unevenSpikes=pow(detailNoise,1.2+uShape*1.2);
  float pinches=pow(max(1.0-detailNoise,0.0),4.0);
  float organic=(noise(p*1.8)-.5)*uShape*.06;
  float radius=1.0+uShape*.12+form*uShape*.66+unevenSpikes*uShape*.18
    +organic-pinches*uShape*.1;
  radius+=sin(liquidTime*.9)*uEnergy*(.05+uShapeMotion*.035);
  float motion=uEnergy*uShapeMotion;
  float liquid=noise(p*3.4+vec3(liquidTime*.5,liquidTime*.32,-liquidTime*.4));
  float fluidWave=sin(p.x*3.2+sin(p.y*2.7+liquidTime*.5)+p.z*2.6-liquidTime*.4)
    * cos(p.y*2.4-p.z*2.1+liquidTime*.3);
  float ripple=(liquid-.5)*.45+fluidWave*.11;
  float softness=.01;
  float smoothRipple=.65*ripple+.35*(sqrt(ripple*ripple+softness*softness)-softness);
  radius+=motion*smoothRipple;
  return p*radius;
}
void main() {
  vec3 p=normalize(position);
  vec3 displaced=deform(p);
  vec3 tangent=normalize(cross(p,abs(p.y)>.9?vec3(1.,0.,0.):vec3(0.,1.,0.)));
  vec3 bitangent=normalize(cross(p,tangent));
  vec3 a=deform(normalize(p+tangent*.006))-deform(normalize(p-tangent*.006));
  vec3 b=deform(normalize(p+bitangent*.006))-deform(normalize(p-bitangent*.006));
  vSurfaceNormal=normalMatrix*normalize(cross(a,b));
  vLocal=displaced;
  vec4 viewPosition=modelViewMatrix*vec4(displaced,1.0);
  vPosition=viewPosition.xyz;
  gl_Position=projectionMatrix*viewPosition;
}`;

const fragmentShader = `
uniform float uHue;
uniform float uTime;
uniform float uEnergy;
uniform float uMulti;
varying vec3 vPosition;
varying vec3 vLocal;
varying vec3 vSurfaceNormal;
vec3 hsv(vec3 c) {
  vec3 p=abs(fract(c.xxx+vec3(0.,2./3.,1./3.))*6.-3.);
  return c.z*mix(vec3(1.),clamp(p-1.,0.,1.),c.y);
}
void main() {
  vec3 n=normalize(vSurfaceNormal);
  if(!gl_FrontFacing) n=-n;
  vec3 v=normalize(-vPosition);
  float facing=max(dot(n,v),0.);
  vec3 r=reflect(-v,n);
  float warp=sin(vLocal.y*2.6+uTime*.34)+cos(vLocal.z*2.2-uTime*.27);
  float flow=sin(vLocal.x*2.8+warp*1.2+vLocal.z*1.7-uTime*.42)
    +.55*sin(vLocal.y*3.8-vLocal.z*2.1+uTime*.31);
  float hue=uHue+flow*mix(.055,.085,uMulti)
    +(1.-facing)*mix(.012,.025,uMulti)+n.y*mix(.006,.012,uMulti);
  float redEndpoint=1.-smoothstep(.012,.08,min(uHue,1.-uHue));
  float pinkEndpoint=smoothstep(.82,.92,uHue);
  float saturation=mix(.78,.96,redEndpoint);
  saturation=mix(saturation,.62,pinkEndpoint);
  float brightness=mix(.98,.93,redEndpoint);
  brightness=mix(brightness,1.,pinkEndpoint);
  vec3 color=hsv(vec3(hue,saturation,brightness));
  float accentSaturation=mix(.82,saturation,.75);
  vec3 secondAccent=hsv(vec3(uHue-.25+flow*.035,accentSaturation,brightness));
  vec3 thirdAccent=hsv(vec3(uHue+.25+flow*.035,accentSaturation,brightness));
  color=mix(color,secondAccent,smoothstep(.35,1.1,-flow)*.42);
  color=mix(color,thirdAccent,smoothstep(.35,1.1,flow)*.32*uMulti);
  float light=.25+.48*max(dot(n,normalize(vec3(-.6,.9,1.))),0.)
    +.24*max(dot(n,normalize(vec3(.8,-.3,.7))),0.);
  vec3 result=color*light;
  float softbox=pow(max(dot(r,normalize(vec3(-.65,1.1,1.7))),0.),28.);
  float ribbon=pow(max(dot(r,normalize(vec3(.8,.3,1.))),0.),45.);
  float rim=pow(1.-facing,3.);
  result+=hsv(vec3(uHue-.02*uMulti,.13,1.))*softbox*.9;
  result+=hsv(vec3(uHue-.12*uMulti,.55,1.))*ribbon*.7;
  result+=hsv(vec3(uHue-.25*uMulti,.55,1.))*rim*.42;
  float sheen=pow(max(dot(n,normalize(vec3(-.9,-.5,.65))),0.),3.);
  result+=hsv(vec3(uHue-.29*uMulti,.70,1.))*sheen*.45;
  float energyPulse=.5+.5*sin(uTime*1.35);
  result+=hsv(vec3(uHue+.04*uMulti,.58,1.))*rim*uEnergy*(.03+.16*energyPulse);
  result=pow(result,vec3(.96));
  gl_FragColor=vec4(result,1.);
}`;

function fract(value: number) {
  return value - Math.floor(value);
}

function hash3(x: number, y: number, z: number) {
  const px = fract(x * 0.3183099 + 0.1) * 17;
  const py = fract(y * 0.3183099 + 0.2) * 17;
  const pz = fract(z * 0.3183099 + 0.3) * 17;
  return fract(px * py * pz * (px + py + pz));
}

function noise3(x: number, y: number, z: number) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const curve = (value: number) => value * value * (3 - 2 * value);
  const fx = curve(fract(x));
  const fy = curve(fract(y));
  const fz = curve(fract(z));
  const mix = (a: number, b: number, amount: number) => a + (b - a) * amount;
  const row = (dz: number, dy: number) =>
    mix(hash3(ix, iy + dy, iz + dz), hash3(ix + 1, iy + dy, iz + dz), fx);
  return mix(mix(row(0, 0), row(0, 1), fy), mix(row(1, 0), row(1, 1), fy), fz);
}

async function exportOrbStl(settings: MoodSettings) {
  const { STLExporter } = await import("three/addons/exporters/STLExporter.js");
  const shape = shapeFormResponse(settings.shape);
  const energy = energyResponse(settings.energy);
  const shapeMotion = shapeMotionResponse(settings.shape);
  const motion = energy * shapeMotion;
  const geometry = new THREE.SphereGeometry(1, 128, 96);
  const material = new THREE.MeshBasicMaterial();
  const positions = geometry.getAttribute("position");

  try {
    for (let i = 0; i < positions.count; i += 1) {
      const x = positions.getX(i);
      const y = positions.getY(i);
      const z = positions.getZ(i);
      const baseVariation = noise3(x * 2.4, y * 2.4, z * 2.4);
      const formSignal = 5.19 * Math.abs(x * y * z) * THREE.MathUtils.lerp(0.78, 1, baseVariation);
      const form = Math.pow(Math.max(formSignal, 0), 1 + shape * 5);
      const detailFrequency = THREE.MathUtils.lerp(2.5, 5.5, shape);
      const detailNoise = noise3(x * detailFrequency, y * detailFrequency, z * detailFrequency);
      const unevenSpikes = Math.pow(detailNoise, 1.2 + shape * 1.2);
      const pinches = Math.pow(Math.max(1 - detailNoise, 0), 4);
      const organic = (noise3(x * 1.8, y * 1.8, z * 1.8) - 0.5) * shape * 0.06;
      const liquid = noise3(x * 3.4, y * 3.4, z * 3.4);
      const fluidWave =
        Math.sin(x * 3.2 + Math.sin(y * 2.7) + z * 2.6) * Math.cos(y * 2.4 - z * 2.1);
      const ripple = (liquid - 0.5) * 0.45 + fluidWave * 0.11;
      const radius =
        1 +
        shape * 0.12 +
        form * shape * 0.66 +
        unevenSpikes * shape * 0.18 +
        organic -
        pinches * shape * 0.1 +
        motion * dampedRippleResponse(ripple);
      positions.setXYZ(i, x * radius, y * radius, z * radius);
    }

    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.updateMatrixWorld(true);
    const output = new STLExporter().parse(mesh, { binary: true });
    return new Blob([output], { type: "model/stl" });
  } finally {
    geometry.dispose();
    material.dispose();
  }
}

function smoothStep(value: number, lower: number, upper: number) {
  const amount = THREE.MathUtils.clamp((value - lower) / (upper - lower), 0, 1);
  return amount * amount * (3 - 2 * amount);
}

function smoothSphereSeam(
  geometry: THREE.BufferGeometry,
  widthSegments: number,
  heightSegments: number,
) {
  const normals = geometry.getAttribute("normal");
  const rowLength = widthSegments + 1;
  for (let row = 0; row <= heightSegments; row += 1) {
    const first = row * rowLength;
    const last = first + widthSegments;
    const normal = new THREE.Vector3(
      normals.getX(first) + normals.getX(last),
      normals.getY(first) + normals.getY(last),
      normals.getZ(first) + normals.getZ(last),
    ).normalize();
    normals.setXYZ(first, normal.x, normal.y, normal.z);
    normals.setXYZ(last, normal.x, normal.y, normal.z);
  }
  normals.needsUpdate = true;
}

function createOrbColorTexture(baseHue: number, multi: boolean) {
  const width = 512;
  const height = 256;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not prepare the 3D model color texture.");

  const image = context.createImageData(width, height);
  const color = new THREE.Color();
  const secondAccent = new THREE.Color();
  const thirdAccent = new THREE.Color();
  const redEndpoint = 1 - smoothStep(Math.min(baseHue, 1 - baseHue), 0.012, 0.08);
  const pinkEndpoint = smoothStep(baseHue, 0.82, 0.92);
  let saturation = THREE.MathUtils.lerp(0.78, 0.96, redEndpoint);
  saturation = THREE.MathUtils.lerp(saturation, 0.62, pinkEndpoint);
  let brightness = THREE.MathUtils.lerp(0.98, 0.93, redEndpoint);
  brightness = THREE.MathUtils.lerp(brightness, 1, pinkEndpoint);
  const accentSaturation = THREE.MathUtils.lerp(0.82, saturation, 0.75);

  for (let y = 0; y < height; y += 1) {
    const theta = (y / (height - 1)) * Math.PI;
    for (let x = 0; x < width; x += 1) {
      const phi = (x / (width - 1)) * Math.PI * 2;
      const nx = -Math.cos(phi) * Math.sin(theta);
      const ny = Math.cos(theta);
      const nz = Math.sin(phi) * Math.sin(theta);
      const warp = Math.sin(ny * 2.6) + Math.cos(nz * 2.2);
      const flow =
        Math.sin(nx * 2.8 + warp * 1.2 + nz * 1.7) + 0.55 * Math.sin(ny * 3.8 - nz * 2.1);
      const facing = Math.max(nz, 0);
      const hue =
        baseHue +
        flow * (multi ? 0.085 : 0.055) +
        (1 - facing) * (multi ? 0.025 : 0.012) +
        ny * (multi ? 0.012 : 0.006);

      color.setHSL(fract(hue), saturation, 0.5).multiplyScalar(brightness).convertLinearToSRGB();
      secondAccent
        .setHSL(fract(baseHue - 0.25 + flow * 0.035), accentSaturation, 0.5)
        .multiplyScalar(brightness)
        .convertLinearToSRGB();
      thirdAccent
        .setHSL(fract(baseHue + 0.25 + flow * 0.035), accentSaturation, 0.5)
        .multiplyScalar(brightness)
        .convertLinearToSRGB();
      color.lerp(secondAccent, smoothStep(-flow, 0.35, 1.1) * 0.42);
      if (multi) color.lerp(thirdAccent, smoothStep(flow, 0.35, 1.1) * 0.32);
      const offset = (y * width + x) * 4;
      image.data[offset] = Math.round(THREE.MathUtils.clamp(color.r, 0, 1) * 255);
      image.data[offset + 1] = Math.round(THREE.MathUtils.clamp(color.g, 0, 1) * 255);
      image.data[offset + 2] = Math.round(THREE.MathUtils.clamp(color.b, 0, 1) * 255);
      image.data[offset + 3] = 255;
    }
    const first = y * width * 4;
    const last = (y * width + width - 1) * 4;
    image.data.set(image.data.subarray(first, first + 4), last);
  }

  context.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

async function exportOrbGlb(settings: MoodSettings) {
  const { GLTFExporter } = await import("three/addons/exporters/GLTFExporter.js");
  const shape = shapeFormResponse(settings.shape);
  const energy = energyResponse(settings.energy);
  const shapeMotion = shapeMotionResponse(settings.shape);
  const motion = energy * shapeMotion;
  const displayedColor = displayedHue(settings) / 360;
  const colorTexture = createOrbColorTexture(displayedColor, settings.multi);
  const geometry = new THREE.SphereGeometry(1, 64, 48);
  const sourcePositions = geometry.getAttribute("position");
  let baseNormals = geometry.getAttribute("normal");
  const positionTargets: THREE.BufferAttribute[] = [];
  const normalTargets: THREE.BufferAttribute[] = [];
  const frameCount = 24;
  const loopDurationSeconds = glbPulseDurationSeconds(settings.energy);
  const frameDuration = loopDurationSeconds / frameCount;
  const mood = interpretMood(settings);

  for (let frame = 0; frame < frameCount; frame += 1) {
    const time = (frame / frameCount) * Math.PI * 2;
    const shapePhase = time * energy;
    const shapeOffsetX = shapePhase * 0.12;
    const shapeOffsetY = shapePhase * -0.16;
    const shapeOffsetZ = shapePhase * 0.14;
    const driftX = Math.sin(time) * motion;
    const driftY = (Math.cos(time) - 1) * 0.5 * motion;
    const driftZ = Math.sin(time * 2) * motion;
    const framePositions = new Float32Array(sourcePositions.count * 3);

    for (let i = 0; i < sourcePositions.count; i += 1) {
      const x = sourcePositions.getX(i);
      const y = sourcePositions.getY(i);
      const z = sourcePositions.getZ(i);
      const length = Math.hypot(x, y, z) || 1;
      const px = x / length;
      const py = y / length;
      const pz = z / length;
      const baseVariation = noise3(
        px * 2.4 + shapeOffsetX,
        py * 2.4 + shapeOffsetY,
        pz * 2.4 + shapeOffsetZ,
      );
      const formSignal =
        5.19 * Math.abs(px * py * pz) * THREE.MathUtils.lerp(0.78, 1, baseVariation);
      const form = Math.pow(Math.max(formSignal, 0), 1 + shape * 5);
      const detailFrequency = THREE.MathUtils.lerp(2.5, 5.5, shape);
      const detailNoise = noise3(
        px * detailFrequency - shapePhase * 0.12,
        py * detailFrequency + shapePhase * 0.15,
        pz * detailFrequency - shapePhase * 0.13,
      );
      const unevenSpikes = Math.pow(detailNoise, 1.2 + shape * 1.2);
      const pinches = Math.pow(Math.max(1 - detailNoise, 0), 4);
      const organic = (noise3(px * 1.8, py * 1.8, pz * 1.8) - 0.5) * shape * 0.06;
      const liquid = noise3(
        px * 3.4 + driftX * 0.5,
        py * 3.4 + driftY * 0.32,
        pz * 3.4 - driftZ * 0.4,
      );
      const fluidWave =
        Math.sin(px * 3.2 + Math.sin(py * 2.7 + driftX * 0.5) + pz * 2.6 - driftZ * 0.4) *
        Math.cos(py * 2.4 - pz * 2.1 + driftY * 0.3);
      const ripple = (liquid - 0.5) * 0.45 + fluidWave * 0.11;
      const radius =
        1 +
        shape * 0.12 +
        form * shape * 0.66 +
        unevenSpikes * shape * 0.18 +
        organic -
        pinches * shape * 0.1 +
        motion * dampedRippleResponse(ripple) +
        Math.sin(time) * energy * (0.05 + shapeMotion * 0.035);
      const offset = i * 3;
      framePositions.set([px * radius, py * radius, pz * radius], offset);
    }

    if (frame === 0) {
      geometry.setAttribute("position", new THREE.BufferAttribute(framePositions, 3));
      geometry.computeVertexNormals();
      geometry.normalizeNormals();
      smoothSphereSeam(geometry, 64, 48);
      baseNormals = geometry.getAttribute("normal");
    }

    const basePositions = geometry.getAttribute("position");
    const positionDelta = new Float32Array(sourcePositions.count * 3);
    for (let i = 0; i < sourcePositions.count; i += 1) {
      positionDelta.set(
        [
          framePositions[i * 3] - basePositions.getX(i),
          framePositions[i * 3 + 1] - basePositions.getY(i),
          framePositions[i * 3 + 2] - basePositions.getZ(i),
        ],
        i * 3,
      );
    }
    positionTargets.push(new THREE.BufferAttribute(positionDelta, 3));
    const frameGeometry = geometry.clone();
    frameGeometry.setAttribute("position", new THREE.BufferAttribute(framePositions, 3));
    frameGeometry.computeVertexNormals();
    frameGeometry.normalizeNormals();
    smoothSphereSeam(frameGeometry, 64, 48);
    const frameNormals = frameGeometry.getAttribute("normal");
    const normalDelta = new Float32Array(frameNormals.count * 3);
    for (let i = 0; i < frameNormals.count; i += 1) {
      normalDelta.set(
        [
          frameNormals.getX(i) - baseNormals.getX(i),
          frameNormals.getY(i) - baseNormals.getY(i),
          frameNormals.getZ(i) - baseNormals.getZ(i),
        ],
        i * 3,
      );
    }
    normalTargets.push(new THREE.BufferAttribute(normalDelta, 3));
    frameGeometry.dispose();
  }

  geometry.morphAttributes.position = positionTargets;
  geometry.morphAttributes.normal = normalTargets;
  geometry.morphTargetsRelative = true;

  const material = new THREE.MeshStandardMaterial({
    map: colorTexture,
    roughness: 0.48,
    metalness: 0.08,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "MoodprintOrb";
  const keyTimes = Float32Array.from(
    { length: frameCount + 1 },
    (_, index) => index * frameDuration,
  );
  const tracks = positionTargets.map(
    (_, targetIndex) =>
      new THREE.NumberKeyframeTrack(
        `${mesh.name}.morphTargetInfluences[${targetIndex}]`,
        keyTimes,
        Float32Array.from({ length: frameCount + 1 }, (_, index) =>
          Number(index % frameCount === targetIndex),
        ),
      ),
  );
  const animation = new THREE.AnimationClip("MoodprintPulse", frameCount * frameDuration, tracks);
  const scene = new THREE.Scene();
  scene.name = "Moodprint";
  scene.userData = {
    moodprint: {
      settings: {
        shape: settings.shape,
        energy: settings.energy,
        hue: mood.hue,
        invert: settings.invert,
        multi: settings.multi,
      },
      suggestion: {
        words: mood.words,
        explanation: mood.explanation,
      },
      animation: {
        durationSeconds: loopDurationSeconds,
        loop: true,
      },
    },
  };
  scene.add(mesh);

  return new GLTFExporter()
    .parseAsync(scene, { binary: true, animations: [animation] })
    .then((result) => {
      if (!(result instanceof ArrayBuffer)) {
        throw new Error("The browser did not create a binary 3D model.");
      }
      return new Blob([result], { type: "model/gltf-binary" });
    })
    .finally(() => {
      geometry.dispose();
      material.dispose();
      colorTexture.dispose();
    });
}

async function exportOrbGif(canvas: HTMLCanvasElement, durationMs: number, fps: number) {
  const width = 360;
  const height = 360;
  const frameDelay = Math.round(1000 / fps);
  const frameCount = Math.max(2, Math.ceil((durationMs / 1000) * fps));
  const capture = document.createElement("canvas");
  capture.width = width;
  capture.height = height;
  const context = capture.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Could not prepare the GIF capture canvas.");

  const frames: Uint8ClampedArray[] = [];
  const startedAt = performance.now();
  for (let frame = 0; frame < frameCount; frame += 1) {
    const targetTime = startedAt + frame * frameDelay;
    const wait = targetTime - performance.now();
    if (wait > 0) await new Promise((resolve) => window.setTimeout(resolve, wait));
    const scale = Math.min(width / canvas.width, height / canvas.height);
    const drawWidth = canvas.width * scale;
    const drawHeight = canvas.height * scale;
    context.fillStyle = "#0d0d0c";
    context.fillRect(0, 0, width, height);
    context.drawImage(
      canvas,
      (width - drawWidth) / 2,
      (height - drawHeight) / 2,
      drawWidth,
      drawHeight,
    );
    frames.push(context.getImageData(0, 0, width, height).data);
  }

  const { applyPalette, GIFEncoder, quantize } = await import("gifenc");
  const paletteInput = new Uint8Array(frames.length * width * height * 4);
  frames.forEach((frame, index) => paletteInput.set(frame, index * frame.length));
  const palette = quantize(paletteInput, 256);
  const gif = GIFEncoder();
  frames.forEach((frame, index) => {
    gif.writeFrame(applyPalette(frame, palette), width, height, {
      palette,
      delay: frameDelay,
      ...(index === 0 ? { repeat: 0 } : {}),
    });
  });
  gif.finish();
  const bytes = gif.bytes();
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return new Blob([buffer], { type: "image/gif" });
}

export type OrbHandle = {
  capture: () => HTMLCanvasElement | null;
  exportStl: (settings: MoodSettings) => Promise<Blob>;
  exportGlb: (settings: MoodSettings) => Promise<Blob>;
  exportGif: (durationMs: number, fps: number) => Promise<Blob>;
};

export const Orb = forwardRef<OrbHandle, { settings: MoodSettings }>(function Orb(
  { settings },
  ref,
) {
  const host = useRef<HTMLDivElement>(null);
  const current = useRef(settings);
  const capture = useRef<() => HTMLCanvasElement | null>(() => null);
  const [error, setError] = useState(false);
  current.current = settings;
  useImperativeHandle(
    ref,
    () => ({
      capture: () => capture.current(),
      exportStl: exportOrbStl,
      exportGlb: exportOrbGlb,
      exportGif: (durationMs, fps) => {
        const canvas = host.current?.querySelector("canvas");
        if (!canvas) throw new Error("The 3D canvas is not available.");
        return exportOrbGif(canvas, durationMs, fps);
      },
    }),
    [],
  );

  useEffect(() => {
    const element = host.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
      });
    } catch {
      setError(true);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x0d0d0c, 0);
    element.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
    camera.position.z = 5.3;
    const uniforms = {
      uTime: { value: 0 },
      uLiquidTime: { value: 0 },
      uShapeTime: { value: 0 },
      uShape: { value: shapeFormResponse(settings.shape) },
      uShapeMotion: { value: shapeMotionResponse(settings.shape) },
      uEnergy: { value: energyResponse(settings.energy) },
      uMulti: { value: settings.multi ? 1 : 0 },
      uHue: { value: displayedHue(settings) / 360 },
    };
    const geometry = new THREE.SphereGeometry(1, 192, 144);
    const material = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms });
    const orb = new THREE.Mesh(geometry, material);
    scene.add(orb);
    const fitCamera = () => {
      const aspect = Math.min(1, Math.max(camera.aspect, 0.01));
      // Keep a small margin around the most deformed shape while using more of the canvas.
      const zoom = window.matchMedia("(max-width: 639px)").matches ? 1.08 : 1;
      const radius = 2.35 / zoom;
      const distance = radius / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      camera.position.z = Math.max(5.3, distance) / aspect;
    };
    let rendererWidth = 0;
    let rendererHeight = 0;
    const resize = () => {
      const { width, height } = element.getBoundingClientRect();
      if (width <= 0 || height <= 0) return;
      if (width === rendererWidth && height === rendererHeight) return;
      rendererWidth = width;
      rendererHeight = height;
      renderer.setSize(width, height);
      camera.aspect = width / Math.max(height, 1);
      fitCamera();
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    window.addEventListener("resize", resize);
    resize();

    const canvas = renderer.domElement;
    canvas.setAttribute("aria-hidden", "true");
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const pickSphere = new THREE.Sphere(new THREE.Vector3(), 2.6);
    const contact = new THREE.Vector3();
    const previousPointer = new THREE.Vector2();
    const angularVelocity = new THREE.Vector2();
    const measuredVelocity = new THREE.Vector2();
    const rotationAxis = new THREE.Vector3();
    const rotationStep = new THREE.Quaternion();
    let activePointer: number | null = null;
    let lastMoveTime = 0;
    let sensitivity = 0;
    let previousRoll = 0;

    // World-space axes keep a swipe following the screen, regardless of the orb's orientation.
    const rotate = (x: number, y: number, z = 0) => {
      const angle = Math.hypot(x, y, z);
      if (angle < 1e-8) return;
      rotationAxis.set(x, y, z).multiplyScalar(1 / angle);
      rotationStep.setFromAxisAngle(rotationAxis, angle);
      orb.quaternion.premultiply(rotationStep).normalize();
    };

    const setRay = (event: PointerEvent) => {
      const bounds = canvas.getBoundingClientRect();
      pointer.set(
        ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
        1 - ((event.clientY - bounds.top) / bounds.height) * 2,
      );
      camera.updateMatrixWorld();
      raycaster.setFromCamera(pointer, camera);
    };
    const startDrag = (event: PointerEvent) => {
      if (activePointer !== null || event.button !== 0 || !event.isPrimary) return;
      setRay(event);
      pickSphere.center.copy(orb.position);
      if (!raycaster.ray.intersectSphere(pickSphere, contact)) return;
      event.preventDefault();
      const bounds = canvas.getBoundingClientRect();
      sensitivity = (Math.PI * 1.2) / Math.max(120, Math.min(bounds.width, bounds.height));
      previousPointer.set(event.clientX, event.clientY);
      lastMoveTime = performance.now();
      angularVelocity.set(0, 0);
      activePointer = event.pointerId;
      element.dataset.interacting = "true";
      canvas.setPointerCapture(event.pointerId);
      element.focus({ preventScroll: true });
    };
    const moveDrag = (event: PointerEvent) => {
      if (event.pointerId !== activePointer) return;
      event.preventDefault();
      const dx = event.clientX - previousPointer.x;
      const dy = event.clientY - previousPointer.y;
      if (dx === 0 && dy === 0) return;
      const now = performance.now();
      const elapsed = Math.min(0.08, Math.max(1 / 240, (now - lastMoveTime) / 1000));
      const x = dy * sensitivity;
      const y = dx * sensitivity;
      rotate(x, y);
      measuredVelocity.set(x / elapsed, y / elapsed);
      if (angularVelocity.dot(measuredVelocity) < 0) angularVelocity.set(0, 0);
      angularVelocity.lerp(measuredVelocity, 1 - Math.exp(-elapsed * 30)).clampLength(0, 8);
      previousPointer.set(event.clientX, event.clientY);
      lastMoveTime = now;
    };
    const finishDrag = (keepMomentum: boolean) => {
      const pointerId = activePointer;
      activePointer = null;
      if (keepMomentum) {
        // Holding still before letting go should stop a flick, not launch a stale velocity.
        angularVelocity.multiplyScalar(Math.exp(-((performance.now() - lastMoveTime) / 1000) * 12));
      } else {
        angularVelocity.set(0, 0);
      }
      delete element.dataset.interacting;
      if (pointerId !== null && canvas.hasPointerCapture(pointerId)) {
        canvas.releasePointerCapture(pointerId);
      }
    };
    const releaseDrag = (event: PointerEvent) => {
      if (event.pointerId !== activePointer) return;
      finishDrag(event.type === "pointerup");
    };
    const pressKey = (event: KeyboardEvent) => {
      if (activePointer !== null) return;
      const directions: Record<string, [number, number]> = {
        ArrowLeft: [0, -1],
        ArrowRight: [0, 1],
        ArrowUp: [-1, 0],
        ArrowDown: [1, 0],
      };
      const direction = directions[event.key];
      if (!direction && event.key !== " " && event.key !== "Enter") return;
      event.preventDefault();
      if (direction) {
        rotate(direction[0] * 0.18, direction[1] * 0.18);
        angularVelocity.set(direction[0] * 2.2, direction[1] * 2.2);
      } else {
        angularVelocity.set(0, 0);
      }
    };
    const cancelDrag = () => finishDrag(false);
    canvas.addEventListener("pointerdown", startDrag);
    canvas.addEventListener("pointermove", moveDrag);
    canvas.addEventListener("pointerup", releaseDrag);
    canvas.addEventListener("pointercancel", releaseDrag);
    canvas.addEventListener("lostpointercapture", releaseDrag);
    element.addEventListener("keydown", pressKey);
    element.addEventListener("blur", cancelDrag);
    window.addEventListener("blur", cancelDrag);

    let frame = 0;
    let previous = performance.now();
    let phase = 0;
    let liquidPhase = 0;
    let shapePhase = 0;
    let animatedEnergy = energyResponse(settings.energy);
    const draw = (now: number) => {
      const bounds = element.getBoundingClientRect();
      if (bounds.width !== rendererWidth || bounds.height !== rendererHeight) resize();
      const dt = Math.min((now - previous) / 1000, 0.05);
      previous = now;
      const s = current.current;
      animatedEnergy = THREE.MathUtils.damp(animatedEnergy, energyResponse(s.energy), 4, dt);
      const energy = animatedEnergy;
      const animationRate = energyAnimationRate(energy);
      const rate = 0.04 + energy * 0.9;
      phase += dt * animationRate;
      liquidPhase += dt * animationRate;
      shapePhase += dt * energy * animationRate;
      uniforms.uTime.value = phase;
      uniforms.uLiquidTime.value = liquidPhase;
      uniforms.uShapeTime.value = shapePhase;
      uniforms.uShape.value = THREE.MathUtils.damp(
        uniforms.uShape.value,
        shapeFormResponse(s.shape),
        14,
        dt,
      );
      uniforms.uShapeMotion.value = THREE.MathUtils.damp(
        uniforms.uShapeMotion.value,
        shapeMotionResponse(s.shape),
        14,
        dt,
      );
      uniforms.uEnergy.value = energy;
      uniforms.uMulti.value = s.multi ? 1 : 0;
      uniforms.uHue.value = displayedHue(s) / 360;
      fitCamera();
      const roll = Math.sin(phase * 0.6) * 0.015;
      if (activePointer === null) {
        // Integrate exponential friction exactly so the glide is consistent across frame rates.
        const decay = Math.exp(-0.65 * dt);
        const travel = (1 - decay) / 0.65;
        const speed = angularVelocity.length();
        rotate(angularVelocity.x * travel, angularVelocity.y * travel);
        angularVelocity.multiplyScalar(decay);
        if (angularVelocity.lengthSq() < 1e-6) angularVelocity.set(0, 0);
        const idleWeight = 1 - THREE.MathUtils.smoothstep(speed, 0.02, 0.18);
        rotate(
          dt * rate * (0.13 + 0.06 * Math.sin(phase * 1.7)) * idleWeight,
          dt * rate * 0.38 * idleWeight,
          (roll - previousRoll) * idleWeight,
        );
      }
      previousRoll = roll;
      renderer.render(scene, camera);
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    capture.current = () => {
      renderer.render(scene, camera);
      return renderer.domElement;
    };
    const contextLost = (event: Event) => {
      event.preventDefault();
      setError(true);
    };
    const contextRestored = () => setError(false);
    renderer.domElement.addEventListener("webglcontextlost", contextLost);
    renderer.domElement.addEventListener("webglcontextrestored", contextRestored);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("resize", resize);
      capture.current = () => null;
      canvas.removeEventListener("pointerdown", startDrag);
      canvas.removeEventListener("pointermove", moveDrag);
      canvas.removeEventListener("pointerup", releaseDrag);
      canvas.removeEventListener("pointercancel", releaseDrag);
      canvas.removeEventListener("lostpointercapture", releaseDrag);
      element.removeEventListener("keydown", pressKey);
      element.removeEventListener("blur", cancelDrag);
      window.removeEventListener("blur", cancelDrag);
      delete element.dataset.interacting;
      renderer.domElement.removeEventListener("webglcontextlost", contextLost);
      renderer.domElement.removeEventListener("webglcontextrestored", contextRestored);
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
    // Keep one mesh alive across all screens, preserving its animation phase.
  }, []);

  return (
    <div
      className="orb-host"
      ref={host}
      role={error ? "img" : "button"}
      tabIndex={error ? -1 : 0}
      aria-label={`Interactive 3D Moodprint, shape ${settings.shape}, energy ${settings.energy}, hue ${displayedHue(settings)} degrees`}
      aria-keyshortcuts="Enter Space ArrowUp ArrowDown ArrowLeft ArrowRight"
    >
      {error && (
        <p className="webgl-error" role="alert">
          Your orb needs WebGL. Please enable hardware acceleration or try a different browser.
        </p>
      )}
    </div>
  );
});
