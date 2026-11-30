import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

type ModelPreviewProps = {
  blob: Blob;
  onClose: () => void;
  onDownload: () => void;
  suggestion: {
    words: string[];
    explanation: string;
  };
};

export function ModelPreview({ blob, onClose, onDownload, suggestion }: ModelPreviewProps) {
  const host = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    closeButton.current?.focus();
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  useEffect(() => {
    const element = host.current;
    if (!element) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true });
    } catch (reason) {
      console.error("Could not initialize the 3D model preview.", reason);
      setError("This browser could not create a WebGL preview.");
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x171719);
    element.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x171719);
    scene.add(new THREE.AmbientLight(0xffffff, 1.8));
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.4);
    keyLight.position.set(-3, 4, 5);
    scene.add(keyLight);

    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
    camera.position.set(0, 0, 4);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.minDistance = 1.8;
    controls.maxDistance = 8;
    const loader = new GLTFLoader();
    let mixer: THREE.AnimationMixer | null = null;
    let model: THREE.Object3D | null = null;
    let active = true;
    let frame = 0;
    let previousFrameTime = performance.now();

    const resize = () => {
      const { width, height } = element.getBoundingClientRect();
      if (width <= 0 || height <= 0) return;
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    resize();

    const draw = (now: number) => {
      if (!active) return;
      mixer?.update(Math.min((now - previousFrameTime) / 1000, 0.05));
      previousFrameTime = now;
      controls.update();
      renderer.render(scene, camera);
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);

    void blob
      .arrayBuffer()
      .then((data) => loader.parseAsync(data, ""))
      .then((gltf) => {
        if (!active) return;
        model = gltf.scene;
        scene.add(model);
        const bounds = new THREE.Box3().setFromObject(model);
        const size = bounds.getSize(new THREE.Vector3());
        const center = bounds.getCenter(new THREE.Vector3());
        model.position.sub(center);
        camera.position.z =
          Math.max(size.x, size.y, size.z) *
          (0.6 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
        camera.position.z = Math.max(4, camera.position.z);
        controls.update();
        if (gltf.animations.length > 0) {
          mixer = new THREE.AnimationMixer(model);
          const action = mixer.clipAction(gltf.animations[0]);
          action.setLoop(THREE.LoopRepeat, Infinity);
          action.clampWhenFinished = false;
          action.play();
        }
      })
      .catch((reason: unknown) => {
        console.error("Could not load the exported Moodprint model.", reason);
        if (active) setError("The animated 3D model could not be opened.");
      });

    return () => {
      active = false;
      cancelAnimationFrame(frame);
      observer.disconnect();
      controls.dispose();
      mixer?.stopAllAction();
      if (model) {
        model.traverse((object) => {
          if (!(object instanceof THREE.Mesh)) return;
          object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material) => material.dispose());
        });
      }
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [blob]);

  return (
    <div className="model-preview-overlay">
      <section
        className="model-preview"
        role="dialog"
        aria-modal="true"
        aria-labelledby="model-preview-title"
      >
        <header className="model-preview-header">
          <div>
            <p className="guide-eyebrow">INTERACTIVE EXPORT</p>
            <h2 id="model-preview-title">Animated color model</h2>
          </div>
          <button
            className="export-close"
            ref={closeButton}
            type="button"
            aria-label="Close 3D model preview"
            onClick={onClose}
          >
            <span aria-hidden="true">×</span>
          </button>
        </header>
        <div className="model-preview-canvas" ref={host}>
          {error && (
            <p className="model-preview-error" role="alert">
              {error}
            </p>
          )}
        </div>
        <section className="model-preview-suggestion" aria-label="Moodprint suggestion">
          <h3>Suggested reflection</h3>
          <p className="model-preview-suggestion-words">{suggestion.words.join(", ")}</p>
          <p className="model-preview-suggestion-explanation">{suggestion.explanation}</p>
        </section>
        <p className="model-preview-hint">
          Drag to rotate; scroll or pinch to zoom. Shape reflects shape settings and pulse speed
          follows energy. This preview loops; other viewers control playback.
        </p>
        <footer className="model-preview-actions">
          <button className="pill model-download" type="button" onClick={onDownload}>
            Download GLB
          </button>
          <button className="how-it-works-link" type="button" onClick={onClose}>
            Done
          </button>
        </footer>
      </section>
    </div>
  );
}
