import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GhostHandRig } from './ghostHand';
import {
  CUSTOMER_HAND_POS,
  DRAWER_STORAGE_POS,
  StoreEnvironment,
  TOOL_DOCK_POSITIONS,
} from './storeEnv';
import {
  createBGAPadTexture,
  createContactShadowTexture,
  createESDMatTexture,
  createICTopTexture,
  createPassiveTopTexture,
  createPCBTextures,
  createShieldTexture,
  createThermalGlowTexture,
} from './textures';
import type { PowerFlowStage } from './powerFlow';
import {
  PhoneAssemblyRig,
  type AssemblyLayerId,
  type AssemblyPartInfo,
} from './phoneAssembly';
import type {
  ActiveTicket,
  CameraPreset,
  ComponentRuntimeState,
  ComponentSpec,
  ComponentType,
  CustomModelPartInfo,
  GraphicsQuality,
  StoreTheme,
  TestPointSpec,
  ToolId,
} from './types';

export interface SceneCallbacks {
  onTestPointClick: (tp: TestPointSpec) => void;
  onComponentClick: (comp: ComponentSpec) => void;
  onShieldClick: () => void;
  onBatteryConnClick: () => void;
  onHotAirHeatTick: (compId: string, dt: number, tempC: number, airflowPct: number) => void;
  onHotAirStop: () => void;
  onSolderingHeatTick?: (compId: string, dt: number, tempC: number) => void;
  onSolderingStop?: () => void;
  onRandomProblemClick?: () => void;
  onCustomPartClick?: (partId: string, worldPos: { x: number; y: number; z: number }) => void;
  onHoverChange: (label: string | null) => void;
  onVrStateChange?: (active: boolean) => void;
  onAssemblyPartClick?: (info: AssemblyPartInfo) => void;
  onMicroscopeChange?: (state: { active: boolean; diving: boolean; magnification: number }) => void;
}

export interface SceneSyncState {
  tool: ToolId;
  selectedSpare: ComponentType | null;
  shieldRemoved: boolean;
  dcPowerOn: boolean;
  thermalCamOn: boolean;
  hotAirTemp: number;
  hotAirFlow: number;
  solderingTemp?: number;
  helpHighlightId: string | null;
  components: Record<string, ComponentRuntimeState>;
  dcCurrent?: number;
  isHeating?: boolean;
  meterText?: string;
  meterMode?: string;
  meterStatus?: 'normal' | 'short' | 'open' | 'low' | 'high' | 'ready';
}

interface ComponentVisual {
  spec: ComponentSpec;
  group: THREE.Group;
  chipMesh: THREE.Mesh;
  chipTopMat: THREE.MeshStandardMaterial;
  chipSideMat: THREE.MeshStandardMaterial;
  padMesh: THREE.Mesh;
  fluxMesh: THREE.Mesh;
  heatRing: THREE.Mesh;
  thermalSprite: THREE.Sprite;
  hitbox: THREE.Mesh;
  targetYOffset: number;
  currentYOffset: number;
  wasBurnt: boolean;
  lastLabel: string;
}

interface TestPointVisual {
  spec: TestPointSpec;
  ring: THREE.Mesh;
  pad: THREE.Mesh;
  hitbox: THREE.Mesh;
}

interface SmokeParticle {
  sprite: THREE.Sprite;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

const _vec3 = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _color = new THREE.Color();

const PCB_SCALE = 0.44;
const PCB_THICKNESS = 0.24;
const PCB_TOP_Y = PCB_THICKNESS + 0.04;
const TRAY_POS = new THREE.Vector3(5.35, 0.14, -1.6);

function isPassiveType(t: ComponentType): t is 'SMD_CAP' | 'SMD_RES' | 'SMD_DIODE' | 'THERMISTOR' {
  return t === 'SMD_CAP' || t === 'SMD_RES' || t === 'SMD_DIODE' || t === 'THERMISTOR';
}

export class RepairSceneController {
  private container: HTMLElement;
  private callbacks: SceneCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private xrRig = new THREE.Group();
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private maxAniso: number;
  private isSoftwareGl: boolean;
  private xrControllers: THREE.XRTargetRaySpace[] = [];
  private activeVrHeatController: THREE.XRTargetRaySpace | null = null;
  private tempMatrix = new THREE.Matrix4();

  private hemiLight!: THREE.HemisphereLight;
  private keyLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;

  private storeEnv: StoreEnvironment;
  private ghostHand: GhostHandRig;

  private pcbRootGroup = new THREE.Group();
  private boardGroup = new THREE.Group();
  private componentVisuals = new Map<string, ComponentVisual>();
  private testPointVisuals = new Map<string, TestPointVisual>();
  private shieldGroup: THREE.Group | null = null;
  private shieldHitbox: THREE.Mesh | null = null;
  private batteryHitbox: THREE.Mesh | null = null;
  private alligatorGroup = new THREE.Group();

  // Animated 3D tool rigs
  private probesGroup = new THREE.Group();
  private redProbe = new THREE.Group();
  private blackProbe = new THREE.Group();
  private probeAnimTimer = 0;
  private probeTarget = new THREE.Vector3();

  private hotAirGroup = new THREE.Group();
  private hotAirGlowMat: THREE.MeshStandardMaterial;
  private solderingIronGroup = new THREE.Group();
  private solderingGlowMat: THREE.MeshStandardMaterial;
  private smokeParticles: SmokeParticle[] = [];

  private tweezersGroup = new THREE.Group();
  private tweezersAnimTimer = 0;
  private tweezersTarget = new THREE.Vector3();

  private fluxBrushGroup = new THREE.Group();
  private fluxAnimTimer = 0;
  private fluxTarget = new THREE.Vector3();

  private spudgerGroup = new THREE.Group();
  private spudgerAnimTimer = 0;

  // Guide rings, thermal backdrop & left-corner mat button
  private hoverRing: THREE.Mesh;
  private helpRing: THREE.Mesh;
  private thermalBackdropMat: THREE.MeshBasicMaterial;
  private thermalTexture: THREE.CanvasTexture;
  private matTex!: THREE.CanvasTexture;
  private matMeshMat!: THREE.MeshStandardMaterial;
  private matLipMat!: THREE.MeshStandardMaterial;
  private randomBtnHitbox: THREE.Mesh | null = null;
  private randomBtnCap: THREE.Mesh | null = null;
  private randomBtnTex: THREE.CanvasTexture | null = null;
  private randomBtnPressAnim = 0;

  // Pro Uploaded .glb / .gltf Model state
  private customModelGroup = new THREE.Group();
  private customModelRoot: THREE.Object3D | null = null;
  private customPartMap = new Map<
    string,
    {
      id: string;
      name: string;
      worldCenter: THREE.Vector3;
      hitObj: THREE.Object3D;
      meshes: THREE.Mesh[];
      thermalSprite: THREE.Sprite;
    }
  >();
  private customModelResources: Array<{ dispose: () => void }> = [];
  private hasCustomModel = false;

  // Camera damping & dive-through-microscope optical transition
  private cameraTargetPos: THREE.Vector3 | null = null;
  private cameraTargetLook: THREE.Vector3 | null = null;
  private cameraQueue: Array<{ pos: THREE.Vector3; look: THREE.Vector3; speed: number; isDive?: boolean }> = [];
  private microscopeActive = false;
  private microscopeDiving = false;
  private microscopeCooldown = 0;
  private lastReportedMag = 0;
  private lastReportedScopeActive = false;
  private lastReportedScopeDiving = false;

  // Interaction
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private pointerDownPos = new THREE.Vector2();
  private isPointerDown = false;
  private activeHeatCompId: string | null = null;
  private activeSolderCompId: string | null = null;
  private hoveredId: string | null = null;
  private lastHoverCheck = 0;

  private shieldAnimT = 0;
  private lastTool: ToolId = 'inspect';
  private ticket: ActiveTicket | null = null;
  private syncState: SceneSyncState;

  // Interactive 3D Power Flow / Boot Sequence visualizer
  private powerFlowGroup = new THREE.Group();
  private powerFlowEnabled = false;
  private powerFlowActiveIndex = 0;
  private powerFlowFaultIndex: number | null = null;
  private powerFlowCurves: Array<{ curve: THREE.CurvePath<THREE.Vector3>; childIdx: number; parentIdx: number }> = [];
  private powerFlowPulses: Array<{ mesh: THREE.Mesh; curveIdx: number; phase: number }> = [];
  private powerFlowRings: THREE.Mesh[] = [];
  private powerFlowLabels: THREE.Sprite[] = [];
  private powerFlowKey = '';
  private powerFlowResources: Array<{ dispose: () => void }> = [];

  // Interactive Full Phone Teardown & Exploded Assembly Rig
  private phoneAssembly = new PhoneAssemblyRig();

  private frameId = 0;
  private clock = new THREE.Clock();
  private disposed = false;
  private resizeObserver: ResizeObserver;
  private disposableBoardResources: Array<{ dispose: () => void }> = [];

  constructor(
    container: HTMLElement,
    initialState: SceneSyncState,
    initialTheme: StoreTheme,
    callbacks: SceneCallbacks,
  ) {
    this.container = container;
    this.syncState = initialState;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.xr.enabled = !this.isSoftwareGl;
    this.maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(44, w / h, 0.1, 120);
    this.camera.position.set(0.35, 10.6, 8.8);
    this.xrRig.add(this.camera);
    this.scene.add(this.xrRig);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 1.8;
    this.controls.maxDistance = 24;
    this.controls.maxPolarAngle = Math.PI * 0.48;
    this.controls.minPolarAngle = 0.08;
    this.controls.target.set(0.25, 0.2, -0.1);
    this.controls.update();
    this.controls.addEventListener('start', () => {
      this.cameraTargetPos = null;
      this.cameraTargetLook = null;
      this.cameraQueue = [];
      if (this.microscopeDiving) {
        this.microscopeDiving = false;
        this.emitMicroscopeState(this.microscopeActive, false, this.computeMagnification());
      }
    });

    this.setupLighting();

    // Full grounded technician table + local storefront environment
    this.storeEnv = new StoreEnvironment(
      this.scene,
      this.maxAniso,
      this.hemiLight,
      this.keyLight,
      this.rimLight,
      initialTheme,
    );

    this.setupWorkbenchMat();

    this.thermalTexture = createThermalGlowTexture();
    this.thermalBackdropMat = new THREE.MeshBasicMaterial({
      color: '#120826',
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    const thermalPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 18),
      this.thermalBackdropMat,
    );
    thermalPlane.rotation.x = -Math.PI / 2;
    thermalPlane.position.y = 0.055;
    thermalPlane.visible = false;
    thermalPlane.name = 'thermal_backdrop';
    this.scene.add(thermalPlane);

    this.pcbRootGroup.scale.setScalar(PCB_SCALE);
    this.scene.add(this.pcbRootGroup);

    this.hoverRing = this.createGuideRing('#38bdf8', 0.9);
    this.hoverRing.visible = false;
    this.scene.add(this.hoverRing);

    this.helpRing = this.createGuideRing('#f59e0b', 0.95);
    this.helpRing.visible = false;
    this.pcbRootGroup.add(this.helpRing);

    this.powerFlowGroup.visible = false;
    this.pcbRootGroup.add(this.powerFlowGroup);

    this.pcbRootGroup.add(this.phoneAssembly.group);
    this.pcbRootGroup.add(this.phoneAssembly.extraBoardChips);

    this.scene.add(this.customModelGroup);

    this.hotAirGlowMat = new THREE.MeshStandardMaterial({
      color: '#ff6b1a',
      emissive: '#ff5200',
      emissiveIntensity: 0,
      roughness: 0.4,
      metalness: 0.2,
    });

    this.solderingGlowMat = new THREE.MeshStandardMaterial({
      color: '#c27b48',
      emissive: '#ff6a1a',
      emissiveIntensity: 0,
      roughness: 0.28,
      metalness: 0.82,
    });

    this.buildToolRigs();

    // Translucent frosted-glass Ghost Hand rig (world-space so it reaches outer table tool docks)
    this.ghostHand = new GhostHandRig();
    this.scene.add(this.ghostHand.group);

    this.pcbRootGroup.add(this.boardGroup);
    this.pcbRootGroup.add(this.alligatorGroup);
    this.alligatorGroup.visible = false;

    this.setupWebXR();
    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.startLoop();
  }

