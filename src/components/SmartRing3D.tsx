import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export interface SmartRing3DProps {
  outerColor: string;
  innerColor?: string;
  metalness?: number;
  roughness?: number;
  anglePreset?: 'front' | 'side' | '360';
  autoRotate?: boolean;
  heightClass?: string;
}

function createBrushedMetalTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#d4d4d8';
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y++) {
      const shade = 195 + Math.floor(Math.sin(y * 0.9) * 14 + Math.random() * 28);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(0, y, 512, 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  return tex;
}

export function SmartRing3D({
  outerColor,
  innerColor = '#0b1426',
  metalness = 0.88,
  roughness = 0.24,
  anglePreset = '360',
  autoRotate = true,
  heightClass = 'h-[360px] sm:h-[420px]',
}: SmartRing3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const stateRef = useRef({
    anglePreset,
    autoRotate,
    dragging: false,
    lastX: 0,
    lastY: 0,
    dragRotX: 0,
    dragRotY: 0,
    spinAngle: -0.45,
  });

  stateRef.current.anglePreset = anglePreset;
  stateRef.current.autoRotate = autoRotate;

  const matRef = useRef<{
    outer?: THREE.MeshPhysicalMaterial;
    inner?: THREE.MeshPhysicalMaterial;
    trim?: THREE.MeshPhysicalMaterial;
  }>({});
  const requestRenderRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (matRef.current.outer) {
      matRef.current.outer.color.set(outerColor);
      matRef.current.outer.metalness = metalness;
      matRef.current.outer.roughness = roughness;
      matRef.current.outer.needsUpdate = true;
    }
    if (matRef.current.inner) {
      matRef.current.inner.color.set(innerColor);
      matRef.current.inner.needsUpdate = true;
    }
    if (matRef.current.trim) {
      matRef.current.trim.color.set(outerColor).offsetHSL(0, 0, 0.14);
      matRef.current.trim.needsUpdate = true;
    }
    requestRenderRef.current?.();
  }, [outerColor, innerColor, metalness, roughness, anglePreset]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const glProbe = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = (probe.getContext('webgl2') || probe.getContext('webgl')) as WebGLRenderingContext | null;
        if (!gl || gl.isContextLost()) {
          return { available: false, isSoftwareGl: true };
        }
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) || '');
        const isSoft = /SwiftShader|llvmpipe|softpipe|Software|Basic Render|Disabled/i.test(gpu);
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return { available: true, isSoftwareGl: isSoft };
      } catch {
        return { available: false, isSoftwareGl: true };
      }
    })();

    if (!glProbe.available) {
      setWebglUnavailable(true);
      return;
    }

    const isSoftwareGl = glProbe.isSoftwareGl;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: isSoftwareGl ? 'default' : 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));

    const width = container.clientWidth || 480;
    const height = container.clientHeight || 400;
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.cursor = 'grab';

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 40);
    camera.position.set(0, 0.45, 5.2);

    // Three-point studio lighting + cool rim fill
    scene.add(new THREE.HemisphereLight(0xdbeafe, 0x08162e, 1.0));
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.4);
    keyLight.position.set(4.5, 5, 5.5);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x6990ed, 1.9);
    rimLight.position.set(-4.5, 2.2, -3.5);
    scene.add(rimLight);
    const underLight = new THREE.DirectionalLight(0x3772ff, 0.8);
    underLight.position.set(0, -3.5, 3);
    scene.add(underLight);

    const ringGroup = new THREE.Group();
    scene.add(ringGroup);

    const brushTex = createBrushedMetalTexture();

    // Outer titanium band profile (comfort-fit smart ring cross-section)
    const R_OUT = 1.24;
    const R_IN = 1.02;
    const HALF_W = 0.42;
    const outerPoints = [
      new THREE.Vector2(R_IN + 0.03, -HALF_W),
      new THREE.Vector2(R_OUT - 0.08, -HALF_W),
      new THREE.Vector2(R_OUT - 0.015, -HALF_W + 0.06),
      new THREE.Vector2(R_OUT, -HALF_W + 0.12),
      new THREE.Vector2(R_OUT, HALF_W - 0.12),
      new THREE.Vector2(R_OUT - 0.015, HALF_W - 0.06),
      new THREE.Vector2(R_OUT - 0.08, HALF_W),
      new THREE.Vector2(R_IN + 0.03, HALF_W),
    ];
    const outerGeo = new THREE.LatheGeometry(outerPoints, 96);
    outerGeo.rotateX(Math.PI / 2);

    const outerMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(outerColor),
      metalness,
      roughness,
      roughnessMap: brushTex,
      bumpMap: brushTex,
      bumpScale: 0.004,
      clearcoat: 0.65,
      clearcoatRoughness: 0.18,
    });
    const outerMesh = new THREE.Mesh(outerGeo, outerMat);
    ringGroup.add(outerMesh);

    // Polished bevel trim rings on both outer edges
    const trimGeo = new THREE.TorusGeometry(R_OUT - 0.045, 0.022, 20, 96);
    const trimMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(outerColor).offsetHSL(0, 0, 0.14),
      metalness: 0.96,
      roughness: 0.12,
      clearcoat: 0.9,
    });
    const trimFront = new THREE.Mesh(trimGeo, trimMat);
    trimFront.position.z = HALF_W - 0.032;
    const trimBack = new THREE.Mesh(trimGeo, trimMat);
    trimBack.position.z = -(HALF_W - 0.032);
    ringGroup.add(trimFront, trimBack);

    // Smooth dark inner resin liner
    const innerPoints = [
      new THREE.Vector2(R_IN + 0.03, -HALF_W + 0.005),
      new THREE.Vector2(R_IN - 0.015, -HALF_W + 0.08),
      new THREE.Vector2(R_IN - 0.022, 0),
      new THREE.Vector2(R_IN - 0.015, HALF_W - 0.08),
      new THREE.Vector2(R_IN + 0.03, HALF_W - 0.005),
    ];
    const innerGeo = new THREE.LatheGeometry(innerPoints, 96);
    innerGeo.rotateX(Math.PI / 2);

    const innerMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(innerColor),
      metalness: 0.12,
      roughness: 0.22,
      clearcoat: 0.95,
      clearcoatRoughness: 0.08,
    });
    const innerMesh = new THREE.Mesh(innerGeo, innerMat);
    ringGroup.add(innerMesh);

    // Subtle indexing notch bar on top outer band
    const notchGeo = new THREE.BoxGeometry(0.18, 0.02, 0.56);
    const notchMat = new THREE.MeshStandardMaterial({
      color: 0x3772ff,
      emissive: 0x1746c8,
      emissiveIntensity: 0.5,
      metalness: 0.85,
      roughness: 0.2,
    });
    const notchMesh = new THREE.Mesh(notchGeo, notchMat);
    notchMesh.position.set(0, R_OUT - 0.002, 0);
    ringGroup.add(notchMesh);

    // Recessed Optical PPG Sensor Array inside the ring (green, red, blue LEDs matching video)
    const housingGeo = new THREE.BoxGeometry(0.14, 0.04, 0.24);
    const housingMat = new THREE.MeshStandardMaterial({
      color: 0x060b14,
      metalness: 0.35,
      roughness: 0.25,
    });
    const ledGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.03, 20);
    const sensorSpecs = [
      { angleDeg: -108, color: 0x22c55e, emissive: 0x16a34a }, // Green PPG LED
      { angleDeg: -90, color: 0x3b82f6, emissive: 0x2361f3 },  // Signal Blue Optical Sensor
      { angleDeg: -72, color: 0xef4444, emissive: 0xdc2626 },  // Red SpO2 LED
    ];
    const sensorMats: THREE.Material[] = [];

    sensorSpecs.forEach((s) => {
      const a = (s.angleDeg * Math.PI) / 180;
      const r = R_IN - 0.01;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;

      const pod = new THREE.Group();
      pod.position.set(px, py, 0);
      pod.rotation.z = a + Math.PI / 2;

      const housing = new THREE.Mesh(housingGeo, housingMat);
      pod.add(housing);

      const ledMat = new THREE.MeshStandardMaterial({
        color: s.color,
        emissive: s.emissive,
        emissiveIntensity: 2.2,
        roughness: 0.12,
        metalness: 0.1,
      });
      sensorMats.push(ledMat);
      const led = new THREE.Mesh(ledGeo, ledMat);
      led.position.y = 0.02;
      pod.add(led);

      ringGroup.add(pod);
    });

    // Soft studio contact shadow ellipse below the ring
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 256;
    shadowCanvas.height = 128;
    const sCtx = shadowCanvas.getContext('2d');
    if (sCtx) {
      const rg = sCtx.createRadialGradient(128, 64, 10, 128, 64, 106);
      rg.addColorStop(0, 'rgba(8, 22, 46, 0.36)');
      rg.addColorStop(0.55, 'rgba(8, 22, 46, 0.14)');
      rg.addColorStop(1, 'rgba(8, 22, 46, 0)');
      sCtx.fillStyle = rg;
      sCtx.fillRect(0, 0, 256, 128);
    }
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    const shadowGeo = new THREE.PlaneGeometry(3.2, 1.35);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.9,
    });
    const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -1.58;
    scene.add(shadowPlane);

    matRef.current = { outer: outerMat, inner: innerMat, trim: trimMat };

    // Pointer drag controls
    const dom = renderer.domElement;
    const onPointerDown = (e: PointerEvent) => {
      stateRef.current.dragging = true;
      stateRef.current.lastX = e.clientX;
      stateRef.current.lastY = e.clientY;
      dom.style.cursor = 'grabbing';
      dom.setPointerCapture?.(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!stateRef.current.dragging) return;
      const dx = e.clientX - stateRef.current.lastX;
      const dy = e.clientY - stateRef.current.lastY;
      stateRef.current.lastX = e.clientX;
      stateRef.current.lastY = e.clientY;
      stateRef.current.dragRotY += dx * 0.01;
      stateRef.current.dragRotX = THREE.MathUtils.clamp(stateRef.current.dragRotX + dy * 0.008, -0.8, 0.8);
      if (isSoftwareGl) requestRender();
    };
    const onPointerUp = (e: PointerEvent) => {
      stateRef.current.dragging = false;
      dom.style.cursor = 'grab';
      dom.releasePointerCapture?.(e.pointerId);
    };

    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointercancel', onPointerUp);

    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0;

    function stepFrame(dt: number) {
      const st = stateRef.current;
      elapsed += dt;

      let baseX = 0.28;
      let baseY = -0.35;
      if (st.anglePreset === 'front') {
        baseX = 0.14;
        baseY = 0;
      } else if (st.anglePreset === 'side') {
        baseX = 0.22;
        baseY = Math.PI * 0.36;
      } else if (st.autoRotate && !st.dragging && !isSoftwareGl) {
        st.spinAngle += dt * 0.55;
        baseY = st.spinAngle;
      }

      const floatY = !isSoftwareGl ? Math.sin(elapsed * 1.4) * 0.055 : 0;
      ringGroup.rotation.y = THREE.MathUtils.damp(ringGroup.rotation.y, baseY + st.dragRotY, 5.5, dt);
      ringGroup.rotation.x = THREE.MathUtils.damp(ringGroup.rotation.x, baseX + st.dragRotX, 5.5, dt);
      ringGroup.position.y = floatY;
      camera.lookAt(0, -0.05, 0);
    }

    function requestRender() {
      if (disposed) return;
      stepFrame(0.16);
      renderer.render(scene, camera);
    }

    requestRenderRef.current = requestRender;

    ringGroup.rotation.set(0.28, -0.45, 0);
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
      const tick = () => {
        if (disposed) return;
        const now = performance.now();
        const dt = Math.min(0.05, (now - lastTime) / 1000);
        lastTime = now;
        stepFrame(dt);
        renderer.render(scene, camera);
        frameId = requestAnimationFrame(tick);
      };
      frameId = requestAnimationFrame(tick);
    } else {
      requestRender();
    }

    const resizeObserver = new ResizeObserver((entries) => {
      if (disposed) return;
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(220, entry.contentRect.width);
      const h = Math.max(220, entry.contentRect.height);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (isSoftwareGl) requestRender();
    });
    resizeObserver.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointercancel', onPointerUp);
      outerGeo.dispose();
      outerMat.dispose();
      trimGeo.dispose();
      trimMat.dispose();
      innerGeo.dispose();
      innerMat.dispose();
      notchGeo.dispose();
      notchMat.dispose();
      housingGeo.dispose();
      housingMat.dispose();
      ledGeo.dispose();
      sensorMats.forEach((m) => m.dispose());
      brushTex.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      shadowTex.dispose();
      renderer.dispose();
    };
  }, []);

  if (webglUnavailable) {
    return (
      <div className={`${heightClass} w-full flex items-center justify-center`}>
        <p className="text-xs text-slate-500">Interactive 3D view unavailable on this browser.</p>
      </div>
    );
  }

  return (
    <div
      className={`relative w-full ${heightClass} select-none`}
      aria-label="Interactive 3D TapCare Smart Health Ring"
    >
      <div ref={containerRef} className="w-full h-full" />
    </div>
  );
}
