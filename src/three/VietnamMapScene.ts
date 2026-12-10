import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  getPopulationForSubgroup,
  MIGRATION_CORRIDORS,
  PROVINCE_THAI_DATA,
  ProvinceThaiData,
  ThaiSubgroupId,
} from '../data/thaiPopulationData';
import {
  ETHNOGRAPHIC_REGIONS,
  lonLatToShapeXY,
  lonLatToWorldXZ,
  MAJOR_RIVERS,
  VIETNAM_ISLANDS,
  VIETNAM_MAINLAND_POLYGON,
} from '../data/vietnamGeo';
import { createSceneMaterials, getPopulationColorHex, SceneMaterials } from './materials';
import {
  createBasinGridTexture,
  createContactShadowTexture,
  createVietnamTerrainTextures,
  GeoBounds,
} from './proceduralTextures';

export type CameraPresetId = 'national' | 'northwest' | 'north_central' | 'highlands';
export type ScaleMode = 'sqrt' | 'linear';

export interface ProjectedLabel {
  id: string;
  name: string;
  population: number;
  x: number;
  y: number;
  visible: boolean;
  isSelected: boolean;
  isHovered: boolean;
  kind: 'province' | 'archipelago';
}

export interface SceneCallbacks {
  onHoverProvince: (province: ProvinceThaiData | null) => void;
  onSelectProvince: (province: ProvinceThaiData | null) => void;
  onLabelsUpdated: (labels: ProjectedLabel[]) => void;
  onContextLost: (lost: boolean) => void;
}

interface SpireNode {
  province: ProvinceThaiData;
  group: THREE.Group;
  columnMesh: THREE.Mesh;
  columnMat: THREE.MeshStandardMaterial;
  crownGroup: THREE.Group;
  crystalMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshStandardMaterial;
  hitboxMesh: THREE.Mesh;
  worldX: number;
  worldZ: number;
  currentHeight: number;
  targetHeight: number;
  currentColor: THREE.Color;
  targetColor: THREE.Color;
  currentHighlight: number;
  targetHighlight: number;
}

const LAND_EXTRUSION_DEPTH = 0.56;
const LAND_BEVEL_THICKNESS = 0.08;
const LAND_TOP_Y = LAND_EXTRUSION_DEPTH + LAND_BEVEL_THICKNESS;

const _projVec = new THREE.Vector3();
const _targetCamPos = new THREE.Vector3();
const _targetCtrlPos = new THREE.Vector3();

const CAMERA_PRESETS: Record<
  CameraPresetId,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  national: {
    pos: [12.5, 22.5, 23.0],
    target: [0.4, 1.1, 0.2],
  },
  northwest: {
    pos: [-1.5, 11.2, 3.2],
    target: [-3.8, 1.5, -10.5],
  },
  north_central: {
    pos: [2.8, 10.2, 2.2],
    target: [-2.1, 1.3, -6.5],
  },
  highlands: {
    pos: [8.5, 11.0, 14.5],
    target: [3.2, 0.9, 6.8],
  },
};

export class VietnamMapScene {
  private container: HTMLElement;
  private callbacks: SceneCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private materials: SceneMaterials;
  private envTexture: THREE.Texture;
  private disposableGeometries: THREE.BufferGeometry[] = [];
  private disposableMaterials: THREE.Material[] = [];
  private disposableTextures: THREE.Texture[] = [];

  private spireNodes: SpireNode[] = [];
  private hitboxes: THREE.Object3D[] = [];
  private migrationGroup: THREE.Group;
  private regionOverlaysGroup: THREE.Group;
  private riverGroup: THREE.Group;
  private archipelagoAnchors: { id: string; name: string; pos: THREE.Vector3 }[] = [];

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private lastRaycastTime = 0;
  private pointerDownPos = { x: 0, y: 0 };

  private activeSubgroup: ThaiSubgroupId = 'all';
  private activeScaleMode: ScaleMode = 'sqrt';
  private hoveredId: string | null = null;
  private selectedId: string | null = null;

