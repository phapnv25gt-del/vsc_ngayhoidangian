import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  HOUSE_TOUR_ZONES,
  HouseTourZone,
  HouseZoneId,
} from '../data/thaiHouseData';
import { createHouseTextures, HouseTextures } from './houseTextures';

export type HouseNavigationMode = 'character' | 'orbit';
export type CharacterCameraView = 'first_person' | 'third_person';

export interface HouseHotspotLabel {
  id: HouseZoneId;
  label: string;
  thaiName: string;
  x: number;
  y: number;
  visible: boolean;
  isActive: boolean;
}

export interface ThaiHouseCallbacks {
  onSelectZone: (zone: HouseTourZone) => void;
  onLabelsUpdated: (labels: HouseHotspotLabel[]) => void;
  onNearbyZoneChanged?: (zone: HouseTourZone | null) => void;
  onInteractZone?: (zone: HouseTourZone) => void;
  onCharacterMoved?: (pos: { x: number; y: number; z: number; onFloor: boolean }) => void;
  onCameraViewChanged?: (view: CharacterCameraView) => void;
  onNavigationModeChanged?: (mode: HouseNavigationMode) => void;
  onViewLockChanged?: (locked: boolean) => void;
  onContextLost: (lost: boolean) => void;
}

const FLOOR_Y = 1.90;
const EYE_HEIGHT = 1.20;
const CHAR_HEIGHT = 1.34;
const CHAR_RADIUS = 0.22;
const CHAR_SCALE = 0.78;
const GRAVITY = -16.5;
const JUMP_VELOCITY = 5.1;

// Pre-allocated math helpers (zero GC inside animation loop)
const _projVec = new THREE.Vector3();
const _targetCamPos = new THREE.Vector3();
const _targetCtrlPos = new THREE.Vector3();
const _walkForward = new THREE.Vector3();
const _walkRight = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);
const _camDelta = new THREE.Vector3();

const ZONE_CHARACTER_SPOTS: Record<HouseZoneId, [number, number, number]> = {
  overview: [2.85, 0, 6.8],
  roof: [5.4, 0, 6.2],
  stairs: [2.85, 0, 5.75],
  living: [1.55, FLOOR_Y, 1.35],
  hearth: [-0.45, FLOOR_Y, 0.35],
  loom: [1.55, FLOOR_Y, -0.85],
  altar: [-2.1, FLOOR_Y, -1.35],
  waterwheel: [-4.2, 0, 4.4],
};

export class ThaiHouseScene {
  private container: HTMLElement;
  private callbacks: ThaiHouseCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private envTexture: THREE.Texture;
  private textures: HouseTextures;

  private disposableGeometries: THREE.BufferGeometry[] = [];
  private disposableMaterials: THREE.Material[] = [];

  private frontRoofGroup!: THREE.Group;
  private waterwheelGroup!: THREE.Group;
  private hearthLight!: THREE.PointLight;
  private emberMat!: THREE.MeshStandardMaterial;

  // Articulated 3D Thai Visitor Character
  private characterGroup!: THREE.Group;
  private charPelvis!: THREE.Group;
  private charHead!: THREE.Group;
  private charLeftArm!: THREE.Group;
  private charRightArm!: THREE.Group;
  private charLeftLeg!: THREE.Group;
  private charRightLeg!: THREE.Group;
  private walkTargetRing!: THREE.Mesh;

  private charPos = new THREE.Vector3(2.85, 0, 6.8);
  private charVelY = 0;
  private isGrounded = true;
  private charYaw = Math.PI; // Facing towards the house/stairs (-Z)
  private charTargetYaw = Math.PI;
  private walkPhase = 0;
  private clickWalkTarget: THREE.Vector3 | null = null;
  private isAutoInteriorCutaway = false;
  private manualRoofCutaway = false;

  private boxColliders: {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    minZ: number;
    maxZ: number;
    walkableTop?: boolean;
  }[] = [];
  private cylColliders: {
    x: number;
    z: number;
    r: number;
    minY: number;
    maxY: number;
    walkableTop?: boolean;
  }[] = [];
  private hitboxes: THREE.Object3D[] = [];
  private walkableMeshes: THREE.Object3D[] = [];
  private hotspotAnchors: {
    zone: HouseTourZone;
    pos: THREE.Vector3;
  }[] = [];

  private raycaster = new THREE.Raycaster();
  private walkRaycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerDownPos = { x: 0, y: 0 };
  private keysPressed: Record<string, boolean> = {};
  private virtualInput = { forward: 0, strafe: 0 };

  private navigationMode: HouseNavigationMode = 'character';
  private cameraView: CharacterCameraView = 'first_person';
  private fpYaw = 0.08;
  private fpPitch = -0.04;
  private isDraggingLook = false;
  private lastDragPos = { x: 0, y: 0 };
  private nativePointerLocked = false;
  private softViewLock = false;
  private softLockHasBaseline = false;
  private pendingPointerLock = false;
  private activeZoneId: HouseZoneId = 'overview';
  private nearbyZoneId: HouseZoneId | null = null;
  private autoRotate = false;
  private isFlyingCamera = false;
  private elapsedTime = 0;

  private frameId = 0;
  private lastTickTime = performance.now();
  private isDisposed = false;

  constructor(container: HTMLElement, callbacks: ThaiHouseCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = this.detectSoftwareWebGL();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x162233);
    this.scene.fog = new THREE.FogExp2(0x1b2b3f, 0.015);

    this.camera = new THREE.PerspectiveCamera(62, width / height, 0.12, 160);
    this.camera.rotation.order = 'YXZ';

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envTexture = pmremGenerator.fromScene(roomEnv, 0.04).texture;
    this.scene.environment = this.envTexture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(this.charPos.x, this.charPos.y + 1.05, this.charPos.z);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.075;
    this.controls.minDistance = 2.0;
    this.controls.maxDistance = 26;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.03;
    this.controls.minPolarAngle = 0.12;

    this.controls.addEventListener('start', () => {
      this.isFlyingCamera = false;
    });

    this.raycaster.layers.set(1);
    this.walkRaycaster.layers.set(2);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createHouseTextures(maxAniso);

    this.setupLighting();
    this.buildValleyEnvironment();
    this.buildStiltHouseStructure();
    this.buildStaircasesAndUnderStilt();
    this.buildRoofAndKhauCut();
    this.buildInteriorArtifacts();
    this.buildWaterwheelAndHoaBanTrees();
    this.buildControllableCharacter();
    this.registerHotspots();

