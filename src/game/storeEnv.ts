import * as THREE from 'three';
import {
  createDeskWoodTexture,
  createOscilloscopeScreenTexture,
  createShopFloorTexture,
  createStationLCDTexture,
  createStoreSignTexture,
} from './textures';
import type { StoreTheme } from './types';

interface ThemePalette {
  background: string;
  fog: string;
  fogDensity: number;
  floorBase: string;
  floorGrout: string;
  wallColor: string;
  sidewalkColor: string;
  roadColor: string;
  skyColor: string;
  tableTopColor: string;
  counterColor: string;
  awningColor: string;
  signBg: string;
  signText: string;
  signAccent: string;
  signTitle: string;
  signSub: string;
  hemiSky: string;
  hemiGround: string;
  hemiInt: number;
  keyColor: string;
  keyInt: number;
  rimColor: string;
  rimInt: number;
}

const THEME_PALETTES: Record<StoreTheme, ThemePalette> = {
  sunlit_shop: {
    background: '#bfd8ec',
    fog: '#c9dfee',
    fogDensity: 0.017,
    floorBase: '#c8bfb0',
    floorGrout: '#8c8376',
    wallColor: '#e5dfd2',
    sidewalkColor: '#b5b8bc',
    roadColor: '#48505a',
    skyColor: '#8ec5fc',
    tableTopColor: '#7c5c3e',
    counterColor: '#5c4632',
    awningColor: '#1d6f5f',
    signBg: '#123830',
    signText: '#f8fafc',
    signAccent: '#fbbf24',
    signTitle: 'GSM FIX MOBILE SHOP',
    signSub: 'EXPERT BOARD REPAIR · SINCE 2018',
    hemiSky: '#fff8e7',
    hemiGround: '#594b3a',
    hemiInt: 1.05,
    keyColor: '#fff5dc',
    keyInt: 2.25,
    rimColor: '#93c5fd',
    rimInt: 0.72,
  },
  night_market: {
    background: '#131722',
    fog: '#141926',
    fogDensity: 0.022,
    floorBase: '#33363d',
    floorGrout: '#1d1f24',
    wallColor: '#2d282c',
    sidewalkColor: '#2f3238',
    roadColor: '#1c1e24',
    skyColor: '#0e1424',
    tableTopColor: '#4d3a2c',
    counterColor: '#3a2b22',
    awningColor: '#b45309',
    signBg: '#18181b',
    signText: '#fef3c7',
    signAccent: '#f59e0b',
    signTitle: 'GSM FIX MOBILE SHOP',
    signSub: 'OPEN LATE · IC & DISPLAY SERVICE',
    hemiSky: '#58698c',
    hemiGround: '#3d2c1e',
    hemiInt: 0.72,
    keyColor: '#ffd99e',
    keyInt: 2.35,
    rimColor: '#60a5fa',
    rimInt: 1.05,
  },
  mall_kiosk: {
    background: '#dbe3ec',
    fog: '#dde5ee',
    fogDensity: 0.016,
    floorBase: '#e4e8ec',
    floorGrout: '#cbd2da',
    wallColor: '#f1f5f9',
    sidewalkColor: '#d2dae3',
    roadColor: '#b7c2ce',
    skyColor: '#e2e8f0',
    tableTopColor: '#cbd5e1',
    counterColor: '#475569',
    awningColor: '#0f172a',
    signBg: '#0f172a',
    signText: '#f8fafc',
    signAccent: '#38bdf8',
    signTitle: 'GSM FIX MOBILE SHOP',
    signSub: 'CERTIFIED SMARTPHONE SERVICE',
    hemiSky: '#ffffff',
    hemiGround: '#64748b',
    hemiInt: 1.22,
    keyColor: '#ffffff',
    keyInt: 1.95,
    rimColor: '#bae6fd',
    rimInt: 0.85,
  },
};

interface Pedestrian {
  group: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  speed: number;
  dir: 1 | -1;
  laneZ: number;
  phase: number;
}

interface PersonRig {
  group: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  heldPhone?: THREE.Object3D;
}

interface QueuedRig {
  id: string;
  shirtColor: string;
  rig: PersonRig;
  slotIndex: number;
  seated: boolean;
}

interface TrafficCar {
  group: THREE.Group;
  speed: number;
  dir: 1 | -1;
}

const SKIN_TONES = ['#e8be9e', '#c68d65', '#f2d3bc', '#9c6b47', '#d8a682'];

function createPersonRig(shirtColor: string, pantsColor: string, skinColor: string, withPhone = false): PersonRig {
  const g = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.72 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.82 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.86 });

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), skinMat);
  head.position.y = 3.25;
  head.castShadow = true;

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.43, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
    new THREE.MeshStandardMaterial({ color: '#1f1b18', roughness: 0.9 }),
  );
  hair.position.y = 3.31;

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.35, 0.52), shirtMat);
  torso.position.y = 2.15;
  torso.castShadow = true;

  const legGeo = new THREE.BoxGeometry(0.32, 1.3, 0.34);
  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.set(-0.24, 0.65, 0);
  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.set(0.24, 0.65, 0);

  const armGeo = new THREE.BoxGeometry(0.24, 1.15, 0.24);
  const leftArm = new THREE.Mesh(armGeo, shirtMat);
  leftArm.position.set(-0.62, 2.12, 0);
  const rightArm = new THREE.Mesh(armGeo, shirtMat);
  rightArm.position.set(0.62, 2.12, 0);

  let heldPhone: THREE.Object3D | undefined;
  if (withPhone) {
    const phoneGroup = new THREE.Group();
    const chassis = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.42, 0.06),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.25, metalness: 0.65 }),
    );
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.18, 0.36),
      new THREE.MeshBasicMaterial({ color: '#38bdf8' }),
    );
    screen.position.z = 0.032;
    phoneGroup.add(chassis, screen);
    phoneGroup.position.set(0, -0.58, 0.16);
    phoneGroup.rotation.x = 0.35;
    leftArm.add(phoneGroup);
    leftArm.rotation.x = -0.82;
    heldPhone = phoneGroup;
  }

  g.add(head, hair, torso, leftLeg, rightLeg, leftArm, rightArm);
  // Scale to realistic adult height relative to benchtop (table y=0, floor y=-5.6, doorway ceiling y=+6.3)
  g.scale.setScalar(2.45);
  return { group: g, leftLeg, rightLeg, leftArm, rightArm, heldPhone };
}

const TABLE_FLOOR_Y = -5.6;
// Open entrance doorway centered clearly behind the workbench so customers are unmistakable
const DOOR_CENTER_X = -1.8;

export const DRAWER_STORAGE_POS = new THREE.Vector3(9.6, -1.6, 7.6);
export const CUSTOMER_HAND_POS = new THREE.Vector3(-1.5, 2.2, -6.2);

export const TOOL_DOCK_POSITIONS = {
  hot_air: new THREE.Vector3(-8.02, 1.25, -4.35),
  soldering_iron: new THREE.Vector3(-7.95, 1.05, -1.0),
  multimeter: new THREE.Vector3(-9.35, 1.25, 1.35),
  flux: new THREE.Vector3(-7.85, 0.52, 1.85),
  spudger: new THREE.Vector3(-8.8, 0.95, 3.65),
  tweezers: new THREE.Vector3(5.35, 0.42, 2.15),
  dc_power: new THREE.Vector3(-9.65, 3.45, -3.75),
};

interface LiveLCD {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  tex: THREE.CanvasTexture;
  lastKey: string;
}

function createLiveLCD(maxAniso: number): LiveLCD {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return { canvas, ctx, tex, lastKey: '' };
}

function drawLiveLCD(
  lcd: LiveLCD,
  line1: string,
  line2: string,
  accentColor: string,
  bgColor: string,
) {
  const key = `${line1}|${line2}|${accentColor}|${bgColor}`;
  if (lcd.lastKey === key) return;
  lcd.lastKey = key;

  const { ctx } = lcd;
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 120);

  ctx.fillStyle = accentColor;
  ctx.font = 'bold 50px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(line1, 128, 52);

  ctx.fillStyle = 'rgba(226,232,240,0.88)';
  ctx.font = 'bold 20px "JetBrains Mono", monospace';
  ctx.fillText(line2, 128, 98);
  lcd.tex.needsUpdate = true;
}

/**
 * Grounded local mobile repair shop environment containing:
 * - Full technician repair table with steel legs, drawer, left-side tools (Hot Air, Meter, Soldering)
 * - Front/center Trinocular Stereo Microscope with boom arm & LED ring lamp
 * - Left & right mini upper shelves (Digital Oscilloscope, Parts Drawer Cabinet, UV lamp, IPA dispenser)
 * - Store room shell with open doorway gap so customers genuinely walk INSIDE the shop
 * - Street passersby outside + real waiting customer queue standing inside the shop
 */
export class StoreEnvironment {
  public readonly group = new THREE.Group();

  private scene: THREE.Scene;
  private maxAniso: number;
  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;

  private floorMat: THREE.MeshStandardMaterial;
  private wallMat: THREE.MeshStandardMaterial;
  private tableTopMat: THREE.MeshStandardMaterial;
  private counterMat: THREE.MeshStandardMaterial;
  private awningMat: THREE.MeshStandardMaterial;
  private sidewalkMat: THREE.MeshStandardMaterial;
  private roadMat: THREE.MeshStandardMaterial;
  private signMat: THREE.MeshBasicMaterial;
  private skyMat: THREE.MeshBasicMaterial;
  private currentTheme: StoreTheme = 'sunlit_shop';

  private pedestrians: Pedestrian[] = [];

  // Incoming walk-in customer walking THROUGH doorway into the shop
  private walkInGroup = new THREE.Group();
  private walkInMeshParts: PersonRig | null = null;
  private walkInState: 'idle' | 'entering' | 'waiting' | 'handing_over' | 'leaving' = 'idle';
  private greetingSprite: THREE.Sprite | null = null;
  private greetingTex: THREE.CanvasTexture | null = null;
  private currentLang: 'en' | 'bn' = 'en';

  // Slidable right-side table pedestal top drawer & handover phone animation
  private rightTopDrawerGroup: THREE.Group | null = null;
  private drawerBaseZ = 5.75;
  private drawerOpenT = 0;
  private drawerTargetOpen = 0;
  private drawerManualOpen = false;
  private drawerStoredPhonesGroup = new THREE.Group();
  private handoverPhoneGroup = new THREE.Group();
  private handoverAnim: {
    mode: 'microscope' | 'drawer';
    t: number;
    duration: number;
    points: THREE.Vector3[];
    onComplete?: () => void;
    completed: boolean;
  } | null = null;

  // Queued waiting customers physically sitting on shop chairs (15m/30m only; 1h/2h leave & return!)
  private queueGroup = new THREE.Group();
  private queuedRigs: QueuedRig[] = [];

  // Exterior road cars & periodic Thief Snatch + Police Chase scene
  private cars: TrafficCar[] = [];
  private chaseGroup = new THREE.Group();
  private chaseVictim!: PersonRig;
  private chaseThief!: PersonRig;
  private chasePolice!: PersonRig;
  private chaseLootBag!: THREE.Mesh;
  private chaseSirenRed!: THREE.Mesh;
  private chaseSirenBlue!: THREE.Mesh;
  private chaseTimer = 6.0;
  private chaseActive = false;
  private chaseProgress = 0;