  private setupWebXR() {
    if (this.isSoftwareGl) return;

    this.renderer.xr.addEventListener('sessionstart', () => {
      this.controls.enabled = false;
      this.cameraTargetPos = null;
      this.cameraTargetLook = null;
      // Seat Meta Quest 2 player behind the workbench looking toward the board, microscope & storefront
      this.xrRig.position.set(0.25, 2.2, 6.4);
      this.xrRig.rotation.set(-0.32, 0, 0);
      this.callbacks.onVrStateChange?.(true);
    });

    this.renderer.xr.addEventListener('sessionend', () => {
      this.xrRig.position.set(0, 0, 0);
      this.xrRig.rotation.set(0, 0, 0);
      this.controls.enabled = true;
      this.activeVrHeatController = null;
      this.stopActiveHeat();
      this.setCameraPreset('board', true);
      this.callbacks.onVrStateChange?.(false);
    });

    const rayGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, -10),
    ]);
    const rayMat = new THREE.LineBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.78,
    });

    for (let i = 0; i < 2; i++) {
      const ctrl = this.renderer.xr.getController(i);
      const line = new THREE.Line(rayGeo, rayMat);
      line.name = `xr_laser_${i}`;
      ctrl.add(line);

      const dot = new THREE.Mesh(
        new THREE.SphereGeometry(0.035, 10, 10),
        new THREE.MeshBasicMaterial({ color: '#fbbf24' }),
      );
      ctrl.add(dot);

      ctrl.addEventListener('selectstart', () => this.onXrSelectStart(ctrl));
      ctrl.addEventListener('selectend', () => this.onXrSelectEnd(ctrl));

      this.xrRig.add(ctrl);
      this.xrControllers.push(ctrl);
    }
  }

  private raycastFromXrController(ctrl: THREE.XRTargetRaySpace): THREE.Intersection[] {
    this.tempMatrix.identity().extractRotation(ctrl.matrixWorld);
    this.raycaster.ray.origin.setFromMatrixPosition(ctrl.matrixWorld);
    this.raycaster.ray.direction.set(0, 0, -1).applyMatrix4(this.tempMatrix);
    return this.raycaster.intersectObjects(this.getRaycastTargets(), false);
  }

  private onXrSelectStart(ctrl: THREE.XRTargetRaySpace) {
    if (!this.ticket) return;
    const hits = this.raycastFromXrController(ctrl);
    if (hits.length === 0) return;
    const data = hits[0].object.userData as { kind: string; id: string };

    if (this.syncState.tool === 'hot_air' && data.kind === 'component') {
      const rt = this.syncState.components[data.id];
      if (rt && rt.solderState !== 'removed') {
        this.activeHeatCompId = data.id;
        this.activeVrHeatController = ctrl;
        return;
      }
    }

    if (data.kind === 'shield') {
      this.callbacks.onShieldClick();
    } else if (data.kind === 'battery') {
      this.callbacks.onBatteryConnClick();
    } else if (data.kind === 'testpoint') {
      const tp = this.ticket.board.testPoints.find((t) => t.id === data.id);
      if (tp) this.callbacks.onTestPointClick(tp);
    } else if (data.kind === 'component') {
      const comp = this.ticket.board.components.find((c) => c.id === data.id);
      if (comp) this.callbacks.onComponentClick(comp);
    }
  }

  private onXrSelectEnd(ctrl: THREE.XRTargetRaySpace) {
    if (this.activeVrHeatController === ctrl) {
      this.activeVrHeatController = null;
      this.stopActiveHeat();
    }
  }

  public async isVrSupported(): Promise<boolean> {
    if (typeof navigator === 'undefined' || !navigator.xr) return false;
    try {
      return await navigator.xr.isSessionSupported('immersive-vr');
    } catch {
      return false;
    }
  }

  public async toggleVr(): Promise<'entered' | 'exited' | 'unsupported' | 'error'> {
    if (this.isSoftwareGl || typeof navigator === 'undefined' || !navigator.xr) {
      return 'unsupported';
    }
    const existing = this.renderer.xr.getSession();
    if (existing) {
      await existing.end();
      return 'exited';
    }
    const supported = await this.isVrSupported();
    if (!supported) return 'unsupported';
    try {
      const session = await navigator.xr.requestSession('immersive-vr', {
        optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'],
      });
      await this.renderer.xr.setSession(session);
      return 'entered';
    } catch {
      return 'error';
    }
  }

  private setupLighting() {
    this.hemiLight = new THREE.HemisphereLight('#fff8e7', '#594b3a', 1.0);
    this.hemiLight.position.set(0, 20, 0);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#fff2dd', 2.2);
    this.keyLight.position.set(5.5, 11.5, 6.5);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 30;
    const d = 10.5;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.025;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight('#93c5fd', 0.85);
    this.rimLight.position.set(-7, 7, -8);
    this.scene.add(this.rimLight);

    const fill = new THREE.DirectionalLight('#e2e8f0', 0.42);
    fill.position.set(-4, 4.5, 8);
    this.scene.add(fill);
  }

  private setupWorkbenchMat() {
    this.matTex = createESDMatTexture(this.maxAniso, '#cbd2d9');
    this.matMeshMat = new THREE.MeshStandardMaterial({
      map: this.matTex,
      roughness: 0.86,
      metalness: 0.02,
    });
    const matGeo = new THREE.BoxGeometry(14.5, 0.08, 11.2);
    const matMesh = new THREE.Mesh(matGeo, this.matMeshMat);
    matMesh.position.set(0.65, 0.04, 0);
    matMesh.receiveShadow = true;
    this.scene.add(matMesh);

    this.matLipMat = new THREE.MeshStandardMaterial({
      color: '#cbd2d9',
      roughness: 0.85,
      metalness: 0.02,
    });
    const topLip = new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.16, 0.24), this.matLipMat);
    topLip.position.set(0.65, 0.08, -5.48);
    topLip.receiveShadow = true;
    this.scene.add(topLip);

    // Raised silicone compartment walls along upper edge of the mat (as in reference photo)
    const trayBackWall = new THREE.Mesh(new THREE.BoxGeometry(14.2, 0.18, 0.14), this.matLipMat);
    trayBackWall.position.set(0.65, 0.11, -3.52);
    const trayMidWall = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.16, 0.12), this.matLipMat);
    trayMidWall.position.set(-0.25, 0.1, -4.45);
    this.scene.add(trayBackWall, trayMidWall);
    [-5.8, -3.2, -0.7, 1.8, 4.9].forEach((dx) => {
      const div = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 1.95), this.matLipMat);
      div.position.set(dx, 0.1, -4.5);
      this.scene.add(div);
    });

    // Tools placed directly on the silicone work mat & side edge (matching reference photo)
    const polishedSteel = new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      metalness: 0.94,
      roughness: 0.18,
    });
    const goldBand = new THREE.MeshStandardMaterial({
      color: '#eab308',
      metalness: 0.88,
      roughness: 0.24,
    });
    const placeDeskTweezers = (px: number, pz: number, rotY: number, withGoldCap = false) => {
      const tg = new THREE.Group();
      tg.position.set(px, 0.1, pz);
      tg.rotation.y = rotY;
      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.035, 1.75), polishedSteel);
      legL.position.x = -0.045;
      legL.rotation.y = -0.045;
      const legR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.035, 1.75), polishedSteel);
      legR.position.x = 0.045;
      legR.rotation.y = 0.045;
      tg.add(legL, legR);
      if (withGoldCap) {
        const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.16, 10), goldBand);
        collar.rotation.x = Math.PI / 2;
        collar.position.z = -0.85;
        tg.add(collar);
      }
      this.scene.add(tg);
    };

    // Left-of-board tweezers & curved scribe on mat
    placeDeskTweezers(-4.45, 0.25, 0.62, false);
    placeDeskTweezers(-3.55, 0.85, 0.56, true);
    // Right-of-board tweezers & ESD tweezers on mat
    placeDeskTweezers(2.35, 1.55, -0.52, false);
    placeDeskTweezers(3.35, 2.25, -0.58, false);

    // Mini precision tools resting inside upper-right compartment slot
    const cubbyDriver = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 1.45, 10), polishedSteel);
    cubbyDriver.rotation.z = Math.PI / 2;
    cubbyDriver.rotation.y = 0.15;
    cubbyDriver.position.set(3.45, 0.14, -4.05);
    const cubbyTip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.085, 0.42, 10),
      new THREE.MeshStandardMaterial({ color: '#10b981', roughness: 0.45 }),
    );
    cubbyTip.rotation.z = Math.PI / 2;
    cubbyTip.rotation.y = 0.15;
    cubbyTip.position.set(2.75, 0.14, -4.16);
    this.scene.add(cubbyDriver, cubbyTip);

    // Handheld digital multimeter + coiled red/black probe cables beside right corner of mat (as in photo)
    const hhMeter = new THREE.Group();
    hhMeter.position.set(8.65, 0.0, 2.85);
    hhMeter.rotation.y = -0.36;
    const hhHolster = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 0.36, 2.45),
      new THREE.MeshStandardMaterial({ color: '#1e242c', roughness: 0.62 }),
    );
    hhHolster.position.y = 0.18;
    hhHolster.castShadow = true;
    const hhFace = new THREE.Mesh(
      new THREE.BoxGeometry(1.22, 0.06, 2.2),
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.45 }),
    );
    hhFace.position.y = 0.37;
    const hhLcd = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.56),
      new THREE.MeshBasicMaterial({ color: '#0f2922' }),
    );
    hhLcd.rotation.x = -Math.PI / 2;
    hhLcd.position.set(0, 0.41, -0.65);
    const hhDial = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.4, 0.12, 18),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.4 }),
    );
    hhDial.position.set(0, 0.42, 0.12);
    const hhRedJack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.08, 10),
      new THREE.MeshStandardMaterial({ color: '#ef4444' }),
    );
    hhRedJack.position.set(-0.34, 0.41, 0.85);
    const hhBlkJack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.08, 10),
      new THREE.MeshStandardMaterial({ color: '#111827' }),
    );
    hhBlkJack.position.set(0.04, 0.41, 0.85);
    const leadCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.34, 0.42, 0.92),
      new THREE.Vector3(-0.5, 0.15, 1.55),
      new THREE.Vector3(0.45, 0.1, 1.85),
      new THREE.Vector3(0.95, 0.12, 1.1),
    ]);
    const redLead = new THREE.Mesh(
      new THREE.TubeGeometry(leadCurve, 18, 0.032, 8, false),
      new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.45 }),
    );
    hhMeter.add(hhHolster, hhFace, hhLcd, hhDial, hhRedJack, hhBlkJack, redLead);
    this.scene.add(hhMeter);

    // Table Mat Front-Left Corner Tactile "Click to make random problem" 3D Button
    const randCanvas = document.createElement('canvas');
    randCanvas.width = 512;
    randCanvas.height = 200;
    const rCtx = randCanvas.getContext('2d')!;
    rCtx.fillStyle = '#0f172a';
    rCtx.fillRect(0, 0, 512, 200);
    rCtx.strokeStyle = '#f59e0b';
    rCtx.lineWidth = 10;
    rCtx.strokeRect(8, 8, 496, 184);

    // Icon badge on left side of button
    rCtx.fillStyle = '#f59e0b';
    rCtx.beginPath();
    rCtx.arc(78, 100, 50, 0, Math.PI * 2);
    rCtx.fill();
    rCtx.fillStyle = '#0f172a';
    rCtx.beginPath();
    rCtx.moveTo(86, 62);
    rCtx.lineTo(54, 106);
    rCtx.lineTo(78, 106);
    rCtx.lineTo(68, 140);
    rCtx.lineTo(104, 94);
    rCtx.lineTo(80, 94);
    rCtx.closePath();
    rCtx.fill();

    // Crisp icon text: "Click to make random problem"
    rCtx.fillStyle = '#fef3c7';
    rCtx.font = 'bold 34px "Plus Jakarta Sans", sans-serif';
    rCtx.textAlign = 'left';
    rCtx.textBaseline = 'middle';
    rCtx.fillText('CLICK TO MAKE', 148, 74);
    rCtx.fillStyle = '#fbbf24';
    rCtx.font = 'bold 32px "Plus Jakarta Sans", sans-serif';
    rCtx.fillText('RANDOM PROBLEM', 148, 126);

    this.randomBtnTex = new THREE.CanvasTexture(randCanvas);
    this.randomBtnTex.colorSpace = THREE.SRGBColorSpace;
    this.randomBtnTex.anisotropy = this.maxAniso;

    const btnBase = new THREE.Mesh(
      new THREE.BoxGeometry(2.75, 0.14, 1.15),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.48, metalness: 0.3 }),
    );
    btnBase.position.set(-4.55, 0.15, 2.45);
    btnBase.castShadow = true;
    btnBase.receiveShadow = true;

    const btnSideMat = new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.4 });
    const btnTopMat = new THREE.MeshStandardMaterial({
      map: this.randomBtnTex,
      roughness: 0.35,
      emissive: '#f59e0b',
      emissiveIntensity: 0.14,
    });
    this.randomBtnCap = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.1, 0.98), [
      btnSideMat,
      btnSideMat,
      btnTopMat,
      btnSideMat,
      btnSideMat,
      btnSideMat,
    ]);
    this.randomBtnCap.position.set(-4.55, 0.25, 2.45);

    this.randomBtnHitbox = new THREE.Mesh(
      new THREE.BoxGeometry(2.9, 0.65, 1.3),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    this.randomBtnHitbox.position.set(-4.55, 0.3, 2.45);
    this.randomBtnHitbox.userData = {
      kind: 'random_problem_btn',
      id: 'random_problem_btn',
      label: 'Click to make random problem',
    };
    this.scene.add(btnBase, this.randomBtnCap, this.randomBtnHitbox);

    // Brushed stainless steel magnetic parts tray
    const trayGroup = new THREE.Group();
    trayGroup.position.set(TRAY_POS.x, 0.08, TRAY_POS.z);
    const steelMat = new THREE.MeshStandardMaterial({
      color: '#b8c1cc',
      roughness: 0.24,
      metalness: 0.92,
    });
    const trayBase = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.08, 3.6), steelMat);
    trayBase.position.y = 0.04;
    trayBase.receiveShadow = true;
    trayBase.castShadow = true;
    trayGroup.add(trayBase);

    const wallH = 0.22;
    const wallT = 0.12;
    const wN = new THREE.Mesh(new THREE.BoxGeometry(3.8, wallH, wallT), steelMat);
    wN.position.set(0, wallH / 2, -1.74);
    const wS = wN.clone();
    wS.position.z = 1.74;
    const wE = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, 3.6), steelMat);
    wE.position.set(1.84, wallH / 2, 0);
    const wW = wE.clone();
    wW.position.x = -1.84;
    trayGroup.add(wN, wS, wE, wW);

    const screwGeo = new THREE.CylinderGeometry(0.06, 0.04, 0.12, 8);
    const screwMat = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      metalness: 0.95,
      roughness: 0.22,
    });
    const screwMesh = new THREE.InstancedMesh(screwGeo, screwMat, 8);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 8; i++) {
      dummy.position.set(
        -1.2 + (i % 4) * 0.24 + (Math.random() - 0.5) * 0.05,
        0.11,
        1.15 + Math.floor(i / 4) * 0.26,
      );
      dummy.rotation.set(Math.PI / 2, i * 0.7, 0);
      dummy.updateMatrix();
      screwMesh.setMatrixAt(i, dummy.matrix);
    }
    screwMesh.computeBoundingSphere();
    trayGroup.add(screwMesh);
    this.scene.add(trayGroup);

    // Spare IC & passive foam organizer block
    const foam = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.12, 2.2),
      new THREE.MeshStandardMaterial({ color: '#1b1e23', roughness: 0.95, metalness: 0.0 }),
    );
    foam.position.set(5.35, 0.14, 2.15);
    foam.receiveShadow = true;
    foam.castShadow = true;
    this.scene.add(foam);

    const spareOffsets = [
      [-1.0, -0.5, 0.46, 0.46, '#1e242c'],
      [0.0, -0.5, 0.56, 0.48, '#1e242c'],
      [1.0, -0.5, 0.46, 0.46, '#1e242c'],
      [-1.0, 0.5, 0.34, 0.2, '#b88952'], // cap
      [-0.25, 0.5, 0.34, 0.2, '#111827'], // res
      [0.45, 0.5, 0.38, 0.22, '#334155'], // diode
      [1.15, 0.5, 0.34, 0.2, '#0e7490'], // thermistor
    ] as const;
    spareOffsets.forEach(([sx, sz, sw, sd, col]) => {
      const p = new THREE.Mesh(
        new THREE.BoxGeometry(sw, 0.08, sd),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.42, metalness: 0.2 }),
      );
      p.position.set(5.35 + sx, 0.24, 2.15 + sz);
      p.castShadow = true;
      this.scene.add(p);
    });

    const shadowTex = createContactShadowTexture();
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 5.6),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.62,
      }),
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.set(0, 0.086, 0);
    this.scene.add(contactShadow);
  }

  private createGuideRing(color: string, opacity: number): THREE.Mesh {
    const geo = new THREE.RingGeometry(0.45, 0.56, 36);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      side: THREE.DoubleSide,
      depthTest: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 25;
    return mesh;
  }

  private buildToolRigs() {
    const buildProbe = (handleColor: string) => {
      const g = new THREE.Group();
      const needle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.045, 0.85, 10),
        new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.95, roughness: 0.18 }),
      );
      needle.position.y = 0.425;
      const collar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.095, 0.065, 0.25, 12),
        new THREE.MeshStandardMaterial({ color: '#273241', roughness: 0.55 }),
      );
      collar.position.y = 0.95;
      const handle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.095, 2.1, 14),
        new THREE.MeshStandardMaterial({ color: handleColor, roughness: 0.48, metalness: 0.05 }),
      );
      handle.position.y = 2.1;
      g.add(needle, collar, handle);
      return g;
    };

    this.redProbe = buildProbe('#dc2626');
    this.redProbe.rotation.z = -0.34;
    this.redProbe.rotation.x = 0.18;

    this.blackProbe = buildProbe('#1f2937');
    this.blackProbe.rotation.z = 0.36;
    this.blackProbe.rotation.x = 0.14;
    this.blackProbe.position.set(-0.55, 0, -0.25);

    this.probesGroup.add(this.redProbe, this.blackProbe);
    this.probesGroup.visible = false;
    this.pcbRootGroup.add(this.probesGroup);

    // Hot Air Nozzle
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.19, 1.35, 20),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.92, roughness: 0.24 }),
    );
    barrel.position.y = 1.05;
    barrel.castShadow = true;

    const tip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.16, 0.42, 20),
      new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.9, roughness: 0.32 }),
    );
    tip.position.y = 0.21;

    const heaterCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, 0.18, 16),
      this.hotAirGlowMat,
    );
    heaterCore.position.y = 0.08;

    const grip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.31, 0.26, 1.85, 20),
      new THREE.MeshStandardMaterial({ color: '#1e242b', roughness: 0.85, metalness: 0.05 }),
    );
    grip.position.y = 2.65;

    const tempRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.26, 0.03, 10, 24),
      new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.35, metalness: 0.4 }),
    );
    tempRing.rotation.x = Math.PI / 2;
    tempRing.position.y = 1.72;

    this.hotAirGroup.add(tip, heaterCore, barrel, tempRing, grip);
    this.hotAirGroup.rotation.z = -0.3;
    this.hotAirGroup.rotation.x = 0.18;
    this.hotAirGroup.visible = false;
    this.pcbRootGroup.add(this.hotAirGroup);

    const smokeTex = createContactShadowTexture();
    for (let i = 0; i < 18; i++) {
      const mat = new THREE.SpriteMaterial({
        map: smokeTex,
        color: '#fef3c7',
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      sp.visible = false;
      this.scene.add(sp);
      this.smokeParticles.push({
        sprite: sp,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
      });
    }

    // Precision ESD Tweezers
    const armMat = new THREE.MeshStandardMaterial({
      color: '#d1d5db',
      metalness: 0.94,
      roughness: 0.2,
    });
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.9, 0.11), armMat);
    armL.position.set(-0.14, 0.95, 0);
    armL.rotation.z = 0.08;
    const armR = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.9, 0.11), armMat);
    armR.position.set(0.14, 0.95, 0);
    armR.rotation.z = -0.08;
    this.tweezersGroup.add(armL, armR);
    this.tweezersGroup.rotation.x = 0.35;
    this.tweezersGroup.rotation.z = -0.22;
    this.tweezersGroup.visible = false;
    this.pcbRootGroup.add(this.tweezersGroup);

    // Flux Syringe
    const brushTip = new THREE.Mesh(
      new THREE.ConeGeometry(0.08, 0.35, 12),
      new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.4 }),
    );
    brushTip.rotation.x = Math.PI;
    brushTip.position.y = 0.175;
    const syringe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.11, 1.7, 14),
      new THREE.MeshStandardMaterial({ color: '#fef08a', roughness: 0.35, metalness: 0.1 }),
    );
    syringe.position.y = 1.18;
    this.fluxBrushGroup.add(brushTip, syringe);
    this.fluxBrushGroup.rotation.z = -0.35;
    this.fluxBrushGroup.visible = false;
    this.pcbRootGroup.add(this.fluxBrushGroup);

    // Metal Spudger
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.04, 0.7),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.9, roughness: 0.2 }),
    );
    const spudHandle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.08, 1.8, 12),
      new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.55 }),
    );
    spudHandle.rotation.x = Math.PI / 2;
    spudHandle.position.z = 1.2;
    this.spudgerGroup.add(blade, spudHandle);
    this.spudgerGroup.rotation.x = 0.45;
    this.spudgerGroup.visible = false;
    this.pcbRootGroup.add(this.spudgerGroup);

    // Precision Soldering Iron Rig (blue ergonomic grip, stainless barrel, glowing copper tip + solder feed)
    const ironTip = new THREE.Mesh(
      new THREE.ConeGeometry(0.065, 0.42, 14),
      this.solderingGlowMat,
    );
    ironTip.rotation.x = Math.PI;
    ironTip.position.y = 0.21;
    const ironSleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.065, 1.1, 14),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.94, roughness: 0.2 }),
    );
    ironSleeve.position.y = 0.95;
    const ironCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.11, 0.24, 14),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.55 }),
    );
    ironCollar.position.y = 1.62;
    const ironHandle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.13, 1.85, 16),
      new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.48 }),
    );
    ironHandle.position.y = 2.65;
    const solderWire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 1.35, 8),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.96, roughness: 0.15 }),
    );
    solderWire.position.set(0.28, 0.62, 0.14);
    solderWire.rotation.z = 0.42;
    this.solderingIronGroup.add(ironTip, ironSleeve, ironCollar, ironHandle, solderWire);
    this.solderingIronGroup.rotation.z = -0.38;
    this.solderingIronGroup.rotation.x = 0.2;
    this.solderingIronGroup.visible = false;
    this.pcbRootGroup.add(this.solderingIronGroup);
  }

  public setStoreTheme(theme: StoreTheme) {
    this.storeEnv.applyTheme(theme);
  }

  public showWalkInCustomer(shirtColor: string) {
    this.storeEnv.showWalkInCustomer(shirtColor);
  }

  public dismissWalkInCustomer() {
    this.storeEnv.dismissWalkInCustomer();
  }

  public syncWaitingQueue(
    customers: Array<{ id: string; shirtColor: string; name?: string; seated?: boolean }>,
  ) {
    this.storeEnv.syncWaitingQueue(customers);
  }

  public setDrawerViewOpen(open: boolean) {
    this.storeEnv.setDrawerViewOpen(open);
    this.cameraQueue = [];
    if (open) {
      if (this.microscopeActive || this.microscopeDiving) {
        this.microscopeActive = false;
        this.microscopeDiving = false;
        this.microscopeCooldown = 0.85;
        this.emitMicroscopeState(false, false, 1);
      }
      this.cameraTargetPos = new THREE.Vector3(9.6, 3.2, 15.6);
      this.cameraTargetLook = new THREE.Vector3(9.4, -1.6, 6.2);
    } else {
      this.setCameraPreset('board', false);
    }
  }

  public setLanguage(lang: 'en' | 'bn') {
    this.storeEnv.setLanguage(lang);
  }

  public setMatColor(hex: string) {
    if (!this.matMeshMat) return;
    const oldTex = this.matTex;
    this.matTex = createESDMatTexture(this.maxAniso, hex);
    this.matMeshMat.map = this.matTex;
    this.matMeshMat.needsUpdate = true;
    this.matLipMat?.color.set(hex);
    oldTex?.dispose();
  }

  public setMicroscopeColor(hex: string) {
    this.storeEnv.setMicroscopeColor(hex);
  }

  public setShopName(name: string) {
    this.storeEnv.setShopName(name);
  }

  /**
   * Plays the full customer-to-technician phone handover animation:
   * - 'microscope': customer passes phone -> ghost hand grabs it -> places it under the microscope on the ESD mat.
   * - 'drawer': customer passes phone -> ghost hand grabs it -> camera peeks at right pedestal drawer -> slides open, stores phone, slides shut.
   */
  public playCustomerHandover(mode: 'microscope' | 'drawer', onComplete?: () => void) {
    this.cameraQueue = [];
    if (this.microscopeActive || this.microscopeDiving) {
      this.microscopeActive = false;
      this.microscopeDiving = false;
      this.microscopeCooldown = 0.9;
      this.emitMicroscopeState(false, false, 1);
    }

    if (mode === 'microscope') {
      // Frame the customer passing the phone over the bench to the microscope
      this.cameraTargetPos = new THREE.Vector3(0.4, 9.6, 8.2);
      this.cameraTargetLook = new THREE.Vector3(0.0, 0.7, -1.6);

      this.ghostHand.playSequence(
        [
          {
            x: CUSTOMER_HAND_POS.x + 0.3,
            y: CUSTOMER_HAND_POS.y + 0.6,
            z: CUSTOMER_HAND_POS.z + 1.1,
            pose: 'pinch',
            duration: 0.25,
            opacity: 0.45,
          },
          {
            x: -0.4,
            y: 3.0,
            z: -3.2,
            pose: 'pinch',
            duration: 0.34,
            opacity: 0.5,
          },
          {
            x: 0.15,
            y: 1.75,
            z: -0.75,
            pose: 'pinch',
            duration: 0.28,
            opacity: 0.46,
          },
          {
            x: 0.15,
            y: 1.15,
            z: 0.05,
            pose: 'idle',
            duration: 0.22,
            opacity: 0.25,
          },
        ],
        true,
      );

      this.storeEnv.startHandoverAnimation('microscope', () => {
        this.cameraTargetPos = new THREE.Vector3(0.25, 8.2, 5.8);
        this.cameraTargetLook = new THREE.Vector3(0.2, 0.25, -0.3);
        onComplete?.();
      });
    } else {
      // Smoothly swing camera to show the right-side under-desk table drawer opening & receiving the phone
      this.cameraTargetPos = new THREE.Vector3(10.8, 3.6, 17.8);
      this.cameraTargetLook = new THREE.Vector3(7.4, -1.1, 4.6);

      this.ghostHand.playSequence(
        [
          {
            x: CUSTOMER_HAND_POS.x + 0.3,
            y: CUSTOMER_HAND_POS.y + 0.5,
            z: CUSTOMER_HAND_POS.z + 1.0,
            pose: 'pinch',
            duration: 0.28,
            opacity: 0.45,
          },
          {
            x: 2.8,
            y: 3.1,
            z: -2.4,
            pose: 'pinch',
            duration: 0.38,
            opacity: 0.48,
          },
          {
            x: 7.4,
            y: 2.3,
            z: 2.7,
            pose: 'pinch',
            duration: 0.38,
            opacity: 0.48,
          },
          {
            x: DRAWER_STORAGE_POS.x,
            y: DRAWER_STORAGE_POS.y + 1.4,
            z: DRAWER_STORAGE_POS.z + 0.4,
            pose: 'idle',
            duration: 0.42,
            opacity: 0.32,
          },
        ],
        true,
      );

      this.storeEnv.startHandoverAnimation('drawer', () => {
        // Ease gently back to the workbench view once the drawer shuts
        window.setTimeout(() => {
          this.setCameraPreset('board', false);
        }, 420);
        onComplete?.();
      });
    }
  }

  public stopActiveHeat() {
    if (this.activeHeatCompId) {
      this.activeHeatCompId = null;
      this.activeVrHeatController = null;
      this.isPointerDown = false;
      if (!this.renderer.xr.isPresenting) {
        this.controls.enabled = true;
      }
      this.ghostHand.setContinuousHold(false, 'idle', 0, 0, 0);
      this.callbacks.onHotAirStop();
    }
  }

  public loadTicket(ticket: ActiveTicket, state: SceneSyncState) {
    this.ticket = ticket;
    this.syncState = state;
    this.activeHeatCompId = null;
    this.ghostHand.setContinuousHold(false, 'idle', 0, 0, 0);
    this.shieldAnimT = state.shieldRemoved ? 1 : 0;

    this.clearBoardGroup();

    const board = ticket.board;
    const pcbTextures = createPCBTextures(board, this.maxAniso);
    this.disposableBoardResources.push(
      pcbTextures.map,
      pcbTextures.bumpMap,
      pcbTextures.roughnessMap,
    );

    const shape = new THREE.Shape();
    board.outline.forEach((pt, idx) => {
      if (idx === 0) shape.moveTo(pt.x, -pt.z);
      else shape.lineTo(pt.x, -pt.z);
    });
    shape.closePath();

    const pcbGeo = new THREE.ExtrudeGeometry(shape, {
      depth: PCB_THICKNESS,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 2,
    });
    pcbGeo.rotateX(-Math.PI / 2);

    const pos = pcbGeo.attributes.position;
    const norm = pcbGeo.attributes.normal;
    const uv = pcbGeo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      if (norm.getY(i) > 0.5) {
        uv.setXY(i, (pos.getX(i) + 4.0) / 8.0, 1.0 - (pos.getZ(i) + 5.0) / 10.0);
      }
    }
    uv.needsUpdate = true;

    const topMat = new THREE.MeshStandardMaterial({
      map: pcbTextures.map,
      bumpMap: pcbTextures.bumpMap,
      bumpScale: 0.025,
      roughnessMap: pcbTextures.roughnessMap,
      roughness: 0.85,
      metalness: 0.14,
    });
    const edgeMat = new THREE.MeshStandardMaterial({
      color: board.pcbEdgeColor,
      roughness: 0.55,
      metalness: 0.35,
    });
    const pcbMesh = new THREE.Mesh(pcbGeo, [topMat, edgeMat]);
    pcbMesh.position.y = 0.08;
    pcbMesh.castShadow = true;
    pcbMesh.receiveShadow = true;
    this.boardGroup.add(pcbMesh);
    this.disposableBoardResources.push(pcbGeo, topMat, edgeMat);

    // Classic button phone metallic tactile keypad dome matrix
    if (board.keypadDomes && board.keypadDomes.length > 0) {
      const domeRingMat = new THREE.MeshStandardMaterial({
        color: '#e6b83f',
        metalness: 0.92,
        roughness: 0.25,
      });
      const domeCapMat = new THREE.MeshStandardMaterial({
        color: '#e2e8f0',
        metalness: 0.95,
        roughness: 0.18,
      });
      board.keypadDomes.forEach((d) => {
        const ring = new THREE.Mesh(new THREE.CylinderGeometry(d.r * 1.18, d.r * 1.18, 0.03, 18), domeRingMat);
        ring.position.set(d.x, PCB_TOP_Y + 0.04, d.z);
        const cap = new THREE.Mesh(
          new THREE.SphereGeometry(d.r * 0.78, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
          domeCapMat,
        );
        cap.position.set(d.x, PCB_TOP_Y + 0.05, d.z);
        cap.scale.y = 0.45;
        this.boardGroup.add(ring, cap);
      });
      this.disposableBoardResources.push(domeRingMat, domeCapMat);
    }

    // Classic button phone speaker spring pads
    if (board.speakerPads) {
      const spGold = new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.95, roughness: 0.2 });
      [-0.22, 0.22].forEach((ox) => {
        const pad = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.22), spGold);
        pad.position.set(board.speakerPads!.x + ox, PCB_TOP_Y + 0.06, board.speakerPads!.z);
        this.boardGroup.add(pad);
      });
      this.disposableBoardResources.push(spGold);
    }

    // Main SoC / CPU package
    const socTex = createICTopTexture(
      board.socChip.label,
      board.category === 'button_phone' ? 'BASEBAND CPU' : 'APPLICATION SOC',
      false,
      this.maxAniso,
    );
    const socGeo = new THREE.BoxGeometry(board.socChip.w, 0.24, board.socChip.d);
    const socSideMat = new THREE.MeshStandardMaterial({ color: '#1b2028', roughness: 0.55, metalness: 0.18 });
    const socTopMat = new THREE.MeshStandardMaterial({ map: socTex, roughness: 0.38, metalness: 0.22 });
    const socMesh = new THREE.Mesh(socGeo, [socSideMat, socSideMat, socTopMat, socSideMat, socSideMat, socSideMat]);
    socMesh.position.set(board.socChip.x, PCB_TOP_Y + 0.15, board.socChip.z);
    socMesh.castShadow = true;
    socMesh.receiveShadow = true;
    this.boardGroup.add(socMesh);
    this.disposableBoardResources.push(socTex, socGeo, socSideMat, socTopMat);

    // FPC Connectors
    const fpcPlasticMat = new THREE.MeshStandardMaterial({ color: '#1e2229', roughness: 0.65 });
    const goldMat = new THREE.MeshStandardMaterial({ color: '#e6b83f', metalness: 0.94, roughness: 0.22 });
    this.disposableBoardResources.push(fpcPlasticMat, goldMat);

    board.fpcConnectors.forEach((fpc) => {
      const base = new THREE.Mesh(new THREE.BoxGeometry(fpc.w, 0.14, fpc.d), fpcPlasticMat);
      base.position.set(fpc.x, PCB_TOP_Y + 0.1, fpc.z);
      base.castShadow = true;
      const contacts = new THREE.Mesh(
        new THREE.BoxGeometry(fpc.w * 0.68, 0.04, fpc.d * 0.8),
        goldMat,
      );
      contacts.position.set(fpc.x, PCB_TOP_Y + 0.16, fpc.z);
      this.boardGroup.add(base, contacts);
    });

    // Battery connector
    const bc = board.batteryConn;
    const bcBase = new THREE.Mesh(new THREE.BoxGeometry(bc.w, 0.16, bc.d), fpcPlasticMat);
    bcBase.position.set(bc.x, PCB_TOP_Y + 0.11, bc.z);
    bcBase.castShadow = true;
    const bcGold = new THREE.Mesh(new THREE.BoxGeometry(bc.w * 0.72, 0.05, bc.d * 0.5), goldMat);
    bcGold.position.set(bc.x, PCB_TOP_Y + 0.18, bc.z);
    this.boardGroup.add(bcBase, bcGold);

    const bcHit = new THREE.Mesh(
      new THREE.BoxGeometry(bc.w + 0.35, 0.45, bc.d + 0.35),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    bcHit.position.set(bc.x, PCB_TOP_Y + 0.2, bc.z);
    bcHit.userData = { kind: 'battery', id: 'battery_conn', label: 'Battery Connector (DC Power)' };
    this.batteryHitbox = bcHit;
    this.boardGroup.add(bcHit);

    this.buildAlligatorClip(bc.x, bc.z);

    // Charging port housing
    const usb = board.usbPort;
    const usbMat = new THREE.MeshStandardMaterial({ color: '#9ca3af', metalness: 0.9, roughness: 0.28 });
    const usbMesh = new THREE.Mesh(new THREE.BoxGeometry(usb.w, 0.28, usb.d), usbMat);
    usbMesh.position.set(usb.x, PCB_TOP_Y + 0.16, usb.z);
    usbMesh.castShadow = true;
    this.boardGroup.add(usbMesh);
    this.disposableBoardResources.push(usbMat);

    // Inductors
    const ferriteMat = new THREE.MeshStandardMaterial({ color: '#3b4049', roughness: 0.68, metalness: 0.28 });
    this.disposableBoardResources.push(ferriteMat);
    board.inductors.forEach((ind) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(ind.w, ind.h, ind.d), ferriteMat);
      mesh.position.set(ind.x, PCB_TOP_Y + ind.h / 2 + 0.03, ind.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.boardGroup.add(mesh);
    });

    this.buildInstancedSMDs(board);

    // All interactive replaceable ICs + Resistors + Capacitors + Diodes + Thermistors
    board.components.forEach((comp) => this.buildComponentVisual(comp, state.components[comp.id]));

    // Test points
    board.testPoints.forEach((tp) => this.buildTestPointVisual(tp));

    // Removable EMI shield
    this.buildEMIShield(board);

    // Full phone teardown housing + extra connectivity chips (Wi-Fi/BT, NFC, UWB)
    this.phoneAssembly.rebuildForBoard(board, PCB_TOP_Y);

    this.setCameraPreset('board', true);
    this.updateVisualsFromState();
  }

  private buildAlligatorClip(bx: number, bz: number) {
    this.alligatorGroup.clear();
    const redJaw = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.12, 0.42),
      new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.45 }),
    );
    redJaw.position.set(bx - 0.18, PCB_TOP_Y + 0.28, bz + 0.12);
    const blackJaw = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.12, 0.42),
      new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.55 }),
    );
    blackJaw.position.set(bx + 0.18, PCB_TOP_Y + 0.28, bz + 0.12);

    const curveR = new THREE.CatmullRomCurve3([
      new THREE.Vector3(bx - 0.18, PCB_TOP_Y + 0.34, bz + 0.28),
      new THREE.Vector3(bx - 1.2, 0.9, bz - 1.2),
      new THREE.Vector3(-5.2 / PCB_SCALE, 2.8 / PCB_SCALE, -5.6 / PCB_SCALE),
    ]);
    const wireR = new THREE.Mesh(
      new THREE.TubeGeometry(curveR, 20, 0.04 / PCB_SCALE, 8, false),
      new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.5 }),
    );

    const curveB = new THREE.CatmullRomCurve3([
      new THREE.Vector3(bx + 0.18, PCB_TOP_Y + 0.34, bz + 0.28),
      new THREE.Vector3(bx - 0.6, 0.9, bz - 1.1),
      new THREE.Vector3(-4.6 / PCB_SCALE, 2.8 / PCB_SCALE, -5.6 / PCB_SCALE),
    ]);
    const wireB = new THREE.Mesh(
      new THREE.TubeGeometry(curveB, 20, 0.04 / PCB_SCALE, 8, false),
      new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.55 }),
    );
    this.alligatorGroup.add(redJaw, blackJaw, wireR, wireB);
  }

  private buildInstancedSMDs(board: ActiveTicket['board']) {
    const capPositions: Array<[number, number, boolean]> = [];
    const checkClear = (x: number, z: number) => {
      if (
        Math.abs(x - board.socChip.x) < board.socChip.w * 0.65 &&
        Math.abs(z - board.socChip.z) < board.socChip.d * 0.65
      )
        return false;
      for (const c of board.components) {
        if (Math.abs(x - c.x) < c.w * 0.72 + 0.18 && Math.abs(z - c.z) < c.d * 0.72 + 0.18)
          return false;
      }
      for (const t of board.testPoints) {
        if (Math.hypot(x - t.x, z - t.z) < 0.42) return false;
      }
      if (board.keypadDomes) {
        for (const k of board.keypadDomes) {
          if (Math.hypot(x - k.x, z - k.z) < k.r * 1.9) return false;
        }
      }
      for (const f of board.fpcConnectors) {
        if (Math.abs(x - f.x) < f.w * 0.75 + 0.15 && Math.abs(z - f.z) < f.d * 0.75 + 0.15)
          return false;
      }
      for (const ind of board.inductors) {
        if (Math.abs(x - ind.x) < ind.w * 0.75 + 0.12 && Math.abs(z - ind.z) < ind.d * 0.75 + 0.12)
          return false;
      }
      return true;
    };

    board.components.forEach((comp, idx) => {
      if (isPassiveType(comp.type)) return;
      [
        [comp.w * 0.68, -0.2],
        [comp.w * 0.68, 0.2],
        [-comp.w * 0.68, -0.18],
        [-comp.w * 0.68, 0.18],
        [0.0, comp.d * 0.68],
      ].forEach(([ox, oz], dIdx) => {
        const px = comp.x + ox;
        const pz = comp.z + oz;
        if (checkClear(px, pz) && Math.abs(px) < 2.8 && Math.abs(pz) < 3.9) {
          capPositions.push([px, pz, (idx + dIdx) % 3 !== 0]);
        }
      });
    });

    if (capPositions.length === 0) return;
    const smdGeo = new THREE.BoxGeometry(0.15, 0.085, 0.095);
    const smdMat = new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.25 });
    const inst = new THREE.InstancedMesh(smdGeo, smdMat, capPositions.length);
    const dummy = new THREE.Object3D();

    capPositions.forEach(([x, z, isCap], i) => {
      dummy.position.set(x, PCB_TOP_Y + 0.072, z);
      dummy.rotation.set(0, i % 2 === 0 ? 0 : Math.PI / 2, 0);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
      _color.set(isCap ? '#b08955' : '#262b33');
      inst.setColorAt(i, _color);
    });
    inst.computeBoundingSphere();
    this.boardGroup.add(inst);
    this.disposableBoardResources.push(smdGeo, smdMat);
  }

  private createComponentTopMap(spec: ComponentSpec, burnt: boolean, label: string): THREE.CanvasTexture {
    if (isPassiveType(spec.type)) {
      const code =
        spec.type === 'SMD_RES'
          ? '103'
          : spec.type === 'SMD_DIODE'
            ? 'SS14'
            : spec.type === 'THERMISTOR'
              ? 'NTC'
              : 'MLCC';
      return createPassiveTopTexture(spec.type, code, burnt, this.maxAniso);
    }
    return createICTopTexture(label, spec.pinCountLabel, burnt, this.maxAniso);
  }

  private buildComponentVisual(spec: ComponentSpec, rt?: ComponentRuntimeState) {
    const group = new THREE.Group();
    group.position.set(spec.x, PCB_TOP_Y + 0.03, spec.z);

    const passive = isPassiveType(spec.type);
    const padTex = createBGAPadTexture(passive ? 2 : 6, passive ? 1 : 6, this.maxAniso);
    const padGeo = new THREE.PlaneGeometry(spec.w * 0.96, spec.d * 0.96);
    padGeo.rotateX(-Math.PI / 2);
    const padMat = new THREE.MeshStandardMaterial({
      map: padTex,
      roughness: 0.25,
      metalness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const padMesh = new THREE.Mesh(padGeo, padMat);
    padMesh.position.y = 0.015;
    group.add(padMesh);

    const fluxGeo = new THREE.CircleGeometry(Math.max(spec.w, spec.d) * 0.68, 24);
    fluxGeo.rotateX(-Math.PI / 2);
    const fluxMat = new THREE.MeshPhysicalMaterial({
      color: '#d97706',
      roughness: 0.08,
      metalness: 0.05,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    const fluxMesh = new THREE.Mesh(fluxGeo, fluxMat);
    fluxMesh.position.y = 0.025;
    fluxMesh.visible = false;
    group.add(fluxMesh);

    const heatRingGeo = new THREE.RingGeometry(
      Math.max(spec.w, spec.d) * 0.62,
      Math.max(spec.w, spec.d) * 0.78,
      32,
    );
    heatRingGeo.rotateX(-Math.PI / 2);
    const heatRingMat = new THREE.MeshBasicMaterial({
      color: '#f97316',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const heatRing = new THREE.Mesh(heatRingGeo, heatRingMat);
    heatRing.position.y = 0.04;
    group.add(heatRing);

    const burnt = Boolean(passive && rt?.isFaultyInstalled);
    const topTex = this.createComponentTopMap(spec, burnt, spec.label);

    const sideColor =
      spec.type === 'SMD_CAP'
        ? burnt
          ? '#4b2a19'
          : '#c2935b'
        : spec.type === 'THERMISTOR'
          ? burnt
            ? '#3b2e1a'
            : '#0f5c6e'
          : '#1c2128';

    const chipSideMat = new THREE.MeshStandardMaterial({
      color: sideColor,
      roughness: 0.48,
      metalness: 0.22,
    });
    const chipTopMat = new THREE.MeshStandardMaterial({
      map: topTex,
      roughness: 0.36,
      metalness: 0.2,
    });

    const chipGeo = new THREE.BoxGeometry(spec.w, spec.h, spec.d);
    const chipMesh = new THREE.Mesh(chipGeo, [
      chipSideMat,
      chipSideMat,
      chipTopMat,
      chipSideMat,
      chipSideMat,
      chipSideMat,
    ]);
    chipMesh.position.y = spec.h / 2 + 0.025;
    chipMesh.castShadow = true;
    chipMesh.receiveShadow = true;

    if (passive) {
      const capEndMat = new THREE.MeshStandardMaterial({
        color: spec.type === 'THERMISTOR' ? '#e6b83f' : '#d1d5db',
        metalness: 0.94,
        roughness: 0.22,
      });
      const endL = new THREE.Mesh(
        new THREE.BoxGeometry(spec.w * 0.19, spec.h * 1.03, spec.d * 1.04),
        capEndMat,
      );
      endL.position.x = -spec.w * 0.42;
      const endR = endL.clone();
      endR.position.x = spec.w * 0.42;
      chipMesh.add(endL, endR);
      this.disposableBoardResources.push(capEndMat);
    }

    group.add(chipMesh);

    const thermalSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.thermalTexture,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    thermalSprite.scale.set(spec.w * 2.6, spec.d * 2.6, 1);
    thermalSprite.position.set(0, 0.32, 0);
    thermalSprite.renderOrder = 30;
    group.add(thermalSprite);

    const hitGeo = new THREE.BoxGeometry(spec.w + 0.38, 0.45, spec.d + 0.38);
    const hitbox = new THREE.Mesh(hitGeo, new THREE.MeshBasicMaterial({ visible: false }));
    hitbox.position.y = 0.2;
    hitbox.userData = {
      kind: 'component',
      id: spec.id,
      label: `${spec.name} (${spec.label})`,
    };
    group.add(hitbox);

    this.boardGroup.add(group);
    this.componentVisuals.set(spec.id, {
      spec,
      group,
      chipMesh,
      chipTopMat,
      chipSideMat,
      padMesh,
      fluxMesh,
      heatRing,
      thermalSprite,
      hitbox,
      targetYOffset: 0,
      currentYOffset: 0,
      wasBurnt: burnt,
      lastLabel: spec.label,
    });

    this.disposableBoardResources.push(
      padTex,
      padGeo,
      padMat,
      fluxGeo,
      fluxMat,
      heatRingGeo,
      heatRingMat,
      topTex,
      chipGeo,
      chipSideMat,
      chipTopMat,
      hitGeo,
    );
  }

  private buildTestPointVisual(tp: TestPointSpec) {
    const padGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.04, 20);
    const padMat = new THREE.MeshStandardMaterial({
      color: '#facc15',
      metalness: 0.96,
      roughness: 0.18,
    });
    const pad = new THREE.Mesh(padGeo, padMat);
    pad.position.set(tp.x, PCB_TOP_Y + 0.04, tp.z);

    const ringGeo = new THREE.RingGeometry(0.19, 0.25, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#fde047',
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(tp.x, PCB_TOP_Y + 0.06, tp.z);

    const hitGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.35, 16);
    const hitbox = new THREE.Mesh(hitGeo, new THREE.MeshBasicMaterial({ visible: false }));
    hitbox.position.set(tp.x, PCB_TOP_Y + 0.18, tp.z);
    hitbox.userData = {
      kind: 'testpoint',
      id: tp.id,
      label: `${tp.label} · ${tp.railName}`,
    };

    this.boardGroup.add(pad, ring, hitbox);
    this.testPointVisuals.set(tp.id, { spec: tp, ring, pad, hitbox });
    this.disposableBoardResources.push(padGeo, padMat, ringGeo, ringMat, hitGeo);
  }

  private buildEMIShield(board: ActiveTicket['board']) {
    const s = board.shield;
    const shieldGroup = new THREE.Group();
    shieldGroup.position.set(s.x, PCB_TOP_Y + 0.03, s.z);

    const shieldTex = createShieldTexture(s.label, this.maxAniso);
    const metalMat = new THREE.MeshStandardMaterial({
      color: '#b5bec8',
      metalness: 0.9,
      roughness: 0.28,
    });
    const topMat = new THREE.MeshStandardMaterial({
      map: shieldTex,
      metalness: 0.85,
      roughness: 0.3,
    });

    const boxGeo = new THREE.BoxGeometry(s.w, s.h, s.d);
    const canMesh = new THREE.Mesh(boxGeo, [
      metalMat,
      metalMat,
      topMat,
      metalMat,
      metalMat,
      metalMat,
    ]);
    canMesh.position.y = s.h / 2;
    canMesh.castShadow = true;
    canMesh.receiveShadow = true;
    shieldGroup.add(canMesh);

    const hitGeo = new THREE.BoxGeometry(s.w + 0.1, s.h + 0.2, s.d + 0.1);
    const hitbox = new THREE.Mesh(hitGeo, new THREE.MeshBasicMaterial({ visible: false }));
    hitbox.position.y = s.h / 2;
    hitbox.userData = { kind: 'shield', id: s.id, label: `EMI Shield (${s.label})` };
    shieldGroup.add(hitbox);

    this.shieldGroup = shieldGroup;
    this.shieldHitbox = hitbox;
    this.boardGroup.add(shieldGroup);
    this.disposableBoardResources.push(shieldTex, metalMat, topMat, boxGeo, hitGeo);
  }

  private clearBoardGroup() {
    while (this.boardGroup.children.length > 0) {
      this.boardGroup.remove(this.boardGroup.children[0]);
    }
    this.disposableBoardResources.forEach((r) => {
      try {
        r.dispose();
      } catch {
        // ignore
      }
    });
    this.disposableBoardResources = [];
    this.componentVisuals.clear();
    this.testPointVisuals.clear();
    this.shieldGroup = null;
    this.shieldHitbox = null;
    this.batteryHitbox = null;
  }

  public playToolGrabAnimation(tool: ToolId) {
    this.lastTool = tool;
    // Physically undock the hot air wand or soldering iron from its left bench station while active
    this.storeEnv.setHotAirWandDocked(tool !== 'hot_air');
    this.storeEnv.setSolderingIronDocked(tool !== 'soldering_iron');

    if (tool === 'inspect') {
      return;
    }

    const poseMap: Record<Exclude<ToolId, 'inspect'>, 'hold_nozzle' | 'probe' | 'dab' | 'pry' | 'pinch'> = {
      hot_air: 'hold_nozzle',
      soldering_iron: 'probe',
      multimeter: 'probe',
      flux: 'dab',
      spudger: 'pry',
      tweezers: 'pinch',
      dc_power: 'pinch',
    };
    const pose = poseMap[tool];
    const dock = TOOL_DOCK_POSITIONS[tool];
    const readyX = tool === 'tweezers' ? 2.6 : -2.2;
    const readyZ = tool === 'dc_power' ? -1.4 : 1.1;

    this.ghostHand.playSequence(
      [
        { x: dock.x + 0.6, y: dock.y + 2.2, z: dock.z + 1.2, pose: 'idle', duration: 0.22, opacity: 0.34 },
        { x: dock.x + 0.25, y: dock.y + 0.35, z: dock.z + 0.4, pose, duration: 0.26, opacity: 0.46 },
        { x: dock.x * 0.45, y: 3.1, z: dock.z * 0.4 + 0.9, pose, duration: 0.28, opacity: 0.42 },
        { x: readyX, y: 2.35, z: readyZ, pose, duration: 0.34, opacity: 0.28 },
      ],
      true,
    );
  }

  public sync(state: SceneSyncState) {
    const toolChanged = state.tool !== this.lastTool;
    this.syncState = state;
    if (toolChanged) {
      this.lastTool = state.tool;
      this.playToolGrabAnimation(state.tool);
    }
    if (state.tool !== 'hot_air' && this.activeHeatCompId) {
      this.stopActiveHeat();
    }
    if (state.tool !== 'soldering_iron' && this.activeSolderCompId) {
      this.stopActiveSolder();
    }
    if (!this.renderer.xr.isPresenting) {
      this.controls.enabled = !this.activeHeatCompId && !this.activeSolderCompId;
    }
    this.storeEnv.updateLiveMonitors({
      hotAirTemp: state.hotAirTemp,
      hotAirFlow: state.hotAirFlow,
      isHeating: Boolean(state.isHeating || this.activeHeatCompId),
      dcPowerOn: state.dcPowerOn,
      dcVoltage: 4.0,
      dcCurrent: state.dcCurrent ?? 0,
      meterText: state.meterText ?? '---',
      meterMode: state.meterMode ?? 'DIODE',
      meterStatus: state.meterStatus ?? 'ready',
    });
    this.updateVisualsFromState();
  }

  public setUpperLightOn(on: boolean) {
    this.storeEnv.setUpperLightOn(on);
  }

  public setShopOpen(open: boolean) {
    this.storeEnv.setShopOpen(open);
  }

  public setAssemblyState(
    visible: boolean,
    removedLayers: Record<AssemblyLayerId, boolean>,
    focusExploded = false,
  ) {
    this.phoneAssembly.setState(visible, removedLayers);
    if (visible && focusExploded) {
      this.cameraQueue = [];
      if (this.microscopeActive || this.microscopeDiving) {
        this.microscopeActive = false;
        this.microscopeDiving = false;
        this.microscopeCooldown = 0.85;
        this.emitMicroscopeState(false, false, 1);
      }
      this.cameraTargetPos = new THREE.Vector3(0.3, 13.8, 11.4);
      this.cameraTargetLook = new THREE.Vector3(0.0, 1.0, -0.15);
    }
  }

  public setGraphicsQuality(quality: GraphicsQuality) {
    if (this.isSoftwareGl) return;
    const dpr = quality === 'high' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
    this.renderer.setPixelRatio(dpr);
    this.renderer.shadowMap.enabled = quality === 'high';
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
  }

  private emitMicroscopeState(active: boolean, diving: boolean, mag: number) {
    if (
      active === this.lastReportedScopeActive &&
      diving === this.lastReportedScopeDiving &&
      mag === this.lastReportedMag
    ) {
      return;
    }
    this.lastReportedScopeActive = active;
    this.lastReportedScopeDiving = diving;
    this.lastReportedMag = mag;
    this.callbacks.onMicroscopeChange?.({ active, diving, magnification: mag });
  }

  private computeMagnification(): number {
    const dist = this.camera.position.distanceTo(this.controls.target);
    return Math.round(
      THREE.MathUtils.clamp(THREE.MathUtils.mapLinear(dist, 1.8, 7.2, 50, 10), 10, 50),
    );
  }

  /**
   * Smoothly focuses closely over the target PCB point (>40x magnification)
   * without any dive/pulse zoom effect.
   */
  public enterMicroscopeView(boardX = 0.0, boardZ = 0.0) {
    if (this.renderer.xr.isPresenting) return;
    const wx = boardX * PCB_SCALE;
    const wz = boardZ * PCB_SCALE;
    const wy = PCB_TOP_Y * PCB_SCALE + 0.04;

    this.cameraQueue = [];
    this.microscopeDiving = false;
    this.microscopeCooldown = 0;
    this.cameraTargetPos = new THREE.Vector3(wx + 0.16, 2.55, wz + 0.85);
    this.cameraTargetLook = new THREE.Vector3(wx, wy, wz);
  }

  public exitMicroscopeView() {
    this.cameraQueue = [];
    this.microscopeActive = false;
    this.microscopeDiving = false;
    this.microscopeCooldown = 0;
    this.emitMicroscopeState(false, false, 10);
    this.setCameraPreset('board', false);
  }

  public focusBoardPoint(x: number, z: number) {
    this.enterMicroscopeView(x, z);
  }

  private clearPowerFlow() {
    while (this.powerFlowGroup.children.length > 0) {
      this.powerFlowGroup.remove(this.powerFlowGroup.children[0]);
    }
    this.powerFlowResources.forEach((r) => {
      try {
        r.dispose();
      } catch {
        // ignore
      }
    });
    this.powerFlowResources = [];
    this.powerFlowCurves = [];
    this.powerFlowPulses = [];
    this.powerFlowRings = [];
    this.powerFlowLabels = [];
    this.powerFlowKey = '';
  }

  private createRailTagSprite(title: string, subtitle: string, accent: string): THREE.Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = 384;
    canvas.height = 112;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = 'rgba(10, 15, 24, 0.92)';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(6, 6, 372, 100, 16);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = accent;
    ctx.font = 'bold 28px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 192, 40);

    ctx.fillStyle = '#f1f5f9';
    ctx.font = 'bold 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(subtitle, 192, 78);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(2.35, 0.68, 1);
    sprite.renderOrder = 50;
    this.powerFlowResources.push(tex, mat);
    return sprite;
  }

  public setPowerFlowState(
    enabled: boolean,
    stages: PowerFlowStage[],
    activeIndex: number,
    faultIndex: number | null = null,
  ) {
    this.powerFlowEnabled = enabled;
    this.powerFlowActiveIndex = activeIndex;
    this.powerFlowFaultIndex = faultIndex;
    this.powerFlowGroup.visible = enabled && stages.length > 0;
    if (!enabled || stages.length === 0) return;

    const key =
      stages.map((s) => `${s.id}:${s.x.toFixed(1)},${s.z.toFixed(1)}`).join('|') +
      `|f:${faultIndex ?? 'none'}`;
    if (key !== this.powerFlowKey) {
      this.clearPowerFlow();
      this.powerFlowKey = key;
      this.powerFlowGroup.visible = true;

      const traceY = PCB_TOP_Y + 0.14;

      // Glowing SMD pads, vertical probe rings & floating schematic rail callout labels
      stages.forEach((s, idx) => {
        const isFaulted = faultIndex === idx;
        const col = isFaulted ? '#ef4444' : s.color;

        const padGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.06, 18);
        const padMat = new THREE.MeshBasicMaterial({ color: col });
        const pad = new THREE.Mesh(padGeo, padMat);
        pad.position.set(s.x, PCB_TOP_Y + 0.28, s.z);
        this.powerFlowGroup.add(pad);

        const ringGeo = new THREE.RingGeometry(0.3, 0.42, 28);
        ringGeo.rotateX(-Math.PI / 2);
        const ringMat = new THREE.MeshBasicMaterial({
          color: col,
          transparent: true,
          opacity: 0.9,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.position.set(s.x, PCB_TOP_Y + 0.34, s.z);
        this.powerFlowGroup.add(ring);
        this.powerFlowRings.push(ring);

        // Crisp floating boardview voltage tag directly above chip
        const tag = this.createRailTagSprite(
          isFaulted ? `FAULT · ${s.partLabel}` : `${s.rail}`,
          isFaulted ? s.faultAmps : s.voltage,
          col,
        );
        tag.position.set(s.x, PCB_TOP_Y + 1.05, s.z);
        tag.visible = idx === activeIndex || isFaulted;
        this.powerFlowGroup.add(tag);
        this.powerFlowLabels.push(tag);

        this.powerFlowResources.push(padGeo, padMat, ringGeo, ringMat);
      });

      // Multi-branch 45-degree chamfered PCB copper traces routed directly along board surface
      stages.forEach((child, childIdx) => {
        if (child.parentIndex === null) return;
        const parent = stages[child.parentIndex];
        if (!parent) return;

        const dx = child.x - parent.x;
        const dz = child.z - parent.z;
        const chamfer = Math.min(Math.abs(dx), Math.abs(dz)) * 0.65;
        const sx = Math.sign(dx) || 1;
        const sz = Math.sign(dz) || 1;

        const p0 = new THREE.Vector3(parent.x, traceY, parent.z);
        const p1 = new THREE.Vector3(parent.x + sx * chamfer, traceY, parent.z + sz * chamfer);
        const p2 =
          Math.abs(dx) >= Math.abs(dz)
            ? new THREE.Vector3(child.x, traceY, p1.z)
            : new THREE.Vector3(p1.x, traceY, child.z);
        const p3 = new THREE.Vector3(child.x, traceY, child.z);

        const path = new THREE.CurvePath<THREE.Vector3>();
        if (p0.distanceTo(p1) > 0.02) path.add(new THREE.LineCurve3(p0, p1));
        if (p1.distanceTo(p2) > 0.02) path.add(new THREE.LineCurve3(p1, p2));
        if (p2.distanceTo(p3) > 0.02) path.add(new THREE.LineCurve3(p2, p3));
        if (path.curves.length === 0) path.add(new THREE.LineCurve3(p0, p3));

        // Copper corner via pads for authentic PCB routing look
        [p1, p2].forEach((vp) => {
          const vGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.03, 10);
          const vMat = new THREE.MeshBasicMaterial({ color: child.color, transparent: true, opacity: 0.7 });
          const via = new THREE.Mesh(vGeo, vMat);
          via.position.copy(vp);
          this.powerFlowGroup.add(via);
          this.powerFlowResources.push(vGeo, vMat);
        });

        const tubeGeo = new THREE.TubeGeometry(path, 24, 0.052, 6, false);
        const tubeMat = new THREE.MeshBasicMaterial({
          color: child.color,
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
        });
        const tube = new THREE.Mesh(tubeGeo, tubeMat);
        tube.userData = { childIdx, parentIdx: child.parentIndex };
        this.powerFlowGroup.add(tube);
        const curveIdx = this.powerFlowCurves.length;
        this.powerFlowCurves.push({ curve: path, childIdx, parentIdx: child.parentIndex });
        this.powerFlowResources.push(tubeGeo, tubeMat);

        for (let p = 0; p < 3; p++) {
          const pGeo = new THREE.SphereGeometry(0.085, 8, 8);
          const pMat = new THREE.MeshBasicMaterial({ color: '#fef9c3' });
          const pulse = new THREE.Mesh(pGeo, pMat);
          this.powerFlowGroup.add(pulse);
          this.powerFlowPulses.push({ mesh: pulse, curveIdx, phase: p / 3 });
          this.powerFlowResources.push(pGeo, pMat);
        }
      });
    }

    // Update label visibility & rail energization (cutting power downstream of a simulated fault!)
    this.powerFlowLabels.forEach((lbl, idx) => {
      lbl.visible = idx === activeIndex || idx === faultIndex;
    });

    this.powerFlowGroup.children.forEach((child) => {
      const childIdx = child.userData?.childIdx;
      const parentIdx = child.userData?.parentIdx;
      if (typeof childIdx === 'number' && typeof parentIdx === 'number') {
        const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
        const blockedByFault = faultIndex !== null && parentIdx >= faultIndex;
        if (blockedByFault) {
          mat.opacity = 0.08;
        } else if (childIdx <= activeIndex) {
          mat.opacity = 0.94;
        } else {
          mat.opacity = 0.2;
        }
      }
    });
  }

  private updateVisualsFromState() {
    if (this.hasCustomModel) {
      this.alligatorGroup.visible = false;
      return;
    }
    if (!this.ticket) return;
    const { shieldRemoved, dcPowerOn, thermalCamOn, components } = this.syncState;

    this.alligatorGroup.visible = dcPowerOn;
    const thermalPlane = this.scene.getObjectByName('thermal_backdrop');
    if (thermalPlane) thermalPlane.visible = thermalCamOn;

    this.componentVisuals.forEach((vis, id) => {
      const rt = components[id];
      if (!rt) return;

      vis.fluxMesh.visible = rt.fluxApplied && rt.solderState !== 'reflowed';
      vis.chipMesh.visible = rt.solderState !== 'removed';

      if (rt.solderState === 'removed') {
        vis.targetYOffset = 0.7;
      } else if (rt.solderState === 'placed') {
        vis.targetYOffset = 0.06;
      } else {
        vis.targetYOffset = 0;
      }

      const passive = isPassiveType(vis.spec.type);
      const isBurntLook = (passive && rt.isFaultyInstalled) || rt.overheatDamage > 65;

      if (isBurntLook !== vis.wasBurnt) {
        vis.wasBurnt = isBurntLook;
        const oldMap = vis.chipTopMat.map;
        const newMap = this.createComponentTopMap(vis.spec, isBurntLook, vis.spec.label);
        vis.chipTopMat.map = newMap;
        vis.chipTopMat.needsUpdate = true;
        oldMap?.dispose();
      }

      const heatMat = vis.heatRing.material as THREE.MeshBasicMaterial;
      if (rt.temperature > 120) {
        heatMat.opacity = Math.min(0.85, (rt.temperature - 120) / 230);
        heatMat.color.set(rt.meltProgress >= 0.99 ? '#10b981' : '#f97316');
      } else if (rt.solderState === 'placed') {
        heatMat.opacity = 0.45;
        heatMat.color.set('#38bdf8');
      } else {
        heatMat.opacity = 0;
      }

      const spMat = vis.thermalSprite.material as THREE.SpriteMaterial;
      if (thermalCamOn) {
        const isHotFault =
          dcPowerOn &&
          rt.isFaultyInstalled &&
          (this.ticket!.fault.dcBootBehavior === 'dead_short' ||
            this.ticket!.fault.dcBootBehavior === 'blown_diode' ||
            this.ticket!.fault.dcBootBehavior === 'thermal_error' ||
            this.ticket!.fault.dcBootBehavior === 'no_charge' ||
            this.ticket!.fault.dcBootBehavior === 'boot_no_disp' ||
            this.ticket!.fault.dcBootBehavior === 'bootloop');
        const activeTempGlow = Math.max(0, (rt.temperature - 45) / 300);
        const intensity = isHotFault
          ? this.ticket!.fault.dcBootBehavior === 'dead_short' ||
            this.ticket!.fault.dcBootBehavior === 'blown_diode' ||
            this.ticket!.fault.dcBootBehavior === 'thermal_error'
            ? 0.96
            : 0.68
          : activeTempGlow * 0.85;
        spMat.opacity = Math.min(1, shieldRemoved || !vis.spec.underShield ? intensity : intensity * 0.45);
      } else {
        spMat.opacity = 0;
      }
    });

    this.testPointVisuals.forEach((tpv) => {
      const accessible = !tpv.spec.underShield || shieldRemoved;
      (tpv.ring.material as THREE.MeshBasicMaterial).opacity = accessible ? 0.55 : 0.1;
    });
  }

  public setCameraPreset(preset: CameraPreset, instant = false) {
    this.cameraQueue = [];
    if (preset === 'closeup' && this.hasCustomModel && !instant) {
      this.enterMicroscopeView(0, 0);
      return;
    }
    if (preset === 'closeup' && this.ticket && !instant) {
      const focusId = this.syncState.helpHighlightId;
      const comp =
        this.ticket.board.components.find((c) => c.id === focusId) ||
        this.ticket.board.components.find((c) => c.id === this.ticket!.faultyComponentId) ||
        this.ticket.board.components[0];
      this.enterMicroscopeView(comp.x, comp.z);
      return;
    }

    if (this.microscopeActive || this.microscopeDiving) {
      this.microscopeActive = false;
      this.microscopeDiving = false;
      this.microscopeCooldown = 0.85;
      this.emitMicroscopeState(false, false, 1);
    }

    let pos: THREE.Vector3;
    let look: THREE.Vector3;

    if (preset === 'shop') {
      pos = new THREE.Vector3(0.0, 4.4, 13.8);
      look = new THREE.Vector3(-0.2, 0.35, -9.2);
    } else if (preset === 'board') {
      pos = new THREE.Vector3(0.25, 8.2, 5.8);
      look = new THREE.Vector3(0.2, 0.25, -0.3);
    } else if (preset === 'angle') {
      pos = new THREE.Vector3(5.6, 6.2, 7.0);
      look = new THREE.Vector3(0.2, 0.25, -0.5);
    } else if (preset === 'shield' && this.ticket) {
      const s = this.ticket.board.shield;
      pos = new THREE.Vector3(s.x * PCB_SCALE + 0.7, 3.8, s.z * PCB_SCALE + 2.1);
      look = new THREE.Vector3(s.x * PCB_SCALE, 0.18, s.z * PCB_SCALE);
    } else if (preset === 'closeup' && this.ticket) {
      const focusId = this.syncState.helpHighlightId;
      const comp =
        this.ticket.board.components.find((c) => c.id === focusId) ||
        this.ticket.board.components.find((c) => c.id === this.ticket!.faultyComponentId) ||
        this.ticket.board.components[0];
      pos = new THREE.Vector3(comp.x * PCB_SCALE + 0.16, 2.55, comp.z * PCB_SCALE + 0.85);
      look = new THREE.Vector3(comp.x * PCB_SCALE, PCB_TOP_Y * PCB_SCALE + 0.04, comp.z * PCB_SCALE);
      this.microscopeActive = true;
      this.microscopeDiving = false;
      this.emitMicroscopeState(true, false, this.computeMagnification());
    } else {
      pos = new THREE.Vector3(0.25, 8.2, 5.8);
      look = new THREE.Vector3(0.2, 0.25, -0.3);
    }

    if (instant) {
      this.camera.position.copy(pos);
      this.controls.target.copy(look);
      this.controls.update();
      this.cameraTargetPos = null;
      this.cameraTargetLook = null;
    } else {
      this.cameraTargetPos = pos;
      this.cameraTargetLook = look;
    }
  }

  public triggerProbeAnimation(x: number, z: number) {
    this.probeTarget.set(x, PCB_TOP_Y + 0.06, z);
    this.probeAnimTimer = 1.15;
    this.probesGroup.visible = true;
    const wx = x * PCB_SCALE;
    const wz = z * PCB_SCALE;
    const wy = PCB_TOP_Y * PCB_SCALE;
    this.ghostHand.playSequence(
      [
        { x: wx + 0.55, y: wy + 1.65, z: wz + 0.85, pose: 'probe', duration: 0.18, opacity: 0.38 },
        { x: wx + 0.4, y: wy + 1.15, z: wz + 0.72, pose: 'probe', duration: 0.58, opacity: 0.44 },
        { x: wx + 0.65, y: wy + 1.85, z: wz + 0.95, pose: 'probe', duration: 0.32, opacity: 0.25 },
      ],
      true,
    );
  }

  public triggerTweezerAnimation(x: number, z: number) {
    const tray = TOOL_DOCK_POSITIONS.tweezers;
    this.tweezersTarget.set(x, PCB_TOP_Y + 0.25, z);
    this.tweezersAnimTimer = 0.72;
    this.tweezersGroup.visible = true;
    const wx = x * PCB_SCALE;
    const wz = z * PCB_SCALE;
    const wy = PCB_TOP_Y * PCB_SCALE;
    this.ghostHand.playSequence(
      [
        { x: tray.x + 0.4, y: tray.y + 1.45, z: tray.z + 0.8, pose: 'pinch', duration: 0.2, opacity: 0.42 },
        { x: tray.x + 0.2, y: tray.y + 0.32, z: tray.z + 0.3, pose: 'pinch', duration: 0.22, opacity: 0.48 },
        { x: wx + 0.42, y: wy + 1.7, z: wz + 0.75, pose: 'pinch', duration: 0.26, opacity: 0.42 },
        { x: wx + 0.34, y: wy + 1.05, z: wz + 0.66, pose: 'pinch', duration: 0.24, opacity: 0.44 },
        { x: wx + 0.7, y: wy + 1.85, z: wz + 0.92, pose: 'idle', duration: 0.24, opacity: 0.24 },
      ],
      true,
    );
  }

  public triggerFluxAnimation(x: number, z: number) {
    this.fluxTarget.set(x, PCB_TOP_Y + 0.15, z);
    this.fluxAnimTimer = 0.58;
    this.fluxBrushGroup.visible = true;
    const wx = x * PCB_SCALE;
    const wz = z * PCB_SCALE;
    const wy = PCB_TOP_Y * PCB_SCALE;
    this.ghostHand.playSequence(
      [
        { x: wx + 0.48, y: wy + 1.55, z: wz + 0.78, pose: 'dab', duration: 0.16, opacity: 0.4 },
        { x: wx + 0.34, y: wy + 1.08, z: wz + 0.64, pose: 'dab', duration: 0.36, opacity: 0.44 },
        { x: wx + 0.6, y: wy + 1.78, z: wz + 0.88, pose: 'dab', duration: 0.22, opacity: 0.24 },
      ],
      true,
    );
  }

  public triggerSpudgerAnimation() {
    this.spudgerAnimTimer = 0.55;
    this.spudgerGroup.visible = true;
    if (this.ticket) {
      const s = this.ticket.board.shield;
      const sx = s.x * PCB_SCALE;
      const sz = s.z * PCB_SCALE;
      const wy = PCB_TOP_Y * PCB_SCALE;
      this.ghostHand.playSequence(
        [
          { x: sx - 0.08, y: wy + 1.52, z: sz + 1.05, pose: 'pry', duration: 0.18, opacity: 0.4 },
          { x: sx - 0.18, y: wy + 1.05, z: sz + 0.78, pose: 'pry', duration: 0.36, opacity: 0.45 },
          { x: sx + 0.5, y: wy + 2.0, z: sz + 0.58, pose: 'pry', duration: 0.28, opacity: 0.28 },
        ],
        true,
      );
    }
  }

  public triggerDcClipAnimation() {
    if (this.ticket) {
      const bc = this.ticket.board.batteryConn;
      const bx = bc.x * PCB_SCALE;
      const bz = bc.z * PCB_SCALE;
      const wy = PCB_TOP_Y * PCB_SCALE;
      const psu = TOOL_DOCK_POSITIONS.dc_power;
      this.ghostHand.playSequence(
        [
          { x: psu.x + 0.5, y: psu.y + 0.4, z: psu.z + 0.8, pose: 'pinch', duration: 0.24, opacity: 0.4 },
          { x: bx + 0.34, y: wy + 1.32, z: bz + 0.78, pose: 'pinch', duration: 0.3, opacity: 0.44 },
          { x: bx + 0.26, y: wy + 1.05, z: bz + 0.65, pose: 'pinch', duration: 0.24, opacity: 0.32 },
        ],
        true,
      );
    }
  }

  public stopActiveSolder() {
    if (this.activeSolderCompId) {
      this.activeSolderCompId = null;
      this.isPointerDown = false;
      if (!this.renderer.xr.isPresenting) {
        this.controls.enabled = true;
      }
      this.ghostHand.setContinuousHold(false, 'idle', 0, 0, 0);
      this.callbacks.onSolderingStop?.();
    }
  }

  public async loadCustomGltfFile(file: File): Promise<{
    fileName: string;
    meshCount: number;
    parts: Array<{ id: string; name: string; worldPos: { x: number; y: number; z: number } }>;
  }> {
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.glb') && !lower.endsWith('.gltf')) {
      throw new Error('Please upload a .glb or .gltf 3D model file.');
    }
    if (file.size > 50 * 1024 * 1024) {
      throw new Error('File exceeds 50 MB limit.');
    }

    const buffer = await file.arrayBuffer();
    const loader = new GLTFLoader();
    const gltf = await new Promise<{ scene: THREE.Group }>((resolve, reject) => {
      loader.parse(
        buffer,
        '',
        (res) => resolve(res),
        (err) => reject(err instanceof Error ? err : new Error('Failed to parse 3D model.')),
      );
    });

    this.clearCustomModel(false);

    const root = gltf.scene;
    const rawMeshes: THREE.Mesh[] = [];
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map((m) => {
            const c = m.clone();
            this.customModelResources.push(c);
            return c;
          });
        } else if (mesh.material) {
          const c = mesh.material.clone();
          this.customModelResources.push(c);
          mesh.material = c;
        }
        this.customModelResources.push(mesh.geometry);
        rawMeshes.push(mesh);
      }
    });

    if (rawMeshes.length === 0) {
      throw new Error('No 3D meshes were found inside this file.');
    }

    // Center & scale model to fit comfortably on the mat directly under the microscope
    const initBox = new THREE.Box3().setFromObject(root);
    const initSize = initBox.getSize(new THREE.Vector3());
    const maxDim = Math.max(initSize.x, initSize.y, initSize.z, 0.001);
    const targetSpan = 3.4;
    const scaleFactor = targetSpan / maxDim;
    root.scale.multiplyScalar(scaleFactor);
    root.updateMatrixWorld(true);

    const scaledBox = new THREE.Box3().setFromObject(root);
    const center = scaledBox.getCenter(new THREE.Vector3());
    root.position.x -= center.x;
    root.position.z -= center.z;
    root.position.y += 0.11 - scaledBox.min.y;
    root.updateMatrixWorld(true);

    const finalBox = new THREE.Box3().setFromObject(root);
    const finalCenter = finalBox.getCenter(new THREE.Vector3());
    const finalSize = finalBox.getSize(new THREE.Vector3());

    this.customModelRoot = root;
    this.customModelGroup.add(root);
    this.hasCustomModel = true;

    // Hide built-in phone assembly & PCB while inspecting/repairing the uploaded model
    this.boardGroup.visible = false;
    this.phoneAssembly.group.visible = false;
    this.phoneAssembly.extraBoardChips.visible = false;
    this.alligatorGroup.visible = false;
    this.powerFlowGroup.visible = false;
    this.helpRing.visible = false;

    // Extract clickable/repairable sub-parts (or create surface zones if single combined mesh)
    const partsOut: Array<{ id: string; name: string; worldPos: { x: number; y: number; z: number } }> = [];

    if (rawMeshes.length >= 2) {
      const sorted = [...rawMeshes]
        .map((mesh) => {
          const b = new THREE.Box3().setFromObject(mesh);
          const sz = b.getSize(new THREE.Vector3());
          return { mesh, box: b, vol: sz.x * sz.y * sz.z + sz.length() };
        })
        .sort((a, b) => a.vol - b.vol);

      const picked = sorted.slice(0, Math.min(12, sorted.length));
      const pickedSet = new Set(picked.map((p) => p.mesh));

      picked.forEach((entry, idx) => {
        const id = `glb_part_${idx + 1}`;
        const label = (entry.mesh.name || `Component #${idx + 1}`).replace(/_/g, ' ').slice(0, 40);
        const wc = entry.box.getCenter(new THREE.Vector3());
        entry.mesh.userData = { kind: 'custom_part', id, label };

        const thermalSprite = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.thermalTexture,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          }),
        );
        thermalSprite.position.set(wc.x, Math.min(finalBox.max.y + 0.12, wc.y + 0.2), wc.z);
        thermalSprite.scale.set(0.75, 0.75, 1);
        thermalSprite.renderOrder = 30;
        this.customModelGroup.add(thermalSprite);

        this.customPartMap.set(id, {
          id,
          name: label,
          worldCenter: wc,
          hitObj: entry.mesh,
          meshes: [entry.mesh],
          thermalSprite,
        });
        partsOut.push({ id, name: label, worldPos: { x: wc.x, y: wc.y, z: wc.z } });
      });

      // Remaining outer housing meshes still remain inspectable via first part or generic mesh label
      rawMeshes.forEach((m, idx) => {
        if (!pickedSet.has(m)) {
          const fallbackId = partsOut[0]?.id ?? `glb_mesh_${idx}`;
          m.userData = {
            kind: 'custom_part',
            id: fallbackId,
            label: (m.name || 'Chassis / Housing').replace(/_/g, ' ').slice(0, 40),
          };
        }
      });
    } else {
      // Single merged mesh: allow clicking any part of the mesh and place 6 probe/repair pads across its top surface
      const mainMesh = rawMeshes[0];
      mainMesh.userData = {
        kind: 'custom_part',
        id: 'glb_part_1',
        label: (mainMesh.name || '3D Assembly').replace(/_/g, ' ').slice(0, 40),
      };
      const offsets = [
        [-0.25, -0.25, 'Power Rail Pad'],
        [0.25, -0.25, 'PMIC Zone'],
        [-0.25, 0.05, 'Charge Port Line'],
        [0.25, 0.05, 'Display / Signal Pad'],
        [-0.2, 0.28, 'Filter Cap Zone'],
        [0.2, 0.28, 'Audio / RF Pad'],
      ] as const;

      offsets.forEach(([ox, oz, label], idx) => {
        const id = `glb_part_${idx + 1}`;
        const px = finalCenter.x + ox * finalSize.x;
        const py = finalBox.max.y + 0.03;
        const pz = finalCenter.z + oz * finalSize.z;
        const hitGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.28, 14);
        const hitbox = new THREE.Mesh(hitGeo, new THREE.MeshBasicMaterial({ visible: false }));
        hitbox.position.set(px, py, pz);
        hitbox.userData = { kind: 'custom_part', id, label };
        this.customModelGroup.add(hitbox);
        this.customModelResources.push(hitGeo);

        const thermalSprite = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.thermalTexture,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          }),
        );
        thermalSprite.position.set(px, py + 0.14, pz);
        thermalSprite.scale.set(0.85, 0.85, 1);
        thermalSprite.renderOrder = 30;
        this.customModelGroup.add(thermalSprite);

        this.customPartMap.set(id, {
          id,
          name: label,
          worldCenter: new THREE.Vector3(px, py, pz),
          hitObj: hitbox,
          meshes: idx === 0 ? [mainMesh] : [],
          thermalSprite,
        });
        partsOut.push({ id, name: label, worldPos: { x: px, y: py, z: pz } });
      });
    }

    // Frame camera neatly directly under the microscope with full rotate + zoom freedom
    this.cameraQueue = [];
    this.microscopeActive = false;
    this.microscopeDiving = false;
    this.emitMicroscopeState(false, false, this.computeMagnification());
    this.cameraTargetLook = new THREE.Vector3(finalCenter.x, finalCenter.y, finalCenter.z);
    this.cameraTargetPos = new THREE.Vector3(
      0.35,
      Math.max(2.6, finalSize.y * 1.45 + 2.5),
      Math.max(2.8, finalSize.z * 1.2 + 2.6),
    );

    return {
      fileName: file.name,
      meshCount: rawMeshes.length,
      parts: partsOut,
    };
  }

  public clearCustomModel(restorePreset = true) {
    while (this.customModelGroup.children.length > 0) {
      this.customModelGroup.remove(this.customModelGroup.children[0]);
    }
    this.customModelResources.forEach((res) => {
      try {
        res.dispose();
      } catch {
        // ignore
      }
    });
    this.customModelResources = [];
    this.customPartMap.clear();
    this.customModelRoot = null;
    this.hasCustomModel = false;

    this.boardGroup.visible = true;
    this.phoneAssembly.group.visible = true;
    this.phoneAssembly.extraBoardChips.visible = true;

    if (restorePreset) {
      this.setCameraPreset('board', false);
    }
  }

  public updateCustomPartVisuals(
    parts: CustomModelPartInfo[],
    thermalCamOn: boolean,
    dcPowerOn: boolean,
  ) {
    if (!this.hasCustomModel) return;
    const thermalPlane = this.scene.getObjectByName('thermal_backdrop');
    if (thermalPlane) thermalPlane.visible = thermalCamOn;

    parts.forEach((p) => {
      const entry = this.customPartMap.get(p.id);
      if (!entry) return;

      const spMat = entry.thermalSprite.material as THREE.SpriteMaterial;
      if (thermalCamOn) {
        const hot = (p.isFaulty && dcPowerOn) || p.temperature > 60;
        spMat.opacity = hot ? 0.92 : Math.max(0, (p.temperature - 40) / 300);
      } else {
        spMat.opacity = 0;
      }

      entry.meshes.forEach((m) => {
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        mats.forEach((mat) => {
          const std = mat as THREE.MeshStandardMaterial;
          if (!std || !std.emissive) return;
          if (p.temperature > 110) {
            std.emissive.set(p.meltProgress >= 0.98 ? '#10b981' : '#f97316');
            std.emissiveIntensity = 0.65;
          } else if (p.solderState === 'placed') {
            std.emissive.set('#38bdf8');
            std.emissiveIntensity = 0.45;
          } else if (p.solderState === 'removed') {
            std.emissive.set('#ef4444');
            std.emissiveIntensity = 0.28;
          } else if (p.isFaulty && dcPowerOn && thermalCamOn) {
            std.emissive.set('#f59e0b');
            std.emissiveIntensity = 0.55;
          } else {
            std.emissive.set('#000000');
            std.emissiveIntensity = 0;
          }
        });
      });
    });
  }

  private getRaycastTargets(): THREE.Object3D[] {
    const targets: THREE.Object3D[] = [];
    if (this.randomBtnHitbox) {
      targets.push(this.randomBtnHitbox);
    }

    if (this.hasCustomModel && this.customModelRoot) {
      this.customPartMap.forEach((p) => {
        targets.push(p.hitObj);
      });
      this.customModelRoot.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh && !targets.includes(obj)) {
          targets.push(obj);
        }
      });
      return targets;
    }

    const { shieldRemoved, tool } = this.syncState;

    if (this.shieldHitbox && (!shieldRemoved || tool === 'spudger')) {
      targets.push(this.shieldHitbox);
    }
    if (this.batteryHitbox && (tool === 'dc_power' || tool === 'inspect')) {
      targets.push(this.batteryHitbox);
    }

    if (tool === 'multimeter') {
      this.testPointVisuals.forEach((tpv) => {
        if (!tpv.spec.underShield || shieldRemoved) targets.push(tpv.hitbox);
      });
    }

    this.componentVisuals.forEach((vis) => {
      if (!vis.spec.underShield || shieldRemoved) targets.push(vis.hitbox);
    });

    if (tool !== 'multimeter') {
      this.testPointVisuals.forEach((tpv) => {
        if (!tpv.spec.underShield || shieldRemoved) targets.push(tpv.hitbox);
      });
    }

    // Include visible teardown modules + extra labeled Wi-Fi/BT, NFC & UWB board chips
    const assemblyHits = this.phoneAssembly.getRaycastTargets();
    for (let i = 0; i < assemblyHits.length; i++) targets.push(assemblyHits[i]);
    this.phoneAssembly.extraBoardChips.children.forEach((c) => targets.push(c));

    return targets;
  }

  private updatePointerNdc(e: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private bindEvents() {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
  }

  private onPointerDown = (e: PointerEvent) => {
    this.isPointerDown = true;
    this.pointerDownPos.set(e.clientX, e.clientY);
    this.updatePointerNdc(e);

    const activeTool = this.syncState.tool;
    if (activeTool === 'hot_air' || activeTool === 'soldering_iron') {
      this.raycaster.setFromCamera(this.pointerNdc, this.camera);
      let targetCompId: string | null = null;

      if (this.hasCustomModel) {
        const hits = this.raycaster.intersectObjects(
          Array.from(this.customPartMap.values()).map((p) => p.hitObj),
          false,
        );
        if (hits.length > 0 && hits[0].object.userData?.kind === 'custom_part') {
          targetCompId = hits[0].object.userData.id as string;
        }
      } else if (this.ticket) {
        const allHits = this.raycaster.intersectObjects(this.getRaycastTargets(), false);
        const firstKind = allHits[0]?.object.userData?.kind as string | undefined;
        if (firstKind !== 'assembly_part') {
          const compHits = this.raycaster.intersectObjects(
            Array.from(this.componentVisuals.values())
              .filter((v) => !v.spec.underShield || this.syncState.shieldRemoved)
              .map((v) => v.hitbox),
            false,
          );
          if (compHits.length > 0) {
            const cid = compHits[0].object.userData.id as string;
            const rt = this.syncState.components[cid];
            if (rt && rt.solderState !== 'removed') {
              targetCompId = cid;
            }
          }
        }
      }

      if (targetCompId) {
        if (activeTool === 'hot_air') {
          this.activeHeatCompId = targetCompId;
        } else {
          this.activeSolderCompId = targetCompId;
        }
        this.controls.enabled = false;
      }
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    this.updatePointerNdc(e);
    const now = performance.now();
    if (now - this.lastHoverCheck < 50) return;
    this.lastHoverCheck = now;
    if (this.activeHeatCompId || this.activeSolderCompId) return;

    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.getRaycastTargets(), false);

    if (hits.length > 0) {
      const data = hits[0].object.userData as { kind: string; id: string; label: string };
      if (this.hoveredId !== data.id) {
        this.hoveredId = data.id;
        this.callbacks.onHoverChange(data.label);
      }
      this.renderer.domElement.style.cursor =
        this.syncState.tool === 'hot_air' || this.syncState.tool === 'soldering_iron'
          ? 'crosshair'
          : 'pointer';

      if (data.kind === 'random_problem_btn') {
        this.hoverRing.visible = false;
      } else {
        hits[0].object.getWorldPosition(_vec3);
        const yPos = this.hasCustomModel ? _vec3.y + 0.08 : PCB_TOP_Y * PCB_SCALE + 0.09;
        this.hoverRing.position.set(_vec3.x, yPos, _vec3.z);
        const scale = (data.kind === 'shield' ? 2.6 : data.kind === 'testpoint' ? 0.65 : 1.05) * PCB_SCALE;
        this.hoverRing.scale.setScalar(scale);
        this.hoverRing.visible = true;
      }
    } else {
      if (this.hoveredId !== null) {
        this.hoveredId = null;
        this.callbacks.onHoverChange(null);
      }
      this.hoverRing.visible = false;
      this.renderer.domElement.style.cursor = 'grab';
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    if (this.activeHeatCompId) {
      this.activeHeatCompId = null;
      this.controls.enabled = true;
      this.ghostHand.setContinuousHold(false, 'idle', 0, 0, 0);
      this.callbacks.onHotAirStop();
    }
    if (this.activeSolderCompId) {
      this.activeSolderCompId = null;
      this.controls.enabled = true;
      this.ghostHand.setContinuousHold(false, 'idle', 0, 0, 0);
      this.callbacks.onSolderingStop?.();
    }

    if (!this.isPointerDown) return;
    this.isPointerDown = false;

    if (
      Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y) > 10 ||
      !this.ticket
    ) {
      return;
    }

    this.updatePointerNdc(e);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.getRaycastTargets(), false);
    if (hits.length === 0) return;

    const data = hits[0].object.userData as { kind: string; id: string };
    if (data.kind === 'random_problem_btn') {
      this.randomBtnPressAnim = 1;
      this.callbacks.onRandomProblemClick?.();
      return;
    }
    if (data.kind === 'custom_part') {
      const part = this.customPartMap.get(data.id);
      const pos = part ? part.worldCenter : hits[0].point;
      this.callbacks.onCustomPartClick?.(data.id, { x: pos.x, y: pos.y, z: pos.z });
      return;
    }
    if (data.kind === 'shield') {
      this.callbacks.onShieldClick();
    } else if (data.kind === 'battery') {
      this.callbacks.onBatteryConnClick();
    } else if (data.kind === 'testpoint') {
      const tp = this.ticket.board.testPoints.find((t) => t.id === data.id);
      if (tp) this.callbacks.onTestPointClick(tp);
    } else if (data.kind === 'component') {
      const comp = this.ticket.board.components.find((c) => c.id === data.id);
      if (comp) this.callbacks.onComponentClick(comp);
    } else if (data.kind === 'assembly_part') {
      const info = hits[0].object.userData.assemblyInfo as AssemblyPartInfo | undefined;
      if (info && this.callbacks.onAssemblyPartClick) {
        this.callbacks.onAssemblyPartClick(info);
      }
    }
  };

  private spawnSmokeParticle(origin: THREE.Vector3, warm: boolean) {
    const p = this.smokeParticles.find((sp) => sp.life <= 0);
    if (!p) return;
    p.life = 0.001;
    p.maxLife = 0.55 + Math.random() * 0.45;
    p.sprite.position.set(
      origin.x + (Math.random() - 0.5) * 0.35,
      origin.y + 0.12,
      origin.z + (Math.random() - 0.5) * 0.35,
    );
    p.vel.set(
      (Math.random() - 0.5) * 0.65,
      1.35 + Math.random() * 0.75,
      (Math.random() - 0.5) * 0.65,
    );
    const mat = p.sprite.material as THREE.SpriteMaterial;
    mat.color.set(warm ? '#fde68a' : '#e2e8f0');
    mat.opacity = warm ? 0.42 : 0.25;
    p.sprite.scale.setScalar(0.28 + Math.random() * 0.2);
    p.sprite.visible = true;
  }

  private startLoop() {
    const stepFrame = () => {
      if (this.disposed) return;
      const dt = Math.min(this.clock.getDelta(), 0.05);
      const elapsed = this.clock.getElapsedTime();

      this.updateAnimations(dt, elapsed);
      if (!this.renderer.xr.isPresenting) {
        this.controls.update();
      }
      this.renderer.render(this.scene, this.camera);
    };

    if (this.isSoftwareGl) {
      const tick = () => {
        stepFrame();
        if (!this.disposed) this.afterDraw(tick);
      };
      this.frameId = requestAnimationFrame(tick);
    } else {
      // setAnimationLoop natively drives both flat-screen 60-144Hz AND Meta Quest 2 WebXR frames
      this.renderer.setAnimationLoop(stepFrame);
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (status === gl.UNSIGNALED) this.frameId = window.setTimeout(poll, 5);
      else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateAnimations(dt: number, elapsed: number) {
    // Storefront passersby & walk-in customer animation
    this.storeEnv.update(dt, elapsed);

    // Full phone teardown explode / assemble animation
    this.phoneAssembly.update(dt);

    // Animate realistic chamfered PCB Power Flow pulses & fault beacon
    if (this.powerFlowEnabled && this.powerFlowGroup.visible) {
      this.powerFlowRings.forEach((ring, i) => {
        const isFault = this.powerFlowFaultIndex === i;
        const isActive = i === this.powerFlowActiveIndex;
        const mat = ring.material as THREE.MeshBasicMaterial;
        if (isFault) {
          ring.scale.setScalar(1.3 + Math.sin(elapsed * 10) * 0.3);
          mat.opacity = 0.95;
        } else if (isActive) {
          const s = 1.2 + Math.sin(elapsed * 5.2) * 0.22;
          ring.scale.setScalar(s);
          mat.opacity = 0.95;
        } else if (i < this.powerFlowActiveIndex && (this.powerFlowFaultIndex === null || i < this.powerFlowFaultIndex)) {
          ring.scale.setScalar(1.0);
          mat.opacity = 0.55;
        } else {
          ring.scale.setScalar(0.8);
          mat.opacity = 0.18;
        }
      });

      this.powerFlowPulses.forEach((p) => {
        const seg = this.powerFlowCurves[p.curveIdx];
        if (!seg) return;
        const blockedByFault =
          this.powerFlowFaultIndex !== null && seg.parentIdx >= this.powerFlowFaultIndex;
        const energized =
          !blockedByFault &&
          (seg.childIdx <= this.powerFlowActiveIndex || this.powerFlowActiveIndex === 0);
        p.mesh.visible = energized;
        if (!energized) return;
        const t = (elapsed * 0.72 + p.phase) % 1;
        seg.curve.getPointAt(t, _vec3);
        p.mesh.position.copy(_vec3);
      });
    }

    // Translucent Ghost Hand animation
    this.ghostHand.update(dt, elapsed);

    // Cooldown before automatic scroll-zoom can re-enter microscope
    if (this.microscopeCooldown > 0) this.microscopeCooldown = Math.max(0, this.microscopeCooldown - dt);

    // Multi-waypoint optical dive-through-the-microscope animation
    if (this.cameraQueue.length > 0) {
      const wp = this.cameraQueue[0];
      const k = 1 - Math.exp(-wp.speed * dt);
      this.camera.position.lerp(wp.pos, k);
      this.controls.target.lerp(wp.look, k);
      if (
        this.camera.position.distanceTo(wp.pos) < 0.22 &&
        this.controls.target.distanceTo(wp.look) < 0.22
      ) {
        this.cameraQueue.shift();
        const stillDiving = Boolean(this.cameraQueue[0]?.isDive);
        this.microscopeDiving = stillDiving;
        this.emitMicroscopeState(this.microscopeActive, stillDiving, this.computeMagnification());
      }
    } else if (this.cameraTargetPos && this.cameraTargetLook) {
      const k = 1 - Math.exp(-6.5 * dt);
      this.camera.position.lerp(this.cameraTargetPos, k);
      this.controls.target.lerp(this.cameraTargetLook, k);
      if (
        this.camera.position.distanceTo(this.cameraTargetPos) < 0.05 &&
        this.controls.target.distanceTo(this.cameraTargetLook) < 0.05
      ) {
        this.cameraTargetPos = null;
        this.cameraTargetLook = null;
      }
    } else if (!this.renderer.xr.isPresenting) {
      // Only show microscope overlay when manually zoomed in past 40x — no auto-dive animation
      const mag = this.computeMagnification();
      const shouldShow = mag > 40;
      if (shouldShow !== this.microscopeActive || this.microscopeDiving) {
        this.microscopeActive = shouldShow;
        this.microscopeDiving = false;
        this.emitMicroscopeState(shouldShow, false, mag);
      } else if (this.microscopeActive) {
        this.emitMicroscopeState(true, false, mag);
      }
    }

    if (this.shieldGroup && this.ticket) {
      const targetT = this.syncState.shieldRemoved ? 1 : 0;
      this.shieldAnimT = THREE.MathUtils.damp(this.shieldAnimT, targetT, 6.2, dt);
      const s = this.ticket.board.shield;
      const arc = Math.sin(this.shieldAnimT * Math.PI) * 2.25;
      _vec3.set(s.x, PCB_TOP_Y + 0.03, s.z);
      _vec3B.set(TRAY_POS.x / PCB_SCALE, 0.2 / PCB_SCALE, (TRAY_POS.z - 0.35) / PCB_SCALE);
      this.shieldGroup.position.lerpVectors(_vec3, _vec3B, this.shieldAnimT);
      this.shieldGroup.position.y += arc;
      this.shieldGroup.rotation.z = Math.sin(this.shieldAnimT * Math.PI) * 0.35;
      this.shieldGroup.rotation.y = this.shieldAnimT * 0.14;
    }

    this.componentVisuals.forEach((vis) => {
      vis.currentYOffset = THREE.MathUtils.damp(vis.currentYOffset, vis.targetYOffset, 9, dt);
      vis.chipMesh.position.y = vis.spec.h / 2 + 0.025 + vis.currentYOffset;
    });

    const hiId = this.syncState.helpHighlightId;
    if (hiId && this.ticket) {
      let found = false;
      const tpv = this.testPointVisuals.get(hiId);
      const compv = this.componentVisuals.get(hiId);
      if (tpv) {
        this.helpRing.position.set(tpv.spec.x, PCB_TOP_Y + 0.16, tpv.spec.z);
        this.helpRing.scale.setScalar(0.75 + Math.sin(elapsed * 5) * 0.1);
        found = true;
      } else if (compv) {
        this.helpRing.position.set(compv.spec.x, PCB_TOP_Y + 0.22, compv.spec.z);
        const base = Math.max(compv.spec.w, compv.spec.d) * 1.45;
        this.helpRing.scale.setScalar(base + Math.sin(elapsed * 5) * 0.12);
        found = true;
      } else if (hiId === this.ticket.board.shield.id && this.shieldGroup) {
        this.helpRing.position.set(
          this.ticket.board.shield.x,
          PCB_TOP_Y + 0.44,
          this.ticket.board.shield.z,
        );
        this.helpRing.scale.setScalar(3.3 + Math.sin(elapsed * 4) * 0.12);
        found = true;
      } else if (hiId === 'battery_conn') {
        const bc = this.ticket.board.batteryConn;
        this.helpRing.position.set(bc.x, PCB_TOP_Y + 0.26, bc.z);
        this.helpRing.scale.setScalar(1.25 + Math.sin(elapsed * 5) * 0.1);
        found = true;
      }
      this.helpRing.visible = found;
    } else {
      this.helpRing.visible = false;
    }

    if (this.activeHeatCompId) {
      const vis = this.componentVisuals.get(this.activeHeatCompId);
      const customVis = this.hasCustomModel ? this.customPartMap.get(this.activeHeatCompId) : undefined;
      if (vis) {
        this.callbacks.onHotAirHeatTick(
          this.activeHeatCompId,
          dt,
          this.syncState.hotAirTemp,
          this.syncState.hotAirFlow,
        );

        this.hotAirGroup.visible = true;
        const swirlX = Math.cos(elapsed * 6.5) * Math.max(0.14, vis.spec.w * 0.22);
        const swirlZ = Math.sin(elapsed * 6.5) * Math.max(0.14, vis.spec.d * 0.22);
        _vec3.set(vis.spec.x + swirlX, PCB_TOP_Y + 0.85, vis.spec.z + swirlZ);
        this.hotAirGroup.position.lerp(_vec3, 1 - Math.exp(-16 * dt));

        this.ghostHand.setContinuousHold(
          true,
          'hold_nozzle',
          vis.spec.x * PCB_SCALE,
          PCB_TOP_Y * PCB_SCALE + 0.65,
          vis.spec.z * PCB_SCALE,
        );

        const tempNorm = THREE.MathUtils.clamp((this.syncState.hotAirTemp - 180) / 250, 0, 1);
        this.hotAirGlowMat.emissiveIntensity = 0.8 + tempNorm * 3.8;

        const rt = this.syncState.components[this.activeHeatCompId];
        if (Math.random() < 0.45) {
          _vec3B.set(
            vis.spec.x * PCB_SCALE,
            PCB_TOP_Y * PCB_SCALE + 0.14,
            vis.spec.z * PCB_SCALE,
          );
          this.spawnSmokeParticle(_vec3B, Boolean(rt?.fluxApplied));
        }
      } else if (customVis) {
        this.callbacks.onHotAirHeatTick(
          this.activeHeatCompId,
          dt,
          this.syncState.hotAirTemp,
          this.syncState.hotAirFlow,
        );
        this.hotAirGroup.visible = true;
        const swirlX = Math.cos(elapsed * 6.5) * 0.16;
        const swirlZ = Math.sin(elapsed * 6.5) * 0.16;
        _vec3.set(
          customVis.worldCenter.x / PCB_SCALE + swirlX,
          customVis.worldCenter.y / PCB_SCALE + 0.95,
          customVis.worldCenter.z / PCB_SCALE + swirlZ,
        );
        this.hotAirGroup.position.lerp(_vec3, 1 - Math.exp(-16 * dt));
        this.ghostHand.setContinuousHold(
          true,
          'hold_nozzle',
          customVis.worldCenter.x,
          customVis.worldCenter.y + 0.6,
          customVis.worldCenter.z,
        );
        const tempNorm = THREE.MathUtils.clamp((this.syncState.hotAirTemp - 180) / 250, 0, 1);
        this.hotAirGlowMat.emissiveIntensity = 0.8 + tempNorm * 3.8;
        if (Math.random() < 0.42) {
          this.spawnSmokeParticle(customVis.worldCenter, true);
        }
      }
    } else {
      this.hotAirGlowMat.emissiveIntensity = THREE.MathUtils.damp(
        this.hotAirGlowMat.emissiveIntensity,
        0,
        6,
        dt,
      );
      if (this.hotAirGroup.visible) {
        this.hotAirGroup.position.y += dt * 7;
        if (this.hotAirGroup.position.y > 4.5) this.hotAirGroup.visible = false;
      }
    }

    // Soldering Iron active tip animation + rosin flux smoke
    if (this.activeSolderCompId) {
      const vis = this.componentVisuals.get(this.activeSolderCompId);
      const customVis = this.hasCustomModel ? this.customPartMap.get(this.activeSolderCompId) : undefined;
      const sTemp = this.syncState.solderingTemp ?? 350;
      if (vis) {
        this.callbacks.onSolderingHeatTick?.(this.activeSolderCompId, dt, sTemp);
        this.solderingIronGroup.visible = true;
        const sweepX = Math.sin(elapsed * 8.5) * Math.max(0.12, vis.spec.w * 0.28);
        _vec3.set(vis.spec.x + sweepX, PCB_TOP_Y + 0.14, vis.spec.z + vis.spec.d * 0.22);
        this.solderingIronGroup.position.lerp(_vec3, 1 - Math.exp(-18 * dt));
        this.ghostHand.setContinuousHold(
          true,
          'probe',
          vis.spec.x * PCB_SCALE + 0.24,
          PCB_TOP_Y * PCB_SCALE + 0.72,
          vis.spec.z * PCB_SCALE + 0.2,
        );
        this.solderingGlowMat.emissiveIntensity = 1.4;
        if (Math.random() < 0.35) {
          _vec3B.set(
            vis.spec.x * PCB_SCALE,
            PCB_TOP_Y * PCB_SCALE + 0.12,
            vis.spec.z * PCB_SCALE,
          );
          this.spawnSmokeParticle(_vec3B, true);
        }
      } else if (customVis) {
        this.callbacks.onSolderingHeatTick?.(this.activeSolderCompId, dt, sTemp);
        this.solderingIronGroup.visible = true;
        const sweepX = Math.sin(elapsed * 8.5) * 0.14;
        _vec3.set(
          customVis.worldCenter.x / PCB_SCALE + sweepX,
          customVis.worldCenter.y / PCB_SCALE + 0.18,
          customVis.worldCenter.z / PCB_SCALE + 0.12,
        );
        this.solderingIronGroup.position.lerp(_vec3, 1 - Math.exp(-18 * dt));
        this.ghostHand.setContinuousHold(
          true,
          'probe',
          customVis.worldCenter.x + 0.22,
          customVis.worldCenter.y + 0.7,
          customVis.worldCenter.z + 0.2,
        );
        this.solderingGlowMat.emissiveIntensity = 1.4;
        if (Math.random() < 0.35) {
          this.spawnSmokeParticle(customVis.worldCenter, true);
        }
      }
    } else {
      this.solderingGlowMat.emissiveIntensity = THREE.MathUtils.damp(
        this.solderingGlowMat.emissiveIntensity,
        0,
        6,
        dt,
      );
      if (this.solderingIronGroup.visible) {
        this.solderingIronGroup.position.y += dt * 7;
        if (this.solderingIronGroup.position.y > 4.5) this.solderingIronGroup.visible = false;
      }
    }

    // Mat Left Corner tactile button press springback
    if (this.randomBtnCap) {
      if (this.randomBtnPressAnim > 0) {
        this.randomBtnPressAnim = Math.max(0, this.randomBtnPressAnim - dt * 5.2);
      }
      this.randomBtnCap.position.y = 0.25 - Math.sin(this.randomBtnPressAnim * Math.PI) * 0.065;
    }

    for (const p of this.smokeParticles) {
      if (p.life <= 0) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.life = 0;
        p.sprite.visible = false;
        continue;
      }
      const u = p.life / p.maxLife;
      p.sprite.position.addScaledVector(p.vel, dt);
      p.sprite.scale.setScalar(0.28 + u * 0.9);
      (p.sprite.material as THREE.SpriteMaterial).opacity = (1 - u) * 0.35;
    }

    if (this.probeAnimTimer > 0) {
      this.probeAnimTimer -= dt;
      const lift = this.probeAnimTimer < 0.25 ? (0.25 - this.probeAnimTimer) * 7 : 0;
      _vec3.set(this.probeTarget.x + 0.05, this.probeTarget.y + lift, this.probeTarget.z);
      this.probesGroup.position.lerp(_vec3, 1 - Math.exp(-18 * dt));
      if (this.probeAnimTimer <= 0) this.probesGroup.visible = false;
    }

    if (this.tweezersAnimTimer > 0) {
      this.tweezersAnimTimer -= dt;
      const tNorm = 1 - this.tweezersAnimTimer / 0.72;
      const dip = Math.sin(tNorm * Math.PI) * 0.45;
      this.tweezersGroup.position.set(
        this.tweezersTarget.x + 0.08,
        this.tweezersTarget.y + 0.55 - dip,
        this.tweezersTarget.z,
      );
      if (this.tweezersAnimTimer <= 0) this.tweezersGroup.visible = false;
    }

    if (this.fluxAnimTimer > 0) {
      this.fluxAnimTimer -= dt;
      const tNorm = 1 - this.fluxAnimTimer / 0.58;
      this.fluxBrushGroup.position.set(
        this.fluxTarget.x + Math.sin(tNorm * Math.PI * 3) * 0.14,
        this.fluxTarget.y + 0.32 - Math.sin(tNorm * Math.PI) * 0.22,
        this.fluxTarget.z,
      );
      if (this.fluxAnimTimer <= 0) this.fluxBrushGroup.visible = false;
    }

    if (this.spudgerAnimTimer > 0 && this.ticket) {
      this.spudgerAnimTimer -= dt;
      const s = this.ticket.board.shield;
      const tNorm = 1 - this.spudgerAnimTimer / 0.55;
      this.spudgerGroup.position.set(
        s.x - s.w * 0.42,
        PCB_TOP_Y + 0.15 + Math.sin(tNorm * Math.PI) * 0.48,
        s.z + s.d * 0.42,
      );
      this.spudgerGroup.rotation.x = 0.45 - Math.sin(tNorm * Math.PI) * 0.35;
      if (this.spudgerAnimTimer <= 0) this.spudgerGroup.visible = false;
    }
  }

  private handleResize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  public dispose() {
    this.disposed = true;
    this.renderer.setAnimationLoop(null);
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    this.clearCustomModel(false);
    this.clearBoardGroup();
    this.clearPowerFlow();
    this.phoneAssembly.dispose();
    this.ghostHand.dispose();
    this.storeEnv.dispose();
    this.matTex?.dispose();
    this.randomBtnTex?.dispose();
    this.thermalTexture.dispose();
    this.thermalBackdropMat.dispose();
    this.controls.dispose();
    this.renderer.dispose();
    if (dom.parentElement) dom.parentElement.removeChild(dom);
  }
}