    // Start in First-Person view standing in the front yard looking at the stilt house
    this.characterGroup.visible = false;
    this.controls.enabled = false;
    this.applyFirstPersonCamera(0);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.emitHotspotLabels();
    this.tick();
  }

  private detectSoftwareWebGL(): boolean {
    try {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param) || '');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return true;
    }
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    this.disposableMaterials.push(mat);
    return mat;
  }

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.disposableGeometries.push(geo);
    return geo;
  }

  private addBoxCollider(
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
    minZ: number,
    maxZ: number,
    walkableTop = false,
  ) {
    this.boxColliders.push({
      minX,
      maxX,
      minY,
      maxY,
      minZ,
      maxZ,
      walkableTop,
    });
  }

  private addCylCollider(
    x: number,
    z: number,
    r: number,
    minY: number,
    maxY: number,
    walkableTop = false,
  ) {
    this.cylColliders.push({ x, z, r, minY, maxY, walkableTop });
  }

  private setupLighting() {
    const hemi = new THREE.HemisphereLight(0xa3c4f3, 0x262119, 0.88);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffe9c4, 2.2);
    sun.position.set(14, 16, 12);
    sun.castShadow = !this.isSoftwareGl;
    sun.shadow.mapSize.width = 2048;
    sun.shadow.mapSize.height = 2048;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 48;
    const d = 14;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight(0x7dd3fc, 0.65);
    rim.position.set(-14, 10, -14);
    this.scene.add(rim);

    this.hearthLight = new THREE.PointLight(0xff7b29, 4.2, 9.5, 1.6);
    this.hearthLight.position.set(-1.65, FLOOR_Y + 0.65, -0.35);
    this.scene.add(this.hearthLight);
  }

  private buildValleyEnvironment() {
    // Sky dome with smooth Tây Bắc twilight/dawn horizon gradient
    const skyGeo = this.trackGeo(new THREE.SphereGeometry(78, 32, 20));
    const skyPos = skyGeo.attributes.position;
    const skyColors = new Float32Array(skyPos.count * 3);
    const zenithCol = new THREE.Color(0x0d1726);
    const midCol = new THREE.Color(0x1a2d45);
    const horizonCol = new THREE.Color(0x2d4661);
    const tmpCol = new THREE.Color();

    for (let i = 0; i < skyPos.count; i++) {
      const yNorm = THREE.MathUtils.clamp(skyPos.getY(i) / 78, 0, 1);
      if (yNorm < 0.25) {
        tmpCol.lerpColors(horizonCol, midCol, yNorm / 0.25);
      } else {
        tmpCol.lerpColors(midCol, zenithCol, (yNorm - 0.25) / 0.75);
      }
      skyColors[i * 3] = tmpCol.r;
      skyColors[i * 3 + 1] = tmpCol.g;
      skyColors[i * 3 + 2] = tmpCol.b;
    }
    skyGeo.setAttribute('color', new THREE.BufferAttribute(skyColors, 3));
    const skyMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        side: THREE.BackSide,
        fog: false,
      }),
    );
    this.scene.add(new THREE.Mesh(skyGeo, skyMat));

    const groundGeo = this.trackGeo(new THREE.CircleGeometry(52, 64));
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.textures.groundTerrain,
        roughness: 0.92,
        metalness: 0.02,
      }),
    );
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.receiveShadow = true;
    ground.layers.enable(2);
    this.scene.add(ground);
    this.walkableMeshes.push(ground);

    // Packed earth / stone stepping path leading from yard up to the 9-step stairs
    const pathMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x574c3e,
        roughness: 0.94,
        metalness: 0.02,
      }),
    );
    const padGeo = this.trackGeo(new THREE.CylinderGeometry(0.62, 0.68, 0.04, 10));
    for (const [px, pz, sx, sz] of [
      [2.85, 5.75, 1.4, 0.9],
      [2.85, 6.75, 1.1, 0.85],
      [2.8, 7.8, 1.0, 0.8],
      [2.5, 8.85, 0.95, 0.8],
    ]) {
      const pad = new THREE.Mesh(padGeo, pathMat);
      pad.scale.set(sx, 1, sz);
      pad.position.set(px, 0.015, pz);
      pad.receiveShadow = true;
      pad.layers.enable(2);
      this.scene.add(pad);
      this.walkableMeshes.push(pad);
    }

    // Rolling layered Tây Bắc mountain silhouettes (smooth rounded hills instead of pointy cones)
    const nearHillMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1d2e25,
        roughness: 0.95,
        metalness: 0.02,
      }),
    );
    const farHillMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x18272b,
        roughness: 0.96,
        metalness: 0.02,
      }),
    );
    const hillGeo = this.trackGeo(
      new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    );
    const hills: [number, number, number, number, number, boolean][] = [
      [-19, -24, 14, 6.5, 11, false],
      [-2, -28, 17, 8.2, 12, true],
      [17, -25, 15, 7.2, 11, false],
      [-27, -6, 12, 5.8, 15, true],
      [28, -8, 13, 6.2, 15, true],
      [8, -36, 22, 10.5, 14, true],
      [-14, -36, 20, 9.5, 14, true],
    ];
    for (const [hx, hz, sx, sy, sz, isFar] of hills) {
      const hill = new THREE.Mesh(hillGeo, isFar ? farHillMat : nearHillMat);
      hill.scale.set(sx, sy, sz);
      hill.position.set(hx, -0.35, hz);
      this.scene.add(hill);
    }

    // Stream bed & reflective mountain stream with cobblestone banks
    const streamPoints = [
      new THREE.Vector3(-9.2, 0.025, -14),
      new THREE.Vector3(-6.4, 0.025, -4),
      new THREE.Vector3(-5.6, 0.025, 4.2),
      new THREE.Vector3(-6.7, 0.025, 12),
      new THREE.Vector3(-9.5, 0.025, 21),
    ];
    const streamCurve = new THREE.CatmullRomCurve3(streamPoints);
    const bankGeo = this.trackGeo(
      new THREE.TubeGeometry(streamCurve, 56, 1.38, 8, false),
    );
    bankGeo.scale(1, 0.04, 1);
    const bankMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3b4036,
        roughness: 0.94,
      }),
    );
    const bankMesh = new THREE.Mesh(bankGeo, bankMat);
    bankMesh.position.y = -0.01;
    bankMesh.receiveShadow = true;
    this.scene.add(bankMesh);

    const streamGeo = this.trackGeo(
      new THREE.TubeGeometry(streamCurve, 56, 0.96, 8, false),
    );
    streamGeo.scale(1, 0.05, 1);
    const streamMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1b6f99,
        roughness: 0.12,
        metalness: 0.34,
      }),
    );
    const stream = new THREE.Mesh(streamGeo, streamMat);
    stream.position.y = 0.012;
    stream.receiveShadow = true;
    this.scene.add(stream);

    // Riverbank stones (InstancedMesh)
    const rockGeo = this.trackGeo(new THREE.DodecahedronGeometry(0.24, 0));
    const rockMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x5c646d, roughness: 0.88 }),
    );
    const rockCount = 46;
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < rockCount; i++) {
      const t = (i + 0.5) / rockCount;
      const pt = streamCurve.getPoint(t);
      const side = i % 2 === 0 ? -1 : 1;
      const offset = 1.05 + (i % 5) * 0.11;
      dummy.position.set(
        pt.x + side * offset,
        0.04,
        pt.z + Math.sin(i * 2.1) * 0.25,
      );
      dummy.scale.set(
        0.85 + (i % 4) * 0.28,
        0.48 + (i % 3) * 0.16,
        0.8 + (i % 3) * 0.25,
      );
      dummy.rotation.y = i * 1.1;
      dummy.updateMatrix();
      rocks.setMatrixAt(i, dummy.matrix);
    }
    rocks.instanceMatrix.needsUpdate = true;
    rocks.castShadow = true;
    rocks.receiveShadow = true;
    this.scene.add(rocks);
  }

  private createBeamBetween(
    p0: THREE.Vector3,
    p1: THREE.Vector3,
    radius: number,
    mat: THREE.Material,
  ): THREE.Mesh {
    const len = p0.distanceTo(p1);
    const geo = this.trackGeo(
      new THREE.CylinderGeometry(radius, radius, len, 8),
    );
    geo.rotateX(Math.PI / 2);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(p0).lerp(p1, 0.5);
    mesh.lookAt(p1);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  private buildStiltHouseStructure() {
    const woodMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.textures.woodAlbedo,
        roughness: 0.78,
        metalness: 0.04,
      }),
    );
    const darkBeamMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3a2516,
        roughness: 0.72,
        metalness: 0.06,
      }),
    );
    const stoneMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x737b84,
        roughness: 0.9,
        metalness: 0.04,
      }),
    );
    const bambooMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.textures.bambooWeave,
        roughness: 0.85,
        metalness: 0.02,
      }),
    );

    const houseGroup = new THREE.Group();
    this.scene.add(houseGroup);

    const xCols = [-3.9, -1.3, 1.3, 3.9];
    const zRows = [-2.4, -0.8, 0.8, 2.4];

    const stoneGeo = this.trackGeo(new THREE.CylinderGeometry(0.2, 0.27, 0.16, 8));
    // Outer wall columns end cleanly at the wall-plate beam (y = 4.10)
    const outerColGeo = this.trackGeo(new THREE.CylinderGeometry(0.11, 0.125, 3.96, 10));
    // Inner columns rise cleanly inside the roof truss (y = 5.42)
    const innerColGeo = this.trackGeo(new THREE.CylinderGeometry(0.115, 0.13, 5.28, 10));

    for (const x of xCols) {
      for (const z of zRows) {
        const stone = new THREE.Mesh(stoneGeo, stoneMat);
        stone.position.set(x, 0.08, z);
        stone.castShadow = true;
        stone.receiveShadow = true;
        houseGroup.add(stone);

        const isCenterRidge = Math.abs(z) < 1.0;
        const post = new THREE.Mesh(
          isCenterRidge ? innerColGeo : outerColGeo,
          darkBeamMat,
        );
        post.position.set(x, isCenterRidge ? 2.78 : 2.12, z);
        post.castShadow = true;
        post.receiveShadow = true;
        houseGroup.add(post);

        // Real physical colliders for stone plinth & wooden stilt column
        this.addCylCollider(x, z, 0.25, 0, 0.16, true);
        this.addCylCollider(x, z, 0.14, 0, isCenterRidge ? 5.42 : 4.18, false);
      }

      // Cross floor tie-beam & eaves tie-beam (Quá giang)
      const upperTie = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.14, 0.16, 5.05)),
        darkBeamMat,
      );
      upperTie.position.set(x, 4.10, 0);
      upperTie.castShadow = true;
      houseGroup.add(upperTie);

      // Upper collar beam & king post supporting the ridge
      const collarBeam = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.13, 0.14, 1.85)),
        darkBeamMat,
      );
      collarBeam.position.set(x, 5.38, 0);
      houseGroup.add(collarBeam);

      if (Math.abs(x) < 3.0) {
        const kingPost = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.12, 0.90, 0.12)),
          darkBeamMat,
        );
        kingPost.position.set(x, 5.84, 0);
        houseGroup.add(kingPost);
      }

      // Two-segment bent roof rafters (Kèo mái gãy khúc) strictly beneath the inner roof lining
      for (const sideZ of [-1, 1] as const) {
        const ridgePt = new THREE.Vector3(x, 6.28, 0);
        const beltPt = new THREE.Vector3(x, 4.94, sideZ * 1.75);
        const eavesPt = new THREE.Vector3(x, 3.63, sideZ * 3.55);
        houseGroup.add(this.createBeamBetween(ridgePt, beltPt, 0.052, darkBeamMat));
        houseGroup.add(this.createBeamBetween(beltPt, eavesPt, 0.048, darkBeamMat));
      }
    }

    // Diagonal corner hip rafters (Kèo góc 4 mái) under the 4 hip ridges
    for (const sx of [-1, 1] as const) {
      for (const sz of [-1, 1] as const) {
        houseGroup.add(
          this.createBeamBetween(
            new THREE.Vector3(sx * 3.52, 4.94, sz * 1.75),
            new THREE.Vector3(sx * 4.92, 3.66, sz * 3.58),
            0.052,
            darkBeamMat,
          ),
        );
      }
    }

    // Longitudinal beams: wall plates (z = ±2.4), inner purlins (z = ±0.8), under-floor girders
    const longBeamGeo = this.trackGeo(new THREE.BoxGeometry(8.25, 0.15, 0.15));
    for (const bz of [-2.4, 2.4]) {
      const plate = new THREE.Mesh(longBeamGeo, darkBeamMat);
      plate.position.set(0, 4.10, bz);
      plate.castShadow = true;
      houseGroup.add(plate);
    }
    const purlinGeo = this.trackGeo(new THREE.BoxGeometry(7.9, 0.13, 0.13));
    for (const pz of [-0.8, 0.8]) {
      const purlin = new THREE.Mesh(purlinGeo, darkBeamMat);
      purlin.position.set(0, 5.38, pz);
      houseGroup.add(purlin);
    }

    const girderGeo = this.trackGeo(new THREE.BoxGeometry(8.35, 0.16, 0.16));
    for (const gz of zRows) {
      const girder = new THREE.Mesh(girderGeo, darkBeamMat);
      girder.position.set(0, FLOOR_Y - 0.16, gz);
      houseGroup.add(girder);
    }

    // Veranda support posts (tucked cleanly at y = 3.70 beneath the lower roof overhang)
    for (const vx of [0.35, 3.9]) {
      const stone = new THREE.Mesh(stoneGeo, stoneMat);
      stone.position.set(vx, 0.08, 3.48);
      houseGroup.add(stone);

      const post = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.085, 0.105, 3.58, 8)),
        darkBeamMat,
      );
      post.position.set(vx, 1.93, 3.48);
      post.castShadow = true;
      houseGroup.add(post);

      this.addCylCollider(vx, 3.48, 0.25, 0, 0.16, true);
      this.addCylCollider(vx, 3.48, 0.12, 0, 3.72, false);
    }
    // Veranda outer eaves beam
    const verandaEavesBeam = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(3.85, 0.11, 0.11)),
      darkBeamMat,
    );
    verandaEavesBeam.position.set(2.12, 3.70, 3.48);
    houseGroup.add(verandaEavesBeam);

    // Main wooden plank floor + Veranda bamboo deck
    const floorGeo = this.trackGeo(new THREE.BoxGeometry(8.25, 0.14, 5.1));
    const mainFloor = new THREE.Mesh(floorGeo, woodMat);
    mainFloor.position.set(0, FLOOR_Y - 0.07, 0);
    mainFloor.castShadow = true;
    mainFloor.receiveShadow = true;
    mainFloor.layers.enable(2);
    houseGroup.add(mainFloor);
    this.walkableMeshes.push(mainFloor);

    const verandaGeo = this.trackGeo(new THREE.BoxGeometry(3.85, 0.14, 1.15));
    const veranda = new THREE.Mesh(verandaGeo, bambooMat);
    veranda.position.set(2.12, FLOOR_Y - 0.07, 3.04);
    veranda.castShadow = true;
    veranda.receiveShadow = true;
    veranda.layers.enable(2);
    houseGroup.add(veranda);
    this.walkableMeshes.push(veranda);

    // Framed Veranda Balustrade with dense vertical wooden balusters (Con tiện lan can)
    const railPostGeo = this.trackGeo(new THREE.BoxGeometry(0.07, 0.84, 0.07));
    const balusterGeo = this.trackGeo(new THREE.BoxGeometry(0.032, 0.72, 0.032));
    for (const rx of [0.35, 1.32, 2.28]) {
      const rp = new THREE.Mesh(railPostGeo, darkBeamMat);
      rp.position.set(rx, FLOOR_Y + 0.42, 3.55);
      rp.castShadow = true;
      houseGroup.add(rp);
    }
    // Front veranda rails (cap rail + bottom rail) and balusters
    for (const ry of [FLOOR_Y + 0.12, FLOOR_Y + 0.82]) {
      const rail = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(1.96, 0.055, 0.075)),
        darkBeamMat,
      );
      rail.position.set(1.315, ry, 3.55);
      rail.castShadow = true;
      houseGroup.add(rail);
    }
    for (let bx = 0.47; bx <= 2.18; bx += 0.14) {
      const baluster = new THREE.Mesh(balusterGeo, woodMat);
      baluster.position.set(bx, FLOOR_Y + 0.47, 3.55);
      baluster.castShadow = true;
      houseGroup.add(baluster);
    }
    this.addBoxCollider(0.32, 2.30, FLOOR_Y, FLOOR_Y + 1.35, 3.49, 3.62);

    // Short baluster span to right of staircase top (x = 3.42..3.92)
    for (const ry of [FLOOR_Y + 0.12, FLOOR_Y + 0.82]) {
      const shortRail = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.54, 0.055, 0.075)),
        darkBeamMat,
      );
      shortRail.position.set(3.67, ry, 3.55);
      houseGroup.add(shortRail);
    }
    for (const bx of [3.5, 3.64, 3.78]) {
      const baluster = new THREE.Mesh(balusterGeo, woodMat);
      baluster.position.set(bx, FLOOR_Y + 0.47, 3.55);
      houseGroup.add(baluster);
    }
    this.addBoxCollider(3.42, 3.96, FLOOR_Y, FLOOR_Y + 1.35, 3.49, 3.62);

    // Right side veranda railing (x = 3.92, z = 2.45 .. 3.55)
    for (const rz of [2.98, 3.52]) {
      const rp = new THREE.Mesh(railPostGeo, darkBeamMat);
      rp.position.set(3.92, FLOOR_Y + 0.42, rz);
      houseGroup.add(rp);
    }
    for (const ry of [FLOOR_Y + 0.12, FLOOR_Y + 0.82]) {
      const sideRail = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.075, 0.055, 1.1)),
        darkBeamMat,
      );
      sideRail.position.set(3.92, ry, 3.0);
      sideRail.castShadow = true;
      houseGroup.add(sideRail);
    }
    for (let bz = 2.55; bz <= 3.44; bz += 0.14) {
      const baluster = new THREE.Mesh(balusterGeo, woodMat);
      baluster.position.set(3.92, FLOOR_Y + 0.47, bz);
      baluster.castShadow = true;
      houseGroup.add(baluster);
    }
    this.addBoxCollider(3.86, 4.00, FLOOR_Y, FLOOR_Y + 1.35, 2.44, 3.58);

    // Woven bamboo walls (meeting wall-plate height 4.10 cleanly)
    const wallH = 2.20;
    const backWall = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(8.05, wallH, 0.08)),
      bambooMat,
    );
    backWall.position.set(0, FLOOR_Y + wallH * 0.5, -2.46);
    backWall.castShadow = true;
    backWall.receiveShadow = true;
    houseGroup.add(backWall);
    this.addBoxCollider(-4.06, 4.06, FLOOR_Y, FLOOR_Y + wallH, -2.54, -2.38);

    const leftWall = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.08, wallH, 4.92)),
      bambooMat,
    );
    leftWall.position.set(-3.98, FLOOR_Y + wallH * 0.5, 0);
    leftWall.castShadow = true;
    leftWall.receiveShadow = true;
    houseGroup.add(leftWall);
    this.addBoxCollider(-4.06, -3.90, FLOOR_Y, FLOOR_Y + wallH, -2.52, 2.52);

    // Right wall: half-height bamboo balustrade + wooden cap rail
    const rightWallLower = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.08, 0.84, 4.92)),
      bambooMat,
    );
    rightWallLower.position.set(3.98, FLOOR_Y + 0.42, 0);
    rightWallLower.castShadow = true;
    houseGroup.add(rightWallLower);

    const rightRailCap = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.12, 0.06, 4.96)),
      darkBeamMat,
    );
    rightRailCap.position.set(3.98, FLOOR_Y + 0.86, 0);
    houseGroup.add(rightRailCap);
    this.addBoxCollider(3.90, 4.06, FLOOR_Y, FLOOR_Y + 1.35, -2.52, 2.52);

    // Front wall: left enclosed section (x = -3.98..0.35) + wooden doorway frame at veranda entrance
    const frontLeftBottom = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(4.32, 0.84, 0.08)),
      bambooMat,
    );
    frontLeftBottom.position.set(-1.82, FLOOR_Y + 0.42, 2.46);
    frontLeftBottom.castShadow = true;
    houseGroup.add(frontLeftBottom);

    // Left & right piers around the front window opening (x = -2.45 .. -1.15)
    const frontLeftSideA = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.52, 1.36, 0.08)),
      bambooMat,
    );
    frontLeftSideA.position.set(-3.22, FLOOR_Y + 1.52, 2.46);
    houseGroup.add(frontLeftSideA);

    const frontLeftSideB = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.5, 1.36, 0.08)),
      bambooMat,
    );
    frontLeftSideB.position.set(-0.4, FLOOR_Y + 1.52, 2.46);
    houseGroup.add(frontLeftSideB);

    const frontWindowTopHeader = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.36, 0.48, 0.08)),
      bambooMat,
    );
    frontWindowTopHeader.position.set(-1.8, FLOOR_Y + 1.96, 2.46);
    houseGroup.add(frontWindowTopHeader);

    this.addBoxCollider(-4.04, 0.36, FLOOR_Y, FLOOR_Y + wallH, 2.38, 2.54);

    // Framed wooden front window (x = -2.45 .. -1.15) with vertical mullions & propped shutter
    const winFrameH = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.42, 0.06, 0.11)),
      darkBeamMat,
    );
    winFrameH.position.set(-1.8, FLOOR_Y + 0.84, 2.46);
    houseGroup.add(winFrameH);

    const winFrameTop = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.42, 0.06, 0.11)),
      darkBeamMat,
    );
    winFrameTop.position.set(-1.8, FLOOR_Y + 1.72, 2.46);
    houseGroup.add(winFrameTop);

    for (const wx of [-2.45, -2.02, -1.58, -1.15]) {
      const mullion = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(wx === -2.45 || wx === -1.15 ? 0.07 : 0.03, 0.88, 0.1)),
        darkBeamMat,
      );
      mullion.position.set(wx, FLOOR_Y + 1.28, 2.46);
      houseGroup.add(mullion);
    }

    const windowShutter = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.3, 0.82, 0.04)),
      bambooMat,
    );
    windowShutter.position.set(-1.8, FLOOR_Y + 1.46, 2.76);
    windowShutter.rotation.x = -0.82;
    windowShutter.castShadow = true;
    houseGroup.add(windowShutter);

    for (const px of [-2.32, -1.28]) {
      houseGroup.add(
        this.createBeamBetween(
          new THREE.Vector3(px, FLOOR_Y + 0.84, 2.48),
          new THREE.Vector3(px, FLOOR_Y + 1.24, 2.98),
          0.016,
          bambooMat,
        ),
      );
    }

    // Front porch lower partition (x = 0.35..1.85) + Wooden Doorway Frame (x = 1.85..3.55)
    const frontMidParapet = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.5, 0.84, 0.08)),
      bambooMat,
    );
    frontMidParapet.position.set(1.1, FLOOR_Y + 0.42, 2.46);
    houseGroup.add(frontMidParapet);

    // Upper porch lattice bars above frontMidParapet for authentic open-window silhouette
    for (let px = 0.52; px <= 1.7; px += 0.18) {
      const bar = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.03, 1.32, 0.04)),
        darkBeamMat,
      );
      bar.position.set(px, FLOOR_Y + 1.50, 2.46);
      houseGroup.add(bar);
    }
    this.addBoxCollider(0.35, 1.88, FLOOR_Y, FLOOR_Y + wallH, 2.38, 2.54);

    for (const dx of [1.85, 3.55]) {
      const jamb = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.11, wallH, 0.12)),
        darkBeamMat,
      );
      jamb.position.set(dx, FLOOR_Y + wallH * 0.5, 2.46);
      houseGroup.add(jamb);
    }
    this.addBoxCollider(3.50, 4.04, FLOOR_Y, FLOOR_Y + wallH, 2.38, 2.54);

    const lintel = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.82, 0.14, 0.14)),
      darkBeamMat,
    );
    lintel.position.set(2.7, FLOOR_Y + 2.08, 2.46);
    houseGroup.add(lintel);

    // Open double-leaf lattice door panels flanking the central walk-through (x = 2.15..3.25 open)
    for (const [leafX, rotY] of [
      [1.92, 1.15],
      [3.48, -1.15],
    ]) {
      const doorLeaf = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.46, 1.96, 0.04)),
        woodMat,
      );
      doorLeaf.position.set(leafX, FLOOR_Y + 1.00, 2.28);
      doorLeaf.rotation.y = rotY;
      doorLeaf.castShadow = true;
      houseGroup.add(doorLeaf);
    }
    this.addBoxCollider(1.84, 2.10, FLOOR_Y, FLOOR_Y + 2.0, 2.06, 2.48);
    this.addBoxCollider(3.30, 3.56, FLOOR_Y, FLOOR_Y + 2.0, 2.06, 2.48);
  }

  private buildStaircasesAndUnderStilt() {
    const woodMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.textures.woodAlbedo,
        roughness: 0.8,
        metalness: 0.04,
      }),
    );
    const darkWoodMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3b2616,
        roughness: 0.76,
        metalness: 0.05,
      }),
    );

    const stairGroup = new THREE.Group();
    const startPos = new THREE.Vector3(2.85, 0.04, 5.45);
    const endPos = new THREE.Vector3(2.85, FLOOR_Y, 3.55);
    const steps = 9;

    const treadGeo = this.trackGeo(new THREE.BoxGeometry(1.04, 0.06, 0.24));
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps;
      const tread = new THREE.Mesh(treadGeo, woodMat);
      tread.position.lerpVectors(startPos, endPos, t);
      tread.castShadow = true;
      tread.receiveShadow = true;
      tread.layers.enable(2);
      stairGroup.add(tread);
      this.walkableMeshes.push(tread);
    }

    const spanVec = endPos.clone().sub(startPos);
    const stringerLen = spanVec.length() + 0.18;
    const stringerGeo = this.trackGeo(
      new THREE.BoxGeometry(0.08, 0.14, stringerLen),
    );
    const pitchAngle = Math.atan2(spanVec.y, -spanVec.z);

    for (const sx of [-0.53, 0.53]) {
      const stringer = new THREE.Mesh(stringerGeo, darkWoodMat);
      stringer.position.lerpVectors(startPos, endPos, 0.5);
      stringer.position.x += sx;
      stringer.rotation.x = pitchAngle;
      stringer.castShadow = true;
      stairGroup.add(stringer);

      // Handrail cleanly parallel to stringer using lookAt + grounded vertical balusters
      const railBot = new THREE.Vector3(
        startPos.x + sx,
        startPos.y + 0.78,
        startPos.z,
      );
      const railTop = new THREE.Vector3(
        endPos.x + sx,
        endPos.y + 0.78,
        endPos.z,
      );
      stairGroup.add(this.createBeamBetween(railBot, railTop, 0.034, woodMat));

      for (const bt of [0.06, 0.5, 0.96]) {
        const basePt = new THREE.Vector3().lerpVectors(startPos, endPos, bt);
        basePt.x += sx;
        const topPt = basePt.clone();
        topPt.y += 0.78;
        stairGroup.add(this.createBeamBetween(basePt, topPt, 0.028, darkWoodMat));
      }
    }
    // Physical handrail/stringer barriers along left & right edges of the 9-step staircase
    this.addBoxCollider(2.26, 2.38, 0, FLOOR_Y + 1.15, 3.52, 5.48);
    this.addBoxCollider(3.32, 3.44, 0, FLOOR_Y + 1.15, 3.52, 5.48);

    // Traditional terracotta water jar (Chum nước rửa chân) on river-stone pad at stair foot
    const stonePad = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.35, 0.41, 0.07, 24)),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x5c6470,
          roughness: 0.92,
          metalness: 0.02,
        }),
      ),
    );
    stonePad.position.set(1.85, 0.035, 5.2);
    stonePad.receiveShadow = true;
    stonePad.castShadow = true;
    stairGroup.add(stonePad);

    // Double-walled closed lathe profile: bottom -> outer foot & belly -> rolled rim -> inner wall -> inner floor
    // Using gradual foot-ring steps avoids downward vertex-normal bleeding along the lower belly.
    const jarPoints = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.165, 0.0),
      new THREE.Vector2(0.178, 0.012),
      new THREE.Vector2(0.184, 0.035),
      new THREE.Vector2(0.225, 0.095),
      new THREE.Vector2(0.268, 0.175),
      new THREE.Vector2(0.285, 0.26),
      new THREE.Vector2(0.265, 0.355),
      new THREE.Vector2(0.225, 0.435),
      new THREE.Vector2(0.185, 0.495),
      new THREE.Vector2(0.182, 0.52),
      new THREE.Vector2(0.204, 0.542),
      new THREE.Vector2(0.206, 0.562),
      new THREE.Vector2(0.188, 0.575),
      new THREE.Vector2(0.164, 0.568),
      new THREE.Vector2(0.156, 0.542),
      new THREE.Vector2(0.158, 0.505),
      new THREE.Vector2(0.196, 0.435),
      new THREE.Vector2(0.232, 0.35),
      new THREE.Vector2(0.246, 0.255),
      new THREE.Vector2(0.224, 0.155),
      new THREE.Vector2(0.165, 0.072),
      new THREE.Vector2(0.09, 0.055),
      new THREE.Vector2(0.0, 0.052),
    ];
    const jarGeo = this.trackGeo(new THREE.LatheGeometry(jarPoints, 36));
    const jarMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x6e3b22,
        roughness: 0.42,
        metalness: 0.02,
      }),
    );
    const waterJarGroup = new THREE.Group();
    waterJarGroup.position.set(1.85, 0.07, 5.2);

    const waterJar = new THREE.Mesh(jarGeo, jarMat);
    waterJar.castShadow = true;
    waterJar.receiveShadow = true;
    waterJarGroup.add(waterJar);

    // Subtle embossed clay shoulder band
    const jarBand = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.222, 0.008, 8, 36)),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x542c19,
          roughness: 0.48,
          metalness: 0.02,
        }),
      ),
    );
    jarBand.rotation.x = Math.PI / 2;
    jarBand.position.y = 0.435;
    waterJarGroup.add(jarBand);

    // Clear cool water surface inside the jar
    const jarWaterMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x2c6373,
        roughness: 0.08,
        metalness: 0.12,
        transparent: true,
        opacity: 0.88,
      }),
    );
    const jarWaterDisc = new THREE.Mesh(
      this.trackGeo(new THREE.CircleGeometry(0.205, 32)),
      jarWaterMat,
    );
    jarWaterDisc.rotation.x = -Math.PI / 2;
    jarWaterDisc.position.y = 0.41;
    jarWaterDisc.receiveShadow = true;
    waterJarGroup.add(jarWaterDisc);

    // Traditional coconut-shell & bamboo water ladle (Gáo múc nước) resting on the jar rim
    const ladleGroup = new THREE.Group();
    ladleGroup.position.set(0, 0.49, 0);
    ladleGroup.rotation.y = 0.55;
    const coconutBowl = new THREE.Mesh(
      this.trackGeo(
        new THREE.SphereGeometry(0.064, 16, 10, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55),
      ),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x4b2e1b,
          roughness: 0.65,
          side: THREE.DoubleSide,
        }),
      ),
    );
    coconutBowl.position.set(-0.045, -0.025, 0);
    coconutBowl.rotation.z = 0.35;
    ladleGroup.add(coconutBowl);

    const ladleHandle = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.011, 0.013, 0.34, 8)),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xc29b59,
          roughness: 0.7,
        }),
      ),
    );
    ladleHandle.rotation.z = -Math.PI / 2 + 0.45;
    ladleHandle.position.set(0.11, 0.055, 0);
    ladleHandle.castShadow = true;
    ladleGroup.add(ladleHandle);
    waterJarGroup.add(ladleGroup);

    stairGroup.add(waterJarGroup);
    this.addCylCollider(1.85, 5.2, 0.36, 0, 0.64, true);

    this.scene.add(stairGroup);

    // Firewood stack & traditional rice-pounding foot-mortar under stilts
    const logGeo = this.trackGeo(new THREE.CylinderGeometry(0.06, 0.07, 1.1, 7));
    logGeo.rotateZ(Math.PI / 2);
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 4 - row; col++) {
        const log = new THREE.Mesh(logGeo, woodMat);
        log.position.set(-2.6, 0.08 + row * 0.11, -1.6 + col * 0.13 + row * 0.06);
        log.castShadow = true;
        this.scene.add(log);
      }
    }
    this.addBoxCollider(-3.16, -2.04, 0, 0.38, -1.70, -1.20, true);

    const mortarBase = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.26, 0.2, 0.42, 12)),
      woodMat,
    );
    mortarBase.position.set(-2.8, 0.21, 1.3);
    mortarBase.castShadow = true;
    this.scene.add(mortarBase);
    this.addCylCollider(-2.8, 1.3, 0.28, 0, 0.44, true);

    const leverBeam = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.75, 0.09, 0.1)),
      woodMat,
    );
    leverBeam.position.set(-2.1, 0.52, 1.3);
    leverBeam.rotation.z = -0.14;
    leverBeam.castShadow = true;
    this.scene.add(leverBeam);
    this.addBoxCollider(-2.98, -1.22, 0.28, 0.62, 1.22, 1.38);
  }

  private buildRoofAndKhauCut() {
    const thatchMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.textures.thatchAlbedo,
        roughness: 0.92,
        metalness: 0.02,
        side: THREE.DoubleSide,
      }),
    );
    const innerThatchMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3b2d1f,
        roughness: 0.95,
        metalness: 0.01,
        side: THREE.DoubleSide,
      }),
    );
    const khauCutMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x382112,
        roughness: 0.62,
        metalness: 0.08,
      }),
    );
    const roofTrimMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x5c3c22,
        roughness: 0.72,
        metalness: 0.04,
      }),
    );

    this.frontRoofGroup = new THREE.Group();
    const backRoofGroup = new THREE.Group();
    this.scene.add(this.frontRoofGroup);
    this.scene.add(backRoofGroup);

    // Helper building crisp planar/subdivided trapezoidal roof plates (4-slope Hip-and-Gable)
    const makeQuadRoofPlate = (
      topL: THREE.Vector3,
      topR: THREE.Vector3,
      botL: THREE.Vector3,
      botR: THREE.Vector3,
      yOffset: number,
      uvScaleU: number,
      uvScaleV: number,
    ) => {
      const segU = 8;
      const segV = 6;
      const verts: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];
      const topMid = new THREE.Vector3();
      const botMid = new THREE.Vector3();
      const pt = new THREE.Vector3();

      for (let iv = 0; iv <= segV; iv++) {
        const v = iv / segV;
        for (let iu = 0; iu <= segU; iu++) {
          const u = iu / segU;
          topMid.lerpVectors(topL, topR, u);
          botMid.lerpVectors(botL, botR, u);
          pt.lerpVectors(topMid, botMid, v);
          verts.push(pt.x, pt.y + yOffset, pt.z);
          uvs.push(u * uvScaleU, v * uvScaleV);
        }
      }

      for (let iv = 0; iv < segV; iv++) {
        for (let iu = 0; iu < segU; iu++) {
          const a = iv * (segU + 1) + iu;
          const b = a + (segU + 1);
          const c = a + 1;
          const d = b + 1;
          indices.push(a, b, c, c, b, d);
        }
      }

      const geo = this.trackGeo(new THREE.BufferGeometry());
      geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return geo;
    };

    const addRoofSlope = (
      targetGroup: THREE.Group,
      topL: THREE.Vector3,
      topR: THREE.Vector3,
      botL: THREE.Vector3,
      botR: THREE.Vector3,
      uvScaleU: number,
      uvScaleV: number,
    ) => {
      const outer = new THREE.Mesh(
        makeQuadRoofPlate(topL, topR, botL, botR, 0, uvScaleU, uvScaleV),
        thatchMat,
      );
      outer.castShadow = true;
      outer.receiveShadow = true;
      const inner = new THREE.Mesh(
        makeQuadRoofPlate(topL, topR, botL, botR, -0.095, uvScaleU, uvScaleV),
        innerThatchMat,
      );
      targetGroup.add(outer, inner);
    };

    // Exact 2-tier Hip-and-Gable coordinates (Mái 4 dốc có tam giác đầu hồi, cao thoáng)
    const ridgeY = 6.42;
    const beltY = 5.08;
    const eavesY = 3.76;
    const upperX = 3.58; // Upper gable overhangs past triangular louver wall (±3.46)
    const beltX = 3.55;
    const beltZ = 1.75;
    const eavesX = 5.05;
    const eavesZ = 3.68;

    // 1. Front Upper Gable + Front Lower Hipped Skirt -> frontRoofGroup (folds cleanly on cutaway)
    addRoofSlope(
      this.frontRoofGroup,
      new THREE.Vector3(-upperX, ridgeY, 0),
      new THREE.Vector3(upperX, ridgeY, 0),
      new THREE.Vector3(-upperX, beltY, beltZ),
      new THREE.Vector3(upperX, beltY, beltZ),
      2.6,
      1.0,
    );
    addRoofSlope(
      this.frontRoofGroup,
      new THREE.Vector3(-beltX, beltY, beltZ),
      new THREE.Vector3(beltX, beltY, beltZ),
      new THREE.Vector3(-eavesX, eavesY, eavesZ),
      new THREE.Vector3(eavesX, eavesY, eavesZ),
      3.4,
      1.1,
    );

    // Front hip ridges + front eaves fascia trim (in frontRoofGroup)
    for (const sx of [-1, 1] as const) {
      this.frontRoofGroup.add(
        this.createBeamBetween(
          new THREE.Vector3(sx * beltX, beltY + 0.03, beltZ),
          new THREE.Vector3(sx * eavesX, eavesY + 0.03, eavesZ),
          0.062,
          roofTrimMat,
        ),
      );
    }
    this.frontRoofGroup.add(
      this.createBeamBetween(
        new THREE.Vector3(-eavesX, eavesY - 0.03, eavesZ),
        new THREE.Vector3(eavesX, eavesY - 0.03, eavesZ),
        0.045,
        roofTrimMat,
      ),
    );

    // 2. Back Upper Gable + Back Lower Hipped Skirt -> backRoofGroup
    addRoofSlope(
      backRoofGroup,
      new THREE.Vector3(upperX, ridgeY, 0),
      new THREE.Vector3(-upperX, ridgeY, 0),
      new THREE.Vector3(upperX, beltY, -beltZ),
      new THREE.Vector3(-upperX, beltY, -beltZ),
      2.6,
      1.0,
    );
    addRoofSlope(
      backRoofGroup,
      new THREE.Vector3(beltX, beltY, -beltZ),
      new THREE.Vector3(-beltX, beltY, -beltZ),
      new THREE.Vector3(eavesX, eavesY, -eavesZ),
      new THREE.Vector3(-eavesX, eavesY, -eavesZ),
      3.4,
      1.1,
    );

    // 3. Left (-X) & Right (+X) Hipped Side Skirts -> backRoofGroup
    addRoofSlope(
      backRoofGroup,
      new THREE.Vector3(-beltX, beltY, -beltZ),
      new THREE.Vector3(-beltX, beltY, beltZ),
      new THREE.Vector3(-eavesX, eavesY, -eavesZ),
      new THREE.Vector3(-eavesX, eavesY, eavesZ),
      1.8,
      1.1,
    );
    addRoofSlope(
      backRoofGroup,
      new THREE.Vector3(beltX, beltY, beltZ),
      new THREE.Vector3(beltX, beltY, -beltZ),
      new THREE.Vector3(eavesX, eavesY, eavesZ),
      new THREE.Vector3(eavesX, eavesY, -eavesZ),
      1.8,
      1.1,
    );

    // Back hip ridges + side/back eaves fascia trim
    for (const sx of [-1, 1] as const) {
      backRoofGroup.add(
        this.createBeamBetween(
          new THREE.Vector3(sx * beltX, beltY + 0.03, -beltZ),
          new THREE.Vector3(sx * eavesX, eavesY + 0.03, -eavesZ),
          0.062,
          roofTrimMat,
        ),
      );
      backRoofGroup.add(
        this.createBeamBetween(
          new THREE.Vector3(sx * eavesX, eavesY - 0.03, -eavesZ),
          new THREE.Vector3(sx * eavesX, eavesY - 0.03, eavesZ),
          0.045,
          roofTrimMat,
        ),
      );
    }
    backRoofGroup.add(
      this.createBeamBetween(
        new THREE.Vector3(-eavesX, eavesY - 0.03, -eavesZ),
        new THREE.Vector3(eavesX, eavesY - 0.03, -eavesZ),
        0.045,
        roofTrimMat,
      ),
    );

    // 4. Triangular Recessed Gable Ends (Tam giác đầu hồi) at x = ±3.46 with ventilation louvers
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-beltZ + 0.04, beltY - 0.05);
    gableShape.lineTo(beltZ - 0.04, beltY - 0.05);
    gableShape.lineTo(0, ridgeY - 0.04);
    gableShape.closePath();
    const gableGeo = this.trackGeo(
      new THREE.ExtrudeGeometry(gableShape, { depth: 0.07, bevelEnabled: false }),
    );
    gableGeo.rotateY(Math.PI / 2);

    for (const sx of [-1, 1] as const) {
      const wallX = sx * 3.46;
      const gableMesh = new THREE.Mesh(gableGeo, innerThatchMat);
      gableMesh.position.set(sx > 0 ? wallX - 0.04 : wallX - 0.03, 0, 0);
      gableMesh.castShadow = true;
      backRoofGroup.add(gableMesh);

      // Horizontal wooden ventilation louvers (Lam gió đầu hồi)
      for (const [ly, halfW] of [
        [beltY + 0.24, 1.32],
        [beltY + 0.52, 0.94],
        [beltY + 0.80, 0.56],
      ]) {
        const louver = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.09, 0.06, halfW * 2)),
          roofTrimMat,
        );
        louver.position.set(wallX, ly, 0);
        backRoofGroup.add(louver);
      }

      // Crisp gable bargeboards framing the overhanging upper triangle at x = ±upperX
      for (const sz of [-1, 1] as const) {
        backRoofGroup.add(
          this.createBeamBetween(
            new THREE.Vector3(sx * upperX, ridgeY, 0),
            new THREE.Vector3(sx * upperX, beltY - 0.02, sz * beltZ),
            0.055,
            roofTrimMat,
          ),
        );
      }
      // Horizontal belt tie beam across the base of each gable triangle
      backRoofGroup.add(
        this.createBeamBetween(
          new THREE.Vector3(sx * beltX, beltY + 0.01, -beltZ),
          new THREE.Vector3(sx * beltX, beltY + 0.01, beltZ),
          0.052,
          roofTrimMat,
        ),
      );
    }

    // Thick wooden ridge beam spanning cleanly between the two Khau Cút apexes
    const ridgeBeam = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.095, 0.095, upperX * 2 + 0.14, 10)),
      khauCutMat,
    );
    ridgeBeam.rotation.z = Math.PI / 2;
    ridgeBeam.position.set(0, ridgeY + 0.02, 0);
    ridgeBeam.castShadow = true;
    backRoofGroup.add(ridgeBeam);

    // Iconic crossed-horn Khau Cút (Khau cút) firmly anchored onto both gable peaks
    const armGeo = this.trackGeo(new THREE.CylinderGeometry(0.04, 0.064, 1.25, 8));
    const tipGeo = this.trackGeo(new THREE.ConeGeometry(0.052, 0.24, 8));
    const collarBlockGeo = this.trackGeo(new THREE.BoxGeometry(0.18, 0.32, 0.22));

    for (const gx of [-upperX + 0.04, upperX - 0.04]) {
      const khauGroup = new THREE.Group();
      khauGroup.position.set(gx, ridgeY - 0.04, 0);

      const collar = new THREE.Mesh(collarBlockGeo, khauCutMat);
      collar.position.set(0, 0.06, 0);
      khauGroup.add(collar);

      for (const tilt of [-0.46, 0.46]) {
        const arm = new THREE.Mesh(armGeo, khauCutMat);
        arm.position.set(0, 0.34, tilt * 0.26);
        arm.rotation.x = tilt;
        arm.castShadow = true;
        khauGroup.add(arm);

        const tip = new THREE.Mesh(tipGeo, khauCutMat);
        tip.position.set(0, 0.94, tilt * 0.76);
        tip.rotation.x = tilt;
        khauGroup.add(tip);
      }

      const finial = new THREE.Mesh(
        this.trackGeo(new THREE.OctahedronGeometry(0.095, 0)),
        khauCutMat,
      );
      finial.position.set(0, 0.42, 0);
      khauGroup.add(finial);

      backRoofGroup.add(khauGroup);
    }
  }

  private buildInteriorArtifacts() {
    const woodMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.textures.woodAlbedo,
        roughness: 0.72,
        metalness: 0.06,
      }),
    );
    const brocadeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.textures.brocadeFabric,
        roughness: 0.82,
        metalness: 0.02,
        side: THREE.DoubleSide,
      }),
    );
    const bambooMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.textures.bambooWeave,
        roughness: 0.84,
      }),
    );

    // 1. BẾP LỬA TẠO PHÀY
    const hearthGroup = new THREE.Group();
    hearthGroup.position.set(-1.65, FLOOR_Y, -0.35);

    const frameBox = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.35, 0.14, 1.35)),
      woodMat,
    );
    frameBox.position.y = 0.07;
    frameBox.castShadow = true;
    hearthGroup.add(frameBox);

    const ashBed = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.12, 0.08, 1.12)),
      this.trackMat(
        new THREE.MeshStandardMaterial({ color: 0x373a40, roughness: 0.95 }),
      ),
    );
    ashBed.position.y = 0.12;
    hearthGroup.add(ashBed);

    this.emberMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xff4d00,
        emissive: 0xff5a1f,
        emissiveIntensity: 1.8,
        roughness: 0.4,
      }),
    );
    const embers = new THREE.Mesh(
      this.trackGeo(new THREE.DodecahedronGeometry(0.18, 0)),
      this.emberMat,
    );
    embers.scale.set(1.5, 0.45, 1.3);
    embers.position.y = 0.18;
    hearthGroup.add(embers);

    const legGeo = this.trackGeo(new THREE.CylinderGeometry(0.02, 0.025, 0.34, 6));
    const ironMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e2024,
        roughness: 0.5,
        metalness: 0.8,
      }),
    );
    for (let i = 0; i < 3; i++) {
      const angle = (i * Math.PI * 2) / 3;
      const leg = new THREE.Mesh(legGeo, ironMat);
      leg.position.set(Math.cos(angle) * 0.22, 0.28, Math.sin(angle) * 0.22);
      hearthGroup.add(leg);
    }

    const pot = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.24, 14, 10)),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x854d27,
          roughness: 0.35,
          metalness: 0.78,
        }),
      ),
    );
    pot.scale.set(1, 0.72, 1);
    pot.position.y = 0.44;
    hearthGroup.add(pot);

    const steamerPoints = [
      new THREE.Vector2(0.11, 0),
      new THREE.Vector2(0.19, 0.22),
      new THREE.Vector2(0.24, 0.34),
      new THREE.Vector2(0.0, 0.44),
    ];
    const steamer = new THREE.Mesh(
      this.trackGeo(new THREE.LatheGeometry(steamerPoints, 14)),
      woodMat,
    );
    steamer.position.y = 0.54;
    hearthGroup.add(steamer);

    const rack = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.15, 0.04, 1.15)),
      bambooMat,
    );
    rack.position.y = 1.65;
    hearthGroup.add(rack);

    this.scene.add(hearthGroup);
    this.addBoxCollider(-2.34, -0.96, FLOOR_Y, FLOOR_Y + 1.05, -1.04, 0.34);

    // 2. GIAN TIẾP KHÁCH
    const livingGroup = new THREE.Group();
    livingGroup.position.set(0.65, FLOOR_Y, 0.55);

    const matMesh = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(2.4, 0.025, 1.9)),
      bambooMat,
    );
    matMesh.position.y = 0.015;
    matMesh.receiveShadow = true;
    livingGroup.add(matMesh);

    const cushionGeo = this.trackGeo(new THREE.BoxGeometry(0.48, 0.1, 0.48));
    for (const [cx, cz] of [
      [-0.78, 0.1],
      [0.78, -0.15],
      [0.05, -0.68],
    ]) {
      const cushion = new THREE.Mesh(cushionGeo, brocadeMat);
      cushion.position.set(cx, 0.075, cz);
      cushion.castShadow = true;
      livingGroup.add(cushion);
      this.addBoxCollider(
        0.65 + cx - 0.24,
        0.65 + cx + 0.24,
        FLOOR_Y,
        FLOOR_Y + 0.13,
        0.55 + cz - 0.24,
        0.55 + cz + 0.24,
        true,
      );
    }

    const trayTable = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.45, 0.36, 0.22, 16)),
      bambooMat,
    );
    trayTable.position.set(0, 0.12, 0.05);
    trayTable.castShadow = true;
    livingGroup.add(trayTable);
    this.addCylCollider(0.65, 0.60, 0.46, FLOOR_Y, FLOOR_Y + 0.26, true);

    const epKhau = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.14, 0.11, 0.18, 12)),
      bambooMat,
    );
    epKhau.position.set(-0.12, 0.32, 0.05);
    livingGroup.add(epKhau);

    const jarGeo = this.trackGeo(
      new THREE.CylinderGeometry(0.11, 0.14, 0.42, 12),
    );
    const jarMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x6b3a24,
        roughness: 0.3,
        metalness: 0.15,
      }),
    );
    const wineJar = new THREE.Mesh(jarGeo, jarMat);
    wineJar.position.set(0.28, 0.22, 0.48);
    wineJar.castShadow = true;
    livingGroup.add(wineJar);
    this.addCylCollider(0.93, 1.03, 0.18, FLOOR_Y, FLOOR_Y + 0.48);

    const strawMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xd9b36c, roughness: 0.7 }),
    );
    for (const ang of [0.3, 1.9, 3.6]) {
      const strawCurve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(0.28, 0.42, 0.48),
        new THREE.Vector3(
          0.28 + Math.cos(ang) * 0.18,
          0.74,
          0.48 + Math.sin(ang) * 0.18,
        ),
        new THREE.Vector3(
          0.28 + Math.cos(ang) * 0.42,
          0.56,
          0.48 + Math.sin(ang) * 0.42,
        ),
      );
      const strawGeo = this.trackGeo(
        new THREE.TubeGeometry(strawCurve, 12, 0.012, 5, false),
      );
      livingGroup.add(new THREE.Mesh(strawGeo, strawMat));
    }

    const tinhTauGroup = new THREE.Group();
    tinhTauGroup.position.set(-0.1, 0.04, -1.3);
    tinhTauGroup.rotation.x = 0.22;
    const gourd = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.16, 12, 10)),
      jarMat,
    );
    gourd.scale.set(1, 1, 0.65);
    gourd.position.y = 0.18;
    tinhTauGroup.add(gourd);
    const neck = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.02, 0.025, 0.95, 6)),
      woodMat,
    );
    neck.position.y = 0.72;
    tinhTauGroup.add(neck);
    livingGroup.add(tinhTauGroup);
    this.addCylCollider(0.55, -0.75, 0.18, FLOOR_Y, FLOOR_Y + 1.0);

    this.scene.add(livingGroup);

    // 3. KHUNG CỬI DỆT THỔ CẨM
    const loomGroup = new THREE.Group();
    loomGroup.position.set(2.5, FLOOR_Y, -1.35);

    const postGeo = this.trackGeo(new THREE.BoxGeometry(0.08, 1.38, 0.08));
    for (const [lx, lz] of [
      [-0.55, -0.45],
      [0.55, -0.45],
      [-0.55, 0.45],
      [0.55, 0.45],
    ]) {
      const p = new THREE.Mesh(postGeo, woodMat);
      p.position.set(lx, 0.69, lz);
      p.castShadow = true;
      loomGroup.add(p);
    }

    const crossBeam = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.22, 0.08, 0.08)),
      woodMat,
    );
    crossBeam.position.set(0, 1.32, -0.45);
    loomGroup.add(crossBeam);

    const clothGeo = this.trackGeo(new THREE.PlaneGeometry(0.88, 1.15));
    const cloth = new THREE.Mesh(clothGeo, brocadeMat);
    cloth.position.set(0, 0.76, 0.0);
    cloth.rotation.x = -0.62;
    cloth.castShadow = true;
    loomGroup.add(cloth);

    const bench = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.95, 0.07, 0.3)),
      woodMat,
    );
    bench.position.set(0, 0.36, 0.68);
    loomGroup.add(bench);

    this.scene.add(loomGroup);
    this.addBoxCollider(1.90, 3.10, FLOOR_Y, FLOOR_Y + 1.42, -1.84, -0.86);
    this.addBoxCollider(2.02, 2.98, FLOOR_Y, FLOOR_Y + 0.40, -0.82, -0.52, true);

    // 4. BÀN THỜ TỔ TIÊN PHI HƯƠN
    const altarGroup = new THREE.Group();
    altarGroup.position.set(-2.95, FLOOR_Y + 1.22, -2.25);

    const shelf = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.15, 0.07, 0.52)),
      woodMat,
    );
    shelf.castShadow = true;
    altarGroup.add(shelf);

    const drape = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(1.05, 0.55)),
      brocadeMat,
    );
    drape.position.set(0, -0.28, 0.27);
    altarGroup.add(drape);

    const incenseBowl = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.11, 0.08, 0.12, 12)),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xd97706,
          roughness: 0.28,
          metalness: 0.75,
        }),
      ),
    );
    incenseBowl.position.set(0, 0.09, 0.05);
    altarGroup.add(incenseBowl);

    this.scene.add(altarGroup);
    this.addBoxCollider(-3.55, -2.35, FLOOR_Y + 0.82, FLOOR_Y + 1.65, -2.48, -1.96);
  }

  private buildWaterwheelAndHoaBanTrees() {
    this.waterwheelGroup = new THREE.Group();
    this.waterwheelGroup.position.set(-5.6, 1.26, 4.2);
    this.waterwheelGroup.rotation.y = 0.22;

    const bambooMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.textures.bambooWeave,
        roughness: 0.78,
      }),
    );
    const darkBambooMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x5c472c,
        roughness: 0.82,
      }),
    );

    const rimGeo = this.trackGeo(new THREE.TorusGeometry(1.25, 0.045, 8, 28));
    for (const wz of [-0.2, 0.2]) {
      const rim = new THREE.Mesh(rimGeo, bambooMat);
      rim.position.z = wz;
      rim.castShadow = true;
      this.waterwheelGroup.add(rim);
    }

    const spokeGeo = this.trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 2.5, 6));
    const paddleGeo = this.trackGeo(new THREE.BoxGeometry(0.28, 0.04, 0.44));
    const scoopGeo = this.trackGeo(new THREE.CylinderGeometry(0.045, 0.05, 0.36, 8));

    for (let i = 0; i < 10; i++) {
      const ang = (i * Math.PI) / 5;
      const spoke = new THREE.Mesh(spokeGeo, bambooMat);
      spoke.rotation.z = ang;
      this.waterwheelGroup.add(spoke);

      const px = Math.cos(ang) * 1.25;
      const py = Math.sin(ang) * 1.25;
      const paddle = new THREE.Mesh(paddleGeo, darkBambooMat);
      paddle.position.set(px, py, 0);
      paddle.rotation.z = ang;
      this.waterwheelGroup.add(paddle);

      // Angled bamboo water-lifting scoop tube (ống bương múc nước)
      const scoop = new THREE.Mesh(scoopGeo, bambooMat);
      scoop.position.set(px * 0.94, py * 0.94, 0.22);
      scoop.rotation.z = ang + 0.55;
      this.waterwheelGroup.add(scoop);
    }

    // Horizontal axle connecting waterwheel to A-frame trestles
    const axle = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 1.35, 8)),
      darkBambooMat,
    );
    axle.rotation.x = Math.PI / 2;
    this.waterwheelGroup.add(axle);

    this.scene.add(this.waterwheelGroup);

    // Grounded A-frame bamboo trestle legs rooted into the stream banks
    const wheelCenter = new THREE.Vector3(-5.6, 1.26, 4.2);
    for (const side of [-1, 1]) {
      const axleEnd = new THREE.Vector3(
        wheelCenter.x - Math.sin(0.22) * side * 0.56,
        wheelCenter.y,
        wheelCenter.z + Math.cos(0.22) * side * 0.56,
      );
      this.scene.add(
        this.createBeamBetween(
          new THREE.Vector3(axleEnd.x - 0.65, 0, axleEnd.z),
          axleEnd,
          0.055,
          darkBambooMat,
        ),
      );
      this.scene.add(
        this.createBeamBetween(
          new THREE.Vector3(axleEnd.x + 0.65, 0, axleEnd.z),
          axleEnd,
          0.055,
          darkBambooMat,
        ),
      );
    }

    // Elevated bamboo water-delivery trough (máng dẫn nước) leading toward the yard
    this.scene.add(
      this.createBeamBetween(
        new THREE.Vector3(-5.3, 2.38, 4.35),
        new THREE.Vector3(-3.3, 1.65, 4.9),
        0.065,
        bambooMat,
      ),
    );
    this.scene.add(
      this.createBeamBetween(
        new THREE.Vector3(-3.3, 0, 4.9),
        new THREE.Vector3(-3.3, 1.65, 4.9),
        0.045,
        darkBambooMat,
      ),
    );
    this.addCylCollider(-3.3, 4.9, 0.11, 0, 1.72);

    // Organic layered Hoa Ban trees with forked trunks and blossom clusters
    const trunkMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x4a3425, roughness: 0.92 }),
    );
    const leafMatDark = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x2f5a30, roughness: 0.88 }),
    );
    const leafMatLight = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x43743b, roughness: 0.86 }),
    );
    const blossomMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfdebf6,
        emissive: 0x6b2152,
        emissiveIntensity: 0.22,
        roughness: 0.65,
      }),
    );

    const treeCoords: [number, number, number][] = [
      [7.4, -3.6, 1.05],
      [-8.1, -5.0, 1.2],
      [8.2, 5.8, 0.95],
      [-2.4, -7.6, 1.1],
    ];

    const blossomTransforms: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();

    for (const [tx, tz, sc] of treeCoords) {
      const tree = new THREE.Group();
      tree.position.set(tx, 0, tz);

      // Tapered main trunk
      const trunk = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.11 * sc, 0.24 * sc, 2.55 * sc, 8)),
        trunkMat,
      );
      trunk.position.y = 1.28 * sc;
      trunk.castShadow = true;
      tree.add(trunk);
      this.addCylCollider(tx, tz, 0.26 * sc, 0, 2.55 * sc);

      // 3 organic forked branches + multi-puff layered foliage crown
      const branchOffsets: [number, number, number, number][] = [
        [0.65, 3.25, 0.45, 1.15],
        [-0.75, 3.4, -0.35, 1.22],
        [0.1, 3.65, -0.65, 1.08],
        [0, 3.95, 0.15, 1.18],
      ];

      branchOffsets.forEach(([bx, by, bz, r], idx) => {
        if (idx < 3) {
          tree.add(
            this.createBeamBetween(
              new THREE.Vector3(0, 2.2 * sc, 0),
              new THREE.Vector3(bx * sc, by * sc, bz * sc),
              0.075 * sc,
              trunkMat,
            ),
          );
        }

        const puff = new THREE.Mesh(
          this.trackGeo(new THREE.DodecahedronGeometry(r * sc, 1)),
          idx % 2 === 0 ? leafMatDark : leafMatLight,
        );
        puff.scale.set(1.18, 0.82, 1.12);
        puff.position.set(bx * sc, (by + 0.15) * sc, bz * sc);
        puff.castShadow = true;
        puff.receiveShadow = true;
        tree.add(puff);

        // Scatter delicate Hoa Ban blossoms around each branch puff
        for (let b = 0; b < 6; b++) {
          const ang = (b / 6) * Math.PI * 2 + idx + tx;
          const rad = r * 0.95 * sc;
          dummy.position.set(
            tx + bx * sc + Math.cos(ang) * rad,
            (by + 0.15 + Math.sin(b * 1.9) * 0.35) * sc,
            tz + bz * sc + Math.sin(ang) * rad,
          );
          dummy.scale.set(0.12 * sc, 0.08 * sc, 0.12 * sc);
          dummy.rotation.set(b * 0.5, ang, 0);
          dummy.updateMatrix();
          blossomTransforms.push(dummy.matrix.clone());
        }
      });

      this.scene.add(tree);
    }

    const blossomGeo = this.trackGeo(new THREE.OctahedronGeometry(1, 0));
    const blossomInstanced = new THREE.InstancedMesh(
      blossomGeo,
      blossomMat,
      blossomTransforms.length,
    );
    blossomTransforms.forEach((m, idx) => blossomInstanced.setMatrixAt(idx, m));
    blossomInstanced.instanceMatrix.needsUpdate = true;
    blossomInstanced.computeBoundingSphere();
    this.scene.add(blossomInstanced);
  }

  /**
   * Builds an articulated composite 3D Thai visitor character wearing
   * traditional indigo Áo cóm, silver clasp strip, Khăn Piêu scarf, and brocade sash.
   * Pivoted at bottom-center (feet touch y = 0).
   */
  private buildControllableCharacter() {
    this.characterGroup = new THREE.Group();
    this.characterGroup.position.copy(this.charPos);
    this.characterGroup.rotation.y = this.charYaw;
    this.characterGroup.scale.setScalar(CHAR_SCALE);
    this.scene.add(this.characterGroup);

    const indigoClothMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x172038,
        roughness: 0.78,
        metalness: 0.05,
      }),
    );
    const brocadeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.textures.brocadeFabric,
        roughness: 0.76,
        metalness: 0.04,
      }),
    );
    const skinMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe6b898,
        roughness: 0.62,
        metalness: 0.02,
      }),
    );
    const silverMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.22,
        metalness: 0.9,
      }),
    );
    const hairMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x18181b,
        roughness: 0.85,
      }),
    );
    const bootMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x29201b,
        roughness: 0.7,
      }),
    );

    // Subtle grounded contact shadow under feet
    const shadowGeo = this.trackGeo(new THREE.CircleGeometry(0.32, 20));
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x05080f,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      }),
    );
    const footShadow = new THREE.Mesh(shadowGeo, shadowMat);
    footShadow.position.y = 0.02;
    this.characterGroup.add(footShadow);

    this.charPelvis = new THREE.Group();
    this.charPelvis.position.y = 0.72;
    this.characterGroup.add(this.charPelvis);

    // Traditional brocade skirt/trousers hip belt (Thắt lưng thổ cẩm)
    const beltMesh = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.18, 0.21, 0.14, 12)),
      brocadeMat,
    );
    beltMesh.castShadow = true;
    this.charPelvis.add(beltMesh);

    // Torso (Áo cóm chàm)
    const torso = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.19, 0.16, 0.52, 12)),
      indigoClothMat,
    );
    torso.position.y = 0.32;
    torso.castShadow = true;
    this.charPelvis.add(torso);

    // Iconic silver butterfly clasp buttons down the front (Hàng cúc bạc mák pém)
    const buttonGeo = this.trackGeo(new THREE.BoxGeometry(0.055, 0.032, 0.03));
    for (let i = 0; i < 4; i++) {
      const btn = new THREE.Mesh(buttonGeo, silverMat);
      btn.position.set(0, 0.16 + i * 0.1, 0.17);
      this.charPelvis.add(btn);
    }

    // Head + Traditional Khăn Piêu / Tằng cẩu hair bun
    this.charHead = new THREE.Group();
    this.charHead.position.y = 0.64;
    this.charPelvis.add(this.charHead);

    const headMesh = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.155, 16, 14)),
      skinMat,
    );
    headMesh.position.y = 0.14;
    headMesh.castShadow = true;
    this.charHead.add(headMesh);

    const hairCap = new THREE.Mesh(
      this.trackGeo(
        new THREE.SphereGeometry(0.162, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
      ),
      hairMat,
    );
    hairCap.position.y = 0.15;
    this.charHead.add(hairCap);

    // Traditional Khăn Piêu headdress wrap
    const khanPieu = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.15, 0.042, 8, 20)),
      brocadeMat,
    );
    khanPieu.rotation.x = Math.PI / 2 - 0.18;
    khanPieu.position.set(0, 0.25, -0.01);
    this.charHead.add(khanPieu);

    const hairBun = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.065, 10, 8)),
      hairMat,
    );
    hairBun.position.set(0, 0.31, -0.04);
    this.charHead.add(hairBun);

    // Articulated Arms
    const armGeo = this.trackGeo(new THREE.CylinderGeometry(0.048, 0.042, 0.44, 8));
    armGeo.translate(0, -0.22, 0);
    const handGeo = this.trackGeo(new THREE.SphereGeometry(0.046, 8, 8));

    this.charLeftArm = new THREE.Group();
    this.charLeftArm.position.set(-0.23, 0.52, 0);
    const lArmMesh = new THREE.Mesh(armGeo, indigoClothMat);
    lArmMesh.castShadow = true;
    const lHand = new THREE.Mesh(handGeo, skinMat);
    lHand.position.y = -0.45;
    this.charLeftArm.add(lArmMesh, lHand);
    this.charPelvis.add(this.charLeftArm);

    this.charRightArm = new THREE.Group();
    this.charRightArm.position.set(0.23, 0.52, 0);
    const rArmMesh = new THREE.Mesh(armGeo, indigoClothMat);
    rArmMesh.castShadow = true;
    const rHand = new THREE.Mesh(handGeo, skinMat);
    rHand.position.y = -0.45;
    this.charRightArm.add(rArmMesh, rHand);
    this.charPelvis.add(this.charRightArm);

    // Articulated Legs
    const legGeo = this.trackGeo(new THREE.CylinderGeometry(0.065, 0.055, 0.64, 8));
    legGeo.translate(0, -0.32, 0);
    const shoeGeo = this.trackGeo(new THREE.BoxGeometry(0.095, 0.08, 0.18));

    this.charLeftLeg = new THREE.Group();
    this.charLeftLeg.position.set(-0.095, 0.0, 0);
    const lLegMesh = new THREE.Mesh(legGeo, indigoClothMat);
    lLegMesh.castShadow = true;
    const lShoe = new THREE.Mesh(shoeGeo, bootMat);
    lShoe.position.set(0, -0.68, 0.03);
    this.charLeftLeg.add(lLegMesh, lShoe);
    this.charPelvis.add(this.charLeftLeg);

    this.charRightLeg = new THREE.Group();
    this.charRightLeg.position.set(0.095, 0.0, 0);
    const rLegMesh = new THREE.Mesh(legGeo, indigoClothMat);
    rLegMesh.castShadow = true;
    const rShoe = new THREE.Mesh(shoeGeo, bootMat);
    rShoe.position.set(0, -0.68, 0.03);
    this.charRightLeg.add(rLegMesh, rShoe);
    this.charPelvis.add(this.charRightLeg);

    // Click-to-walk destination indicator ring
    const targetGeo = this.trackGeo(new THREE.RingGeometry(0.22, 0.3, 24));
    targetGeo.rotateX(-Math.PI / 2);
    const targetMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
      }),
    );
    this.walkTargetRing = new THREE.Mesh(targetGeo, targetMat);
    this.walkTargetRing.visible = false;
    this.scene.add(this.walkTargetRing);
  }

  private registerHotspots() {
    const anchorCoords: Record<HouseZoneId, [number, number, number]> = {
      overview: [0, 5.8, 0],
      roof: [3.42, 6.0, 0.4],
      stairs: [2.85, 1.25, 4.65],
      living: [0.85, FLOOR_Y + 0.65, 0.95],
      hearth: [-1.65, FLOOR_Y + 0.95, -0.35],
      loom: [2.75, FLOOR_Y + 1.25, -1.35],
      altar: [-2.95, FLOOR_Y + 1.75, -2.15],
      waterwheel: [-5.6, 2.55, 4.2],
    };

    const hitGeo = this.trackGeo(new THREE.SphereGeometry(0.72, 8, 8));
    const largeHitGeo = this.trackGeo(new THREE.SphereGeometry(1.45, 8, 8));
    const hitMat = this.trackMat(new THREE.MeshBasicMaterial({ visible: false }));

    const addHitbox = (zoneId: HouseZoneId, pos: [number, number, number], large = false) => {
      const hit = new THREE.Mesh(large ? largeHitGeo : hitGeo, hitMat);
      hit.position.set(pos[0], pos[1], pos[2]);
      hit.layers.set(1);
      hit.userData.zoneId = zoneId;
      this.scene.add(hit);
      this.hitboxes.push(hit);
    };

    for (const zone of HOUSE_TOUR_ZONES) {
      if (zone.id === 'overview') continue;
      const [hx, hy, hz] = anchorCoords[zone.id];
      const pos = new THREE.Vector3(hx, hy, hz);
      this.hotspotAnchors.push({ zone, pos });
      addHitbox(zone.id, [hx, hy, hz], zone.id === 'roof' || zone.id === 'waterwheel');
    }

    // Extra gaze hitboxes for expansive roof gables/eaves and under-stilt rice mortar
    addHitbox('roof', [-3.45, 6.0, 0.2], true);
    addHitbox('roof', [0, 4.45, 3.1], true);
    addHitbox('waterwheel', [-2.6, 0.55, 1.3], false);
  }

  public setNavigationMode(mode: HouseNavigationMode) {
    this.navigationMode = mode;
    if (mode === 'character') {
      this.isFlyingCamera = false;
      if (this.cameraView === 'first_person') {
        this.controls.enabled = false;
        this.characterGroup.visible = false;
        this.camera.fov = 62;
        this.camera.updateProjectionMatrix();
        this.applyFirstPersonCamera(0);
      } else {
        this.controls.enabled = true;
        this.characterGroup.visible = true;
        this.camera.fov = 46;
        this.camera.updateProjectionMatrix();
        this.controls.target.set(
          this.charPos.x,
          this.charPos.y + 1.05,
          this.charPos.z,
        );
      }
      this.updateAutoCutaway();
    } else {
      this.clickWalkTarget = null;
      this.walkTargetRing.visible = false;
      this.virtualInput.forward = 0;
      this.virtualInput.strafe = 0;
      this.isDraggingLook = false;
      this.unlockViewLock();
      this.characterGroup.visible = true;
      this.controls.enabled = true;
      this.camera.fov = 46;
      this.camera.updateProjectionMatrix();
      if (this.cameraView === 'first_person') {
        // Pull camera slightly back from eye point so orbit mode has immediate clearance
        const backX = Math.sin(this.fpYaw) * 5.2 + 1.2;
        const backZ = Math.cos(this.fpYaw) * 5.2 + 1.2;
        this.camera.position.set(
          this.charPos.x + backX,
          this.charPos.y + 3.4,
          this.charPos.z + backZ,
        );
        this.controls.target.set(
          this.charPos.x,
          this.charPos.y + 1.05,
          this.charPos.z,
        );
      }
    }
    this.checkProximityZone();
    this.emitHotspotLabels();
  }

  public setCharacterCameraView(view: CharacterCameraView) {
    if (this.cameraView === view && this.navigationMode === 'character') {
      return;
    }
    this.cameraView = view;
    if (this.navigationMode !== 'character') {
      this.navigationMode = 'character';
      this.callbacks.onNavigationModeChanged?.('character');
    }

    this.isFlyingCamera = false;
    this.isDraggingLook = false;

    if (view === 'first_person') {
      // Preserve current camera facing direction when dropping into 1st-person
      this.camera.getWorldDirection(_walkForward);
      if (_walkForward.x * _walkForward.x + _walkForward.z * _walkForward.z > 1e-4) {
        this.fpYaw = Math.atan2(-_walkForward.x, -_walkForward.z);
      }
      this.fpPitch = THREE.MathUtils.clamp(
        Math.asin(THREE.MathUtils.clamp(_walkForward.y, -0.8, 0.8)),
        -0.55,
        0.55,
      );
      this.controls.enabled = false;
      this.characterGroup.visible = false;
      this.camera.fov = 62;
      this.camera.updateProjectionMatrix();
      this.applyFirstPersonCamera(0);
    } else {
      this.unlockViewLock();
      // Face character along current 1st-person look direction
      const fwdX = -Math.sin(this.fpYaw);
      const fwdZ = -Math.cos(this.fpYaw);
      this.charYaw = Math.atan2(fwdX, fwdZ);
      this.charTargetYaw = this.charYaw;
      this.characterGroup.rotation.y = this.charYaw;
      this.characterGroup.visible = true;

      this.camera.fov = 46;
      this.camera.updateProjectionMatrix();
      this.controls.enabled = true;
      this.camera.position.set(
        this.charPos.x - fwdX * 3.8 + 0.8,
        this.charPos.y + 2.65,
        this.charPos.z - fwdZ * 3.8 + 0.8,
      );
      this.controls.target.set(
        this.charPos.x,
        this.charPos.y + 1.05,
        this.charPos.z,
      );
      this.controls.update();
    }

    this.updateAutoCutaway();
    this.checkProximityZone();
    this.emitHotspotLabels();
    this.callbacks.onCameraViewChanged?.(view);
  }

  public toggleCharacterCameraView() {
    const next: CharacterCameraView =
      this.cameraView === 'first_person' ? 'third_person' : 'first_person';
    this.setCharacterCameraView(next);
  }

  public isViewLocked(): boolean {
    return this.nativePointerLocked || this.softViewLock;
  }

  public requestViewLock() {
    if (this.navigationMode !== 'character' || this.cameraView !== 'first_person') {
      this.setCharacterCameraView('first_person');
    }
    if (this.isViewLocked()) return;

    const dom = this.renderer.domElement;
    this.softLockHasBaseline = false;

    if (typeof dom.requestPointerLock === 'function') {
      this.pendingPointerLock = true;
      try {
        const res = dom.requestPointerLock() as unknown as Promise<void> | undefined;
        if (res && typeof res.catch === 'function') {
          res.catch(() => {
            if (this.pendingPointerLock && !this.isDisposed) {
              this.pendingPointerLock = false;
              this.softViewLock = true;
              this.callbacks.onViewLockChanged?.(true);
            }
          });
        }
      } catch {
        this.pendingPointerLock = false;
        this.softViewLock = true;
        this.callbacks.onViewLockChanged?.(true);
      }
    } else {
      this.softViewLock = true;
      this.callbacks.onViewLockChanged?.(true);
    }
  }

  public unlockViewLock() {
    const wasLocked = this.isViewLocked();
    this.pendingPointerLock = false;
    this.softViewLock = false;
    this.softLockHasBaseline = false;
    this.nativePointerLocked = false;
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    if (wasLocked) {
      this.callbacks.onViewLockChanged?.(false);
    }
  }

  public toggleViewLock() {
    if (this.isViewLocked()) {
      this.unlockViewLock();
    } else {
      this.requestViewLock();
    }
  }

  private applyFirstPersonCamera(walkBob: number) {
    this.camera.position.set(
      this.charPos.x,
      this.charPos.y + EYE_HEIGHT + walkBob,
      this.charPos.z,
    );
    this.camera.rotation.set(this.fpPitch, this.fpYaw, 0, 'YXZ');
  }

  public setVirtualInput(forward: number, strafe: number) {
    this.virtualInput.forward = forward;
    this.virtualInput.strafe = strafe;
    if (forward !== 0 || strafe !== 0) {
      this.clickWalkTarget = null;
      this.walkTargetRing.visible = false;
    }
  }

  public teleportCharacterToZone(zoneId: HouseZoneId) {
    const spot = ZONE_CHARACTER_SPOTS[zoneId];
    const zone = HOUSE_TOUR_ZONES.find((z) => z.id === zoneId);
    if (!spot || !zone) return;

    this.activeZoneId = zoneId;
    this.clickWalkTarget = null;
    this.walkTargetRing.visible = false;
    this.charVelY = 0;
    this.isGrounded = true;
    this.charPos.set(spot[0], spot[1], spot[2]);
    this.characterGroup.position.copy(this.charPos);

    // Orient character & eye camera toward the focal artifact
    const dx = zone.cameraTarget[0] - spot[0];
    const dy = zone.cameraTarget[1] - (spot[1] + EYE_HEIGHT);
    const dz = zone.cameraTarget[2] - spot[2];
    const horizDist = Math.hypot(dx, dz);
    if (horizDist > 0.05) {
      this.charYaw = Math.atan2(dx, dz);
      this.charTargetYaw = this.charYaw;
      this.characterGroup.rotation.y = this.charYaw;
      this.fpYaw = Math.atan2(-dx, -dz);
      this.fpPitch = THREE.MathUtils.clamp(
        Math.atan2(dy, horizDist),
        -0.65,
        0.55,
      );
    }

    if (this.cameraView === 'first_person') {
      this.isFlyingCamera = false;
      this.applyFirstPersonCamera(0);
    } else {
      // Position 3rd-person camera behind & slightly above the character
      _targetCtrlPos.set(spot[0], spot[1] + 1.05, spot[2]);
      const backX = -Math.sin(this.charYaw) * 3.8 + 1.1;
      const backZ = -Math.cos(this.charYaw) * 3.8 + 1.1;
      _targetCamPos.set(spot[0] + backX, spot[1] + 2.75, spot[2] + backZ);
      this.isFlyingCamera = true;
    }

    this.updateAutoCutaway();
    this.emitHotspotLabels();
    this.callbacks.onCharacterMoved?.({
      x: this.charPos.x,
      y: this.charPos.y,
      z: this.charPos.z,
      onFloor: this.charPos.y > 1.35,
    });
  }

  public flyToZone(zoneId: HouseZoneId) {
    if (this.navigationMode === 'character') {
      this.teleportCharacterToZone(zoneId);
      return;
    }

    const zone = HOUSE_TOUR_ZONES.find((z) => z.id === zoneId);
    if (!zone) return;
    this.activeZoneId = zoneId;
    _targetCamPos.set(...zone.cameraPos);
    _targetCtrlPos.set(...zone.cameraTarget);
    this.isFlyingCamera = true;
    this.emitHotspotLabels();
  }

  public setRoofCutaway(cutaway: boolean) {
    this.manualRoofCutaway = cutaway;
    this.frontRoofGroup.visible = !(cutaway || this.isAutoInteriorCutaway);
    this.emitHotspotLabels();
  }

  private updateAutoCutaway() {
    const insideHouse =
      this.charPos.y > 1.35 &&
      this.charPos.z < 2.9 &&
      Math.abs(this.charPos.x) < 4.2;
    // In 1st-person view, keep the roof intact overhead when standing inside;
    // in 3rd-person view, automatically slice the front roof so the camera isn't blocked.
    this.isAutoInteriorCutaway =
      this.navigationMode === 'character' &&
      this.cameraView === 'third_person' &&
      insideHouse;
    this.frontRoofGroup.visible = !(
      this.manualRoofCutaway || this.isAutoInteriorCutaway
    );
  }

  public setAutoRotate(enabled: boolean) {
    this.autoRotate = enabled;
    this.controls.autoRotate = enabled && !this.isSoftwareGl;
    this.controls.autoRotateSpeed = 0.85;
  }

  private bindEvents() {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('dblclick', this.onDoubleClick);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('wheel', this.onWheel, { passive: true });
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    document.addEventListener('pointerlockerror', this.onPointerLockError);
    dom.addEventListener('webglcontextlost', this.onContextLost);
    dom.addEventListener('webglcontextrestored', this.onContextRestored);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('resize', this.onResize);
  }

  private onPointerLockChange = () => {
    const locked = document.pointerLockElement === this.renderer.domElement;
    this.pendingPointerLock = false;
    this.nativePointerLocked = locked;
    if (locked) {
      this.softViewLock = false;
      this.isDraggingLook = false;
      this.callbacks.onViewLockChanged?.(true);
    } else if (!this.softViewLock) {
      this.callbacks.onViewLockChanged?.(false);
    }
  };

  private onPointerLockError = () => {
    if (this.pendingPointerLock) {
      this.pendingPointerLock = false;
      this.softViewLock = true;
      this.softLockHasBaseline = false;
      this.callbacks.onViewLockChanged?.(true);
    }
  };

  private onDoubleClick = () => {
    if (this.navigationMode === 'character' && this.cameraView === 'first_person') {
      this.toggleViewLock();
    }
  };

  private onPointerDown = (e: PointerEvent) => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    if (
      this.navigationMode === 'character' &&
      this.cameraView === 'first_person' &&
      !this.isViewLocked() &&
      e.button === 0
    ) {
      this.isDraggingLook = true;
      this.lastDragPos = { x: e.clientX, y: e.clientY };
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    if (
      this.navigationMode !== 'character' ||
      this.cameraView !== 'first_person'
    ) {
      return;
    }

    if (this.nativePointerLocked) {
      this.fpYaw -= e.movementX * 0.0024;
      this.fpPitch = THREE.MathUtils.clamp(
        this.fpPitch - e.movementY * 0.0022,
        -1.15,
        1.15,
      );
      this.applyFirstPersonCamera(0);
      this.checkProximityZone();
      this.emitHotspotLabels();
      return;
    }

    if (this.softViewLock) {
      if (!this.softLockHasBaseline) {
        this.softLockHasBaseline = true;
        this.lastDragPos = { x: e.clientX, y: e.clientY };
        return;
      }
      const dx = e.clientX - this.lastDragPos.x;
      const dy = e.clientY - this.lastDragPos.y;
      this.lastDragPos = { x: e.clientX, y: e.clientY };
      this.fpYaw -= dx * 0.0034;
      this.fpPitch = THREE.MathUtils.clamp(
        this.fpPitch - dy * 0.0028,
        -1.15,
        1.15,
      );
      this.applyFirstPersonCamera(0);
      this.checkProximityZone();
      this.emitHotspotLabels();
      return;
    }

    if (!this.isDraggingLook) return;

    const dx = e.clientX - this.lastDragPos.x;
    const dy = e.clientY - this.lastDragPos.y;
    this.lastDragPos = { x: e.clientX, y: e.clientY };

    this.fpYaw += dx * 0.0042;
    this.fpPitch = THREE.MathUtils.clamp(
      this.fpPitch + dy * 0.0036,
      -1.15,
      1.15,
    );
    this.applyFirstPersonCamera(0);
    this.checkProximityZone();
    this.emitHotspotLabels();
  };

  private onWheel = (e: WheelEvent) => {
    if (
      this.navigationMode === 'character' &&
      this.cameraView === 'first_person'
    ) {
      this.camera.fov = THREE.MathUtils.clamp(
        this.camera.fov + e.deltaY * 0.025,
        42,
        78,
      );
      this.camera.updateProjectionMatrix();
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    this.isDraggingLook = false;
    const dom = this.renderer.domElement;

    if (this.nativePointerLocked) {
      // While cursor is natively locked, clicking aims from the center crosshair
      if (e.button !== 0) return;
      this.pointer.set(0, 0);
    } else {
      if (e.target !== dom) return;
      const dx = e.clientX - this.pointerDownPos.x;
      const dy = e.clientY - this.pointerDownPos.y;
      if (dx * dx + dy * dy > 25) return;

      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    }

    // 1. Check artifact hotspots first
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.hitboxes, false);
    if (hits.length > 0) {
      const zoneId = hits[0].object.userData.zoneId as HouseZoneId;
      const zone = HOUSE_TOUR_ZONES.find((z) => z.id === zoneId);
      if (zone) {
        this.callbacks.onSelectZone(zone);
        this.flyToZone(zone.id);
        return;
      }
    }

    // 2. Click-to-walk on ground / stairs / floor when in character mode
    if (this.navigationMode === 'character') {
      this.walkRaycaster.setFromCamera(this.pointer, this.camera);
      const groundHits = this.walkRaycaster.intersectObjects(
        this.walkableMeshes,
        false,
      );
      if (groundHits.length > 0) {
        const pt = groundHits[0].point;
        this.clickWalkTarget = new THREE.Vector3(pt.x, pt.y, pt.z);
        this.walkTargetRing.position.set(pt.x, pt.y + 0.04, pt.z);
        this.walkTargetRing.visible = true;
      }
    }
  };

  private onKeyDown = (e: KeyboardEvent) => {
    if (
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLTextAreaElement
    ) {
      return;
    }

    if (e.code === 'F3' || e.key === 'F3') {
      e.preventDefault();
      this.toggleCharacterCameraView();
      return;
    }

    if (e.code === 'KeyL' || e.key === 'l' || e.key === 'L') {
      e.preventDefault();
      this.toggleViewLock();
      return;
    }

    if (e.code === 'KeyF' && !e.repeat) {
      if (this.navigationMode === 'character' && this.cameraView === 'first_person') {
        this.checkProximityZone();
        if (this.nearbyZoneId) {
          const zone = HOUSE_TOUR_ZONES.find((z) => z.id === this.nearbyZoneId);
          if (zone) {
            e.preventDefault();
            this.callbacks.onInteractZone?.(zone);
            return;
          }
        }
      }
    }

    if (e.code === 'Space') {
      if (this.navigationMode === 'character') {
        e.preventDefault();
        if (this.isGrounded && !e.repeat) {
          this.charVelY = JUMP_VELOCITY;
          this.isGrounded = false;
        }
        return;
      }
    }

    if (e.key === 'Escape' && this.isViewLocked()) {
      this.unlockViewLock();
      return;
    }

    this.keysPressed[e.code] = true;
    if (
      ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(
        e.code,
      )
    ) {
      this.clickWalkTarget = null;
      this.walkTargetRing.visible = false;
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keysPressed[e.code] = false;
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onContextLost(true);
  };

  private onContextRestored = () => {
    this.callbacks.onContextLost(false);
  };

  private onResize = () => {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.emitHotspotLabels();
  };

  private emitHotspotLabels() {
    // In first-person exploration mode, hide all floating 3D hotspot text labels
    if (this.navigationMode === 'character' && this.cameraView === 'first_person') {
      this.callbacks.onLabelsUpdated([]);
      return;
    }

    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    const labels: HouseHotspotLabel[] = [];

    const roofOpen = this.manualRoofCutaway || this.isAutoInteriorCutaway;
    const visitorInside = this.charPos.y > 1.35;

    for (const item of this.hotspotAnchors) {
      // Hide deep interior artifact labels when standing outside in the yard with roof closed
      const hideInteriorOutside =
        item.zone.isInterior && !roofOpen && !visitorInside;

      _projVec.copy(item.pos).project(this.camera);
      const sx = ((_projVec.x + 1) / 2) * width;
      const sy = (-(_projVec.y - 1) / 2) * height;

      const visible =
        !hideInteriorOutside &&
        _projVec.z >= -1 &&
        _projVec.z <= 1 &&
        sx >= 110 &&
        sx <= width - 110 &&
        sy >= 84 &&
        sy <= height - 74;

      labels.push({
        id: item.zone.id,
        label: item.zone.label,
        thaiName: item.zone.thaiName,
        x: sx,
        y: sy,
        visible,
        isActive: item.zone.id === this.activeZoneId,
      });
    }

    // Screen-space collision de-overlap pass so no two hotspot labels stack
    const visibleLabels = labels
      .filter((l) => l.visible)
      .sort((a, b) => a.y - b.y);
    for (let i = 0; i < visibleLabels.length; i++) {
      for (let j = 0; j < i; j++) {
        const cur = visibleLabels[i];
        const prev = visibleLabels[j];
        if (Math.abs(cur.x - prev.x) < 220 && Math.abs(cur.y - prev.y) < 32) {
          cur.y = prev.y + 32;
        }
      }
      if (visibleLabels[i].y > height - 74) {
        visibleLabels[i].visible = false;
      }
    }

    this.callbacks.onLabelsUpdated(labels);
  }

  private roofCeilingAt(x: number, z: number): number {
    const absZ = Math.abs(z);
    const absX = Math.abs(x);
    if (absZ > 3.72 || absX > 5.08) return 99;
    // Upper 2-slope gable (|z| <= 1.75, |x| <= 3.58): ridge 6.42 -> belt 5.08
    if (absZ <= 1.75 && absX <= 3.58) {
      return 6.42 - (absZ / 1.75) * (6.42 - 5.08) - 0.14;
    }
    // Lower 4-slope hipped skirt: belt 5.08 -> eaves 3.76
    const tz = Math.max(0, (absZ - 1.75) / (3.68 - 1.75));
    const tx = Math.max(0, (absX - 3.55) / (5.05 - 3.55));
    const t = THREE.MathUtils.clamp(Math.max(tz, tx), 0, 1);
    return 5.08 - t * (5.08 - 3.76) - 0.14;
  }

  private resolveHorizontalCollisions(
    candX: number,
    candZ: number,
    feetY: number,
  ): { x: number; z: number } {
    let x = THREE.MathUtils.clamp(candX, -14.5, 14.5);
    let z = THREE.MathUtils.clamp(candZ, -13.5, 14.5);

    // Keep out of stream water channel at ground level
    if (feetY < 1.0 && x < -4.55) {
      x = -4.55;
    }

    // Prevent dropping sideways off stilt floor / veranda if walls/railings are bypassed
    if (feetY >= FLOOR_Y - 0.35) {
      const onStairsExit = x >= 2.28 && x <= 3.42 && z >= 3.46 && z <= 5.58;
      if (!onStairsExit) {
        if (z > 2.48 && x < 2.28) {
          z = Math.min(z, 2.42);
        }
        x = THREE.MathUtils.clamp(x, -3.76, 3.76);
        z = THREE.MathUtils.clamp(z, -2.26, 3.42);
      }
    }

    // Iterative circle-vs-AABB and circle-vs-Cylinder collision resolution
    // Allows smooth stepping up <= 0.20m (stone pads, floor cushions) while blocking columns, walls, railings & furniture
    const stepAllowance = 0.20;

    for (let iter = 0; iter < 2; iter++) {
      for (const b of this.boxColliders) {
        if (feetY + stepAllowance >= b.maxY || feetY + CHAR_HEIGHT - 0.05 <= b.minY) {
          continue;
        }
        const closestX = THREE.MathUtils.clamp(x, b.minX, b.maxX);
        const closestZ = THREE.MathUtils.clamp(z, b.minZ, b.maxZ);
        const dx = x - closestX;
        const dz = z - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < CHAR_RADIUS * CHAR_RADIUS) {
          if (distSq > 1e-8) {
            const dist = Math.sqrt(distSq);
            const push = CHAR_RADIUS - dist;
            x += (dx / dist) * push;
            z += (dz / dist) * push;
          } else {
            // Center inside AABB: push out along nearest face
            const leftPen = x - b.minX;
            const rightPen = b.maxX - x;
            const frontPen = b.maxZ - z;
            const backPen = z - b.minZ;
            const minPen = Math.min(leftPen, rightPen, frontPen, backPen);
            if (minPen === leftPen) x = b.minX - CHAR_RADIUS;
            else if (minPen === rightPen) x = b.maxX + CHAR_RADIUS;
            else if (minPen === backPen) z = b.minZ - CHAR_RADIUS;
            else z = b.maxZ + CHAR_RADIUS;
          }
        }
      }

      for (const c of this.cylColliders) {
        if (feetY + stepAllowance >= c.maxY || feetY + CHAR_HEIGHT - 0.05 <= c.minY) {
          continue;
        }
        const dx = x - c.x;
        const dz = z - c.z;
        const minDist = c.r + CHAR_RADIUS;
        const distSq = dx * dx + dz * dz;
        if (distSq < minDist * minDist) {
          if (distSq > 1e-8) {
            const dist = Math.sqrt(distSq);
            const push = minDist - dist;
            x += (dx / dist) * push;
            z += (dz / dist) * push;
          } else {
            z += minDist;
          }
        }
      }
    }

    return { x, z };
  }

  private getSupportHeightAt(x: number, z: number, curFeetY: number): number {
    let supportY = 0;

    // 1. 9-step staircase ramp (only catches when above/near the ramp height, not walking underneath at y=0)
    if (x >= 2.26 && x <= 3.44 && z >= 3.46 && z <= 5.58) {
      const t = THREE.MathUtils.clamp((5.5 - z) / (5.5 - 3.55), 0, 1);
      const rampY = t * FLOOR_Y;
      if (curFeetY >= rampY - 0.42) {
        supportY = Math.max(supportY, rampY);
      }
    }

    // 2. Main stilt floor & veranda deck
    const inMainFloor = x >= -4.12 && x <= 4.12 && z >= -2.55 && z <= 2.55;
    const inVeranda = x >= 0.2 && x <= 4.05 && z >= 2.55 && z <= 3.62;
    if ((inMainFloor || inVeranda) && curFeetY >= FLOOR_Y - 0.38) {
      supportY = Math.max(supportY, FLOOR_Y);
    }

    // 3. Walkable prop tops (stone pads, firewood, mortar, tray table, bench, cushions)
    for (const b of this.boxColliders) {
      if (!b.walkableTop) continue;
      if (
        x + CHAR_RADIUS * 0.7 > b.minX &&
        x - CHAR_RADIUS * 0.7 < b.maxX &&
        z + CHAR_RADIUS * 0.7 > b.minZ &&
        z - CHAR_RADIUS * 0.7 < b.maxZ &&
        curFeetY >= b.maxY - 0.22
      ) {
        supportY = Math.max(supportY, b.maxY);
      }
    }
    for (const c of this.cylColliders) {
      if (!c.walkableTop) continue;
      const dist = Math.hypot(x - c.x, z - c.z);
      if (dist <= c.r + CHAR_RADIUS * 0.5 && curFeetY >= c.maxY - 0.22) {
        supportY = Math.max(supportY, c.maxY);
      }
    }

    return supportY;
  }

  private stepCharacter(delta: number): boolean {
    if (this.navigationMode !== 'character') {
      // Gently reset limbs to rest pose
      this.charLeftLeg.rotation.x = THREE.MathUtils.damp(this.charLeftLeg.rotation.x, 0, 8, delta);
      this.charRightLeg.rotation.x = THREE.MathUtils.damp(this.charRightLeg.rotation.x, 0, 8, delta);
      this.charLeftArm.rotation.x = THREE.MathUtils.damp(this.charLeftArm.rotation.x, 0, 8, delta);
      this.charRightArm.rotation.x = THREE.MathUtils.damp(this.charRightArm.rotation.x, 0, 8, delta);
      return false;
    }

    const keyFwd =
      (this.keysPressed['KeyW'] || this.keysPressed['ArrowUp'] ? 1 : 0) -
      (this.keysPressed['KeyS'] || this.keysPressed['ArrowDown'] ? 1 : 0);
    const keyStrafe =
      (this.keysPressed['KeyD'] || this.keysPressed['ArrowRight'] ? 1 : 0) -
      (this.keysPressed['KeyA'] || this.keysPressed['ArrowLeft'] ? 1 : 0);

    const moveFwd = THREE.MathUtils.clamp(keyFwd + this.virtualInput.forward, -1, 1);
    const moveStrafe = THREE.MathUtils.clamp(keyStrafe + this.virtualInput.strafe, -1, 1);
    const isRunning = Boolean(this.keysPressed['ShiftLeft'] || this.keysPressed['ShiftRight']);
    const walkSpeed = isRunning ? 4.2 : 2.7;

    let moveX = 0;
    let moveZ = 0;

    if (moveFwd !== 0 || moveStrafe !== 0) {
      this.isFlyingCamera = false;
      this.camera.getWorldDirection(_walkForward);
      _walkForward.y = 0;
      if (_walkForward.lengthSq() > 1e-5) _walkForward.normalize();
      _walkRight.crossVectors(_walkForward, _upAxis).normalize();

      moveX = _walkForward.x * moveFwd + _walkRight.x * moveStrafe;
      moveZ = _walkForward.z * moveFwd + _walkRight.z * moveStrafe;
      const len = Math.hypot(moveX, moveZ);
      if (len > 1e-4) {
        moveX /= len;
        moveZ /= len;
      }
    } else if (this.clickWalkTarget) {
      const dx = this.clickWalkTarget.x - this.charPos.x;
      const dz = this.clickWalkTarget.z - this.charPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.22) {
        this.clickWalkTarget = null;
        this.walkTargetRing.visible = false;
      } else {
        moveX = dx / dist;
        moveZ = dz / dist;
      }
    }

    const isMovingHoriz = moveX !== 0 || moveZ !== 0;

    // Horizontal collider pass
    const candX = this.charPos.x + moveX * walkSpeed * delta;
    const candZ = this.charPos.z + moveZ * walkSpeed * delta;
    const horiz = this.resolveHorizontalCollisions(candX, candZ, this.charPos.y);

    // Vertical gravity + jump + floor/ceiling resolution
    this.charVelY += GRAVITY * delta;
    let nextY = this.charPos.y + this.charVelY * delta;

    // Ceiling clamp (underside of stilt floor when walking underneath, or roof underside above)
    let ceilingY = 99;
    if (
      this.charPos.y < FLOOR_Y - 0.35 &&
      horiz.x >= -4.2 &&
      horiz.x <= 4.2 &&
      horiz.z >= -2.6 &&
      horiz.z <= 3.65
    ) {
      ceilingY = FLOOR_Y - 0.24;
    } else if (this.charPos.y >= FLOOR_Y - 0.35) {
      ceilingY = this.roofCeilingAt(horiz.x, horiz.z);
    }

    if (nextY + CHAR_HEIGHT > ceilingY && this.charVelY > 0) {
      nextY = Math.max(this.charPos.y, ceilingY - CHAR_HEIGHT);
      this.charVelY = 0;
    }

    const supportY = this.getSupportHeightAt(horiz.x, horiz.z, this.charPos.y);
    if (nextY <= supportY) {
      nextY = supportY;
      this.charVelY = 0;
      this.isGrounded = true;
    } else {
      this.isGrounded = false;
    }

    const prevX = this.charPos.x;
    const prevY = this.charPos.y;
    const prevZ = this.charPos.z;
    const posChanged =
      Math.abs(horiz.x - prevX) > 1e-5 ||
      Math.abs(nextY - prevY) > 1e-5 ||
      Math.abs(horiz.z - prevZ) > 1e-5;

    this.charPos.set(horiz.x, nextY, horiz.z);
    this.characterGroup.position.copy(this.charPos);

    if (this.cameraView === 'first_person') {
      if (isMovingHoriz && this.isGrounded) {
        this.walkPhase += delta * (isRunning ? 12 : 8.5);
      }
      const headBob =
        isMovingHoriz && this.isGrounded
          ? Math.abs(Math.sin(this.walkPhase)) * 0.02
          : 0;
      this.applyFirstPersonCamera(headBob);
    } else {
      _camDelta.set(
        this.charPos.x - prevX,
        this.charPos.y - prevY,
        this.charPos.z - prevZ,
      );
      if (!this.isFlyingCamera && posChanged) {
        this.camera.position.add(_camDelta);
        this.controls.target.set(
          this.charPos.x,
          this.charPos.y + 1.05,
          this.charPos.z,
        );
      }

      if (isMovingHoriz) {
        this.charTargetYaw = Math.atan2(moveX, moveZ);
        let angleDiff = this.charTargetYaw - this.charYaw;
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
        this.charYaw += angleDiff * Math.min(1, delta * 11);
        this.characterGroup.rotation.y = this.charYaw;
      }

      if (!this.isGrounded) {
        // Mid-air jump pose
        this.charLeftLeg.rotation.x = THREE.MathUtils.damp(this.charLeftLeg.rotation.x, 0.34, 12, delta);
        this.charRightLeg.rotation.x = THREE.MathUtils.damp(this.charRightLeg.rotation.x, -0.26, 12, delta);
        this.charLeftArm.rotation.x = THREE.MathUtils.damp(this.charLeftArm.rotation.x, -0.45, 12, delta);
        this.charRightArm.rotation.x = THREE.MathUtils.damp(this.charRightArm.rotation.x, 0.38, 12, delta);
      } else if (isMovingHoriz) {
        this.walkPhase += delta * (isRunning ? 12 : 8.5);
        const swing = Math.sin(this.walkPhase) * 0.58;
        this.charLeftLeg.rotation.x = swing;
        this.charRightLeg.rotation.x = -swing;
        this.charLeftArm.rotation.x = -swing * 0.72;
        this.charRightArm.rotation.x = swing * 0.72;
        this.charPelvis.position.y = 0.72 + Math.abs(Math.sin(this.walkPhase)) * 0.038;
      } else {
        this.charLeftLeg.rotation.x = THREE.MathUtils.damp(this.charLeftLeg.rotation.x, 0, 10, delta);
        this.charRightLeg.rotation.x = THREE.MathUtils.damp(this.charRightLeg.rotation.x, 0, 10, delta);
        this.charLeftArm.rotation.x = THREE.MathUtils.damp(this.charLeftArm.rotation.x, 0, 10, delta);
        this.charRightArm.rotation.x = THREE.MathUtils.damp(this.charRightArm.rotation.x, 0, 10, delta);
        this.charPelvis.position.y = THREE.MathUtils.damp(this.charPelvis.position.y, 0.72, 10, delta);
        this.charHead.rotation.y = Math.sin(this.elapsedTime * 0.9) * 0.08;
      }
    }

    if (posChanged) {
      this.updateAutoCutaway();
      this.checkProximityZone();
      this.callbacks.onCharacterMoved?.({
        x: this.charPos.x,
        y: this.charPos.y,
        z: this.charPos.z,
        onFloor: this.charPos.y > 1.35,
      });
    }

    return posChanged;
  }

  private checkProximityZone() {
    const visitorOnFloor = this.charPos.y > 1.25;
    let closestZone: HouseTourZone | null = null;
    let bestScore = Infinity;

    // 1. Walk-up proximity to interactive artifacts on matching elevation
    for (const zone of HOUSE_TOUR_ZONES) {
      if (!zone.interactPos || !zone.interactRadius) continue;
      const zoneOnFloor = zone.interactPos[1] > 1.0;
      const onStairsApproach =
        zone.id === 'stairs' && this.charPos.z > 3.2 && this.charPos.x > 1.4;
      if (!onStairsApproach && visitorOnFloor !== zoneOnFloor) continue;

      const dx = this.charPos.x - zone.interactPos[0];
      const dz = this.charPos.z - zone.interactPos[2];
      const dist = Math.hypot(dx, dz);
      if (dist <= zone.interactRadius && dist < bestScore) {
        bestScore = dist;
        closestZone = zone;
      }
    }

    // 2. Fallback: close-range center-crosshair gaze detection in first-person
    // (lets visitor stand near the yard eaves looking up at Roof/Khau Cút or across stream at Waterwheel)
    if (
      !closestZone &&
      this.navigationMode === 'character' &&
      this.cameraView === 'first_person'
    ) {
      this.pointer.set(0, 0);
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.hitboxes, false);
      if (hits.length > 0) {
        const maxGazeDist = hits[0].object.userData.zoneId === 'roof' ? 10.5 : 5.8;
        if (hits[0].distance <= maxGazeDist) {
          const zId = hits[0].object.userData.zoneId as HouseZoneId;
          const candidate = HOUSE_TOUR_ZONES.find((z) => z.id === zId) ?? null;
          if (candidate && (candidate.isInterior === visitorOnFloor || candidate.id === 'stairs' || candidate.id === 'roof' || candidate.id === 'waterwheel')) {
            closestZone = candidate;
          }
        }
      }
    }

    const nextNearbyId =
      this.navigationMode === 'character' && this.cameraView === 'first_person'
        ? (closestZone?.id ?? null)
        : null;

    if (nextNearbyId !== this.nearbyZoneId) {
      this.nearbyZoneId = nextNearbyId;
      this.callbacks.onNearbyZoneChanged?.(nextNearbyId ? closestZone : null);
    }

    if (closestZone && closestZone.id !== this.activeZoneId) {
      this.activeZoneId = closestZone.id;
      this.callbacks.onSelectZone(closestZone);
    }
  }

  private stepSimulation(delta: number): boolean {
    this.elapsedTime += delta;

    // 1. Waterwheel & hearth flicker
    this.waterwheelGroup.rotation.z -= delta * 0.45;
    const flicker =
      Math.sin(this.elapsedTime * 7.3) * 0.35 +
      Math.cos(this.elapsedTime * 13.1) * 0.2;
    this.hearthLight.intensity = 4.1 + flicker;
    this.emberMat.emissiveIntensity = 1.65 + flicker * 0.45;

    // 2. Controllable character walk & collision
    const charMoved = this.stepCharacter(delta);

    // 3. Orbit-mode WASD panning if not in character mode
    let orbitWalked = false;
    if (this.navigationMode === 'orbit') {
      const moveFwd =
        (this.keysPressed['KeyW'] || this.keysPressed['ArrowUp'] ? 1 : 0) -
        (this.keysPressed['KeyS'] || this.keysPressed['ArrowDown'] ? 1 : 0);
      const moveStrafe =
        (this.keysPressed['KeyD'] || this.keysPressed['ArrowRight'] ? 1 : 0) -
        (this.keysPressed['KeyA'] || this.keysPressed['ArrowLeft'] ? 1 : 0);

      if (moveFwd !== 0 || moveStrafe !== 0) {
        orbitWalked = true;
        this.isFlyingCamera = false;
        this.camera.getWorldDirection(_walkForward);
        _walkForward.y = 0;
        if (_walkForward.lengthSq() > 1e-5) _walkForward.normalize();
        _walkRight.crossVectors(_walkForward, _upAxis).normalize();

        const speed = 4.6 * delta;
        const dx = (_walkForward.x * moveFwd + _walkRight.x * moveStrafe) * speed;
        const dz = (_walkForward.z * moveFwd + _walkRight.z * moveStrafe) * speed;
        this.camera.position.x += dx;
        this.camera.position.z += dz;
        this.controls.target.x += dx;
        this.controls.target.z += dz;
      }
    }

    // 4. Smooth camera waypoint flight
    if (this.isFlyingCamera) {
      const k = 1 - Math.exp(-5.0 * delta);
      this.camera.position.lerp(_targetCamPos, k);
      this.controls.target.lerp(_targetCtrlPos, k);

      if (
        this.camera.position.distanceTo(_targetCamPos) < 0.03 &&
        this.controls.target.distanceTo(_targetCtrlPos) < 0.03
      ) {
        this.camera.position.copy(_targetCamPos);
        this.controls.target.copy(_targetCtrlPos);
        this.isFlyingCamera = false;
      }
    }

    return charMoved || orbitWalked;
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.isDisposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.isDisposed) return;

    const now = performance.now();
    const delta = Math.min((now - this.lastTickTime) / 1000, 0.1);
    this.lastTickTime = now;

    const moved = this.stepSimulation(delta);
    const controlsChanged = this.controls.enabled ? this.controls.update() : false;
    if (controlsChanged || this.isFlyingCamera || moved) {
      this.emitHotspotLabels();
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose() {
    this.isDisposed = true;
    this.unlockViewLock();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('dblclick', this.onDoubleClick);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    dom.removeEventListener('wheel', this.onWheel);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    document.removeEventListener('pointerlockerror', this.onPointerLockError);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    dom.removeEventListener('webglcontextrestored', this.onContextRestored);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('resize', this.onResize);

    this.controls.dispose();
    this.textures.dispose();
    this.envTexture.dispose();

    for (const geo of this.disposableGeometries) geo.dispose();
    for (const mat of this.disposableMaterials) mat.dispose();

    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