  // Dynamic live-updating benchtop station monitors & docked tool refs
  private hotAirLcd!: LiveLCD;
  private multimeterLcd!: LiveLCD;
  private dcPsuLcd!: LiveLCD;
  private oscCanvas!: HTMLCanvasElement;
  private oscCtx!: CanvasRenderingContext2D;
  private oscTex!: THREE.CanvasTexture;
  private oscTimer = 0;
  private dcPowerActive = false;

  private dockedHotAirGroup = new THREE.Group();
  private dockedSolderingIronGroup = new THREE.Group();
  private microscopeHeadMat!: THREE.MeshStandardMaterial;
  private microscopeColor = '#e8edf2';
  private customShopName = '';
  private upperLightOn = true;
  private upperLedMats: THREE.MeshStandardMaterial[] = [];
  private upperAccentMat: THREE.MeshStandardMaterial | null = null;
  private upperBenchLights: THREE.PointLight[] = [];
  private openSignCanvas: HTMLCanvasElement | null = null;
  private openSignCtx: CanvasRenderingContext2D | null = null;
  private openSignTex: THREE.CanvasTexture | null = null;
  private openSignMat: THREE.MeshBasicMaterial | null = null;
  private floorTex: THREE.CanvasTexture | null = null;
  private signTex: THREE.CanvasTexture | null = null;
  private woodTex: THREE.CanvasTexture;
  private extraTextures: THREE.CanvasTexture[] = [];

