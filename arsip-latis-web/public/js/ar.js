/* =========================================================
   AR Kartu Artefak — MindAR (image tracking) + Three.js
   Dimuat secara lazy hanya saat halaman kamera AR dibuka.
   Menampilkan model 3D .glb (Arca_Dwarapala_1.glb) tepat di
   atas kartu artefak secara real-time.
   ========================================================= */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MindARThree } from 'mindar-image-three';
import { AR_TARGETS } from './data.js';

const TARGET_SRC = 'targets/targets.mind';
const MODEL_WIDTH = 0.85;          // lebar model relatif terhadap lebar kartu (kartu = 1 unit MindAR)
const CARD_ASPECT = 2676 / 1911;   // rasio tinggi/lebar gambar target pada targets.mind

/** Normalisasi bounding-box model 3D agar berdiri tegak di atas permukaan kartu. */
function fitModel(root) {
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const footprint = Math.max(size.x, size.z);
  const scale = MODEL_WIDTH / (footprint || 1);

  const pivot = new THREE.Group();
  root.position.set(-center.x, -box.min.y, -center.z);
  pivot.add(root);
  pivot.scale.setScalar(scale);

  // Orientasi: sumbu Y model menghadap keluar (sumbu +Z) dari bidang kartu
  const stand = new THREE.Group();
  stand.rotation.x = Math.PI / 2;
  stand.add(pivot);

  return { stand, pivot, height: size.y * scale };
}

/** Membuat objek 3D untuk setiap target di targets.mind. */
async function buildAnchorContent(cfg, gltfLoader, texLoader) {
  const group = new THREE.Group();

  if (cfg.model) {
    const gltf = await gltfLoader.loadAsync(cfg.model);
    gltf.scene.traverse((child) => {
      if (child.isMesh && child.material) {
        child.castShadow = false;
        child.receiveShadow = false;
        if ('envMapIntensity' in child.material) {
          child.material.envMapIntensity = 1.1;
        }
      }
    });
    const { stand, pivot, height } = fitModel(gltf.scene);

    // Pedestal cincin emas tipis di permukaan kartu agar 3D terasa menyatu
    const ringGeo = new THREE.RingGeometry(0.42, 0.46, 48);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xefbd77,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.z = 0.005;

    group.add(ring);
    group.add(stand);
    group.userData = { mode: 'model', pivot, ring, height };
  } else {
    // Fallback jika kartu belum punya file .glb: tampilkan kartu 3D melayang
    const tex = await texLoader.loadAsync(`assets/cards/${cfg.slug}.png`).catch(() => null);
    if (tex) tex.colorSpace = THREE.SRGBColorSpace;
    const geo = new THREE.PlaneGeometry(0.84, 0.84 * CARD_ASPECT);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      side: THREE.DoubleSide,
      color: tex ? 0xffffff : 0xefbd77
    });
    const plane = new THREE.Mesh(geo, mat);
    plane.position.z = 0.14;
    group.add(plane);
    group.userData = { mode: 'plane', plane };
  }

  return group;
}

/**
 * Memulai sesi MindAR Image Tracking.
 * @param {object} opts
 * @param {HTMLElement} opts.container
 * @param {(slug: string) => void} opts.onFound
 * @param {() => void} opts.onLost
 */
export async function startAR({ container, onFound, onLost }) {
  const mindar = new MindARThree({
    container,
    imageTargetSrc: TARGET_SRC,
    uiLoading: 'no',
    uiScanning: 'no',
    uiError: 'no',
    filterMinCF: 0.0001,
    filterBeta: 0.001
  });

  const { renderer, scene, camera } = mindar;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  // Pencahayaan museum 3-titik agar detail pahatan batu andesit tampak tajam
  scene.add(new THREE.HemisphereLight(0xfff4e0, 0x163d39, 1.35));

  const keyLight = new THREE.DirectionalLight(0xfff7e8, 1.85);
  keyLight.position.set(1.2, 1.4, 2.2);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xefbd77, 0.85);
  rimLight.position.set(-1.5, -0.8, 1.0);
  scene.add(rimLight);

  const gltfLoader = new GLTFLoader();
  const texLoader = new THREE.TextureLoader();

  const anchors = [];
  let tracked = null;
  let stopped = false;
  let userSpinOffset = 0;

  // Sentuh/geser layar kamera untuk memutar manual model 3D artefak
  let dragging = false;
  let lastX = 0;
  const onPointerDown = (e) => { dragging = true; lastX = e.clientX; };
  const onPointerMove = (e) => {
    if (!dragging) return;
    userSpinOffset += (e.clientX - lastX) * 0.012;
    lastX = e.clientX;
  };
  const onPointerUp = () => { dragging = false; };
  container.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);

  for (const cfg of AR_TARGETS) {
    const anchor = mindar.addAnchor(cfg.index);
    const content = await buildAnchorContent(cfg, gltfLoader, texLoader);
    content.scale.setScalar(0.0001);
    anchor.group.add(content);

    const entry = { cfg, content, appear: 0, visible: false };
    anchor.onTargetFound = () => {
      entry.visible = true;
      tracked = cfg.slug;
      onFound?.(cfg.slug);
    };
    anchor.onTargetLost = () => {
      entry.visible = false;
      if (tracked === cfg.slug) {
        tracked = null;
        onLost?.();
      }
    };
    anchors.push(entry);
  }

  await mindar.start();

  // Pastikan elemen <video> kamera tidak tertutup background (MindAR default z-index: -2)
  if (mindar.video) {
    mindar.video.setAttribute('playsinline', '');
    mindar.video.setAttribute('webkit-playsinline', '');
    mindar.video.muted = true;
    mindar.video.style.zIndex = '0';
    if (mindar.video.paused) {
      await mindar.video.play().catch(() => {});
    }
  }
  renderer.domElement.style.zIndex = '1';
  if (mindar.cssRenderer?.domElement) {
    mindar.cssRenderer.domElement.style.zIndex = '2';
    mindar.cssRenderer.domElement.style.pointerEvents = 'none';
  }
  window.dispatchEvent(new Event('resize'));

  const t0 = performance.now();
  let last = t0;

  renderer.setAnimationLoop(() => {
    const now = performance.now();
    const t = (now - t0) / 1000;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    for (const e of anchors) {
      e.appear += ((e.visible ? 1 : 0) - e.appear) * Math.min(1, dt * 8.5);
      const s = Math.max(0.0001, e.appear);
      e.content.scale.setScalar(s);

      const d = e.content.userData;
      if (d.mode === 'model') {
        d.pivot.rotation.y = t * 0.65 + userSpinOffset;
        e.content.position.z = Math.sin(t * 2.1) * 0.012;
        if (d.ring) d.ring.rotation.z = -t * 0.35;
      } else if (d.mode === 'plane') {
        d.plane.position.z = 0.14 + Math.sin(t * 2) * 0.02;
        d.plane.rotation.y = Math.sin(t * 1.2) * 0.12 + userSpinOffset * 0.5;
      }
    }

    renderer.render(scene, camera);
  });

  return {
    get tracked() { return tracked; },
    stop() {
      if (stopped) return;
      stopped = true;
      container.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.setAnimationLoop(null);
      const stream = mindar.video?.srcObject;
      try { mindar.stop(); } catch (_) {}
      if (stream && typeof stream.getTracks === 'function') {
        stream.getTracks().forEach(track => track.stop());
      }
      renderer.dispose?.();
      container.replaceChildren();
    }
  };
}
