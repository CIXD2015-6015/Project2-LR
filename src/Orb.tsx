import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import * as THREE from "three";
import {
  advanceShapePhase,
  animationDeltaSeconds,
  dampToward,
  dampedRippleResponse,
  energyResponse,
  energyMovementResponse,
  energyAnimationRate,
  energyRotationRate,
  neonAccentHueVariation,
  neonAccentBlendEnd,
  neonAccentBlendScale,
  neonAccentBlendStart,
  neonSecondAccentHueOffset,
  neonThirdAccentHueOffset,
  glbPulseDurationSeconds,
  hueSpectrumMax,
  largeSpikeResponse,
  neonBrightnessCeiling,
  neonBrightnessScale,
  neonGlossScale,
  neonHueFlowScale,
  neonMultiAccentBlendEnd,
  neonMultiAccentBlendScale,
  neonMultiAccentBlendStart,
  neonOffHueBrightnessScale,
  neonOffPaletteHsv,
  neonOffPaletteStops,
  neonOffWarmHueDimEnd,
  neonOffWarmHueDimStart,
  neonPastelBlend,
  neonSaturationScale,
  normalizeHue,
  wrapNeonOffHue,
  orbFramingRadius,
  interpretMood,
  shapeBaseExpansion,
  shapeBaseRadius,
  shapeFormResponse,
  shapeSharpnessResponse,
  shapeMotionResponse,
  type MoodSettings,
} from "./mood";

const shaderHue = (degrees: number) => (degrees / 360).toFixed(6);
const shaderNumber = (value: number) => value.toFixed(6);
const shaderPaletteColor = (color: (typeof neonOffPaletteStops)[number]) =>
  `vec3(${color.hsv.map(shaderNumber).join(",")})`;
const neonOffPaletteShader = `vec3 neonOffPalette(float hue) {
${neonOffPaletteStops
  .slice(1)
  .map((upper, index) => {
    const lower = neonOffPaletteStops[index];
    return `  if (hue <= ${shaderHue(upper.hue)}) {
    float progress = clamp((hue - ${shaderHue(lower.hue)}) / ${shaderHue(upper.hue - lower.hue)}, 0., 1.);
    vec3 palette = mix(${shaderPaletteColor(lower)}, ${shaderPaletteColor(upper)}, progress);
    palette.x = fract(palette.x);
    return palette;
  }`;
  })
  .join("\n")}
  vec3 palette = ${shaderPaletteColor(neonOffPaletteStops[neonOffPaletteStops.length - 1])};
  palette.x = fract(palette.x);
  return palette;
}`;