  constructor(
    scene: THREE.Scene,
    maxAniso: number,
    hemiLight: THREE.HemisphereLight,
    keyLight: THREE.DirectionalLight,
    rimLight: THREE.DirectionalLight,
    initialTheme: StoreTheme,
  ) {
    this.scene = scene;
    this.maxAniso = maxAniso;
    this.hemiLight = hemiLight;
    this.keyLight = keyLight;
    this.rimLight = rimLight;
    this.currentTheme = initialTheme;

    this.woodTex = createDeskWoodTexture(maxAniso);

    this.floorMat = new THREE.MeshStandardMaterial({ roughness: 0.72, metalness: 0.04 });
    this.wallMat = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0.0 });
    this.tableTopMat = new THREE.MeshStandardMaterial({
      map: this.woodTex,
      roughness: 0.62,
      metalness: 0.08,
    });
    this.counterMat = new THREE.MeshStandardMaterial({ roughness: 0.72, metalness: 0.08 });
    this.awningMat = new THREE.MeshStandardMaterial({ roughness: 0.78 });
    this.sidewalkMat = new THREE.MeshStandardMaterial({ roughness: 0.92 });
    this.roadMat = new THREE.MeshStandardMaterial({ roughness: 0.95 });
    this.signMat = new THREE.MeshBasicMaterial();
    this.skyMat = new THREE.MeshBasicMaterial({ side: THREE.BackSide });

    this.buildTechnicianTable();
    this.buildMicroscope();
    this.buildLeftBenchTools();
    this.buildMiniUpperShelves();
    this.buildStoreRoom();
    this.buildWaitingAreaAndWaterFilter();
    this.buildGadgetShowcases();
    this.buildPedestrians();
    this.buildRoadTraffic();
    this.buildStreetChase();
    this.group.add(this.walkInGroup);
    this.group.add(this.queueGroup);

    this.scene.add(this.group);
    this.applyTheme(initialTheme);
  }

  private trackTex(tex: THREE.CanvasTexture): THREE.CanvasTexture {
    this.extraTextures.push(tex);
    return tex;
  }

  private buildTechnicianTable() {
    // Sleek matte-black anodized aluminum frame matching modern repair gantry table
    const blackSteel = new THREE.MeshStandardMaterial({
      color: '#14171c',
      roughness: 0.42,
      metalness: 0.72,
    });
    const drawerMat = new THREE.MeshStandardMaterial({
      color: '#1e232b',
      roughness: 0.5,
      metalness: 0.48,
    });
    const silverTrim = new THREE.MeshStandardMaterial({
      color: '#94a3b8',
      roughness: 0.25,
      metalness: 0.9,
    });

    // Wide heavy tabletop (top flush at y = 0.0, ESD mat sits cleanly at y = 0.04)
    const tableTop = new THREE.Mesh(
      new THREE.BoxGeometry(25.2, 0.55, 14.6),
      this.tableTopMat,
    );
    tableTop.position.set(0.2, -0.275, -0.2);
    tableTop.receiveShadow = true;
    tableTop.castShadow = true;
    this.group.add(tableTop);

    // Matte-black aluminum perimeter trim & front power-strip beam
    const frontStrip = new THREE.Mesh(new THREE.BoxGeometry(25.4, 0.58, 0.42), blackSteel);
    frontStrip.position.set(0.2, -0.32, 7.18);
    this.group.add(frontStrip);

    // Subtle socket modules + red master power rocker along front edge
    for (let i = -3; i <= 3; i++) {
      if (i === 0) continue;
      const sock = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.28, 0.08), drawerMat);
      sock.position.set(0.2 + i * 2.1, -0.32, 7.4);
      this.group.add(sock);
    }
    const rocker = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.24, 0.08),
      new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#dc2626', emissiveIntensity: 0.5 }),
    );
    rocker.position.set(-8.6, -0.32, 7.4);
    this.group.add(rocker);

    // Dual under-desk 3-drawer rolling steel pedestals (left & right)
    const cabH = Math.abs(TABLE_FLOOR_Y) - 1.15;
    [-9.2, 9.6].forEach((cx) => {
      const cab = new THREE.Mesh(new THREE.BoxGeometry(5.6, cabH, 10.6), blackSteel);
      cab.position.set(cx, TABLE_FLOOR_Y + cabH / 2 + 0.1, 0.4);
      cab.castShadow = true;
      cab.receiveShadow = true;
      this.group.add(cab);

      // Riser column linking pedestal to benchtop
      const riser = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.72, 1.5), blackSteel);
      riser.position.set(cx, -0.82, 0.4);
      this.group.add(riser);

      // 3 sleek recessed drawer faces + slim brushed handles on front side
      for (let d = 0; d < 3; d++) {
        const dy = TABLE_FLOOR_Y + 0.95 + d * 1.25;
        if (cx > 0 && d === 2) {
          // Slidable top-right table drawer where queued customer phones are stored
          const drw = new THREE.Group();
          drw.position.set(cx, dy, 5.75);
          this.drawerBaseZ = 5.75;

          const face = new THREE.Mesh(new THREE.BoxGeometry(4.95, 1.04, 0.18), drawerMat);
          const handle = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.1, 0.14), silverTrim);
          handle.position.set(0, 0.22, 0.13);

          // Interior drawer tray walls + felt bottom mat for resting queued phones
          const trayMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.9 });
          const trayFloor = new THREE.Mesh(new THREE.BoxGeometry(4.75, 0.1, 3.6), trayMat);
          trayFloor.position.set(0, -0.42, -1.85);
          const trayL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.78, 3.6), blackSteel);
          trayL.position.set(-2.32, -0.08, -1.85);
          const trayR = trayL.clone();
          trayR.position.x = 2.32;
          const trayBack = new THREE.Mesh(new THREE.BoxGeometry(4.75, 0.78, 0.12), blackSteel);
          trayBack.position.set(0, -0.08, -3.6);

          this.drawerStoredPhonesGroup.position.set(0, -0.3, -1.65);
          drw.add(face, handle, trayFloor, trayL, trayR, trayBack, this.drawerStoredPhonesGroup);
          this.rightTopDrawerGroup = drw;
          this.group.add(drw);
        } else {
          const face = new THREE.Mesh(new THREE.BoxGeometry(4.95, 1.04, 0.18), drawerMat);
          face.position.set(cx, dy, 5.75);
          const handle = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.1, 0.14), silverTrim);
          handle.position.set(cx, dy + 0.22, 5.88);
          this.group.add(face, handle);
        }
      }
    });

    // Build reusable 3D animated handover phone mesh (carried from customer to microscope / drawer)
    const hpBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.14, 1.85),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.25, metalness: 0.7 }),
    );
    const hpScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.84, 1.7),
      new THREE.MeshBasicMaterial({ color: '#38bdf8' }),
    );
    hpScreen.rotation.x = -Math.PI / 2;
    hpScreen.position.y = 0.075;
    this.handoverPhoneGroup.add(hpBody, hpScreen);
    this.handoverPhoneGroup.visible = false;
    this.group.add(this.handoverPhoneGroup);

    // Twin horizontal cross-brace rails linking left & right pedestals
    [TABLE_FLOOR_Y + 0.65, -1.65].forEach((ry) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(13.8, 0.34, 0.38), blackSteel);
      rail.position.set(0.2, ry, -3.9);
      this.group.add(rail);
    });
  }

  /**
   * Trinocular stereo microscope matching the reference workbench design:
   * - Slate-grey digital base housing with glowing green status readout
   * - Vertical chrome support pillar & rear focus slide column
   * - Customizable-color binocular head housing + side knurled focus knobs
   * - Black objective lens cylinder + LED ring light + cobalt-blue HDMI camera on top
   * - Flanked by dual soldering iron stands with brass tip sponges & an anodized screwdriver rack
   */
  private buildMicroscope() {
    const scope = new THREE.Group();
    scope.position.set(0.25, 0.0, -5.35);
    scope.scale.setScalar(1.36);

    const darkMetal = new THREE.MeshStandardMaterial({
      color: '#171c24',
      roughness: 0.42,
      metalness: 0.72,
    });
    const baseSlate = new THREE.MeshStandardMaterial({
      color: '#475569',
      roughness: 0.45,
      metalness: 0.45,
    });
    this.microscopeHeadMat = new THREE.MeshStandardMaterial({
      color: this.microscopeColor,
      roughness: 0.34,
      metalness: 0.16,
    });
    const chrome = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      roughness: 0.16,
      metalness: 0.94,
    });

    // Compact grey digital base unit under microscope
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.62, 1.7), baseSlate);
    base.position.set(0, 0.31, -0.05);
    base.castShadow = true;
    base.receiveShadow = true;
    scope.add(base);

    const baseReadout = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 0.28),
      new THREE.MeshBasicMaterial({ color: '#064e3b' }),
    );
    baseReadout.position.set(-0.2, 0.36, 0.81);
    scope.add(baseReadout);

    // Dual vertical rear columns (chrome main post + dark focus rail)
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 4.45, 16), chrome);
    pillar.position.set(0.45, 2.52, -0.45);
    pillar.castShadow = true;
    const rackPost = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 3.6, 14), darkMetal);
    rackPost.position.set(-0.05, 2.15, -0.42);
    scope.add(pillar, rackPost);

    // Precision focus carriage + large knurled side adjustment knobs (matching photo)
    const focusBlock = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.88, 0.82), this.microscopeHeadMat);
    focusBlock.position.set(0, 3.45, 0.35);
    focusBlock.castShadow = true;
    scope.add(focusBlock);

    [-0.64, 0.64].forEach((kx) => {
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.24, 18), darkMetal);
      knob.rotation.z = Math.PI / 2;
      knob.position.set(kx, 3.45, 0.25);
      scope.add(knob);
    });

    // Main optical body (wide tapered prism housing + lower objective turret)
    const prismBody = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.88, 1.15), this.microscopeHeadMat);
    prismBody.position.set(0, 3.48, 1.18);
    prismBody.castShadow = true;
    const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.44, 0.85, 20), darkMetal);
    turret.position.set(0, 2.75, 1.32);
    turret.castShadow = true;
    scope.add(prismBody, turret);

    // Glowing LED ring light collar underneath objective lens
    const ledRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.46, 0.075, 12, 24),
      new THREE.MeshBasicMaterial({ color: '#e0f2fe' }),
    );
    ledRing.rotation.x = Math.PI / 2;
    ledRing.position.set(0, 2.28, 1.32);
    scope.add(ledRing);

    // Twin angled binocular eyepieces (customizable collar + rubber eye cups)
    [-0.36, 0.36].forEach((ex) => {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.92, 16), this.microscopeHeadMat);
      tube.position.set(ex, 4.02, 1.72);
      tube.rotation.x = 0.72;
      tube.castShadow = true;
      scope.add(tube);

      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.17, 0.36, 16), darkMetal);
      cup.position.set(ex, 4.42, 2.08);
      cup.rotation.x = 0.72;
      scope.add(cup);
    });

    // Top trinocular camera column + cobalt-blue anodized HDMI camera cube (as in photo)
    const camCol = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 1.05, 16), darkMetal);
    camCol.position.set(0, 4.35, 1.12);
    const camCube = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.52, 0.64),
      new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.32, metalness: 0.55 }),
    );
    camCube.position.set(0, 5.05, 1.12);
    camCube.castShadow = true;
    scope.add(camCol, camCube);

    this.group.add(scope);

    // Left & Right Soldering Iron Stands flanking the microscope (as in reference photo)
    [
      { x: -3.45, z: -5.55, gripCol: '#0284c7', rotY: 0.22 },
      { x: 4.15, z: -5.45, gripCol: '#0ea5e9', rotY: -0.25 },
    ].forEach((st) => {
      const holder = new THREE.Group();
      holder.position.set(st.x, 0, st.z);
      holder.rotation.y = st.rotY;

      const tray = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.22, 1.45), darkMetal);
      tray.position.y = 0.11;
      tray.castShadow = true;
      const sponge = new THREE.Mesh(
        new THREE.BoxGeometry(0.76, 0.08, 0.72),
        new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.88 }),
      );
      sponge.position.set(0, 0.24, 0.18);
      const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.75, 12), darkMetal);
      funnel.position.set(0, 0.48, -0.32);
      funnel.rotation.x = 0.55;
      const ironTip = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.055, 1.45, 10), chrome);
      ironTip.position.set(0, 0.82, -0.05);
      ironTip.rotation.x = 0.78;
      const ironGrip = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.1, 0.95, 12),
        new THREE.MeshStandardMaterial({ color: st.gripCol, roughness: 0.45 }),
      );
      ironGrip.position.set(0, 1.38, 0.52);
      ironGrip.rotation.x = 0.78;

      holder.add(tray, sponge, funnel, ironTip, ironGrip);
      this.group.add(holder);
    });

    // Precision Anodized Screwdriver Carousel Rack on upper-right edge beside mat (as in photo)
    const rack = new THREE.Group();
    rack.position.set(7.65, 0.0, -3.55);
    rack.rotation.y = -0.18;
    const rackBase = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.22, 1.2), darkMetal);
    rackBase.position.y = 0.11;
    rackBase.castShadow = true;
    const rackTop = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.12, 1.1), darkMetal);
    rackTop.position.y = 1.15;
    [-1.12, 1.12].forEach((px) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.1, 10), chrome);
      post.position.set(px, 0.62, 0);
      rack.add(post);
    });
    const driverColors = ['#dc2626', '#0284c7', '#475569', '#0ea5e9', '#94a3b8'];
    driverColors.forEach((col, i) => {
      const dx = -0.84 + i * 0.42;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 1.15, 8), chrome);
      shaft.position.set(dx, 0.78, 0.15);
      const handle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.095, 1.05, 12),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.38, metalness: 0.45 }),
      );
      handle.position.set(dx, 1.72, 0.15);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.18, 12), darkMetal);
      cap.position.set(dx, 2.28, 0.15);
      rack.add(shaft, handle, cap);
    });
    rack.add(rackBase, rackTop);
    this.group.add(rack);
  }

  /**
   * All core repair instruments grounded on the LEFT side of the table:
   * - Hot Air Rework Station + resting wand + hose
   * - Benchtop Digital Multimeter
   * - Soldering Iron Station + brass sponge cup + iron stand
   * - Solder wire spool, rosin flux jar, precision screwdriver rack
   */
  private buildLeftBenchTools() {
    const casingMat = new THREE.MeshStandardMaterial({
      color: '#1f2630',
      roughness: 0.48,
      metalness: 0.35,
    });
    const darkTrim = new THREE.MeshStandardMaterial({
      color: '#0f141c',
      roughness: 0.6,
      metalness: 0.25,
    });
    const chrome = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      metalness: 0.92,
      roughness: 0.2,
    });

    // 1) Hot Air Rework Station (back-left)
    const hotAirBox = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.55, 2.0), casingMat);
    hotAirBox.position.set(-9.6, 0.775, -4.6);
    hotAirBox.castShadow = true;
    hotAirBox.receiveShadow = true;
    this.hotAirLcd = createLiveLCD(this.maxAniso);
    drawLiveLCD(this.hotAirLcd, '355°C', 'AIR 65% READY', '#fb923c', '#18100a');
    const haScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.45, 0.72),
      new THREE.MeshBasicMaterial({ map: this.hotAirLcd.tex }),
    );
    haScreen.position.set(-9.95, 0.95, -3.59);
    const haKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.2, 16), chrome);
    haKnob.rotation.x = Math.PI / 2;
    haKnob.position.set(-8.75, 0.85, -3.56);

    // Hot air side cradle + removable resting wand (hides when ghost hand picks it up!)
    const haCradle = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.85, 1.1), darkTrim);
    haCradle.position.set(-8.02, 0.425, -4.5);
    const haWand = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 2.2, 14), darkTrim);
    haWand.position.set(-8.02, 1.05, -4.35);
    haWand.rotation.x = 0.52;
    const haNozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 0.75, 12), chrome);
    haNozzle.position.set(-8.02, 0.35, -3.72);
    haNozzle.rotation.x = 0.52;
    this.dockedHotAirGroup.add(haWand, haNozzle);
    this.group.add(hotAirBox, haScreen, haKnob, haCradle, this.dockedHotAirGroup);

    // 2) Soldering Iron Station (mid-left)
    const solBox = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.32, 1.85), casingMat);
    solBox.position.set(-9.7, 0.66, -1.85);
    solBox.castShadow = true;
    const solLcd = this.trackTex(
      createStationLCDTexture('360°C', 'SOLDER READY', '#38bdf8', '#0a141d', this.maxAniso),
    );
    const solScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.38, 0.66),
      new THREE.MeshBasicMaterial({ map: solLcd }),
    );
    solScreen.position.set(-9.95, 0.78, -0.91);
    const solDial = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.18, 16), chrome);
    solDial.rotation.x = Math.PI / 2;
    solDial.position.set(-8.92, 0.68, -0.9);

    // Brass tip cleaner sponge cup & resting soldering iron stand
    const brassCup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.34, 0.42, 16),
      new THREE.MeshStandardMaterial({ color: '#d4af37', metalness: 0.85, roughness: 0.3 }),
    );
    brassCup.position.set(-7.95, 0.21, -2.05);
    const ironStand = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.22, 1.15), darkTrim);
    ironStand.position.set(-7.95, 0.11, -1.0);
    const ironBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.025, 1.85, 10), chrome);
    ironBarrel.position.set(-7.95, 0.72, -1.02);
    ironBarrel.rotation.x = -0.6;
    const ironGrip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.1, 0.9, 12),
      new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.55 }),
    );
    ironGrip.position.set(-7.95, 1.15, -0.62);
    ironGrip.rotation.x = -0.6;
    this.dockedSolderingIronGroup.add(ironBarrel, ironGrip);
    this.group.add(solBox, solScreen, solDial, brassCup, ironStand, this.dockedSolderingIronGroup);

    // 3) Benchtop Digital Multimeter (front-left angled toward tech)
    const meterGroup = new THREE.Group();
    meterGroup.position.set(-9.35, 0.0, 1.35);
    meterGroup.rotation.y = 0.28;
    const meterBody = new THREE.Mesh(
      new THREE.BoxGeometry(2.55, 1.15, 1.8),
      new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.48, metalness: 0.1 }),
    );
    meterBody.position.y = 0.575;
    meterBody.castShadow = true;
    this.multimeterLcd = createLiveLCD(this.maxAniso);
    drawLiveLCD(this.multimeterLcd, 'READY', 'DIODE · Ω', '#34d399', '#0b1914');
    const mScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.55, 0.7),
      new THREE.MeshBasicMaterial({ map: this.multimeterLcd.tex }),
    );
    mScreen.position.set(0, 0.76, 0.91);
    const jackRed = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.12, 12),
      new THREE.MeshStandardMaterial({ color: '#ef4444' }),
    );
    jackRed.rotation.x = Math.PI / 2;
    jackRed.position.set(0.5, 0.28, 0.92);
    const jackBlk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.12, 12),
      darkTrim,
    );
    jackBlk.rotation.x = Math.PI / 2;
    jackBlk.position.set(0.82, 0.28, 0.92);
    meterGroup.add(meterBody, mScreen, jackRed, jackBlk);
    this.group.add(meterGroup);

    // 4) Solder Wire Spool & Rosin Flux Tin & Screwdriver Rack
    const spool = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.55, 0.85, 16),
      new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.45 }),
    );
    spool.position.set(-7.95, 0.425, 0.5);
    spool.castShadow = true;
    const solderCore = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.58, 16), chrome);
    solderCore.position.set(-7.95, 0.425, 0.5);
    const fluxJar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 0.4, 16),
      new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.35, metalness: 0.2 }),
    );
    fluxJar.position.set(-7.85, 0.2, 1.85);
    this.group.add(spool, solderCore, fluxJar);

    const stand = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 0.24, 0.85),
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.55 }),
    );
    stand.position.set(-8.8, 0.12, 3.65);
    this.group.add(stand);
    ['#ef4444', '#f59e0b', '#3b82f6', '#10b981'].forEach((c, i) => {
      const driver = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.085, 1.35, 10),
        new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 }),
      );
      driver.position.set(-9.4 + i * 0.4, 0.82, 3.65);
      this.group.add(driver);
    });
  }

  /**
   * Left and Right mini upper shelves mounted along the outer sides of the repair table:
   * - Left Mini Upper Shelf: Digital Oscilloscope + DC Power Supply readout
   * - Right Mini Upper Shelf: SMD Parts Drawer Cabinet + UV Lamp + IPA alcohol bottle
   */
  private buildMiniUpperShelves() {
    const blackFrame = new THREE.MeshStandardMaterial({
      color: '#14171c',
      roughness: 0.42,
      metalness: 0.72,
    });
    const shelfMat = new THREE.MeshStandardMaterial({
      color: '#1e242c',
      roughness: 0.48,
      metalness: 0.55,
    });
    const chrome = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      metalness: 0.9,
      roughness: 0.22,
    });

    // === FULL-WIDTH MATTE-BLACK GANTRY FRAME ===
    const canopyY = 8.45;
    const gantryBackZ = -6.75;
    const gantryFrontZ = 1.6;
    const leftX = -11.9;
    const rightX = 12.3;

    // 4 outer vertical extrusion columns + 2 rear inner pillars (framing open center!)
    [
      [leftX, gantryBackZ],
      [leftX, gantryFrontZ],
      [rightX, gantryBackZ],
      [rightX, gantryFrontZ],
      [-7.25, gantryBackZ],
      [7.65, gantryBackZ],
    ].forEach(([px, pz]) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.32, canopyY, 0.32), blackFrame);
      col.position.set(px, canopyY / 2, pz);
      col.castShadow = true;
      this.group.add(col);
    });

    // Top horizontal canopy frame box (open glowing underside)
    const headerFront = new THREE.Mesh(new THREE.BoxGeometry(24.55, 0.48, 0.36), blackFrame);
    headerFront.position.set(0.2, canopyY, gantryFrontZ);
    const headerBack = new THREE.Mesh(new THREE.BoxGeometry(24.55, 0.48, 0.36), blackFrame);
    headerBack.position.set(0.2, canopyY, gantryBackZ);
    const sideBeamL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.48, 8.7), blackFrame);
    sideBeamL.position.set(leftX, canopyY, (gantryBackZ + gantryFrontZ) / 2);
    const sideBeamR = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.48, 8.7), blackFrame);
    sideBeamR.position.set(rightX, canopyY, (gantryBackZ + gantryFrontZ) / 2);
    this.group.add(headerFront, headerBack, sideBeamL, sideBeamR);

    // 2 cross divider bars separating 3 large recessed overhead LED light panels
    [-4.1, 4.5].forEach((dx) => {
      const div = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 8.35), blackFrame);
      div.position.set(dx, canopyY - 0.08, (gantryBackZ + gantryFrontZ) / 2);
      this.group.add(div);
    });

    // 3 glowing white overhead LED panels + crisp emerald-green accent trim (toggleable!)
    this.upperLedMats = [];
    this.upperBenchLights = [];
    [-8.0, 0.2, 8.4].forEach((lx) => {
      const panelMat = new THREE.MeshStandardMaterial({
        color: '#f8fafc',
        emissive: '#e0f2fe',
        emissiveIntensity: 1.55,
        roughness: 0.22,
      });
      this.upperLedMats.push(panelMat);
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 7.6), panelMat);
      panel.rotation.x = Math.PI / 2;
      panel.position.set(lx, canopyY - 0.04, (gantryBackZ + gantryFrontZ) / 2);
      this.group.add(panel);

      // Actual downward workbench illumination light
      const pLight = new THREE.PointLight('#eef8ff', 14, 24, 1.4);
      pLight.position.set(lx, canopyY - 0.9, -1.6);
      this.group.add(pLight);
      this.upperBenchLights.push(pLight);
    });

    // Signature green LED accent strip around inner perimeter of canopy (from reference photo!)
    this.upperAccentMat = new THREE.MeshStandardMaterial({
      color: '#4ade80',
      emissive: '#22c55e',
      emissiveIntensity: 1.75,
      roughness: 0.3,
    });
    const stripFront = new THREE.Mesh(new THREE.BoxGeometry(23.8, 0.1, 0.12), this.upperAccentMat);
    stripFront.position.set(0.2, canopyY - 0.22, gantryFrontZ - 0.2);
    const stripBack = new THREE.Mesh(new THREE.BoxGeometry(23.8, 0.1, 0.12), this.upperAccentMat);
    stripBack.position.set(0.2, canopyY - 0.22, gantryBackZ + 0.2);
    const stripL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 8.0), this.upperAccentMat);
    stripL.position.set(leftX + 0.2, canopyY - 0.22, (gantryBackZ + gantryFrontZ) / 2);
    const stripR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 8.0), this.upperAccentMat);
    stripR.position.set(rightX - 0.2, canopyY - 0.22, (gantryBackZ + gantryFrontZ) / 2);
    this.group.add(stripFront, stripBack, stripL, stripR);

    // High slim rear monitor mounted cleanly near top under canopy (keeps lower center open for customers!)
    const monPole = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.2, 0.28), blackFrame);
    monPole.position.set(0.2, canopyY - 1.2, gantryBackZ + 0.08);
    const monBody = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.15, 0.22), blackFrame);
    monBody.position.set(0.2, canopyY - 1.95, gantryBackZ + 0.26);
    const monScreen = new THREE.Mesh(new THREE.PlaneGeometry(6.45, 1.82), this.signMat);
    monScreen.position.set(0.2, canopyY - 1.95, gantryBackZ + 0.39);
    // Tiny webcam pod centered above monitor
    const camPod = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.32, 16), chrome);
    camPod.rotation.x = Math.PI / 2;
    camPod.position.set(0.2, canopyY - 0.65, gantryBackZ + 0.26);
    this.group.add(monPole, monBody, monScreen, camPod);

    // === LEFT MULTI-TIER SHELVES (Oscilloscope + DC PSU + Upper Unit) ===
    [2.55, 5.25].forEach((sy) => {
      const s = new THREE.Mesh(new THREE.BoxGeometry(4.65, 0.2, 7.6), shelfMat);
      s.position.set(-9.6, sy, -2.55);
      s.castShadow = true;
      s.receiveShadow = true;
      this.group.add(s);
    });

    // Digital Oscilloscope on left upper shelf facing technician
    const scopeGroup = new THREE.Group();
    scopeGroup.position.set(-9.6, 2.65, -1.6);
    scopeGroup.rotation.y = 0.42;
    const scopeBody = new THREE.Mesh(
      new THREE.BoxGeometry(2.85, 1.85, 1.6),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.42, metalness: 0.1 }),
    );
    scopeBody.position.y = 0.925;
    scopeBody.castShadow = true;
    this.oscCanvas = document.createElement('canvas');
    this.oscCanvas.width = 512;
    this.oscCanvas.height = 320;
    this.oscCtx = this.oscCanvas.getContext('2d')!;
    this.oscTex = new THREE.CanvasTexture(this.oscCanvas);
    this.oscTex.colorSpace = THREE.SRGBColorSpace;
    this.oscTex.anisotropy = this.maxAniso;
    this.drawOscilloscopeFrame(0, false);
    void createOscilloscopeScreenTexture;
    const oscScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.75, 1.15),
      new THREE.MeshBasicMaterial({ map: this.oscTex }),
    );
    oscScreen.position.set(-0.4, 1.02, 0.81);
    scopeGroup.add(scopeBody, oscScreen);
    for (let i = 0; i < 4; i++) {
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.14, 12), blackFrame);
      knob.rotation.x = Math.PI / 2;
      knob.position.set(0.75 + (i % 2) * 0.36, 1.25 - Math.floor(i / 2) * 0.42, 0.84);
      scopeGroup.add(knob);
    }
    this.group.add(scopeGroup);

    // Compact DC Bench Power Supply on back of left upper shelf (LIVE digital readout!)
    const psu = new THREE.Mesh(
      new THREE.BoxGeometry(2.55, 1.45, 1.55),
      new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.5, metalness: 0.35 }),
    );
    psu.position.set(-9.65, 3.38, -4.6);
    psu.castShadow = true;
    this.dcPsuLcd = createLiveLCD(this.maxAniso);
    drawLiveLCD(this.dcPsuLcd, '0.00V', '0.00A · STBY', '#94a3b8', '#07180f');
    const psuScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.35, 0.65),
      new THREE.MeshBasicMaterial({ map: this.dcPsuLcd.tex }),
    );
    psuScreen.position.set(-9.65, 3.5, -3.81);
    this.group.add(psu, psuScreen);

    // Top-tier backup box on left gantry shelf
    const topLeftBox = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 1.65, 1.85),
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.45, metalness: 0.4 }),
    );
    topLeftBox.position.set(-9.6, 6.18, -3.1);
    this.group.add(topLeftBox);

    // === RIGHT MULTI-TIER SHELVES (Parts Drawer Cabinet + Ultrasonic/UV + IPA Bottle) ===
    [2.55, 5.25].forEach((sy) => {
      const s = new THREE.Mesh(new THREE.BoxGeometry(4.65, 0.2, 7.6), shelfMat);
      s.position.set(10.0, sy, -2.55);
      s.castShadow = true;
      s.receiveShadow = true;
      this.group.add(s);
    });

    // Anti-static SMD/IC Parts Drawer Cabinet (3 cols × 4 rows)
    const cabGroup = new THREE.Group();
    cabGroup.position.set(10.05, 2.65, -4.15);
    cabGroup.rotation.y = -0.35;
    const cabBody = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 2.25, 1.55),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.55 }),
    );
    cabBody.position.y = 1.125;
    cabBody.castShadow = true;
    cabGroup.add(cabBody);

    const drawerMat = new THREE.MeshStandardMaterial({
      color: '#94a3b8',
      roughness: 0.28,
      metalness: 0.15,
    });
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 3; c++) {
        const drw = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.42, 0.12), drawerMat);
        drw.position.set(-0.78 + c * 0.78, 0.34 + r * 0.52, 0.78);
        cabGroup.add(drw);
      }
    }
    this.group.add(cabGroup);

    // Upper-tier right tester rack
    const testerBox = new THREE.Mesh(
      new THREE.BoxGeometry(2.85, 1.4, 1.9),
      new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.42, metalness: 0.5 }),
    );
    testerBox.position.set(10.0, 6.05, -2.8);
    this.group.add(testerBox);

    // UV Curing Lamp / Mini Ultrasonic Cleaner on right shelf
    const uvBase = new THREE.Mesh(
      new THREE.BoxGeometry(2.0, 1.05, 1.55),
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.42 }),
    );
    uvBase.position.set(9.75, 3.17, -1.25);
    uvBase.castShadow = true;
    const uvGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.4, 0.28),
      new THREE.MeshBasicMaterial({ color: '#a855f7' }),
    );
    uvGlow.position.set(8.74, 3.23, -1.25);
    uvGlow.rotation.y = -Math.PI / 2;
    this.group.add(uvBase, uvGlow);

    // IPA Alcohol Dispenser Pump Bottle on lower right edge of bench
    const ipaBottle = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 1.25, 0.95),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.3 }),
    );
    ipaBottle.position.set(9.8, 0.625, 0.25);
    ipaBottle.castShadow = true;
    const ipaCap = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 14), chrome);
    ipaCap.position.set(9.8, 1.36, 0.25);
    this.group.add(ipaBottle, ipaCap);
  }

  public setUpperLightOn(on: boolean) {
    this.upperLightOn = on;
    for (const mat of this.upperLedMats) {
      mat.emissiveIntensity = on ? 1.55 : 0.0;
      mat.color.set(on ? '#f8fafc' : '#334155');
    }
    if (this.upperAccentMat) {
      this.upperAccentMat.emissiveIntensity = on ? 1.75 : 0.0;
      this.upperAccentMat.color.set(on ? '#4ade80' : '#1e293b');
    }
    for (const light of this.upperBenchLights) {
      light.intensity = on ? 14 : 0;
    }
  }

  public isUpperLightOn(): boolean {
    return this.upperLightOn;
  }

  public setShopOpen(open: boolean) {
    if (!this.openSignCtx || !this.openSignTex) return;
    const ctx = this.openSignCtx;
    ctx.fillStyle = open ? '#062016' : '#26080b';
    ctx.fillRect(0, 0, 512, 224);

    ctx.strokeStyle = open ? '#34d399' : '#f87171';
    ctx.lineWidth = 14;
    ctx.strokeRect(14, 14, 484, 196);

    ctx.fillStyle = open ? '#6ee7b7' : '#fca5a5';
    ctx.font = 'bold 104px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(open ? 'OPEN' : 'CLOSED', 256, 114);

    this.openSignTex.needsUpdate = true;
  }

  private buildStoreRoom() {
    // Interior tiled shop floor
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(54, 36), this.floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, TABLE_FLOOR_Y, -4);
    floor.receiveShadow = true;
    this.group.add(floor);

    // Side walls framing the local repair shop
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.8, 16, 28), this.wallMat);
    leftWall.position.set(-18.5, TABLE_FLOOR_Y + 8, -4);
    const rightWall = leftWall.clone();
    rightWall.position.x = 18.5;
    this.group.add(leftWall, rightWall);

    // Front glass storefront split around an OPEN CENTER-LEFT DOORWAY (x = -4.6 to +1.0)
    const frontKneeRight = new THREE.Mesh(new THREE.BoxGeometry(17.5, 3.6, 0.55), this.counterMat);
    frontKneeRight.position.set(9.75, TABLE_FLOOR_Y + 1.8, -12.5);
    const frontKneeLeft = new THREE.Mesh(new THREE.BoxGeometry(13.9, 3.6, 0.55), this.counterMat);
    frontKneeLeft.position.set(-11.55, TABLE_FLOOR_Y + 1.8, -12.5);
    this.group.add(frontKneeRight, frontKneeLeft);

    // Subtle welcome threshold mat inside doorway
    const welcomeMat = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 0.08, 2.1),
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.96 }),
    );
    welcomeMat.position.set(DOOR_CENTER_X, TABLE_FLOOR_Y + 0.04, -11.2);
    this.group.add(welcomeMat);

    // Hanging glowing OPEN / CLOSED storefront sign right beside the doorway
    this.openSignCanvas = document.createElement('canvas');
    this.openSignCanvas.width = 512;
    this.openSignCanvas.height = 224;
    this.openSignCtx = this.openSignCanvas.getContext('2d');
    this.openSignTex = new THREE.CanvasTexture(this.openSignCanvas);
    this.openSignTex.colorSpace = THREE.SRGBColorSpace;
    this.openSignTex.anisotropy = this.maxAniso;
    this.openSignMat = new THREE.MeshBasicMaterial({
      map: this.openSignTex,
      side: THREE.DoubleSide,
    });
    this.setShopOpen(true);
    const doorSignFrame = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 1.55, 0.16),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.4, metalness: 0.6 }),
    );
    doorSignFrame.position.set(3.2, TABLE_FLOOR_Y + 9.2, -12.18);
    const doorSignFace = new THREE.Mesh(new THREE.PlaneGeometry(3.15, 1.32), this.openSignMat);
    doorSignFace.position.set(3.2, TABLE_FLOOR_Y + 9.2, -12.08);
    this.group.add(doorSignFrame, doorSignFace);

    // Swung-open glass entrance door leaf
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#e0f2fe',
      roughness: 0.08,
      metalness: 0.1,
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
    });
    const windowGlassRight = new THREE.Mesh(new THREE.PlaneGeometry(17.2, 9.5), glassMat);
    windowGlassRight.position.set(9.75, TABLE_FLOOR_Y + 8.35, -12.4);
    const windowGlassLeft = new THREE.Mesh(new THREE.PlaneGeometry(13.6, 9.5), glassMat);
    windowGlassLeft.position.set(-11.55, TABLE_FLOOR_Y + 8.35, -12.4);
    this.group.add(windowGlassRight, windowGlassLeft);

    const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(3.6, 10.6, 0.14), glassMat);
    doorLeaf.position.set(1.0, TABLE_FLOOR_Y + 5.3, -10.8);
    doorLeaf.rotation.y = Math.PI * 0.42;
    this.group.add(doorLeaf);

    // Storefront mullions
    const mullionMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      metalness: 0.65,
      roughness: 0.35,
    });
    [-12.5, -4.6, 1.0, 9.5].forEach((mx) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.3, 10, 0.42), mullionMat);
      m.position.set(mx, TABLE_FLOOR_Y + 8.9, -12.4);
      this.group.add(m);
    });

    // Header beam above open doorway
    const header = new THREE.Mesh(new THREE.BoxGeometry(38, 2.2, 0.7), this.counterMat);
    header.position.set(0, TABLE_FLOOR_Y + 13.0, -12.5);
    this.group.add(header);

    // Overhead storefront awning
    const awning = new THREE.Mesh(new THREE.BoxGeometry(38, 1.4, 3.6), this.awningMat);
    awning.position.set(0, TABLE_FLOOR_Y + 13.8, -13.8);
    awning.rotation.x = 0.25;
    this.group.add(awning);

    // Overhead repair shop signboard
    const signBoard = new THREE.Mesh(new THREE.PlaneGeometry(13.5, 3.1), this.signMat);
    signBoard.position.set(1.2, TABLE_FLOOR_Y + 11.9, -11.9);
    this.group.add(signBoard);

    // Right-side retail wall display shelf with colorful phone accessory boxes
    const shelfMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.6 });
    const boxColors = ['#3b82f6', '#ef4444', '#f8fafc', '#10b981', '#f59e0b', '#6366f1'];
    [2.5, 5.2, 7.9].forEach((sy, rIdx) => {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.22, 11.5), shelfMat);
      shelf.position.set(17.4, TABLE_FLOOR_Y + sy, -4.5);
      this.group.add(shelf);
      for (let i = 0; i < 6; i++) {
        const box = new THREE.Mesh(
          new THREE.BoxGeometry(0.65, 1.35, 0.92),
          new THREE.MeshStandardMaterial({
            color: boxColors[(i + rIdx * 2) % boxColors.length],
            roughness: 0.55,
          }),
        );
        box.position.set(17.4, TABLE_FLOOR_Y + sy + 0.78, -9.2 + i * 1.85);
        this.group.add(box);
      }
    });

    // Exterior sidewalk & street right outside window and doorway
    const sidewalk = new THREE.Mesh(new THREE.PlaneGeometry(80, 10), this.sidewalkMat);
    sidewalk.rotation.x = -Math.PI / 2;
    sidewalk.position.set(0, TABLE_FLOOR_Y + 0.05, -17.5);
    this.group.add(sidewalk);

    const road = new THREE.Mesh(new THREE.PlaneGeometry(80, 18), this.roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, TABLE_FLOOR_Y - 0.08, -30);
    this.group.add(road);

    // Distant storefronts across the street
    const bldgMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.9 });
    for (let i = -3; i <= 3; i++) {
      const bh = 10 + (Math.abs(i * 37) % 7);
      const bldg = new THREE.Mesh(new THREE.BoxGeometry(7.2, bh, 4), bldgMat);
      bldg.position.set(i * 9.5, TABLE_FLOOR_Y + bh / 2 - 0.2, -39);
      this.group.add(bldg);
    }

    const sky = new THREE.Mesh(new THREE.SphereGeometry(62, 16, 12), this.skyMat);
    this.group.add(sky);
  }

  private buildPedestrians() {
    const shirtPalette = ['#e11d48', '#2563eb', '#16a34a', '#d97706', '#7c3aed', '#0d9488', '#ea580c'];
    const pantsPalette = ['#1e293b', '#334155', '#1d4ed8', '#3f3f46'];

    for (let i = 0; i < 7; i++) {
      const rig = createPersonRig(
        shirtPalette[i % shirtPalette.length],
        pantsPalette[i % pantsPalette.length],
        SKIN_TONES[i % SKIN_TONES.length],
      );
      const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
      const laneZ = dir === 1 ? -16.6 : -19.2;
      rig.group.position.set(-22 + i * 7.2, TABLE_FLOOR_Y, laneZ);
      rig.group.rotation.y = dir === 1 ? Math.PI / 2 : -Math.PI / 2;
      this.group.add(rig.group);
      this.pedestrians.push({
        ...rig,
        speed: 2.3 + (i % 3) * 0.65,
        dir,
        laneZ,
        phase: i * 1.4,
      });
    }
  }

  /**
   * Colorful waiting chairs inside the shop + public drinking water filter/dispenser + potted plant.
   */
  private buildWaitingAreaAndWaterFilter() {
    const chairColors = ['#f43f5e', '#14b8a6', '#0ea5e9', '#f59e0b'];
    const legMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.45, metalness: 0.72 });

    chairColors.forEach((col, i) => {
      const cx = 4.2 + i * 2.4;
      const cz = -9.6;
      const chair = new THREE.Group();
      chair.position.set(cx, TABLE_FLOOR_Y, cz);

      const cushionMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.62 });
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.24, 1.45), cushionMat);
      seat.position.set(0, 1.35, 0);
      seat.castShadow = true;
      seat.receiveShadow = true;

      const back = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.45, 0.22), cushionMat);
      back.position.set(0, 2.15, -0.62);
      back.castShadow = true;

      const legGeo = new THREE.CylinderGeometry(0.08, 0.08, 1.32, 8);
      [
        [-0.6, -0.55],
        [0.6, -0.55],
        [-0.6, 0.55],
        [0.6, 0.55],
      ].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(legGeo, legMat);
        leg.position.set(lx, 0.66, lz);
        chair.add(leg);
      });

      chair.add(seat, back);
      this.group.add(chair);
    });

    // Public Drinking Water Filter / Dispenser near waiting chairs & entrance
    const water = new THREE.Group();
    water.position.set(2.05, TABLE_FLOOR_Y, -10.2);

    const bodyWhite = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35, metalness: 0.12 });
    const cyanTrim = new THREE.MeshStandardMaterial({ color: '#06b6d4', roughness: 0.38, metalness: 0.2 });
    const bottleMat = new THREE.MeshPhysicalMaterial({
      color: '#38bdf8',
      roughness: 0.08,
      metalness: 0.05,
      transparent: true,
      opacity: 0.62,
    });

    const cabinet = new THREE.Mesh(new THREE.BoxGeometry(1.35, 3.1, 1.25), bodyWhite);
    cabinet.position.y = 1.55;
    cabinet.castShadow = true;

    const frontAccent = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.82, 0.12), cyanTrim);
    frontAccent.position.set(0, 2.45, 0.61);

    const dripTray = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.14, 0.38),
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.5, metalness: 0.5 }),
    );
    dripTray.position.set(0, 1.92, 0.72);

    // Hot (red) & Cold (blue) water taps
    const hotTap = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.22, 0.22),
      new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.3 }),
    );
    hotTap.position.set(-0.28, 2.32, 0.72);
    const coldTap = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.22, 0.22),
      new THREE.MeshStandardMaterial({ color: '#3b82f6', roughness: 0.3 }),
    );
    coldTap.position.set(0.28, 2.32, 0.72);

    // Inverted 20L purified blue water jug on top
    const jugNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.36, 16), bottleMat);
    jugNeck.position.y = 3.25;
    const jugBody = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 1.45, 20), bottleMat);
    jugBody.position.y = 4.12;
    const jugTop = new THREE.Mesh(new THREE.SphereGeometry(0.58, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), bottleMat);
    jugTop.position.y = 4.82;

    // Paper cup dispenser tube mounted on side
    const cupTube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.9, 12),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.3 }),
    );
    cupTube.position.set(0.78, 2.55, 0.1);

    water.add(cabinet, frontAccent, dripTray, hotTap, coldTap, jugNeck, jugBody, jugTop, cupTube);
    this.group.add(water);

    // Cheerful indoor potted plant beside left showcase
    const plant = new THREE.Group();
    plant.position.set(-14.4, TABLE_FLOOR_Y, -9.9);
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.48, 1.35, 14),
      new THREE.MeshStandardMaterial({ color: '#ea580c', roughness: 0.68 }),
    );
    pot.position.y = 0.68;
    const leafMat = new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.72 });
    const leafMat2 = new THREE.MeshStandardMaterial({ color: '#22c55e', roughness: 0.7 });
    [
      [0, 2.1, 0, 0.95, leafMat],
      [-0.45, 2.45, 0.25, 0.68, leafMat2],
      [0.48, 2.35, -0.2, 0.72, leafMat2],
      [0, 2.85, 0.1, 0.65, leafMat],
    ].forEach(([lx, ly, lz, r, mat]) => {
      const bush = new THREE.Mesh(new THREE.SphereGeometry(r as number, 10, 8), mat as THREE.Material);
      bush.position.set(lx as number, ly as number, lz as number);
      plant.add(bush);
    });
    plant.add(pot);
    this.group.add(plant);
  }

  /**
   * Two illuminated glass display showcases stocked with colorful smartphones, earbuds,
   * smartwatches, headphones, power banks, speakers, tablets, and boxed gadgets.
   */
  private buildGadgetShowcases() {
    const frameMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4, metalness: 0.65 });
    const baseMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.55 });
    const ledMat = new THREE.MeshBasicMaterial({ color: '#fef9c3' });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#e0f2fe',
      transparent: true,
      opacity: 0.16,
      roughness: 0.1,
      metalness: 0.1,
      depthWrite: false,
    });

    const gadgetColors = [
      '#38bdf8', '#f43f5e', '#10b981', '#f59e0b', '#a855f7', '#0ea5e9', '#ec4899', '#fbbf24',
    ];

    [-10.6, 14.5].forEach((sx, cabIdx) => {
      const cab = new THREE.Group();
      cab.position.set(sx, TABLE_FLOOR_Y, -10.3);

      const base = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.1, 1.9), baseMat);
      base.position.y = 1.05;
      cab.add(base);

      // Colorful LED brand plinth stripe
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(5.24, 0.18, 0.1),
        new THREE.MeshBasicMaterial({ color: cabIdx === 0 ? '#06b6d4' : '#f59e0b' }),
      );
      stripe.position.set(0, 1.85, 0.96);
      cab.add(stripe);

      // Top canopy + warm interior LED strip
      const top = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.35, 1.9), frameMat);
      top.position.y = 8.4;
      const led = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.08, 0.25), ledMat);
      led.position.set(0, 8.2, 0.15);
      cab.add(top, led);

      // Vertical corner posts
      [
        [-2.5, -0.85],
        [2.5, -0.85],
        [-2.5, 0.85],
        [2.5, 0.85],
      ].forEach(([px, pz]) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 6.2, 0.16), frameMat);
        post.position.set(px, 5.2, pz);
        cab.add(post);
      });

      // Clear glass enclosure
      const glass = new THREE.Mesh(new THREE.BoxGeometry(4.95, 6.1, 1.65), glassMat);
      glass.position.y = 5.2;
      cab.add(glass);

      // 3 interior display shelves loaded with colorful gadgets
      [3.5, 5.2, 6.8].forEach((sy, shelfIdx) => {
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.1, 1.5), glassMat);
        shelf.position.y = sy;
        cab.add(shelf);

        for (let g = 0; g < 6; g++) {
          const gx = -1.9 + g * 0.76;
          const col = gadgetColors[(g + shelfIdx * 3 + cabIdx * 2) % gadgetColors.length];
          const gMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.32, metalness: 0.35 });

          if (shelfIdx === 0) {
            // Standing colorful phone boxes + demo smartphones
            const box = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.15, 0.26), gMat);
            box.position.set(gx, sy + 0.62, -0.2);
            const screen = new THREE.Mesh(
              new THREE.PlaneGeometry(0.38, 0.76),
              new THREE.MeshBasicMaterial({ color: '#0f172a' }),
            );
            screen.position.set(gx, sy + 0.6, 0.35);
            const stand = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.82, 0.08), gMat);
            stand.position.set(gx, sy + 0.45, 0.3);
            stand.rotation.x = -0.2;
            cab.add(box, stand, screen);
          } else if (shelfIdx === 1) {
            // Mix of Bluetooth speakers, power banks & tablets
            if (g % 2 === 0) {
              const speaker = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.85, 14), gMat);
              speaker.position.set(gx, sy + 0.48, 0);
              cab.add(speaker);
            } else {
              const tablet = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.92, 0.12), gMat);
              tablet.position.set(gx, sy + 0.5, 0);
              cab.add(tablet);
            }
          } else {
            // Wireless earbuds cases, smartwatches & over-ear headphones
            if (g % 3 === 0) {
              const band = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.08, 10, 18, Math.PI), gMat);
              band.position.set(gx, sy + 0.55, 0);
              const earL = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 12), gMat);
              earL.rotation.z = Math.PI / 2;
              earL.position.set(gx - 0.3, sy + 0.5, 0);
              const earR = earL.clone();
              earR.position.x = gx + 0.3;
              cab.add(band, earL, earR);
            } else {
              const budCase = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.44, 0.3), gMat);
              budCase.position.set(gx, sy + 0.27, 0);
              cab.add(budCase);
            }
          }
        }
      });

      this.group.add(cab);
    });
  }

  /**
   * Two-lane street traffic: dashed white center markings + 6 colorful driving cars.
   */
  private buildRoadTraffic() {
    // Dashed centerline stripes
    const stripeMat = new THREE.MeshBasicMaterial({ color: '#e2e8f0' });
    for (let x = -36; x <= 36; x += 6) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 0.34), stripeMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(x, TABLE_FLOOR_Y - 0.04, -29.5);
      this.group.add(dash);
    }

    const carColors = ['#ef4444', '#3b82f6', '#f59e0b', '#10b981', '#8b5cf6', '#f8fafc'];
    const glassMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.18, metalness: 0.85 });
    const tireMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.9 });
    const headMat = new THREE.MeshBasicMaterial({ color: '#fef08a' });
    const tailMat = new THREE.MeshBasicMaterial({ color: '#ef4444' });

    carColors.forEach((col, i) => {
      const car = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.3, metalness: 0.5 });

      const chassis = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.05, 2.2), bodyMat);
      chassis.position.y = 1.05;
      const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(i % 2 === 0 ? 2.8 : 3.4, 0.95, 1.95),
        glassMat,
      );
      cabin.position.set(i % 2 === 0 ? -0.15 : -0.25, 1.98, 0);

      // Wheels
      const wheelGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.35, 12);
      wheelGeo.rotateX(Math.PI / 2);
      [
        [-1.55, 0.5, 1.08],
        [1.55, 0.5, 1.08],
        [-1.55, 0.5, -1.08],
        [1.55, 0.5, -1.08],
      ].forEach(([wx, wy, wz]) => {
        const w = new THREE.Mesh(wheelGeo, tireMat);
        w.position.set(wx, wy, wz);
        car.add(w);
      });

      // Headlights & Taillights
      [-0.75, 0.75].forEach((lz) => {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.28, 0.42), headMat);
        hl.position.set(2.42, 1.05, lz);
        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.28, 0.42), tailMat);
        tl.position.set(-2.42, 1.05, lz);
        car.add(hl, tl);
      });

      car.add(chassis, cabin);
      const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
      const laneZ = dir === 1 ? -25.2 : -33.8;
      car.position.set(-30 + i * 11.5, TABLE_FLOOR_Y - 0.08, laneZ);
      car.rotation.y = dir === 1 ? 0 : Math.PI;
      this.group.add(car);
      this.cars.push({ group: car, speed: 9.5 + (i % 3) * 3.1, dir });
    });
  }

  /**
   * Periodic sidewalk scene visible straight through the storefront windows:
   * a thief snatches a bright golden bag from a passerby and a police officer
   * sprints behind him with a flashing red/blue beacon!
   */
  private buildStreetChase() {
    this.chaseVictim = createPersonRig('#eab308', '#1e293b', SKIN_TONES[0], false);
    this.chaseThief = createPersonRig('#111827', '#09090b', SKIN_TONES[2], false);
    this.chasePolice = createPersonRig('#1e3a8a', '#0f172a', SKIN_TONES[1], false);

    // Thief red mask band
    const mask = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.2, 0.5),
      new THREE.MeshBasicMaterial({ color: '#dc2626' }),
    );
    mask.position.set(0, 3.15, 0.2);
    this.chaseThief.group.add(mask);

    // Police peaked cap + flashing red/blue shoulder sirens
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.44, 0.28, 12),
      new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.4 }),
    );
    cap.position.set(0, 3.68, 0);
    this.chaseSirenRed = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 8, 8),
      new THREE.MeshBasicMaterial({ color: '#ef4444' }),
    );
    this.chaseSirenRed.position.set(-0.36, 2.95, 0);
    this.chaseSirenBlue = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 8, 8),
      new THREE.MeshBasicMaterial({ color: '#38bdf8' }),
    );
    this.chaseSirenBlue.position.set(0.36, 2.95, 0);
    this.chasePolice.group.add(cap, this.chaseSirenRed, this.chaseSirenBlue);

    // Snatched golden loot bag
    this.chaseLootBag = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.56, 0.28),
      new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.4, metalness: 0.2 }),
    );

    this.chaseVictim.group.rotation.y = Math.PI / 2;
    this.chaseThief.group.rotation.y = Math.PI / 2;
    this.chasePolice.group.rotation.y = Math.PI / 2;

    this.chaseGroup.add(
      this.chaseVictim.group,
      this.chaseThief.group,
      this.chasePolice.group,
      this.chaseLootBag,
    );
    this.chaseGroup.visible = false;
    this.group.add(this.chaseGroup);
  }

  public applyTheme(theme: StoreTheme) {
    this.currentTheme = theme;
    const p = THEME_PALETTES[theme];

    this.scene.background = new THREE.Color(p.background);
    this.scene.fog = new THREE.FogExp2(p.fog, p.fogDensity);

    this.hemiLight.color.set(p.hemiSky);
    this.hemiLight.groundColor.set(p.hemiGround);
    this.hemiLight.intensity = p.hemiInt;
    this.keyLight.color.set(p.keyColor);
    this.keyLight.intensity = p.keyInt;
    this.rimLight.color.set(p.rimColor);
    this.rimLight.intensity = p.rimInt;

    this.floorTex?.dispose();
    this.floorTex = createShopFloorTexture(p.floorBase, p.floorGrout, this.maxAniso);
    this.floorMat.map = this.floorTex;
    this.floorMat.needsUpdate = true;

    this.wallMat.color.set(p.wallColor);
    this.tableTopMat.color.set(p.tableTopColor);
    this.counterMat.color.set(p.counterColor);
    this.awningMat.color.set(p.awningColor);
    this.sidewalkMat.color.set(p.sidewalkColor);
    this.roadMat.color.set(p.roadColor);
    this.skyMat.color.set(p.skyColor);

    this.signTex?.dispose();
    this.signTex = createStoreSignTexture(
      this.customShopName || p.signTitle,
      p.signSub,
      p.signBg,
      p.signText,
      p.signAccent,
      this.maxAniso,
    );
    this.signMat.map = this.signTex;
    this.signMat.needsUpdate = true;
  }

  public setMicroscopeColor(hex: string) {
    this.microscopeColor = hex;
    if (this.microscopeHeadMat) {
      this.microscopeHeadMat.color.set(hex);
    }
  }

  public setShopName(name: string) {
    this.customShopName = name.trim().toUpperCase();
    this.applyTheme(this.currentTheme);
  }

  public getTheme(): StoreTheme {
    return this.currentTheme;
  }

  public setHotAirWandDocked(docked: boolean) {
    this.dockedHotAirGroup.visible = docked;
  }

  public setSolderingIronDocked(docked: boolean) {
    this.dockedSolderingIronGroup.visible = docked;
  }

  public updateLiveMonitors(params: {
    hotAirTemp: number;
    hotAirFlow: number;
    isHeating: boolean;
    dcPowerOn: boolean;
    dcVoltage: number;
    dcCurrent: number;
    meterText: string;
    meterMode: string;
    meterStatus: 'normal' | 'short' | 'open' | 'low' | 'high' | 'ready';
  }) {
    this.dcPowerActive = params.dcPowerOn;
    drawLiveLCD(
      this.hotAirLcd,
      `${params.hotAirTemp}°C`,
      params.isHeating ? `AIR ${params.hotAirFlow}% · HEAT` : `AIR ${params.hotAirFlow}% · RDY`,
      params.isHeating ? '#f97316' : params.hotAirTemp > 420 ? '#ef4444' : '#fb923c',
      params.isHeating ? '#2d1408' : '#18100a',
    );

    const isOverload = params.dcPowerOn && params.dcCurrent >= 0.9;
    drawLiveLCD(
      this.dcPsuLcd,
      params.dcPowerOn ? `${params.dcCurrent.toFixed(2)}A` : '0.00V',
      params.dcPowerOn
        ? isOverload
          ? `${params.dcVoltage.toFixed(1)}V · OVER!`
          : `${params.dcVoltage.toFixed(2)}V · ON`
        : '0.00A · STBY',
      isOverload ? '#f87171' : params.dcPowerOn ? '#4ade80' : '#94a3b8',
      isOverload ? '#2b0b0b' : '#07180f',
    );

    const mColor =
      params.meterStatus === 'short' ||
      params.meterStatus === 'open' ||
      params.meterStatus === 'low' ||
      params.meterStatus === 'high'
        ? '#f87171'
        : params.meterStatus === 'normal'
          ? '#34d399'
          : '#6ee7b7';
    drawLiveLCD(
      this.multimeterLcd,
      params.meterText,
      params.meterMode.toUpperCase(),
      mColor,
      '#0b1914',
    );
  }

  private drawOscilloscopeFrame(phase: number, powered: boolean) {
    const ctx = this.oscCtx;
    ctx.fillStyle = '#071618';
    ctx.fillRect(0, 0, 512, 320);

    ctx.strokeStyle = 'rgba(45, 212, 191, 0.22)';
    ctx.lineWidth = 1.5;
    for (let x = 32; x < 480; x += 45) {
      ctx.beginPath();
      ctx.moveTo(x, 24);
      ctx.lineTo(x, 296);
      ctx.stroke();
    }
    for (let y = 24; y < 300; y += 34) {
      ctx.beginPath();
      ctx.moveTo(32, y);
      ctx.lineTo(480, y);
      ctx.stroke();
    }

    // CH1 PWM square wave (flat when DC power off, live scrolling when ON)
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 4;
    ctx.beginPath();
    if (powered) {
      const shift = (phase * 65) % 74;
      for (let i = -1; i < 8; i++) {
        const x0 = 36 + i * 74 - shift;
        ctx.lineTo(x0, 128);
        ctx.lineTo(x0, 72);
        ctx.lineTo(x0 + 36, 72);
        ctx.lineTo(x0 + 36, 128);
      }
    } else {
      ctx.moveTo(32, 118);
      ctx.lineTo(480, 118);
    }
    ctx.stroke();

    // CH2 ripple sine wave
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    for (let x = 36; x <= 476; x += 4) {
      const y = powered ? 212 + Math.sin((x - 36) * 0.055 - phase * 6) * 30 : 212;
      if (x === 36) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 18px "JetBrains Mono", monospace';
    ctx.fillText(powered ? 'CH1 1.8V  25MHz' : 'CH1 STANDBY', 38, 286);
    ctx.fillStyle = '#22d3ee';
    ctx.fillText(powered ? 'CH2 3.9V  LIVE' : 'CH2 0.0V', 298, 286);
    this.oscTex.needsUpdate = true;
  }

  private rebuildGreetingSprite(lang: 'en' | 'bn') {
    if (this.greetingTex) {
      this.greetingTex.dispose();
      this.greetingTex = null;
    }
    const text = lang === 'bn' ? 'আসসালামু আলাইকুম!' : 'Assalamu Alaikum!';
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 140;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.roundRect(12, 12, 488, 102, 28);
    ctx.fill();
    ctx.stroke();

    // Pointer tail
    ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
    ctx.beginPath();
    ctx.moveTo(234, 112);
    ctx.lineTo(256, 134);
    ctx.lineTo(278, 112);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ecfdf5';
    ctx.font =
      lang === 'bn'
        ? 'bold 44px "Noto Sans Bengali", sans-serif'
        : 'bold 42px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 64);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.greetingTex = tex;

    if (!this.greetingSprite) {
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
      const sp = new THREE.Sprite(mat);
      sp.scale.set(2.35, 0.64, 1);
      sp.position.set(0, 4.15, 0.15);
      sp.renderOrder = 60;
      this.greetingSprite = sp;
    } else {
      const mat = this.greetingSprite.material as THREE.SpriteMaterial;
      mat.map = tex;
      mat.needsUpdate = true;
    }
  }

  public setLanguage(lang: 'en' | 'bn') {
    this.currentLang = lang;
    if (this.greetingSprite) {
      this.rebuildGreetingSprite(lang);
    }
  }

  public showWalkInCustomer(shirtColor: string) {
    if (this.walkInMeshParts) {
      this.walkInGroup.remove(this.walkInMeshParts.group);
    }
    const skin = SKIN_TONES[Math.floor(Math.random() * SKIN_TONES.length)];
    const rig = createPersonRig(shirtColor, '#1f2937', skin, true);
    this.rebuildGreetingSprite(this.currentLang);
    if (this.greetingSprite) {
      this.greetingSprite.visible = true;
      rig.group.add(this.greetingSprite);
    }
    // Walk straight up from the sidewalk through the CENTER-LEFT doorway right behind the table!
    rig.group.position.set(DOOR_CENTER_X, TABLE_FLOOR_Y, -16.8);
    rig.group.rotation.y = 0;
    this.walkInGroup.add(rig.group);
    this.walkInMeshParts = rig;
    this.walkInState = 'entering';
  }

  public dismissWalkInCustomer() {
    if (this.walkInMeshParts) {
      if (this.greetingSprite) this.greetingSprite.visible = false;
      this.walkInState = 'leaving';
    }
  }

  /**
   * Plays a crisp 3D handover animation: customer extends their phone, hands it off,
   * and the animated phone travels either under the microscope ('microscope') or into
   * the sliding right-side under-desk table drawer ('drawer').
   */
  public startHandoverAnimation(mode: 'microscope' | 'drawer', onComplete?: () => void) {
    if (this.greetingSprite) this.greetingSprite.visible = false;
    if (this.walkInMeshParts) {
      this.walkInState = 'handing_over';
      this.walkInMeshParts.leftArm.rotation.x = -1.35;
      if (this.walkInMeshParts.heldPhone) {
        this.walkInMeshParts.heldPhone.visible = false;
      }
    }

    const start = CUSTOMER_HAND_POS.clone();
    const points =
      mode === 'microscope'
        ? [
            start,
            new THREE.Vector3(-0.4, 2.9, -3.2),
            new THREE.Vector3(0.15, 1.8, -0.8),
            new THREE.Vector3(0.15, 0.36, 0.0),
          ]
        : [
            start,
            new THREE.Vector3(2.8, 3.0, -2.5),
            new THREE.Vector3(7.4, 2.2, 2.6),
            new THREE.Vector3(9.6, 0.1, 7.3),
            new THREE.Vector3(9.6, -1.75, 7.5),
          ];

    this.handoverPhoneGroup.position.copy(start);
    this.handoverPhoneGroup.rotation.set(0.2, 0.1, 0);
    this.handoverPhoneGroup.visible = true;

    if (mode === 'drawer') {
      this.drawerTargetOpen = 1;
    }

    this.handoverAnim = {
      mode,
      t: 0,
      duration: mode === 'microscope' ? 1.05 : 1.55,
      points,
      onComplete,
      completed: false,
    };
  }

  public setDrawerViewOpen(open: boolean) {
    this.drawerManualOpen = open;
    this.drawerTargetOpen = open ? 1 : 0;
  }

  private createDrawerTagSprite(name: string): THREE.Sprite {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(4, 4, 248, 56, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 26px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name.slice(0, 12), 128, 32);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(1.55, 0.38, 1);
    sp.renderOrder = 40;
    return sp;
  }

  /**
   * Renders up to 4 queued jobs:
   * - Customers given 15m/30m (`seated: true`) physically sit on the colorful shop waiting chairs.
   * - Customers given 1h/2h (`seated: false`) leave the shop and return later while their phone stays safely in the table drawer!
   * - ALL queued phones appear with crisp 3D bodies, camera bumps, and name tags inside the right-side table drawer.
   */
  public syncWaitingQueue(
    customers: Array<{ id: string; shirtColor: string; name?: string; seated?: boolean }>,
  ) {
    const visible = customers.slice(0, 4);
    const seatedCustomers = visible.filter((c) => c.seated !== false);
    const keepSeatedIds = new Set(seatedCustomers.map((c) => c.id));

    this.queuedRigs = this.queuedRigs.filter((qr) => {
      if (!keepSeatedIds.has(qr.id)) {
        this.queueGroup.remove(qr.rig.group);
        return false;
      }
      return true;
    });

    seatedCustomers.forEach((c, idx) => {
      const existing = this.queuedRigs.find((q) => q.id === c.id);
      if (existing) {
        existing.slotIndex = idx;
      } else {
        const skin = SKIN_TONES[idx % SKIN_TONES.length];
        const rig = createPersonRig(c.shirtColor, '#273241', skin, false);
        const cx = 4.2 + idx * 2.4;
        // Sit nicely on colorful waiting chair cushion
        rig.group.position.set(cx, TABLE_FLOOR_Y + 0.15, -9.35);
        rig.group.rotation.y = 0;
        rig.leftLeg.rotation.x = -1.35;
        rig.rightLeg.rotation.x = -1.35;
        rig.leftLeg.position.y = 0.85;
        rig.rightLeg.position.y = 0.85;
        rig.leftLeg.position.z = 0.42;
        rig.rightLeg.position.z = 0.42;
        this.queueGroup.add(rig.group);
        this.queuedRigs.push({ id: c.id, shirtColor: c.shirtColor, rig, slotIndex: idx, seated: true });
      }
    });

    // Mirror ALL queued jobs (both seated & departed 1h/2h) as detailed labeled phones inside the right table drawer
    while (this.drawerStoredPhonesGroup.children.length > 0) {
      const ch = this.drawerStoredPhonesGroup.children[0];
      this.drawerStoredPhonesGroup.remove(ch);
    }
    visible.forEach((c, idx) => {
      const phoneUnit = new THREE.Group();
      const chassis = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.14, 1.82),
        new THREE.MeshStandardMaterial({ color: c.shirtColor, roughness: 0.3, metalness: 0.55 }),
      );
      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.82, 1.66),
        new THREE.MeshBasicMaterial({ color: '#0f172a' }),
      );
      screen.rotation.x = -Math.PI / 2;
      screen.position.y = 0.075;
      const bump = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.06, 0.32),
        new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.25, metalness: 0.8 }),
      );
      bump.position.set(-0.24, 0.08, -0.58);
      phoneUnit.add(chassis, screen, bump);

      if (c.name) {
        const tag = this.createDrawerTagSprite(c.name);
        tag.position.set(0, 0.38, 0);
        phoneUnit.add(tag);
      }

      const col = idx % 2;
      const row = Math.floor(idx / 2);
      phoneUnit.position.set(-1.05 + col * 2.1, 0.08, -0.65 + row * 1.45);
      this.drawerStoredPhonesGroup.add(phoneUnit);
    });
  }

  public update(dt: number, elapsed: number) {
    // Live scrolling oscilloscope trace (~12fps)
    this.oscTimer += dt;
    if (this.oscTimer >= 0.085) {
      this.oscTimer = 0;
      this.drawOscilloscopeFrame(elapsed, this.dcPowerActive);
    }

    // Animate continuous street passersby
    for (const ped of this.pedestrians) {
      ped.group.position.x += ped.dir * ped.speed * dt;
      if (ped.dir === 1 && ped.group.position.x > 28) ped.group.position.x = -28;
      if (ped.dir === -1 && ped.group.position.x < -28) ped.group.position.x = 28;

      const swing = Math.sin(elapsed * (ped.speed * 2.4) + ped.phase) * 0.42;
      ped.leftLeg.rotation.x = swing;
      ped.rightLeg.rotation.x = -swing;
      ped.leftArm.rotation.x = -swing * 0.7;
      ped.rightArm.rotation.x = swing * 0.7;
    }

    // Animate incoming customer physically walking straight INTO the shop right behind the table!
    if (this.walkInMeshParts) {
      const cust = this.walkInMeshParts;
      const p = cust.group.position;
      if (this.walkInState === 'entering') {
        if (p.z < -7.6) {
          p.z = Math.min(-7.6, p.z + dt * 4.4);
          cust.group.rotation.y = THREE.MathUtils.damp(cust.group.rotation.y, 0, 7, dt);
        } else {
          this.walkInState = 'waiting';
        }
        const s = Math.sin(elapsed * 7.5) * 0.42;
        cust.leftLeg.rotation.x = s;
        cust.rightLeg.rotation.x = -s;
      } else if (this.walkInState === 'waiting') {
        cust.group.rotation.y = THREE.MathUtils.damp(cust.group.rotation.y, 0.15, 6, dt);
        cust.leftLeg.rotation.x = THREE.MathUtils.damp(cust.leftLeg.rotation.x, 0, 8, dt);
        cust.rightLeg.rotation.x = THREE.MathUtils.damp(cust.rightLeg.rotation.x, 0, 8, dt);
        cust.rightArm.rotation.z = -2.25 + Math.sin(elapsed * 4.6) * 0.25;
      } else if (this.walkInState === 'handing_over') {
        cust.group.rotation.y = THREE.MathUtils.damp(cust.group.rotation.y, 0.05, 8, dt);
        cust.leftArm.rotation.x = THREE.MathUtils.damp(cust.leftArm.rotation.x, -1.35, 10, dt);
        cust.rightArm.rotation.z = THREE.MathUtils.damp(cust.rightArm.rotation.z, 0, 8, dt);
        cust.leftLeg.rotation.x = THREE.MathUtils.damp(cust.leftLeg.rotation.x, 0, 8, dt);
        cust.rightLeg.rotation.x = THREE.MathUtils.damp(cust.rightLeg.rotation.x, 0, 8, dt);
      } else if (this.walkInState === 'leaving') {
        cust.rightArm.rotation.z = THREE.MathUtils.damp(cust.rightArm.rotation.z, 0, 8, dt);
        cust.leftArm.rotation.x = THREE.MathUtils.damp(cust.leftArm.rotation.x, 0, 8, dt);
        if (p.z > -16.4) {
          p.z = Math.max(-16.4, p.z - dt * 4.6);
          cust.group.rotation.y = THREE.MathUtils.damp(cust.group.rotation.y, Math.PI, 7, dt);
        } else {
          p.x += dt * 4.8;
          cust.group.rotation.y = THREE.MathUtils.damp(cust.group.rotation.y, Math.PI / 2, 7, dt);
        }
        const s = Math.sin(elapsed * 7.5) * 0.42;
        cust.leftLeg.rotation.x = s;
        cust.rightLeg.rotation.x = -s;
        if (p.x > 26) {
          this.walkInGroup.remove(cust.group);
          this.walkInMeshParts = null;
          this.walkInState = 'idle';
        }
      }
    }

    // Smoothly slide the top-right table drawer open/closed when storing a queued phone
    if (this.rightTopDrawerGroup) {
      this.drawerOpenT = THREE.MathUtils.damp(this.drawerOpenT, this.drawerTargetOpen, 6.5, dt);
      this.rightTopDrawerGroup.position.z = this.drawerBaseZ + this.drawerOpenT * 2.85;
    }

    // Advance active customer-to-bench handover phone arc animation
    if (this.handoverAnim) {
      const a = this.handoverAnim;
      a.t += dt / a.duration;
      const u = Math.min(1, a.t);
      const ease = u * u * (3 - 2 * u);
      const segs = a.points.length - 1;
      const scaled = ease * segs;
      const idx = Math.min(segs - 1, Math.floor(scaled));
      const localT = scaled - idx;
      this.handoverPhoneGroup.position.lerpVectors(a.points[idx], a.points[idx + 1], localT);
      this.handoverPhoneGroup.rotation.x = THREE.MathUtils.lerp(0.28, 0, ease);
      this.handoverPhoneGroup.rotation.y = THREE.MathUtils.lerp(0.18, 0, ease);

      if (u >= 1 && !a.completed) {
        a.completed = true;
        this.handoverPhoneGroup.visible = false;
        this.walkInState = 'leaving';
        if (a.mode === 'drawer' && !this.drawerManualOpen) {
          this.drawerTargetOpen = 0;
        }
        const cb = a.onComplete;
        this.handoverAnim = null;
        cb?.();
      }
    }

    // Drive colorful cars smoothly across both exterior road lanes
    for (const car of this.cars) {
      car.group.position.x += car.dir * car.speed * dt;
      if (car.dir === 1 && car.group.position.x > 40) car.group.position.x = -40;
      if (car.dir === -1 && car.group.position.x < -40) car.group.position.x = 40;
    }

    // Periodic Thief Snatch & Police Chase across sidewalk right outside storefront!
    if (!this.chaseActive) {
      this.chaseTimer -= dt;
      if (this.chaseTimer <= 0) {
        this.chaseActive = true;
        this.chaseProgress = 0;
        this.chaseGroup.visible = true;
      }
    } else {
      this.chaseProgress += dt;
      const p = this.chaseProgress;
      const z = -17.6;
      const victimX = -6.0 + Math.min(p, 2.2) * 1.6;
      this.chaseVictim.group.position.set(victimX, TABLE_FLOOR_Y, z);
      const thiefX = -24 + p * 7.8;
      this.chaseThief.group.position.set(thiefX, TABLE_FLOOR_Y, z + 0.35);
      const policeX = -30 + p * 7.95;
      this.chasePolice.group.position.set(policeX, TABLE_FLOOR_Y, z + 0.25);

      const snatched = thiefX >= victimX - 0.8;
      if (!snatched) {
        this.chaseLootBag.position.set(victimX + 0.8, TABLE_FLOOR_Y + 4.2, z + 0.6);
      } else {
        this.chaseLootBag.position.set(thiefX + 0.6, TABLE_FLOOR_Y + 4.6, z + 0.65);
        // Victim raises hands in surprise after snatch
        this.chaseVictim.leftArm.rotation.x = -2.4;
        this.chaseVictim.rightArm.rotation.x = -2.4;
      }

      // Fast sprint swing for thief & police
      const sp = Math.sin(elapsed * 16) * 0.72;
      this.chaseThief.leftLeg.rotation.x = sp;
      this.chaseThief.rightLeg.rotation.x = -sp;
      this.chaseThief.leftArm.rotation.x = -sp * 0.9;
      this.chaseThief.rightArm.rotation.x = sp * 0.9;

      this.chasePolice.leftLeg.rotation.x = -sp;
      this.chasePolice.rightLeg.rotation.x = sp;
      this.chasePolice.leftArm.rotation.x = sp * 0.9;
      this.chasePolice.rightArm.rotation.x = -sp * 0.9;

      // Flash red/blue beacon lights on police officer
      const flash = Math.floor(elapsed * 9) % 2 === 0;
      this.chaseSirenRed.visible = flash;
      this.chaseSirenBlue.visible = !flash;

      if (policeX > 30) {
        this.chaseActive = false;
        this.chaseGroup.visible = false;
        this.chaseVictim.leftArm.rotation.x = 0;
        this.chaseVictim.rightArm.rotation.x = 0;
        this.chaseTimer = 22 + Math.random() * 10;
      }
    }

    // Gently animate seated waiting customers on the colorful shop chairs
    for (const qr of this.queuedRigs) {
      const targetX = 4.2 + qr.slotIndex * 2.4;
      qr.rig.group.position.x = THREE.MathUtils.damp(qr.rig.group.position.x, targetX, 4, dt);
      qr.rig.group.position.z = THREE.MathUtils.damp(qr.rig.group.position.z, -9.35, 4, dt);
      qr.rig.group.rotation.y = THREE.MathUtils.damp(qr.rig.group.rotation.y, 0, 5, dt);
      qr.rig.group.position.y = TABLE_FLOOR_Y + 0.15 + Math.sin(elapsed * 1.9 + qr.slotIndex) * 0.03;
    }
  }

  public dispose() {
    this.scene.remove(this.group);
    this.floorTex?.dispose();
    this.signTex?.dispose();
    this.woodTex.dispose();
    this.hotAirLcd.tex.dispose();
    this.multimeterLcd.tex.dispose();
    this.dcPsuLcd.tex.dispose();
    this.oscTex.dispose();
    this.openSignTex?.dispose();
    this.openSignMat?.dispose();
    this.greetingTex?.dispose();
    this.extraTextures.forEach((t) => t.dispose());
    this.extraTextures = [];
    this.floorMat.dispose();
    this.wallMat.dispose();
    this.tableTopMat.dispose();
    this.counterMat.dispose();
    this.awningMat.dispose();
    this.sidewalkMat.dispose();
    this.roadMat.dispose();
    this.signMat.dispose();
    this.skyMat.dispose();
  }
}
