import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import * as THREE from "three";
import { displayedHue, type MoodSettings } from "./mood";

const vertexShader = `
uniform float uTime;
uniform float uLiquidTime;
uniform float uShape;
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
  float t=uTime*.08;
  float liquidTime=uLiquidTime;
  float organic=noise(p*2.8+vec3(t*.24,t*.13,-t*.19));
  float folds=sin(p.x*6.0+sin(p.y*5.0+t*.35)+p.z*3.0+t*.2)
    * cos(p.y*4.0-p.z*3.0+t*.15);
  float jagged=pow(max(0.0,1.0-abs(2.0*noise(p*8.0+vec3(t*.16))-1.0)),8.0);
  float spike=smoothstep(.48,1.0,uShape);
  float jaggedMotion=.36+uEnergy*.42;
  float radius=1.0+(organic-.5)*(.035+uShape*.68)
    +folds*(.012+uShape*.20)+spike*(jagged-.4)*jaggedMotion;
  float liquid=noise(p*3.4+vec3(liquidTime*.5,liquidTime*.32,-liquidTime*.4));
  float fluidWave=sin(p.x*3.2+sin(p.y*2.7+liquidTime*.5)+p.z*2.6-liquidTime*.4)
    * cos(p.y*2.4-p.z*2.1+liquidTime*.3);
  radius+=(liquid-.5)*uEnergy*.48+fluidWave*uEnergy*.14;
  radius+=sin(uTime*1.1)*.004;
  return p*radius;
}
void main() {
  vec3 p=normalize(position);
  vec3 displaced=deform(p);
  vec3 tangent=normalize(cross(p,abs(p.y)>.9?vec3(1.,0.,0.):vec3(0.,1.,0.)));
  vec3 bitangent=normalize(cross(p,tangent));
  vec3 a=deform(normalize(p+tangent*.003))-displaced;
  vec3 b=deform(normalize(p+bitangent*.003))-displaced;
  vSurfaceNormal=normalMatrix*normalize(cross(a,b));
  vLocal=displaced;
  vec4 viewPosition=modelViewMatrix*vec4(displaced,1.0);
  vPosition=viewPosition.xyz;
  gl_Position=projectionMatrix*viewPosition;
}`;

const fragmentShader = `
uniform float uHue;
uniform float uTime;
uniform float uShape;
uniform float uEnergy;
varying vec3 vPosition;
varying vec3 vLocal;
varying vec3 vSurfaceNormal;
vec3 hsv(vec3 c) {
  vec3 p=abs(fract(c.xxx+vec3(0.,2./3.,1./3.))*6.-3.);
  return c.z*mix(vec3(1.),clamp(p-1.,0.,1.),c.y);
}
void main() {
  vec3 faceted=normalize(cross(dFdx(vPosition),dFdy(vPosition)));
  vec3 n=normalize(mix(normalize(vSurfaceNormal),faceted,smoothstep(.65,1.,uShape)));
  if(!gl_FrontFacing) n=-n;
  vec3 v=normalize(-vPosition);
  float facing=max(dot(n,v),0.);
  vec3 r=reflect(-v,n);
  float warp=sin(vLocal.y*2.6+uTime*.34)+cos(vLocal.z*2.2-uTime*.27);
  float flow=sin(vLocal.x*2.8+warp*1.2+vLocal.z*1.7-uTime*.42)
    +.55*sin(vLocal.y*3.8-vLocal.z*2.1+uTime*.31);
  float hue=uHue+flow*.1+(1.-facing)*.025+n.y*.012;
  float redEndpoint=1.-smoothstep(.012,.08,min(uHue,1.-uHue));
  float pinkEndpoint=smoothstep(.82,.92,uHue);
  float saturation=mix(.78,.96,redEndpoint);
  saturation=mix(saturation,.62,pinkEndpoint);
  float brightness=mix(.98,.93,redEndpoint);
  brightness=mix(brightness,1.,pinkEndpoint);
  vec3 color=hsv(vec3(hue,saturation,brightness));
  float accentSaturation=mix(.74,saturation,.75);
  vec3 positiveAccent=hsv(vec3(uHue+.25+flow*.035,accentSaturation,brightness));
  vec3 negativeAccent=hsv(vec3(uHue-.25+flow*.035,accentSaturation,brightness));
  color=mix(color,positiveAccent,smoothstep(.35,1.1,flow)*.60);
  color=mix(color,negativeAccent,smoothstep(.35,1.1,-flow)*.60);
  float light=.25+.48*max(dot(n,normalize(vec3(-.6,.9,1.))),0.)
    +.24*max(dot(n,normalize(vec3(.8,-.3,.7))),0.);
  vec3 result=color*light;
  float softbox=pow(max(dot(r,normalize(vec3(-.65,1.1,1.7))),0.),28.);
  float ribbon=pow(max(dot(r,normalize(vec3(.8,.3,1.))),0.),45.);
  float rim=pow(1.-facing,3.);
  result+=hsv(vec3(uHue-.02,.13,1.))*softbox*.9;
  result+=hsv(vec3(uHue-.12,.55,1.))*ribbon*.7;
  result+=hsv(vec3(uHue-.25,.55,1.))*rim*.42;
  float sheen=pow(max(dot(n,normalize(vec3(-.9,-.5,.65))),0.),3.);
  result+=hsv(vec3(uHue-.29,.70,1.))*sheen*.45;
  float energyPulse=.5+.5*sin(uTime*1.35);
  result+=hsv(vec3(uHue+.04,.58,1.))*rim*uEnergy*(.03+.12*energyPulse);
  result=pow(result,vec3(.88));
  gl_FragColor=vec4(result,1.);
}`;

