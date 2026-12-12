import * as THREE from '../../vendor/three.module.js';
import { TUNING } from '../core/config.js';

/* ── 小工具 ─────────────────────────────────────────────── */

function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const randIn = (rng, lo, hi) => lo + rng() * (hi - lo);

/**
 * 经纬网格球：纬线之间是梯形（四边形），两极收成三角形。
 * 同一个面的顶点共用法线（面重心方向），因此一个梯形是一整块平面。
 */
function buildLatLonSphere(radius, latBands, lonSegments) {
  const positions = [];
  const normals = [];
  const step = (Math.PI * 2) / lonSegments;
  const bandAngle = Math.PI / latBands;

  const at = (phi, lam) =>
    new THREE.Vector3(
      radius * Math.sin(phi) * Math.cos(lam),
      radius * Math.cos(phi),
      radius * Math.sin(phi) * Math.sin(lam)
    );

  const pushFace = (corners) => {
    const center = new THREE.Vector3();
    corners.forEach((v) => center.add(v));
    center.multiplyScalar(1 / corners.length);
    const normal = center.clone().normalize();

    const flip =
      new THREE.Vector3()
        .subVectors(corners[1], corners[0])
        .cross(new THREE.Vector3().subVectors(corners[2], corners[0]))
        .dot(normal) < 0;

    for (let k = 1; k < corners.length - 1; k += 1) {
      const tri = flip
        ? [corners[0], corners[k + 1], corners[k]]
        : [corners[0], corners[k], corners[k + 1]];
      for (const v of tri) {
        positions.push(v.x, v.y, v.z);
        normals.push(normal.x, normal.y, normal.z);
      }
    }
  };

  for (let i = 0; i < latBands; i += 1) {
    const phi1 = i * bandAngle;
    const phi2 = (i + 1) * bandAngle;

    for (let j = 0; j < lonSegments; j += 1) {
      const lam1 = j * step;
      const lam2 = (j + 1) * step;

      if (i === 0) {
        pushFace([at(0, 0), at(phi2, lam1), at(phi2, lam2)]);
      } else if (i === latBands - 1) {
        pushFace([at(phi1, lam1), at(Math.PI, 0), at(phi1, lam2)]);
      } else {
        pushFace([at(phi1, lam1), at(phi1, lam2), at(phi2, lam2), at(phi2, lam1)]);
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));

  // 网格线：纬线圈 + 经线
  const linePoints = [];
  const pushLine = (a, b) => linePoints.push(a.x, a.y, a.z, b.x, b.y, b.z);
  for (let i = 1; i < latBands; i += 1) {
    const phi = i * bandAngle;
    for (let j = 0; j < lonSegments; j += 1) {
      pushLine(at(phi, j * step), at(phi, (j + 1) * step));
    }
  }
  // 经线隔一条画一条，避免细分后网格过密
  for (let j = 0; j < lonSegments; j += 2) {
    const lam = j * step;
    for (let i = 0; i < latBands; i += 1) {
      pushLine(at(i * bandAngle, lam), at((i + 1) * bandAngle, lam));
    }
  }

  const edgeGeometry = new THREE.BufferGeometry();
  edgeGeometry.setAttribute('position', new THREE.Float32BufferAttribute(linePoints, 3));

  return { geometry, edgeGeometry };
}

function glowTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 253, 244, 0.95)');
  grad.addColorStop(0.16, 'rgba(232, 241, 246, 0.5)');
  grad.addColorStop(0.5, 'rgba(150, 186, 206, 0.13)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

/**
 * 星球位于屏幕左侧并超出画面，只露出弧形地平线；
 * 星野、主星与卫星挂在「天球」组上，缓慢绕着星球转。
 */
export function createGlobe(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 260);
  camera.position.set(0, 0, 5);

  // 天球：以星球为圆心，整体缓慢自转
  const sky = new THREE.Group();
  scene.add(sky);

  // ── 星球 ────────────────────────────────────────────────
  const G = TUNING.globe;
  const { geometry, edgeGeometry } = buildLatLonSphere(1.34, G.latBands, G.lonSegments);
  const material = new THREE.MeshStandardMaterial({
    color: G.color,
    roughness: 0.86,
    metalness: 0.08,
  });
  const globe = new THREE.Mesh(geometry, material);
  globe.rotation.set(0.1, 0, 0.05);
  scene.add(globe);

  const edges = new THREE.LineSegments(
    edgeGeometry,
    new THREE.LineBasicMaterial({
      color: G.edgeColor,
      transparent: true,
      opacity: 0.11,
    })
  );
  globe.add(edges);

  // ── 大气散射：贴着地表的薄壳，边缘起辉 ──────────────────
  const atmosphere = new THREE.Mesh(
    new THREE.SphereGeometry(1.34 * G.atmosphere, 96, 64),
    new THREE.ShaderMaterial({
      uniforms: {
        glowColor: { value: new THREE.Color(0x86bdd8) },
        intensity: { value: 0.95 },
      },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vView;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vView = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform vec3 glowColor;
        uniform float intensity;
        varying vec3 vNormal;
        varying vec3 vView;
        void main() {
          // 均匀散射：整面有一层几乎一致的薄雾，只在贴近地平线处平缓加厚
          float mu = clamp(abs(dot(normalize(vNormal), normalize(vView))), 0.0, 1.0);
          float veil = 0.28 + 0.42 * pow(1.0 - mu, 1.8);
          float alpha = clamp(veil * intensity, 0.0, 1.0);
          gl_FragColor = vec4(glowColor * alpha, alpha);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.FrontSide,
    })
  );
  globe.add(atmosphere);

  // ── 主星 ────────────────────────────────────────────────
  const starSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture(),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  sky.add(starSprite);

  // 主星实体：有体积的球体，外面再裹一层光晕
  const starCore = new THREE.Mesh(
    new THREE.SphereGeometry(1, 20, 14),
    new THREE.MeshBasicMaterial({ color: 0xfffaf0, transparent: true, opacity: 1 })
  );
  sky.add(starCore);

  // ── 光照 ────────────────────────────────────────────────
  const key = new THREE.DirectionalLight(0xdce9f0, 2.2);
  key.position.set(4.6, 3.0, 4.2);
  scene.add(key);

  const rim = new THREE.DirectionalLight(0x6d93a8, 1.2);
  rim.position.set(-3.4, -1.2, -2.2);
  scene.add(rim);

  const ambient = new THREE.AmbientLight(0x1d272d, 2.6);
  scene.add(ambient);

  // ── 卫星 ────────────────────────────────────────────────
  // 以卫星半径为 1，切成 10 条纬带的天体
  const moonProto = buildLatLonSphere(1, 10, 16).geometry;
  const moonMaterial = new THREE.MeshStandardMaterial({
    color: 0x9aa2a4,
    roughness: 0.96,
    metalness: 0.02,
    emissive: 0x121a1d,
    transparent: true,
    opacity: 1,
  });
  const moons = [];
  const starLayers = [];

  let planetScale = 1;
  let planetRadius = 1.34;
  let skyFade = 0;

  function applySkyOpacity() {
    const f = skyFade;
    for (const layer of starLayers) layer.material.opacity = layer.userData.baseOpacity * f;
    starSprite.material.opacity = (starSprite.userData.baseOpacity ?? 0.8) * f;
    starCore.material.opacity = starCore.userData.baseOpacity * f;
    moonMaterial.opacity = f;
  }

  function layoutMoons() {
    for (const moon of moons) {
      moon.mesh.position.x = planetRadius * moon.orbitRatio;
      moon.mesh.scale.setScalar(planetRadius * moon.sizeRatio);
    }
  }

  function clearMoons() {
    for (const moon of moons) {
      sky.remove(moon.tilt);
      moon.mesh.geometry.dispose();
    }
    moons.length = 0;
  }

  function makeMoons(rng) {
    clearMoons();
    const count = rng() < 0.5 ? 1 : 2;
    for (let i = 0; i < count; i += 1) {
      const tilt = new THREE.Group();
      tilt.rotation.set(randIn(rng, -0.35, 0.35), randIn(rng, 0, Math.PI * 2), randIn(rng, -0.4, 0.4));

      const spin = new THREE.Group();
      tilt.add(spin);

      const mesh = new THREE.Mesh(moonProto.clone(), moonMaterial);
      spin.add(mesh);
      spin.rotation.y = randIn(rng, 0, Math.PI * 2);

      sky.add(tilt);
      moons.push({
        tilt,
        spin,
        mesh,
        speed: randIn(rng, 0.035, 0.075) * (rng() < 0.3 ? -1 : 1),
        orbitRatio: 1.9 + i * 0.42, // 相对星球半径
        sizeRatio: randIn(rng, 0.08, 0.1375), // 原尺寸的 250%
      });
    }
    layoutMoons();
  }

  // ── 随机布局：每个新文明重来，并柔顺淡入 ────────────────
  function regenerate() {
    const rng = makeRng(Math.floor(Math.random() * 0xffffffff));

    for (const layer of starLayers) {
      sky.remove(layer);
      layer.geometry.dispose();
      layer.material.dispose();
    }
    starLayers.length = 0;

    for (const conf of [
      { count: 1700, size: 1.8, opacity: 0.42 },
      { count: 420, size: 3.0, opacity: 0.8 },
    ]) {
      const pos = [];
      for (let i = 0; i < conf.count; i += 1) {
        const phi = Math.acos(randIn(rng, -1, 1));
        const lam = randIn(rng, 0, Math.PI * 2);
        const r = randIn(rng, 30, 70);
        pos.push(
          r * Math.sin(phi) * Math.cos(lam),
          r * Math.cos(phi),
          r * Math.sin(phi) * Math.sin(lam)
        );
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      const m = new THREE.PointsMaterial({
        color: 0xd9e3e7,
        size: conf.size,
        sizeAttenuation: false,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const points = new THREE.Points(g, m);
      points.userData.baseOpacity = conf.opacity;
      sky.add(points);
      starLayers.push(points);
    }

    // 主星：悬在天球深处，实体球 + 外层光晕
    // 初始落在右上方开阔天区，避免被星球或界面面板遮住
    const starPos = new THREE.Vector3(
      randIn(rng, 0.5, 6),
      randIn(rng, 3.2, 7),
      randIn(rng, -30, -18)
    );
    const coreSize = randIn(rng, 0.42, 0.62);
    starCore.position.copy(starPos);
    starCore.scale.setScalar(coreSize);
    starCore.userData.baseOpacity = 1;

    starSprite.position.copy(starPos);
    const haloSize = coreSize * randIn(rng, 5.2, 7.6);
    starSprite.scale.set(haloSize, haloSize, 1);
    starSprite.userData.baseOpacity = randIn(rng, 0.6, 0.85);

    makeMoons(rng);
    skyFade = 0;
    applySkyOpacity();
  }

  /**
   * 版面：星球在上方偏左，半径按视口高度给定，
   * 只让一段弧形地平线进入画面。
   */
  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();

    const L = TUNING.globe.layout;
    const visibleHeight = 2 * camera.position.z * Math.tan((camera.fov * Math.PI) / 360);
    const visibleWidth = visibleHeight * camera.aspect;

    const radius = visibleHeight * L.radiusOfHeight;
    planetRadius = radius;
    planetScale = radius / 1.34;
    globe.scale.setScalar(planetScale);

    const limbX = -visibleWidth / 2 + visibleWidth * L.limbAtWidth;
    globe.position.set(limbX - radius, visibleHeight * L.centerShiftY, 0);
    sky.position.copy(globe.position);

    layoutMoons();
  }

  let activity = 0;
  let spin = TUNING.globe.baseSpin;

  function update(dt) {
    activity = Math.max(0, activity - dt * TUNING.globe.spinDecay);
    const targetSpin =
      TUNING.globe.baseSpin + (TUNING.globe.peakSpin - TUNING.globe.baseSpin) * activity;
    spin += (targetSpin - spin) * Math.min(1, dt * 2.4);

    globe.rotation.y += spin * dt;
    globe.rotation.x = 0.1 + Math.sin(globe.rotation.y * 0.18) * 0.015;

    // 背景绕着星球缓慢转圈（逆时针）
    sky.rotation.y -= TUNING.globe.skySpin * dt;
    sky.rotation.z = Math.sin(sky.rotation.y * 0.35) * 0.04;

    for (const moon of moons) {
      moon.spin.rotation.y += moon.speed * dt;
      moon.mesh.rotation.y += 0.1 * dt;
    }

    if (skyFade < 1) {
      skyFade = Math.min(1, skyFade + dt / 1.4);
      applySkyOpacity();
    }

    renderer.render(scene, camera);
  }

  function pulse() {
    activity = 1;
  }

  window.addEventListener('resize', resize);
  regenerate();
  resize();

  return { update, pulse, resize, regenerate };
}
