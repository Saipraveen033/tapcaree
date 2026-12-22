import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import QRCode from 'qrcode';
import { TAPCARE_LOGO_LIGHT } from '../lib/constants';
import type { CardFinish } from '../lib/types';

export interface SmartCard3DProps {
  patientName: string;
  tapCareId: string;
  bloodGroup: string;
  emergencyContact: string;
  primaryColor: string;
  accentColor: string;
  finish: CardFinish;
  tierLabel?: string;
  photoDataUrl?: string | null;
  viewSide?: 'front' | 'back';
  zoom?: number;
  autoFloat?: boolean;
  autoRotate?: boolean;
  heightClass?: string;
  transparentBg?: boolean;
}

const CARD_W = 3.37; // ISO/IEC 7810 ID-1 ratio (85.6mm x 53.98mm)
const CARD_H = 2.125;
const CARD_D = 0.055;
const CORNER_R = 0.14;

const _tmpVec = new THREE.Vector3();

function createRoundedCardShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function createNormalizedRoundedPlaneGeo(w: number, h: number, r: number): THREE.ShapeGeometry {
  const shape = createRoundedCardShape(w, h, r);
  const geo = new THREE.ShapeGeometry(shape, 20);
  const pos = geo.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = (pos.getX(i) + w / 2) / w;
    uv[i * 2 + 1] = (pos.getY(i) + h / 2) / h;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

function darkenHex(hex: string, amount = 0.35): string {
  const c = new THREE.Color(hex || '#1746C8');
  c.multiplyScalar(1 - amount);
  return `#${c.getHexString()}`;
}

function drawCardFront(
  canvas: HTMLCanvasElement,
  props: {
    patientName: string;
    tapCareId: string;
    bloodGroup: string;
    emergencyContact: string;
    primaryColor: string;
    accentColor: string;
    finish: CardFinish;
    tierLabel: string;
  },
  qrCanvas: HTMLCanvasElement | null,
  photoImg: HTMLImageElement | null,
  logoImg: HTMLImageElement | null,
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);

  // Base gradient
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, darkenHex(props.primaryColor, 0.25));
  grad.addColorStop(0.55, props.primaryColor);
  grad.addColorStop(1, props.accentColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Brushed texture or subtle matte micro-grain
  if (props.finish === 'brushed-metal') {
    ctx.save();
    for (let y = 0; y < H; y += 3) {
      ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(8,22,46,0.04)';
      ctx.fillRect(0, y, W, 1.5);
    }
    ctx.restore();
  }

  // Geometric accent arc
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(W * 0.92, H * 0.12, H * 0.65, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(W * 0.92, H * 0.12, H * 0.92, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Soft gloss sweep
  const sheen = ctx.createLinearGradient(0, 0, W * 0.7, H * 0.8);
  sheen.addColorStop(0, 'rgba(255,255,255,0.18)');
  sheen.addColorStop(0.35, 'rgba(255,255,255,0.03)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, W, H);

  // Medical pulse ECG graphic
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  const py = H * 0.56;
  ctx.moveTo(0, py);
  ctx.lineTo(W * 0.25, py);
  ctx.lineTo(W * 0.29, py - 24);
  ctx.lineTo(W * 0.33, py + 44);
  ctx.lineTo(W * 0.37, py - 74);
  ctx.lineTo(W * 0.41, py + 32);
  ctx.lineTo(W * 0.44, py);
  ctx.lineTo(W * 0.72, py);
  ctx.stroke();
  ctx.restore();

  // TapCare brand lockup (transparent light logo directly on card face)
  if (logoImg && logoImg.complete && logoImg.naturalWidth > 0) {
    const ratio = logoImg.naturalWidth / logoImg.naturalHeight;
    const drawH = 92;
    const drawW = drawH * ratio;
    ctx.drawImage(logoImg, 58, 42, drawW, drawH);
  } else {
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 46px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('TapCare', 62, 102);
  }

  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  ctx.font = '500 18px "DM Sans", system-ui, sans-serif';
  ctx.fillText(`SMART MEDICAL CARD  ·  ${props.tierLabel.toUpperCase()}`, 62, 162);

  // NFC wave symbol (top right)
  ctx.save();
  ctx.translate(W - 96, 86);
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(0, 0, 14 + i * 13, -0.68, 0.68);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Optional circular profile photo
  if (photoImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(W - 118, 224, 52, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(photoImg, W - 170, 172, 104, 104);
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(W - 118, 224, 52, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Patient name
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.font = '500 16px "DM Sans", system-ui, sans-serif';
  ctx.fillText('PATIENT NAME', 62, 392);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 42px "Plus Jakarta Sans", system-ui, sans-serif';
  const safeName = (props.patientName || 'Aarav Sharma').slice(0, 22);
  ctx.fillText(safeName, 62, 442);

  // TapCare ID
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.font = '500 15px "DM Sans", system-ui, sans-serif';
  ctx.fillText('TAPCARE ID', 62, 496);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 28px "IBM Plex Mono", monospace';
  ctx.fillText(props.tapCareId || 'TC-DEMO-2026', 62, 534);

  // Blood group
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.font = '500 15px "DM Sans", system-ui, sans-serif';
  ctx.fillText('BLOOD GROUP', 420, 496);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 30px "IBM Plex Mono", monospace';
  ctx.fillText(props.bloodGroup || 'O+', 420, 534);

  // Emergency contact
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.font = '500 15px "DM Sans", system-ui, sans-serif';
  ctx.fillText('EMERGENCY CONTACT', 62, 578);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '500 22px "IBM Plex Mono", monospace';
  ctx.fillText(props.emergencyContact || '+91 98765 43210', 62, 608);

  // QR code container on bottom-right
  const qrSize = 186;
  const qrX = W - qrSize - 60;
  const qrY = H - qrSize - 46;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(qrX - 14, qrY - 14, qrSize + 28, qrSize + 28, 18);
  ctx.fill();

  if (qrCanvas) {
    ctx.drawImage(qrCanvas, qrX, qrY, qrSize, qrSize);
  }
}

function drawCardBack(
  canvas: HTMLCanvasElement,
  props: {
    tapCareId: string;
    primaryColor: string;
    accentColor: string;
    finish: CardFinish;
  },
  logoImg: HTMLImageElement | null,
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);

  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#08162E');
  grad.addColorStop(0.6, darkenHex(props.primaryColor, 0.25));
  grad.addColorStop(1, props.primaryColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Top magnetic/security bar aesthetic
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.fillRect(0, 62, W, 68);

  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '600 22px "IBM Plex Mono", monospace';
  ctx.fillText(`SECURE NFC  ·  ID ${props.tapCareId || 'TC-DEMO-2026'}`, 62, 104);

  // Center tagline
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 44px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('YOUR HEALTH. ONE CARD.', 62, 238);

  // Emergency instructions block
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.beginPath();
  ctx.roundRect(62, 286, W - 124, 198, 18);
  ctx.fill();

  ctx.fillStyle = '#6990ED';
  ctx.font = '700 18px "DM Sans", system-ui, sans-serif';
  ctx.fillText('EMERGENCY ACCESS INSTRUCTIONS', 94, 330);

  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = '400 22px "DM Sans", system-ui, sans-serif';
  ctx.fillText('1. Tap this card on any NFC-enabled smartphone or scan the front QR.', 94, 376);
  ctx.fillText('2. Only explicitly opted-in emergency details are displayed publicly.', 94, 414);
  ctx.fillText('3. Full medical records remain private behind patient authorization.', 94, 452);

  // Bottom branding + support (transparent light logo directly on card back)
  if (logoImg && logoImg.complete && logoImg.naturalWidth > 0) {
    const ratio = logoImg.naturalWidth / logoImg.naturalHeight;
    const drawH = 62;
    const drawW = drawH * ratio;
    ctx.drawImage(logoImg, 62, H - 118, drawW, drawH);
    ctx.fillStyle = 'rgba(255,255,255,0.76)';
    ctx.font = '400 20px "DM Sans", system-ui, sans-serif';
    ctx.fillText('support@tapcare.in  ·  24×7 Emergency Identity Assistance', 62 + drawW + 28, H - 76);
  } else {
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 32px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('TapCare', 62, H - 72);
    ctx.fillStyle = 'rgba(255,255,255,0.76)';
    ctx.font = '400 20px "DM Sans", system-ui, sans-serif';
    ctx.fillText('support@tapcare.in  ·  24×7 Emergency Identity Assistance', 220, H - 74);
  }

  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '400 16px "DM Sans", system-ui, sans-serif';
  ctx.fillText('If found, please notify TapCare support to return this card to its owner.', 62, H - 36);
}

export function SmartCard3D({
  patientName,
  tapCareId,
  bloodGroup,
  emergencyContact,
  primaryColor,
  accentColor,
  finish,
  tierLabel = 'Smart Card',
  photoDataUrl = null,
  viewSide = 'front',
  zoom = 1,
  autoFloat = true,
  autoRotate = false,
  heightClass = 'h-[420px]',
  transparentBg = true,
}: SmartCard3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const stateRef = useRef({
    viewSide,
    zoom,
    autoFloat,
    autoRotate,
    dragRotX: 0,
    dragRotY: 0,
    spinAngle: -0.22,
    dragging: false,
    lastX: 0,
    lastY: 0,
  });

  stateRef.current.viewSide = viewSide;
  stateRef.current.zoom = zoom;
  stateRef.current.autoFloat = autoFloat;
  stateRef.current.autoRotate = autoRotate;

  const frontCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const backCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const logoImgRef = useRef<HTMLImageElement | null>(null);
  const [logoLoadedTick, setLogoLoadedTick] = useState(0);
  const texturesRef = useRef<{ front?: THREE.CanvasTexture; back?: THREE.CanvasTexture }>({});
  const materialsRef = useRef<{ front?: THREE.MeshPhysicalMaterial; back?: THREE.MeshPhysicalMaterial; body?: THREE.MeshPhysicalMaterial }>({});
  const requestRenderRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      logoImgRef.current = img;
      setLogoLoadedTick((t) => t + 1);
    };
    img.src = TAPCARE_LOGO_LIGHT;
  }, []);

  // Redraw card CanvasTextures whenever customization props change
  useEffect(() => {
    const frontCanvas = frontCanvasRef.current;
    const backCanvas = backCanvasRef.current;
    if (!frontCanvas || !backCanvas) return;

    const qrCanvas = document.createElement('canvas');
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://tapcare.in';
    const safeId = (tapCareId || 'TC-DEMO-2026').replace(/[^A-Z0-9\-]/gi, '').toUpperCase();
    const emergencyUrl = `${origin}/?emergency=${encodeURIComponent(safeId)}`;

    let cancelled = false;
    const renderFaces = (loadedPhoto: HTMLImageElement | null) => {
      if (cancelled) return;
      drawCardFront(
        frontCanvas,
        { patientName, tapCareId: safeId, bloodGroup, emergencyContact, primaryColor, accentColor, finish, tierLabel },
        qrCanvas,
        loadedPhoto,
        logoImgRef.current,
      );
      drawCardBack(backCanvas, { tapCareId: safeId, primaryColor, accentColor, finish }, logoImgRef.current);

      if (texturesRef.current.front) texturesRef.current.front.needsUpdate = true;
      if (texturesRef.current.back) texturesRef.current.back.needsUpdate = true;

      const roughness = finish === 'brushed-metal' ? 0.24 : finish === 'satin' ? 0.34 : 0.62;
      const metalness = finish === 'brushed-metal' ? 0.62 : finish === 'satin' ? 0.22 : 0.08;
      const clearcoat = finish === 'brushed-metal' ? 0.65 : finish === 'satin' ? 0.85 : 0.25;

      if (materialsRef.current.front) {
        materialsRef.current.front.roughness = roughness;
        materialsRef.current.front.metalness = metalness;
        materialsRef.current.front.clearcoat = clearcoat;
        materialsRef.current.front.needsUpdate = true;
      }
      if (materialsRef.current.back) {
        materialsRef.current.back.roughness = roughness;
        materialsRef.current.back.metalness = metalness;
        materialsRef.current.back.clearcoat = clearcoat;
        materialsRef.current.back.needsUpdate = true;
      }
      if (materialsRef.current.body) {
        materialsRef.current.body.color.set(darkenHex(primaryColor, 0.3));
        materialsRef.current.body.metalness = finish === 'brushed-metal' ? 0.88 : 0.35;
        materialsRef.current.body.roughness = finish === 'brushed-metal' ? 0.22 : 0.4;
      }

      requestRenderRef.current?.();
    };

    QRCode.toCanvas(
      qrCanvas,
      emergencyUrl,
      { width: 200, margin: 0, color: { dark: '#08162E', light: '#FFFFFF' }, errorCorrectionLevel: 'M' },
      () => {
        if (photoDataUrl) {
          const img = new Image();
          img.onload = () => renderFaces(img);
          img.onerror = () => renderFaces(null);
          img.src = photoDataUrl;
        } else {
          renderFaces(null);
        }
      },
    );

    return () => {
      cancelled = true;
    };
  }, [patientName, tapCareId, bloodGroup, emergencyContact, primaryColor, accentColor, finish, tierLabel, photoDataUrl, logoLoadedTick]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Detect software WebGL from renderer string
    const isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: transparentBg,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (!transparentBg) {
      renderer.setClearColor(0xf4f7fc, 1);
    }

    const width = container.clientWidth || 560;
    const height = container.clientHeight || 420;
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.cursor = 'grab';

    const scene = new THREE.Scene();
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 50);
    camera.position.set(0, 0.25, 6.2);

    // Three-point studio lighting + cool hemisphere fill
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x08162e, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.2);
    keyLight.position.set(4.5, 5.5, 6);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x6990ed, 1.4);
    rimLight.position.set(-5, 2, -4);
    scene.add(rimLight);

    // Build dynamic CanvasTextures
    const frontCanvas = document.createElement('canvas');
    frontCanvas.width = 1024;
    frontCanvas.height = 646;
    frontCanvasRef.current = frontCanvas;

    const backCanvas = document.createElement('canvas');
    backCanvas.width = 1024;
    backCanvas.height = 646;
    backCanvasRef.current = backCanvas;

    drawCardFront(
      frontCanvas,
      {
        patientName,
        tapCareId: tapCareId || 'TC-DEMO-2026',
        bloodGroup,
        emergencyContact,
        primaryColor,
        accentColor,
        finish,
        tierLabel,
      },
      null,
      null,
      logoImgRef.current,
    );
    drawCardBack(backCanvas, {
      tapCareId: tapCareId || 'TC-DEMO-2026',
      primaryColor,
      accentColor,
      finish,
    }, logoImgRef.current);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const frontTex = new THREE.CanvasTexture(frontCanvas);
    frontTex.colorSpace = THREE.SRGBColorSpace;
    frontTex.anisotropy = maxAniso;

    const backTex = new THREE.CanvasTexture(backCanvas);
    backTex.colorSpace = THREE.SRGBColorSpace;
    backTex.anisotropy = maxAniso;

    texturesRef.current = { front: frontTex, back: backTex };

    // Composite 3D Card Group
    const cardGroup = new THREE.Group();
    scene.add(cardGroup);

    // 1. Extruded rounded core body
    const coreShape = createRoundedCardShape(CARD_W, CARD_H, CORNER_R);
    const bodyGeo = new THREE.ExtrudeGeometry(coreShape, {
      depth: CARD_D,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.012,
      bevelSegments: 5,
      curveSegments: 20,
    });
    bodyGeo.translate(0, 0, -CARD_D / 2);

    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(darkenHex(primaryColor, 0.3)),
      metalness: finish === 'brushed-metal' ? 0.88 : 0.35,
      roughness: finish === 'brushed-metal' ? 0.22 : 0.4,
      clearcoat: 0.5,
      clearcoatRoughness: 0.25,
    });
    const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
    bodyMesh.castShadow = !isSoftwareGl;
    bodyMesh.receiveShadow = !isSoftwareGl;
    cardGroup.add(bodyMesh);

    // 2. Front graphic plate
    const plateGeo = createNormalizedRoundedPlaneGeo(CARD_W - 0.01, CARD_H - 0.01, CORNER_R);
    const frontMat = new THREE.MeshPhysicalMaterial({
      map: frontTex,
      roughness: finish === 'brushed-metal' ? 0.24 : finish === 'satin' ? 0.34 : 0.62,
      metalness: finish === 'brushed-metal' ? 0.62 : finish === 'satin' ? 0.22 : 0.08,
      clearcoat: finish === 'satin' ? 0.85 : 0.35,
      clearcoatRoughness: 0.18,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const frontPlate = new THREE.Mesh(plateGeo, frontMat);
    frontPlate.position.z = CARD_D / 2 + 0.016;
    cardGroup.add(frontPlate);

    // 3. Back graphic plate
    const backMat = new THREE.MeshPhysicalMaterial({
      map: backTex,
      roughness: finish === 'brushed-metal' ? 0.24 : finish === 'satin' ? 0.34 : 0.62,
      metalness: finish === 'brushed-metal' ? 0.62 : finish === 'satin' ? 0.22 : 0.08,
      clearcoat: finish === 'satin' ? 0.85 : 0.35,
      clearcoatRoughness: 0.18,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const backPlate = new THREE.Mesh(plateGeo, backMat);
    backPlate.rotation.y = Math.PI;
    backPlate.position.z = -(CARD_D / 2 + 0.016);
    cardGroup.add(backPlate);

    // 4. Metallic Smart NFC Chip module (physical raised accent)
    const chipGeo = new THREE.BoxGeometry(0.46, 0.34, 0.018);
    const chipMat = new THREE.MeshPhysicalMaterial({
      color: 0xe2e8f0,
      metalness: 0.96,
      roughness: 0.2,
      clearcoat: 0.8,
    });
    const chipMesh = new THREE.Mesh(chipGeo, chipMat);
    chipMesh.position.set(-1.12, 0.2, CARD_D / 2 + 0.022);
    cardGroup.add(chipMesh);

    const chipEtchGeo = new THREE.BoxGeometry(0.18, 0.14, 0.02);
    const chipEtchMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.9,
      roughness: 0.35,
    });
    const chipEtch = new THREE.Mesh(chipEtchGeo, chipEtchMat);
    chipEtch.position.set(-1.12, 0.2, CARD_D / 2 + 0.023);
    cardGroup.add(chipEtch);

    // 5. Soft radial contact shadow plane
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 256;
    shadowCanvas.height = 128;
    const sCtx = shadowCanvas.getContext('2d');
    if (sCtx) {
      const rg = sCtx.createRadialGradient(128, 64, 12, 128, 64, 110);
      rg.addColorStop(0, 'rgba(8, 22, 46, 0.34)');
      rg.addColorStop(0.6, 'rgba(8, 22, 46, 0.12)');
      rg.addColorStop(1, 'rgba(8, 22, 46, 0)');
      sCtx.fillStyle = rg;
      sCtx.fillRect(0, 0, 256, 128);
    }
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    const shadowGeo = new THREE.PlaneGeometry(4.2, 1.35);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.85,
    });
    const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -1.52;
    scene.add(shadowPlane);

    materialsRef.current = { front: frontMat, back: backMat, body: bodyMat };

    // Handle pointer drag rotation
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
      stateRef.current.dragRotY += dx * 0.008;
      stateRef.current.dragRotX = THREE.MathUtils.clamp(stateRef.current.dragRotX + dy * 0.006, -0.55, 0.55);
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

    // WebGL context loss fallback
    const onLost = (e: Event) => {
      e.preventDefault();
      setWebglUnavailable(true);
    };
    const onRestored = () => {
      setWebglUnavailable(false);
      requestRender();
    };
    dom.addEventListener('webglcontextlost', onLost);
    dom.addEventListener('webglcontextrestored', onRestored);

    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (status === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 8);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 8);
      } else {
        frameId = window.setTimeout(cb, 90);
      }
    }

    function stepFrame(dt: number) {
      const st = stateRef.current;
      elapsed += dt;
      if (st.autoRotate && !st.dragging && !isSoftwareGl) {
        st.spinAngle += dt * 0.62;
      }
      const sideTargetY = st.viewSide === 'back' ? Math.PI : 0;
      const floatY = st.autoFloat && !isSoftwareGl ? Math.sin(elapsed * 1.45) * 0.08 : 0;
      const floatRotX = st.autoFloat && !st.dragging && !isSoftwareGl ? Math.cos(elapsed * 0.65) * 0.055 : 0;

      const targetY = st.autoRotate ? st.spinAngle + st.dragRotY : sideTargetY + st.dragRotY;
      const targetX = st.dragRotX + floatRotX;
      cardGroup.rotation.y = THREE.MathUtils.damp(cardGroup.rotation.y, targetY, 6, dt);
      cardGroup.rotation.x = THREE.MathUtils.damp(cardGroup.rotation.x, targetX, 6, dt);
      cardGroup.position.y = floatY;

      const targetZ = 6.2 / Math.max(0.75, Math.min(1.5, st.zoom));
      _tmpVec.set(0, 0.25, targetZ);
      camera.position.lerp(_tmpVec, isSoftwareGl ? 1 : 1 - Math.exp(-8 * dt));
      camera.lookAt(0, 0, 0);
    }

    let renderBusy = false;
    let renderDirty = false;
    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const now = performance.now();
        const dt = Math.min(0.05, Math.max(0.008, (now - lastTime) / 1000));
        lastTime = now;
        stepFrame(isSoftwareGl ? 0.12 : dt);
        renderer.render(scene, camera);
        const done = () => {
          renderBusy = false;
          if (renderDirty && !disposed) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    requestRenderRef.current = requestRender;

    // Initial render
    cardGroup.rotation.y = stateRef.current.viewSide === 'back' ? Math.PI : -0.18;
    cardGroup.rotation.x = 0.08;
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
      const w = Math.max(200, entry.contentRect.width);
      const h = Math.max(200, entry.contentRect.height);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (isSoftwareGl) requestRender();
    });
    resizeObserver.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointercancel', onPointerUp);
      dom.removeEventListener('webglcontextlost', onLost);
      dom.removeEventListener('webglcontextrestored', onRestored);
      bodyGeo.dispose();
      bodyMat.dispose();
      plateGeo.dispose();
      frontMat.dispose();
      backMat.dispose();
      chipGeo.dispose();
      chipMat.dispose();
      chipEtchGeo.dispose();
      chipEtchMat.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      shadowTex.dispose();
      frontTex.dispose();
      backTex.dispose();
      renderer.dispose();
    };
  }, [transparentBg]);

  if (webglUnavailable) {
    return (
      <div className={`${heightClass} w-full flex items-center justify-center p-4`}>
        <div
          className="w-full max-w-[400px] aspect-[1.586/1] rounded-2xl p-6 text-white flex flex-col justify-between shadow-2xl"
          style={{
            background: `linear-gradient(135deg, ${primaryColor}, ${accentColor})`,
          }}
        >
          <div className="flex items-start justify-between">
            <div>
              <img src={TAPCARE_LOGO_LIGHT} alt="TapCare" className="h-8 w-auto object-contain" />
              <p className="text-[11px] text-white/80 mt-2">Smart Medical Card · {tierLabel}</p>
            </div>
            <span className="text-xs font-mono text-white/85">NFC · QR</span>
          </div>
          <div>
            <p className="text-lg font-semibold">{patientName || 'Aarav Sharma'}</p>
            <div className="flex items-center gap-4 text-xs font-mono text-white/85 mt-1">
              <span>{tapCareId || 'TC-DEMO-2026'}</span>
              <span>Blood: {bloodGroup || 'O+'}</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative w-full ${heightClass} select-none`} aria-label="Interactive 3D TapCare smart medical card preview">
      <div ref={containerRef} className="w-full h-full" />
    </div>
  );
}