export type OrbHandle = { capture: () => HTMLCanvasElement | null };

export const Orb = forwardRef<OrbHandle, { settings: MoodSettings }>(function Orb(
  { settings },
  ref,
) {
  const host = useRef<HTMLDivElement>(null);
  const current = useRef(settings);
  const capture = useRef<() => HTMLCanvasElement | null>(() => null);
  const [error, setError] = useState(false);
  current.current = settings;
  useImperativeHandle(ref, () => ({ capture: () => capture.current() }), []);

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
      uShape: { value: settings.shape / 100 },
      uEnergy: { value: settings.energy / 100 },
      uHue: { value: displayedHue(settings) / 360 },
    };
    const geometry = new THREE.SphereGeometry(1, 128, 96);
    const material = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms });
    const orb = new THREE.Mesh(geometry, material);
    scene.add(orb);
    const fitCamera = () => {
      const aspect = Math.min(1, Math.max(camera.aspect, 0.01));
      const radius = 1.7;
      const distance = radius / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 1.22);
      camera.position.z = Math.max(5.3, distance) / aspect;
    };
    const resize = () => {
      const { width, height } = element.getBoundingClientRect();
      renderer.setSize(width, height);
      camera.aspect = width / Math.max(height, 1);
      fitCamera();
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    resize();

    const canvas = renderer.domElement;
    canvas.setAttribute("aria-hidden", "true");
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const pickSphere = new THREE.Sphere(new THREE.Vector3(), 1.35);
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
    let animatedEnergy = settings.energy / 100;
    const draw = (now: number) => {
      const dt = Math.min((now - previous) / 1000, 0.05);
      previous = now;
      const s = current.current;
      animatedEnergy = THREE.MathUtils.damp(animatedEnergy, s.energy / 100, 4, dt);
      const energy = animatedEnergy;
      const rate = 0.1;
      phase += dt;
      liquidPhase += dt * (0.78 + energy * (0.38 + 0.1 * energy * energy * energy));
      uniforms.uTime.value = phase;
      uniforms.uLiquidTime.value = liquidPhase;
      uniforms.uShape.value = THREE.MathUtils.damp(uniforms.uShape.value, s.shape / 100, 14, dt);
      uniforms.uEnergy.value = energy;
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