const vertexShader = `
uniform float uLiquidTime;
uniform float uShapeTime;
uniform float uShape;
uniform float uShapeMotion;
uniform float uSharpness;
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
  float form=pow(max(formSignal,0.0),1.0+uShape*2.6+uSharpness*.25);
  float broadNoise=noise(p*2.35+shapeOffset*1.7);
  float largeSpikes=pow(max(broadNoise-.3,0.0),1.7+uSharpness*.25);
  float spikeEnergy=mix(.6,1.0,smoothstep(0.0,.75,uEnergy));
  float detailFrequency=mix(2.5,6.2,uShape)+uSharpness*.7;
  float detailNoise=noise(p*detailFrequency+vec3(-shapePhase*.12,shapePhase*.15,-shapePhase*.13));
  float unevenSpikes=pow(detailNoise,1.4+uShape*.35+uSharpness*.35);
  float pinches=pow(max(1.0-detailNoise,0.0),4.0+uSharpness*.4);
  float organic=(noise(p*1.8)-.5)*uShape*.06;
  float radius=1.0+uShape*${shapeBaseExpansion}+form*uShape*.58+largeSpikes*uShape*.67*spikeEnergy
    +unevenSpikes*uShape*.22+organic-pinches*uShape*.1;
  float motion=uEnergy*mix(.2,1.0,clamp(uShapeMotion,0.0,1.0));
  float liquid=noise(p*3.4+vec3(liquidTime*.5,liquidTime*.32,-liquidTime*.4));
  float fluidWave=sin(p.x*3.2+sin(p.y*2.7+liquidTime*.5)+p.z*2.6-liquidTime*.4)
    * cos(p.y*2.4-p.z*2.1+liquidTime*.3);
  float ripple=(liquid-.5)*.45+fluidWave*.11;
  float pulseNoise=noise(p*2.7+vec3(liquidTime*.22,-liquidTime*.3,liquidTime*.17));
  float pulseWave=sin(p.x*2.1+liquidTime*.35)*sin(p.y*2.5-liquidTime*.29)
    *sin(p.z*2.3+liquidTime*.23);
  float localPulse=(pulseNoise-.5)*.4+pulseWave*.15;
  float softness=.01;
  float smoothRipple=.65*ripple+.35*(sqrt(ripple*ripple+softness*softness)-softness);
  radius+=motion*(smoothRipple+localPulse);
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
uniform float uNeon;
varying vec3 vPosition;
varying vec3 vLocal;
varying vec3 vSurfaceNormal;
${neonOffPaletteShader}
float wrapNeonOffPaletteInput(float degrees) {
  float spectrum = ${hueSpectrumMax}.;
  return mod(mod(degrees, spectrum) + spectrum, spectrum) / 360.;
}
vec3 hsv(vec3 c) {
  vec3 p=abs(fract(c.xxx+vec3(0.,2./3.,1./3.))*6.-3.);
  return c.z*mix(vec3(1.),clamp(p-1.,0.,1.),c.y);
}
float mixHue(float from,float to,float amount) {
  float delta=mod(to-from+.5,1.)-.5;
  return fract(from+delta*amount);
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
  vec3 offBaseColor=neonOffPalette(uHue);
  float baseHue=mixHue(uHue,offBaseColor.x,1.-uNeon);
  float textureFlow=flow;
  float hueFlowScale=mix(
    mix(${neonHueFlowScale(false, false)},${neonHueFlowScale(false, true)},uMulti),
    mix(${neonHueFlowScale(true, false)},${neonHueFlowScale(true, true)},uMulti),
    uNeon);
  float hue=baseHue+(textureFlow*hueFlowScale
    +(1.-facing)*mix(.012,.025,uMulti)+n.y*mix(.006,.012,uMulti))*uNeon;
  float redEndpoint=1.-smoothstep(.012,.08,min(uHue,1.-uHue));
  float pinkEndpoint=smoothstep(.82,.92,uHue);
  float neonBaseSaturation=mix(.86,.98,redEndpoint);
  neonBaseSaturation=mix(neonBaseSaturation,.76,pinkEndpoint);
  float baseSaturation=mix(offBaseColor.y,neonBaseSaturation,uNeon);
  float neonBrightness=mix(.98,.93,redEndpoint);
  neonBrightness=mix(neonBrightness,1.,pinkEndpoint);
  float brightness=mix(offBaseColor.z,neonBrightness,uNeon);
  float brightnessCeiling=mix(${neonBrightnessCeiling(false)},1.,uNeon);
  float warmHueDim=1.-smoothstep(${shaderHue(neonOffWarmHueDimStart)},${shaderHue(neonOffWarmHueDimEnd)},uHue);
  float yellowHueDim=smoothstep(${shaderHue(35)},${shaderHue(45)},uHue)
    *(1.-smoothstep(${shaderHue(55)},${shaderHue(75)},uHue));
  float transitionHueLift=smoothstep(${shaderHue(55)},${shaderHue(120)},uHue)
    *(1.-smoothstep(${shaderHue(130)},${shaderHue(145)},uHue));
  float greenHueLift=smoothstep(${shaderHue(110)},${shaderHue(120)},uHue)
    *(1.-smoothstep(${shaderHue(130)},${shaderHue(145)},uHue));
  float greenCyanLift=smoothstep(${shaderHue(85)},${shaderHue(105)},uHue)
    *(1.-smoothstep(${shaderHue(135)},${shaderHue(150)},uHue));
  float offHueBrightnessScale=1.-.01*warmHueDim-.02*yellowHueDim
    +.025*transitionHueLift+.005*greenHueLift+2.5*greenCyanLift;
  float offBrightnessScale=${neonBrightnessScale(false).toFixed(2)};
  float brightnessScale=mix(offBrightnessScale,${neonBrightnessScale(true).toFixed(2)},uNeon);
  float hueBrightnessScale=mix(offHueBrightnessScale,1.,uNeon);
  float hueBrightnessLift=max(hueBrightnessScale,1.);
  float hueBrightnessTrim=min(hueBrightnessScale,1.);
  brightness=min(brightness*brightnessScale*hueBrightnessLift,brightnessCeiling)
    *hueBrightnessTrim;
  float saturationScale=mix(${neonSaturationScale(false).toFixed(2)},${neonSaturationScale(true).toFixed(2)},uNeon);
  float accentBlendScale=mix(${neonAccentBlendScale(false)},1.,uNeon);
  float accentBlendStart=mix(${neonAccentBlendStart(false)},${neonAccentBlendStart(true)},uNeon);
  float accentBlendEnd=mix(${neonAccentBlendEnd(false)},${neonAccentBlendEnd(true)},uNeon);
  float multiAccentBlendStart=mix(${neonMultiAccentBlendStart(false)},${neonMultiAccentBlendStart(true)},uNeon);
  float multiAccentBlendEnd=mix(${neonMultiAccentBlendEnd(false)},${neonMultiAccentBlendEnd(true)},uNeon);
  float secondAccentHueOffset=mix(
    mix(${neonSecondAccentHueOffset(false, false)},${neonSecondAccentHueOffset(false, true)},uMulti),
    mix(${neonSecondAccentHueOffset(true, false)},${neonSecondAccentHueOffset(true, true)},uMulti),
    uNeon);
  float thirdAccentHueOffset=mix(
    mix(${neonThirdAccentHueOffset(false, false)},${neonThirdAccentHueOffset(false, true)},uMulti),
    mix(${neonThirdAccentHueOffset(true, false)},${neonThirdAccentHueOffset(true, true)},uMulti),
    uNeon);
  vec3 offSecondAccent=neonOffPalette(wrapNeonOffPaletteInput(uHue*360.-secondAccentHueOffset*360.));
  vec3 offThirdAccent=neonOffPalette(wrapNeonOffPaletteInput(uHue*360.+thirdAccentHueOffset*360.));
  float accentHueVariation=mix(${neonAccentHueVariation(false).toFixed(3)},${neonAccentHueVariation(true).toFixed(3)},uNeon);
  float multiAccentBlendScale=mix(${neonMultiAccentBlendScale(false)},1.,uNeon);
  float secondAccentBlendStart=mix(accentBlendStart,multiAccentBlendStart,uMulti);
  float secondAccentBlendEnd=mix(accentBlendEnd,multiAccentBlendEnd,uMulti);
  float secondAccentBlendScale=mix(accentBlendScale,multiAccentBlendScale,uMulti);
  float saturation=baseSaturation*saturationScale;
  vec3 color=hsv(vec3(hue,saturation,brightness));
  float accentSaturation=mix(.82,baseSaturation,.75)*saturationScale;
  float secondAccentSaturation=mix(offSecondAccent.y,accentSaturation,uNeon);
  float thirdAccentSaturation=mix(offThirdAccent.y,accentSaturation,uNeon);
  float offBrightnessCeiling=${neonBrightnessCeiling(false).toFixed(2)};
  float secondAccentBrightness=min(
    offSecondAccent.z*offBrightnessScale*hueBrightnessLift,offBrightnessCeiling)*hueBrightnessTrim;
  float thirdAccentBrightness=min(
    offThirdAccent.z*offBrightnessScale*hueBrightnessLift,offBrightnessCeiling)*hueBrightnessTrim;
  secondAccentBrightness=mix(secondAccentBrightness,brightness,uNeon);
  thirdAccentBrightness=mix(thirdAccentBrightness,brightness,uNeon);
  float secondAccentHue=mixHue(offSecondAccent.x,baseHue-secondAccentHueOffset,uNeon);
  float thirdAccentHue=mixHue(offThirdAccent.x,baseHue+thirdAccentHueOffset,uNeon);
  vec3 secondAccent=hsv(vec3(secondAccentHue+textureFlow*accentHueVariation,secondAccentSaturation,secondAccentBrightness));
  vec3 thirdAccent=hsv(vec3(thirdAccentHue+textureFlow*accentHueVariation,thirdAccentSaturation,thirdAccentBrightness));
  color=mix(color,secondAccent,smoothstep(secondAccentBlendStart,secondAccentBlendEnd,-textureFlow)*.42*secondAccentBlendScale);
  color=mix(color,thirdAccent,smoothstep(multiAccentBlendStart,multiAccentBlendEnd,textureFlow)*.32*uMulti*multiAccentBlendScale);
  float light=mix(.25,.32,1.-uNeon)+.23*greenCyanLift*(1.-uNeon)
    +.48*max(dot(n,normalize(vec3(-.6,.9,1.))),0.)
    +.24*max(dot(n,normalize(vec3(.8,-.3,.7))),0.);
  vec3 result=color*light;
  float softbox=pow(max(dot(r,normalize(vec3(-.65,1.1,1.7))),0.),28.);
  float ribbon=pow(max(dot(r,normalize(vec3(.8,.3,1.))),0.),45.);
  float rim=pow(1.-facing,3.);
  float glossScale=mix(${neonGlossScale(false)},1.,uNeon);
  float ribbonHueOffset=mix(.04,.12,uNeon);
  float rimHueOffset=mix(.07,.25,uNeon);
  float sheenHueOffset=mix(.08,.29,uNeon);
  result+=hsv(vec3(baseHue-.02*uMulti,.13,1.))*softbox*.9*glossScale;
  result+=hsv(vec3(baseHue-ribbonHueOffset*uMulti,.55,1.))*ribbon*.7*glossScale;
  result+=hsv(vec3(baseHue-rimHueOffset*uMulti,.55,1.))*rim*.42*glossScale;
  float sheen=pow(max(dot(n,normalize(vec3(-.9,-.5,.65))),0.),3.);
  result+=hsv(vec3(baseHue-sheenHueOffset*uMulti,.70,1.))*sheen*.45*glossScale;
  float energyPulse=.5+.5*sin(uTime*1.35);
  result+=hsv(vec3(baseHue+.04*uMulti,.58,1.))*rim*uEnergy*(.03+.16*energyPulse);
  result=pow(result,vec3(.96));
  gl_FragColor=vec4(result,1.);
}`;