  private isFlyingCamera = false;
  private renderBusy = false;
  private renderDirty = false;
  private frameId = 0;
  private lastTickTime = performance.now();
  private isDisposed = false;

  constructor(container: HTMLElement, callbacks: SceneCallbacks) {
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
    this.renderer.toneMappingExposure = 1.12;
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
    this.scene.background = new THREE.Color(0x0b101b);
    this.scene.fog = new THREE.FogExp2(0x0b101b, 0.0115);

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.2, 220);
    const initial = CAMERA_PRESETS.national;
    this.camera.position.set(...initial.pos);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envTexture = pmremGenerator.fromScene(roomEnv, 0.04).texture;
    this.scene.environment = this.envTexture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(...initial.target);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.065;
    this.controls.minDistance = 6.5;
    this.controls.maxDistance = 46;
    this.controls.maxPolarAngle = Math.PI / 2.15;
    this.controls.minPolarAngle = 0.12;
    this.controls.screenSpacePanning = false;

    this.controls.addEventListener('start', () => {
      this.isFlyingCamera = false;
    });
    this.controls.addEventListener('change', () => {
      this.emitProjectedLabels();
      this.requestRender();
    });

    this.raycaster.layers.set(1);

    this.setupLighting();

    const bounds = this.computeShapeBounds(VIETNAM_MAINLAND_POLYGON);
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    const basinTex = createBasinGridTexture(maxAniso);
    const { albedoMap, bumpMap } = createVietnamTerrainTextures(bounds, maxAniso);
    const contactShadowTex = createContactShadowTexture();
    this.disposableTextures.push(basinTex, albedoMap, bumpMap, contactShadowTex);

    this.materials = createSceneMaterials(
      basinTex,
      albedoMap,
      bumpMap,
      contactShadowTex,
    );

    this.buildCartographicPedestal();
    this.buildVietnamMainland(bounds);
    this.buildIslands();

    this.regionOverlaysGroup = new THREE.Group();
    this.scene.add(this.regionOverlaysGroup);
    this.buildEthnographicRegions();

    this.riverGroup = new THREE.Group();
    this.scene.add(this.riverGroup);
    this.buildRivers();

    this.buildProvinceSpires();

    this.migrationGroup = new THREE.Group();
    this.scene.add(this.migrationGroup);
    this.buildMigrationCorridors();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.updateSpiresTargets();
    this.emitProjectedLabels();
    this.requestRender();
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