function fract(value: number) {
  return value - Math.floor(value);
}

function setHsvColor(color: THREE.Color, hue: number, saturation: number, value: number) {
  const sector = fract(hue) * 6;
  const index = Math.floor(sector);
  const chroma = value * saturation;
  const second = chroma * (1 - Math.abs((sector % 2) - 1));
  const match = value - chroma;
  let red = 0;
  let green = 0;
  let blue = 0;
  if (index === 0) [red, green, blue] = [chroma, second, 0];
  else if (index === 1) [red, green, blue] = [second, chroma, 0];
  else if (index === 2) [red, green, blue] = [0, chroma, second];
  else if (index === 3) [red, green, blue] = [0, second, chroma];
  else if (index === 4) [red, green, blue] = [second, 0, chroma];
  else [red, green, blue] = [chroma, 0, second];
  return color.setRGB(red + match, green + match, blue + match);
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
  const sharpness = shapeSharpnessResponse(settings.shape);
  const baseRadius = shapeBaseRadius(shape);
  const energy = energyResponse(settings.energy);
  const spikeEnergy = largeSpikeResponse(energy);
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
      const form = Math.pow(Math.max(formSignal, 0), 1 + shape * 2.6 + sharpness * 0.25);
      const broadNoise = noise3(x * 2.35, y * 2.35, z * 2.35);
      const largeSpikes = Math.pow(Math.max(broadNoise - 0.3, 0), 1.7 + sharpness * 0.25);
      const detailFrequency = THREE.MathUtils.lerp(2.5, 6.2, shape) + sharpness * 0.7;
      const detailNoise = noise3(x * detailFrequency, y * detailFrequency, z * detailFrequency);
      const unevenSpikes = Math.pow(detailNoise, 1.4 + shape * 0.35 + sharpness * 0.35);
      const pinches = Math.pow(Math.max(1 - detailNoise, 0), 4 + sharpness * 0.4);
      const organic = (noise3(x * 1.8, y * 1.8, z * 1.8) - 0.5) * shape * 0.06;
      const liquid = noise3(x * 3.4, y * 3.4, z * 3.4);
      const fluidWave =
        Math.sin(x * 3.2 + Math.sin(y * 2.7) + z * 2.6) * Math.cos(y * 2.4 - z * 2.1);
      const ripple = (liquid - 0.5) * 0.45 + fluidWave * 0.11;
      const radius =
        baseRadius +
        form * shape * 0.58 +
        largeSpikes * shape * 0.67 * spikeEnergy +
        unevenSpikes * shape * 0.22 +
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

function createOrbColorTexture(baseHue: number, multi: boolean, neon: boolean) {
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
  const white = new THREE.Color(1, 1, 1);
  const inputHue = normalizeHue(baseHue);
  const offBaseColor = neonOffPaletteHsv(inputHue * 360);
  const offHueBrightness = neonOffHueBrightnessScale(inputHue * 360);
  const colorHue = neon ? inputHue : offBaseColor[0];
  const pastelBlend = neonPastelBlend(neon);
  const accentBlendScale = neonAccentBlendScale(neon);
  const accentBlendStart = neonAccentBlendStart(neon);
  const accentBlendEnd = neonAccentBlendEnd(neon);
  const multiAccentBlendStart = neonMultiAccentBlendStart(neon);
  const multiAccentBlendEnd = neonMultiAccentBlendEnd(neon);
  const secondAccentHueOffset = neonSecondAccentHueOffset(neon, multi);
  const thirdAccentHueOffset = neonThirdAccentHueOffset(neon, multi);
  const offSecondAccent = neonOffPaletteHsv(
    wrapNeonOffHue(inputHue * 360 - secondAccentHueOffset * 360),
  );
  const offThirdAccent = neonOffPaletteHsv(
    wrapNeonOffHue(inputHue * 360 + thirdAccentHueOffset * 360),
  );
  const accentHueVariation = neonAccentHueVariation(neon);
  const multiAccentBlendScale = neonMultiAccentBlendScale(neon);
  const secondAccentBlendStart = multi ? multiAccentBlendStart : accentBlendStart;
  const secondAccentBlendEnd = multi ? multiAccentBlendEnd : accentBlendEnd;
  const secondAccentBlendScale = multi ? multiAccentBlendScale : accentBlendScale;
  const redEndpoint = 1 - smoothStep(Math.min(inputHue, 1 - inputHue), 0.012, 0.08);
  const pinkEndpoint = smoothStep(inputHue, 0.82, 0.92);
  let baseSaturation = THREE.MathUtils.lerp(0.86, 0.98, redEndpoint);
  baseSaturation = THREE.MathUtils.lerp(baseSaturation, 0.76, pinkEndpoint);
  let brightness = THREE.MathUtils.lerp(0.98, 0.93, redEndpoint);
  brightness = THREE.MathUtils.lerp(brightness, 1, pinkEndpoint);
  if (!neon) {
    baseSaturation = offBaseColor[1];
    brightness = offBaseColor[2];
  }
  const brightnessScale = neon ? neonBrightnessScale(true) : neonBrightnessScale(false);
  const hueBrightnessLift = neon ? 1 : Math.max(offHueBrightness, 1);
  const hueBrightnessTrim = neon ? 1 : Math.min(offHueBrightness, 1);
  brightness =
    Math.min(brightness * brightnessScale * hueBrightnessLift, neonBrightnessCeiling(neon)) *
    hueBrightnessTrim;
  const saturationScale = neonSaturationScale(neon);
  const saturation = baseSaturation * saturationScale;
  const neonAccentSaturation = THREE.MathUtils.lerp(0.82, baseSaturation, 0.75) * saturationScale;
  const secondAccentSaturation = neon ? neonAccentSaturation : offSecondAccent[1] * saturationScale;
  const thirdAccentSaturation = neon ? neonAccentSaturation : offThirdAccent[1] * saturationScale;
  const secondAccentBrightness = neon
    ? brightness
    : Math.min(
        offSecondAccent[2] * neonBrightnessScale(false) * hueBrightnessLift,
        neonBrightnessCeiling(false),
      ) * hueBrightnessTrim;
  const thirdAccentBrightness = neon
    ? brightness
    : Math.min(
        offThirdAccent[2] * neonBrightnessScale(false) * hueBrightnessLift,
        neonBrightnessCeiling(false),
      ) * hueBrightnessTrim;
  const secondAccentHue = neon ? colorHue - secondAccentHueOffset : offSecondAccent[0];
  const thirdAccentHue = neon ? colorHue + thirdAccentHueOffset : offThirdAccent[0];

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
      const hueFlowScale = neonHueFlowScale(neon, multi);
      const hue =
        colorHue +
        (flow * hueFlowScale +
          (1 - facing) * (multi ? 0.025 : 0.012) +
          ny * (multi ? 0.012 : 0.006)) *
          (neon ? 1 : 0);

      setHsvColor(color, hue, saturation, brightness).convertLinearToSRGB();
      setHsvColor(
        secondAccent,
        secondAccentHue + flow * accentHueVariation,
        secondAccentSaturation,
        secondAccentBrightness,
      ).convertLinearToSRGB();
      setHsvColor(
        thirdAccent,
        thirdAccentHue + flow * accentHueVariation,
        thirdAccentSaturation,
        thirdAccentBrightness,
      ).convertLinearToSRGB();
      color.lerp(
        secondAccent,
        smoothStep(-flow, secondAccentBlendStart, secondAccentBlendEnd) *
          0.42 *
          secondAccentBlendScale,
      );
      if (multi) {
        color.lerp(
          thirdAccent,
          smoothStep(flow, multiAccentBlendStart, multiAccentBlendEnd) *
            0.32 *
            multiAccentBlendScale,
        );
      }
      color.lerp(white, pastelBlend);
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
  const sharpness = shapeSharpnessResponse(settings.shape);
  const baseRadius = shapeBaseRadius(shape);
  const energy = energyResponse(settings.energy);
  const spikeEnergy = largeSpikeResponse(energy);
  const shapeMotion = shapeMotionResponse(settings.shape);
  const motion = energy * THREE.MathUtils.lerp(0.2, 1, THREE.MathUtils.clamp(shapeMotion, 0, 1));
  const colorTexture = createOrbColorTexture(settings.hue / 360, settings.multi, settings.neon);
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
      const form = Math.pow(Math.max(formSignal, 0), 1 + shape * 2.6 + sharpness * 0.25);
      const broadNoise = noise3(
        px * 2.35 + shapeOffsetX * 1.7,
        py * 2.35 + shapeOffsetY * 1.7,
        pz * 2.35 + shapeOffsetZ * 1.7,
      );
      const largeSpikes = Math.pow(Math.max(broadNoise - 0.3, 0), 1.7 + sharpness * 0.25);
      const detailFrequency = THREE.MathUtils.lerp(2.5, 6.2, shape) + sharpness * 0.7;
      const detailNoise = noise3(
        px * detailFrequency - shapePhase * 0.12,
        py * detailFrequency + shapePhase * 0.15,
        pz * detailFrequency - shapePhase * 0.13,
      );
      const unevenSpikes = Math.pow(detailNoise, 1.4 + shape * 0.35 + sharpness * 0.35);
      const pinches = Math.pow(Math.max(1 - detailNoise, 0), 4 + sharpness * 0.4);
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
      const pulseNoise = noise3(
        px * 2.7 + time * 0.22,
        py * 2.7 - time * 0.3,
        pz * 2.7 + time * 0.17,
      );
      const pulseWave =
        Math.sin(px * 2.1 + time * 0.35) *
        Math.sin(py * 2.5 - time * 0.29) *
        Math.sin(pz * 2.3 + time * 0.23);
      const localPulse = (pulseNoise - 0.5) * 0.4 + pulseWave * 0.15;
      const radius =
        baseRadius +
        form * shape * 0.58 +
        largeSpikes * shape * 0.67 * spikeEnergy +
        unevenSpikes * shape * 0.22 +
        organic -
        pinches * shape * 0.1 +
        motion *
          (dampedRippleResponse(ripple) +
            THREE.MathUtils.lerp(0.2, 1, THREE.MathUtils.clamp(shapeMotion, 0, 1)) * localPulse);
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
    roughness: settings.neon ? 0.48 : 0.76,
    metalness: settings.neon ? 0.08 : 0.04,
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
        multi: settings.multi,
        neon: settings.neon,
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
      uSharpness: { value: shapeSharpnessResponse(settings.shape) },
      uEnergy: { value: energyResponse(settings.energy) },
      uMulti: { value: settings.multi ? 1 : 0 },
      uNeon: { value: settings.neon ? 1 : 0 },
      uHue: { value: settings.hue / 360 },
    };
    const geometry = new THREE.SphereGeometry(1, 192, 144);
    const material = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms });
    const orb = new THREE.Mesh(geometry, material);
    scene.add(orb);
    const fitCamera = () => {
      const aspect = Math.min(1, Math.max(camera.aspect, 0.01));
      // Keep a small margin around the most deformed shape while using more of the canvas.
      const zoom = window.matchMedia("(max-width: 639px)").matches ? 1.08 : 1;
      const radius = orbFramingRadius(uniforms.uShape.value, uniforms.uEnergy.value) / zoom;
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
    let animatedAnimationRate = energyAnimationRate(animatedEnergy);
    const resetFrameClock = () => {
      previous = performance.now();
      if (document.visibilityState === "hidden") cancelDrag();
    };
    document.addEventListener("visibilitychange", resetFrameClock);
    window.addEventListener("focus", resetFrameClock);
    const draw = (now: number) => {
      const bounds = element.getBoundingClientRect();
      if (bounds.width !== rendererWidth || bounds.height !== rendererHeight) resize();
      const dt = animationDeltaSeconds(now - previous);
      previous = now;
      const s = current.current;
      animatedEnergy = dampToward(animatedEnergy, energyResponse(s.energy), 8, dt);
      const energy = animatedEnergy;
      const movementEnergy = energyMovementResponse(energy);
      animatedAnimationRate = dampToward(
        animatedAnimationRate,
        energyAnimationRate(movementEnergy),
        8,
        dt,
      );
      const animationRate = animatedAnimationRate;
      const rate = energyRotationRate(movementEnergy);
      phase += dt * animationRate;
      liquidPhase += dt * animationRate;
      shapePhase = advanceShapePhase(shapePhase, movementEnergy, animationRate, dt);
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
      uniforms.uSharpness.value = THREE.MathUtils.damp(
        uniforms.uSharpness.value,
        shapeSharpnessResponse(s.shape),
        14,
        dt,
      );
      uniforms.uEnergy.value = energy;
      uniforms.uMulti.value = s.multi ? 1 : 0;
      uniforms.uNeon.value = THREE.MathUtils.damp(uniforms.uNeon.value, s.neon ? 1 : 0, 8, dt);
      uniforms.uHue.value = s.hue / 360;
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
      document.removeEventListener("visibilitychange", resetFrameClock);
      window.removeEventListener("focus", resetFrameClock);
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
      aria-label={`Interactive 3D Moodprint, shape ${settings.shape}, energy ${settings.energy}, hue ${settings.hue} degrees, Neon ${settings.neon ? "on" : "off"}`}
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