  private setupLighting() {
    const hemiLight = new THREE.HemisphereLight(0x94b8e8, 0x161b26, 0.9);
    hemiLight.position.set(0, 30, 0);
    this.scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.25);
    keyLight.position.set(16, 26, 14);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 70;
    const d = 22;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xffb45c, 0.85);
    rimLight.position.set(-16, 14, -18);
    this.scene.add(rimLight);
  }

  private computeShapeBounds(polygon: [number, number][]): GeoBounds {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const [lon, lat] of polygon) {
      const [x, y] = lonLatToShapeXY(lon, lat);
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    return { minX, maxX, minY, maxY };
  }

  private buildCartographicPedestal() {
    const shadowGeo = new THREE.PlaneGeometry(46, 46);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMesh = new THREE.Mesh(shadowGeo, this.materials.contactShadow);
    shadowMesh.position.y = -0.58;
    this.scene.add(shadowMesh);
    this.disposableGeometries.push(shadowGeo);

    const tableGeo = new THREE.BoxGeometry(34, 0.5, 38);
    const tableMesh = new THREE.Mesh(tableGeo, [
      this.materials.landmassSide,
      this.materials.landmassSide,
      this.materials.basinPlate,
      this.materials.landmassSide,
      this.materials.landmassSide,
      this.materials.landmassSide,
    ]);
    tableMesh.position.set(1.5, -0.25, 0);
    tableMesh.receiveShadow = true;
    this.scene.add(tableMesh);
    this.disposableGeometries.push(tableGeo);

    const rimShape = new THREE.Shape();
    const hw = 17.25;
    const hh = 19.25;
    rimShape.moveTo(-hw, -hh);
    rimShape.lineTo(hw, -hh);
    rimShape.lineTo(hw, hh);
    rimShape.lineTo(-hw, hh);
    rimShape.closePath();

    const innerHole = new THREE.Path();
    const ihw = 17.0;
    const ihh = 19.0;
    innerHole.moveTo(-ihw, -ihh);
    innerHole.lineTo(-ihw, ihh);
    innerHole.lineTo(ihw, ihh);
    innerHole.lineTo(ihw, -ihh);
    innerHole.closePath();
    rimShape.holes.push(innerHole);

    const rimGeo = new THREE.ExtrudeGeometry(rimShape, {
      depth: 0.56,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 2,
    });
    rimGeo.rotateX(-Math.PI / 2);
    const rimMesh = new THREE.Mesh(rimGeo, this.materials.pedestalTrim);
    rimMesh.position.set(1.5, -0.52, 0);
    this.scene.add(rimMesh);
    this.disposableGeometries.push(rimGeo);
  }

  private buildVietnamMainland(bounds: GeoBounds) {
    const shape = new THREE.Shape();
    VIETNAM_MAINLAND_POLYGON.forEach(([lon, lat], idx) => {
      const [x, y] = lonLatToShapeXY(lon, lat);
      if (idx === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    });
    shape.closePath();

    const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
      depth: LAND_EXTRUSION_DEPTH,
      bevelEnabled: true,
      bevelThickness: LAND_BEVEL_THICKNESS,
      bevelSize: 0.07,
      bevelSegments: 3,
      curveSegments: 8,
    });

    const posAttr = extrudeGeo.attributes.position;
    const uvAttr = extrudeGeo.attributes.uv;
    const spanX = bounds.maxX - bounds.minX;
    const spanY = bounds.maxY - bounds.minY;
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const y = posAttr.getY(i);
      uvAttr.setXY(i, (x - bounds.minX) / spanX, (y - bounds.minY) / spanY);
    }
    uvAttr.needsUpdate = true;

    extrudeGeo.rotateX(-Math.PI / 2);
    extrudeGeo.computeVertexNormals();

    const landMesh = new THREE.Mesh(extrudeGeo, [
      this.materials.landmassTop,
      this.materials.landmassSide,
    ]);
    landMesh.position.y = 0;
    landMesh.castShadow = true;
    landMesh.receiveShadow = true;
    this.scene.add(landMesh);
    this.disposableGeometries.push(extrudeGeo);

    const borderPoints = VIETNAM_MAINLAND_POLYGON.map(([lon, lat]) => {
      const [wx, wz] = lonLatToWorldXZ(lon, lat);
      return new THREE.Vector3(wx, LAND_TOP_Y + 0.015, wz);
    });
    const borderGeo = new THREE.BufferGeometry().setFromPoints(borderPoints);
    const borderMat = new THREE.LineBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.45,
    });
    const borderLine = new THREE.Line(borderGeo, borderMat);
    this.scene.add(borderLine);
    this.disposableGeometries.push(borderGeo);
    this.disposableMaterials.push(borderMat);
  }

  private buildIslands() {
    for (const cluster of VIETNAM_ISLANDS) {
      if (cluster.kind === 'single') {
        const [wx, wz] = lonLatToWorldXZ(cluster.center[0], cluster.center[1]);
        const r = (cluster.radius ?? 0.2) * 1.4;
        const geo = new THREE.CylinderGeometry(r * 0.85, r, 0.36, 10);
        const mesh = new THREE.Mesh(geo, this.materials.islandLand);
        mesh.position.set(wx, 0.18, wz);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        this.scene.add(mesh);
        this.disposableGeometries.push(geo);
      } else if (cluster.dots) {
        const [cx, cz] = lonLatToWorldXZ(cluster.center[0], cluster.center[1]);
        this.archipelagoAnchors.push({
          id: cluster.id,
          name: cluster.name,
          pos: new THREE.Vector3(cx, 0.45, cz),
        });

        for (const [dlon, dlat] of cluster.dots) {
          const [wx, wz] = lonLatToWorldXZ(dlon, dlat);
          const geo = new THREE.CylinderGeometry(0.11, 0.15, 0.22, 6);
          const mesh = new THREE.Mesh(geo, this.materials.islandLand);
          mesh.position.set(wx, 0.11, wz);
          this.scene.add(mesh);
          this.disposableGeometries.push(geo);
        }

        const ringGeo = new THREE.RingGeometry(1.45, 1.52, 48);
        ringGeo.rotateX(-Math.PI / 2);
        const ringMat = new THREE.MeshBasicMaterial({
          color: 0xf59e0b,
          transparent: true,
          opacity: 0.24,
          side: THREE.DoubleSide,
        });
        const ringMesh = new THREE.Mesh(ringGeo, ringMat);
        ringMesh.position.set(cx, 0.03, cz);
        this.scene.add(ringMesh);
        this.disposableGeometries.push(ringGeo);
        this.disposableMaterials.push(ringMat);
      }
    }
  }

  private buildEthnographicRegions() {
    for (const region of ETHNOGRAPHIC_REGIONS) {
      const shape = new THREE.Shape();
      region.polygon.forEach(([lon, lat], idx) => {
        const [sx, sy] = lonLatToShapeXY(lon, lat);
        if (idx === 0) shape.moveTo(sx, sy);
        else shape.lineTo(sx, sy);
      });
      shape.closePath();

      const geo = new THREE.ShapeGeometry(shape);
      geo.rotateX(-Math.PI / 2);

      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(region.color),
        transparent: true,
        opacity: 0.22,
        roughness: 0.65,
        metalness: 0.05,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });

      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.y = LAND_TOP_Y + 0.024;
      mesh.receiveShadow = true;
      this.regionOverlaysGroup.add(mesh);

      this.disposableGeometries.push(geo);
      this.disposableMaterials.push(mat);
    }
  }

  private buildRivers() {
    for (const river of MAJOR_RIVERS) {
      const pts = river.points.map(([lon, lat]) => {
        const [wx, wz] = lonLatToWorldXZ(lon, lat);
        return new THREE.Vector3(wx, LAND_TOP_Y + 0.04, wz);
      });
      const curve = new THREE.CatmullRomCurve3(pts);
      const tubeGeo = new THREE.TubeGeometry(curve, 36, 0.042, 6, false);
      const mesh = new THREE.Mesh(tubeGeo, this.materials.riverRibbon);
      this.riverGroup.add(mesh);
      this.disposableGeometries.push(tubeGeo);
    }
  }

  private buildProvinceSpires() {
    const plinthGeo = new THREE.CylinderGeometry(0.32, 0.38, 0.14, 8);
    plinthGeo.translate(0, 0.07, 0);

    const baseRingGeo = new THREE.TorusGeometry(0.36, 0.026, 8, 24);
    baseRingGeo.rotateX(Math.PI / 2);

    const colGeo = new THREE.CylinderGeometry(0.18, 0.24, 1.0, 8);
    colGeo.translate(0, 0.5, 0);

    const collarGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.07, 8);
    const crystalGeo = new THREE.OctahedronGeometry(0.13, 0);
    crystalGeo.translate(0, 0.2, 0);

    const hitboxGeo = new THREE.CylinderGeometry(0.48, 0.48, 1.0, 8);
    hitboxGeo.translate(0, 0.5, 0);

    this.disposableGeometries.push(
      plinthGeo,
      baseRingGeo,
      colGeo,
      collarGeo,
      crystalGeo,
      hitboxGeo,
    );

    for (const province of PROVINCE_THAI_DATA) {
      const [wx, wz] = lonLatToWorldXZ(province.lon, province.lat);

      const group = new THREE.Group();
      group.position.set(wx, LAND_TOP_Y, wz);

      const plinthMesh = new THREE.Mesh(plinthGeo, this.materials.spireBase);
      plinthMesh.castShadow = true;
      plinthMesh.receiveShadow = true;
      group.add(plinthMesh);

      const ringMat = this.materials.spireRingGold.clone();
      const ringMesh = new THREE.Mesh(baseRingGeo, ringMat);
      ringMesh.position.y = 0.04;
      group.add(ringMesh);
      this.disposableMaterials.push(ringMat);

      const colMat = new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0x000000,
        roughness: 0.28,
        metalness: 0.42,
      });
      const colMesh = new THREE.Mesh(colGeo, colMat);
      colMesh.position.y = 0.14;
      colMesh.castShadow = true;
      colMesh.receiveShadow = true;
      group.add(colMesh);
      this.disposableMaterials.push(colMat);

      const crownGroup = new THREE.Group();
      const collarMesh = new THREE.Mesh(collarGeo, this.materials.spireRingGold);
      const crystalMesh = new THREE.Mesh(crystalGeo, this.materials.spireRingGold);
      crownGroup.add(collarMesh);
      crownGroup.add(crystalMesh);
      crownGroup.position.y = 0.14 + 0.5;
      group.add(crownGroup);

      const hitboxMat = new THREE.MeshBasicMaterial({ visible: false });
      const hitboxMesh = new THREE.Mesh(hitboxGeo, hitboxMat);
      hitboxMesh.layers.set(1);
      hitboxMesh.userData.provinceId = province.id;
      group.add(hitboxMesh);
      this.disposableMaterials.push(hitboxMat);
      this.hitboxes.push(hitboxMesh);

      this.scene.add(group);

      this.spireNodes.push({
        province,
        group,
        columnMesh: colMesh,
        columnMat: colMat,
        crownGroup,
        crystalMesh,
        ringMesh,
        ringMat,
        hitboxMesh,
        worldX: wx,
        worldZ: wz,
        currentHeight: 0.1,
        targetHeight: 0.5,
        currentColor: new THREE.Color(0xf59e0b),
        targetColor: new THREE.Color(0xf59e0b),
        currentHighlight: 0,
        targetHighlight: 0,
      });
    }
  }

  private buildMigrationCorridors() {
    const provinceLookup = new Map(PROVINCE_THAI_DATA.map((p) => [p.id, p]));
    const coneGeo = new THREE.ConeGeometry(0.11, 0.32, 8);
    this.disposableGeometries.push(coneGeo);

    for (const corridor of MIGRATION_CORRIDORS) {
      const fromProv = provinceLookup.get(corridor.fromId);
      const toProv = provinceLookup.get(corridor.toId);
      if (!fromProv || !toProv) continue;

      const [fx, fz] = lonLatToWorldXZ(fromProv.lon, fromProv.lat);
      const [tx, tz] = lonLatToWorldXZ(toProv.lon, toProv.lat);

      const start = new THREE.Vector3(fx, LAND_TOP_Y + 0.35, fz);
      const end = new THREE.Vector3(tx, LAND_TOP_Y + 0.35, tz);
      const dist = start.distanceTo(end);
      const mid = start.clone().lerp(end, 0.5);
      mid.y += Math.max(1.4, dist * 0.28);

      if (corridor.era === 'modern') {
        mid.x += 1.35;
      }

      const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
      const tubeGeo = new THREE.TubeGeometry(curve, 44, 0.045, 8, false);
      const colorHex = corridor.era === 'traditional' ? 0xf59e0b : 0x34d399;
      const mat = new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: 0.45,
        roughness: 0.25,
        metalness: 0.3,
        transparent: true,
        opacity: 0.88,
      });

      const arcMesh = new THREE.Mesh(tubeGeo, mat);
      this.migrationGroup.add(arcMesh);

      const tangent = curve.getTangent(0.94).normalize();
      const arrowPos = curve.getPoint(0.94);
      const arrowMesh = new THREE.Mesh(coneGeo, mat);
      arrowMesh.position.copy(arrowPos);
      arrowMesh.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        tangent,
      );
      this.migrationGroup.add(arrowMesh);

      this.disposableGeometries.push(tubeGeo);
      this.disposableMaterials.push(mat);
    }
  }

  public setSubgroupFilter(subgroup: ThaiSubgroupId) {
    this.activeSubgroup = subgroup;
    this.updateSpiresTargets();
    this.requestRender();
  }

  public setScaleMode(mode: ScaleMode) {
    this.activeScaleMode = mode;
    this.updateSpiresTargets();
    this.requestRender();
  }

  public setLayersVisibility(options: {
    showMigration: boolean;
    showRegions: boolean;
    showRivers: boolean;
  }) {
    this.migrationGroup.visible = options.showMigration;
    this.regionOverlaysGroup.visible = options.showRegions;
    this.riverGroup.visible = options.showRivers;
    this.requestRender();
  }

  public setSelectedProvince(provinceId: string | null) {
    this.selectedId = provinceId;
    this.updateSpiresTargets();
    this.emitProjectedLabels();
    this.requestRender();
  }

  public flyToPreset(preset: CameraPresetId) {
    const cfg = CAMERA_PRESETS[preset];
    _targetCamPos.set(...cfg.pos);
    _targetCtrlPos.set(...cfg.target);
    this.isFlyingCamera = true;
    this.requestRender();
  }

  public flyToProvince(provinceId: string) {
    const node = this.spireNodes.find((n) => n.province.id === provinceId);
    if (!node) return;
    _targetCtrlPos.set(node.worldX, LAND_TOP_Y + 0.8, node.worldZ);
    _targetCamPos.set(
      node.worldX + 4.8,
      LAND_TOP_Y + 6.4,
      node.worldZ + 6.8,
    );
    this.isFlyingCamera = true;
    this.requestRender();
  }

  private updateSpiresTargets() {
    const maxPop = Math.max(
      1,
      ...PROVINCE_THAI_DATA.map((p) =>
        getPopulationForSubgroup(p, this.activeSubgroup),
      ),
    );
    const MAX_COL_HEIGHT = 6.2;
    const MIN_COL_HEIGHT = 0.14;

    for (const node of this.spireNodes) {
      const pop = getPopulationForSubgroup(node.province, this.activeSubgroup);
      if (pop <= 0) {
        node.targetHeight = 0.06;
        node.targetColor.setHex(0x334155);
      } else {
        const linearRatio = pop / maxPop;
        const heightRatio =
          this.activeScaleMode === 'sqrt'
            ? Math.sqrt(linearRatio)
            : linearRatio;
        node.targetHeight =
          MIN_COL_HEIGHT + heightRatio * (MAX_COL_HEIGHT - MIN_COL_HEIGHT);
        node.targetColor.setHex(getPopulationColorHex(heightRatio));
      }

      const isSelected = node.province.id === this.selectedId;
      const isHovered = node.province.id === this.hoveredId;
      node.targetHighlight = isSelected ? 1.0 : isHovered ? 0.55 : 0.0;
    }
  }

  private bindEvents() {
    const dom = this.renderer.domElement;

    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('pointerleave', this.onPointerLeave);
    dom.addEventListener('webglcontextlost', this.onContextLost);
    dom.addEventListener('webglcontextrestored', this.onContextRestored);
    window.addEventListener('resize', this.onResize);
  }

  private onPointerDown = (e: PointerEvent) => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private onPointerMove = (e: PointerEvent) => {
    const now = performance.now();
    if (now - this.lastRaycastTime < 45) return;
    this.lastRaycastTime = now;

    const hitId = this.pickProvinceAt(e.clientX, e.clientY);
    if (hitId !== this.hoveredId) {
      this.hoveredId = hitId;
      this.renderer.domElement.style.cursor = hitId ? 'pointer' : 'grab';
      const prov =
        PROVINCE_THAI_DATA.find((p) => p.id === hitId) ?? null;
      this.callbacks.onHoverProvince(prov);
      this.updateSpiresTargets();
      this.emitProjectedLabels();
      this.requestRender();
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (dx * dx + dy * dy > 25) return;

    const hitId = this.pickProvinceAt(e.clientX, e.clientY);
    if (hitId) {
      const prov =
        PROVINCE_THAI_DATA.find((p) => p.id === hitId) ?? null;
      this.selectedId = hitId;
      this.callbacks.onSelectProvince(prov);
      this.updateSpiresTargets();
      this.emitProjectedLabels();
      this.requestRender();
    }
  };

  private onPointerLeave = () => {
    if (this.hoveredId !== null) {
      this.hoveredId = null;
      this.renderer.domElement.style.cursor = 'grab';
      this.callbacks.onHoverProvince(null);
      this.updateSpiresTargets();
      this.emitProjectedLabels();
      this.requestRender();
    }
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onContextLost(true);
  };

  private onContextRestored = () => {
    this.callbacks.onContextLost(false);
    this.requestRender();
  };

  private onResize = () => {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.emitProjectedLabels();
    this.requestRender();
  };

  private pickProvinceAt(clientX: number, clientY: number): string | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const intersects = this.raycaster.intersectObjects(this.hitboxes, false);
    if (intersects.length > 0) {
      return (intersects[0].object.userData.provinceId as string) ?? null;
    }
    return null;
  }

  private emitProjectedLabels() {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    const labels: ProjectedLabel[] = [];

    for (const node of this.spireNodes) {
      const pop = getPopulationForSubgroup(node.province, this.activeSubgroup);
      const isSelected = node.province.id === this.selectedId;
      const isHovered = node.province.id === this.hoveredId;
      const isMajor = node.province.population >= 20000;

      if (!isSelected && !isHovered && !isMajor) continue;
      if (pop <= 0 && !isSelected && !isHovered) continue;

      _projVec.set(
        node.worldX,
        LAND_TOP_Y + 0.14 + node.currentHeight + 0.48,
        node.worldZ,
      );
      _projVec.project(this.camera);

      const visible =
        _projVec.z >= -1 &&
        _projVec.z <= 1 &&
        _projVec.x >= -0.95 &&
        _projVec.x <= 0.95 &&
        _projVec.y >= -0.92 &&
        _projVec.y <= 0.92;

      labels.push({
        id: node.province.id,
        name: node.province.name,
        population: pop,
        x: ((_projVec.x + 1) / 2) * width,
        y: (-(_projVec.y - 1) / 2) * height,
        visible,
        isSelected,
        isHovered,
        kind: 'province',
      });
    }

    for (const arch of this.archipelagoAnchors) {
      _projVec.copy(arch.pos).project(this.camera);
      const visible =
        _projVec.z >= -1 &&
        _projVec.z <= 1 &&
        _projVec.x >= -0.95 &&
        _projVec.x <= 0.95 &&
        _projVec.y >= -0.92 &&
        _projVec.y <= 0.92;

      labels.push({
        id: arch.id,
        name: arch.name,
        population: 0,
        x: ((_projVec.x + 1) / 2) * width,
        y: (-(_projVec.y - 1) / 2) * height,
        visible,
        isSelected: false,
        isHovered: false,
        kind: 'archipelago',
      });
    }

    this.callbacks.onLabelsUpdated(labels);
  }

  private stepAnimations(delta: number): boolean {
    let needsMoreFrames = false;

    for (const node of this.spireNodes) {
      const hDiff = Math.abs(node.currentHeight - node.targetHeight);
      if (hDiff > 0.002) {
        node.currentHeight = THREE.MathUtils.damp(
          node.currentHeight,
          node.targetHeight,
          7.5,
          delta,
        );
        needsMoreFrames = true;
      } else {
        node.currentHeight = node.targetHeight;
      }

      node.columnMesh.scale.y = node.currentHeight;
      node.crownGroup.position.y = 0.14 + node.currentHeight;
      node.hitboxMesh.scale.y = Math.max(0.85, node.currentHeight + 0.55);

      const hlDiff = Math.abs(node.currentHighlight - node.targetHighlight);
      if (hlDiff > 0.005) {
        node.currentHighlight = THREE.MathUtils.damp(
          node.currentHighlight,
          node.targetHighlight,
          10,
          delta,
        );
        needsMoreFrames = true;
      } else {
        node.currentHighlight = node.targetHighlight;
      }

      const colorDist =
        Math.abs(node.currentColor.r - node.targetColor.r) +
        Math.abs(node.currentColor.g - node.targetColor.g) +
        Math.abs(node.currentColor.b - node.targetColor.b);
      if (colorDist > 0.005) {
        const t = 1 - Math.exp(-8 * delta);
        node.currentColor.lerp(node.targetColor, t);
        needsMoreFrames = true;
      } else {
        node.currentColor.copy(node.targetColor);
      }

      node.columnMat.color.copy(node.currentColor);
      node.columnMat.emissive.copy(node.currentColor);
      node.columnMat.emissiveIntensity = 0.14 + node.currentHighlight * 0.55;

      const scaleBoost = 1 + node.currentHighlight * 0.22;
      node.columnMesh.scale.x = scaleBoost;
      node.columnMesh.scale.z = scaleBoost;
      node.ringMesh.scale.setScalar(1 + node.currentHighlight * 0.35);
      node.ringMat.emissiveIntensity = 0.25 + node.currentHighlight * 0.85;
      node.crystalMesh.rotation.y += delta * (0.4 + node.currentHighlight * 1.4);
    }

    if (this.isFlyingCamera) {
      const k = 1 - Math.exp(-5.5 * delta);
      this.camera.position.lerp(_targetCamPos, k);
      this.controls.target.lerp(_targetCtrlPos, k);

      if (
        this.camera.position.distanceTo(_targetCamPos) < 0.04 &&
        this.controls.target.distanceTo(_targetCtrlPos) < 0.04
      ) {
        this.camera.position.copy(_targetCamPos);
        this.controls.target.copy(_targetCtrlPos);
        this.isFlyingCamera = false;
      } else {
        needsMoreFrames = true;
      }
    }

    return needsMoreFrames;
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

  public requestRender() {
    if (this.isDisposed) return;
    if (this.renderBusy) {
      this.renderDirty = true;
      return;
    }
    this.renderBusy = true;
    this.frameId = requestAnimationFrame(() => {
      if (this.isDisposed) return;
      this.renderDirty = false;
      const now = performance.now();
      const delta = Math.min((now - this.lastTickTime) / 1000, 0.1);
      this.lastTickTime = now;

      const animActive = this.stepAnimations(delta);
      const controlsMoved = this.controls.update();

      if (animActive || controlsMoved) {
        this.emitProjectedLabels();
      }

      this.renderer.render(this.scene, this.camera);

      const done = () => {
        if (this.isDisposed) return;
        this.renderBusy = false;
        if (this.renderDirty || animActive) {
          this.requestRender();
        }
      };

      if (this.isSoftwareGl) {
        this.afterDraw(done);
      } else {
        done();
      }
    });
  }

  public dispose() {
    this.isDisposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('pointermove', this.onPointerMove);
    dom.removeEventListener('pointerup', this.onPointerUp);
    dom.removeEventListener('pointerleave', this.onPointerLeave);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    dom.removeEventListener('webglcontextrestored', this.onContextRestored);
    window.removeEventListener('resize', this.onResize);

    this.controls.dispose();
    this.materials.dispose();
    this.envTexture.dispose();

    for (const geo of this.disposableGeometries) geo.dispose();
    for (const mat of this.disposableMaterials) mat.dispose();
    for (const tex of this.disposableTextures) tex.dispose();

    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
