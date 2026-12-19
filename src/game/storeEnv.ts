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
}

interface QueuedRig {
  id: string;
  shirtColor: string;
  rig: PersonRig;
  slotIndex: number;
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

  if (withPhone) {
    const phone = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.34, 0.05),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.25, metalness: 0.5 }),
    );
    phone.position.set(0, -0.58, 0.14);
    leftArm.add(phone);
    leftArm.rotation.x = -0.65;
  }

  g.add(head, hair, torso, leftLeg, rightLeg, leftArm, rightArm);
  // Scale to realistic adult height relative to benchtop (table y=0, floor y=-5.6, doorway ceiling y=+6.3)
  g.scale.setScalar(2.45);
  return { group: g, leftLeg, rightLeg, leftArm, rightArm };
}

const TABLE_FLOOR_Y = -5.6;
// Open entrance doorway centered clearly behind the workbench so customers are unmistakable
const DOOR_CENTER_X = -1.8;

export const TOOL_DOCK_POSITIONS = {
  hot_air: new THREE.Vector3(-8.02, 1.25, -4.35),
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
  private walkInState: 'idle' | 'entering' | 'waiting' | 'leaving' = 'idle';

  // Queued waiting customers physically standing inside the shop
  private queueGroup = new THREE.Group();
  private queuedRigs: QueuedRig[] = [];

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
    this.buildPedestrians();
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
        const face = new THREE.Mesh(new THREE.BoxGeometry(4.95, 1.04, 0.18), drawerMat);
        face.position.set(cx, dy, 5.75);
        const handle = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.1, 0.14), silverTrim);
        handle.position.set(cx, dy + 0.22, 5.88);
        this.group.add(face, handle);
      }
    });

    // Twin horizontal cross-brace rails linking left & right pedestals
    [TABLE_FLOOR_Y + 0.65, -1.65].forEach((ry) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(13.8, 0.34, 0.38), blackSteel);
      rail.position.set(0.2, ry, -3.9);
      this.group.add(rail);
    });
  }

  /**
   * Trinocular stereo microscope mounted at front-center-back of the workstation table,
   * arching gracefully over the rear edge of the ESD mat without obstructing clicking.
   */
  private buildMicroscope() {
    const scope = new THREE.Group();
    scope.position.set(0.25, 0.0, -6.15);

    const darkMetal = new THREE.MeshStandardMaterial({
      color: '#1e242e',
      roughness: 0.42,
      metalness: 0.72,
    });
    const whiteBody = new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      roughness: 0.38,
      metalness: 0.15,
    });
    const chrome = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      roughness: 0.18,
      metalness: 0.94,
    });

    // Heavy flat base plate
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.22, 1.85), darkMetal);
    base.position.set(0, 0.11, 0);
    base.castShadow = true;
    base.receiveShadow = true;
    scope.add(base);

    // Vertical chrome pillar
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 4.9, 16), chrome);
    pillar.position.set(0, 2.55, -0.35);
    pillar.castShadow = true;
    scope.add(pillar);

    // Clamp collar
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.56, 0.72), darkMetal);
    collar.position.set(0, 4.25, -0.35);
    scope.add(collar);

    // Horizontal boom arm reaching toward PCB mat
    const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 2.55, 16), chrome);
    boom.rotation.x = Math.PI / 2;
    boom.position.set(0, 4.25, 0.9);
    boom.castShadow = true;
    scope.add(boom);

    // Focus block + brass/black adjustment knobs
    const focusBlock = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.95, 0.78), darkMetal);
    focusBlock.position.set(0, 4.15, 2.1);
    scope.add(focusBlock);

    [-0.48, 0.48].forEach((kx) => {
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.18, 16), darkMetal);
      knob.rotation.z = Math.PI / 2;
      knob.position.set(kx, 4.15, 2.1);
      scope.add(knob);
    });

    // Main optical pod / stereo zoom barrel
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.44, 1.35, 20), whiteBody);
    pod.position.set(0, 3.68, 2.38);
    pod.castShadow = true;
    scope.add(pod);

    // Glowing LED ring light underneath objective lens
    const ledRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.46, 0.08, 12, 24),
      new THREE.MeshBasicMaterial({ color: '#e0f2fe' }),
    );
    ledRing.rotation.x = Math.PI / 2;
    ledRing.position.set(0, 2.95, 2.38);
    scope.add(ledRing);

    // Angled twin binocular eyepieces tilted toward technician
    [-0.36, 0.36].forEach((ex) => {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 1.15, 16), darkMetal);
      tube.position.set(ex, 4.55, 2.75);
      tube.rotation.x = 0.68;
      tube.castShadow = true;
      scope.add(tube);

      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.18, 14), whiteBody);
      cup.position.set(ex, 4.98, 3.12);
      cup.rotation.x = 0.68;
      scope.add(cup);
    });

    // Trinocular HDMI camera port on top
    const camTower = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.85, 16), darkMetal);
    camTower.position.set(0, 4.78, 2.12);
    const camBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.56, 0.56),
      new THREE.MeshStandardMaterial({ color: '#0ea5e9', roughness: 0.4, metalness: 0.35 }),
    );
    camBox.position.set(0, 5.38, 2.12);
    scope.add(camTower, camBox);

    this.group.add(scope);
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
    this.group.add(solBox, solScreen, solDial, brassCup, ironStand, ironBarrel, ironGrip);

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
      p.signTitle,
      p.signSub,
      p.signBg,
      p.signText,
      p.signAccent,
      this.maxAniso,
    );
    this.signMat.map = this.signTex;
    this.signMat.needsUpdate = true;
  }

  public getTheme(): StoreTheme {
    return this.currentTheme;
  }

  public setHotAirWandDocked(docked: boolean) {
    this.dockedHotAirGroup.visible = docked;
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

  public showWalkInCustomer(shirtColor: string) {
    if (this.walkInMeshParts) {
      this.walkInGroup.remove(this.walkInMeshParts.group);
    }
    const skin = SKIN_TONES[Math.floor(Math.random() * SKIN_TONES.length)];
    const rig = createPersonRig(shirtColor, '#1f2937', skin, true);
    // Walk straight up from the sidewalk through the CENTER-LEFT doorway right behind the table!
    rig.group.position.set(DOOR_CENTER_X, TABLE_FLOOR_Y, -16.8);
    rig.group.rotation.y = 0;
    this.walkInGroup.add(rig.group);
    this.walkInMeshParts = rig;
    this.walkInState = 'entering';
  }

  public dismissWalkInCustomer() {
    if (this.walkInMeshParts) {
      this.walkInState = 'leaving';
    }
  }

  /**
   * Renders up to 4 queued waiting customers physically standing inside behind the right storefront window.
   */
  public syncWaitingQueue(customers: Array<{ id: string; shirtColor: string }>) {
    const visible = customers.slice(0, 4);
    const keepIds = new Set(visible.map((c) => c.id));

    this.queuedRigs = this.queuedRigs.filter((qr) => {
      if (!keepIds.has(qr.id)) {
        this.queueGroup.remove(qr.rig.group);
        return false;
      }
      return true;
    });

    visible.forEach((c, idx) => {
      const existing = this.queuedRigs.find((q) => q.id === c.id);
      if (existing) {
        existing.slotIndex = idx;
      } else {
        const skin = SKIN_TONES[idx % SKIN_TONES.length];
        const rig = createPersonRig(c.shirtColor, '#273241', skin, true);
        rig.group.position.set(3.2 + idx * 2.75, TABLE_FLOOR_Y, -9.4);
        rig.group.rotation.y = -0.35;
        this.queueGroup.add(rig.group);
        this.queuedRigs.push({ id: c.id, shirtColor: c.shirtColor, rig, slotIndex: idx });
      }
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
      } else if (this.walkInState === 'leaving') {
        cust.rightArm.rotation.z = THREE.MathUtils.damp(cust.rightArm.rotation.z, 0, 8, dt);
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

    // Smoothly space & gently animate queued waiting customers standing clearly inside shop
    for (const qr of this.queuedRigs) {
      const targetX = 3.2 + qr.slotIndex * 2.75;
      const targetZ = -9.4 - (qr.slotIndex % 2) * 0.85;
      qr.rig.group.position.x = THREE.MathUtils.damp(qr.rig.group.position.x, targetX, 4, dt);
      qr.rig.group.position.z = THREE.MathUtils.damp(qr.rig.group.position.z, targetZ, 4, dt);
      qr.rig.group.rotation.y = THREE.MathUtils.damp(qr.rig.group.rotation.y, -0.35, 5, dt);
      qr.rig.group.position.y = TABLE_FLOOR_Y + Math.sin(elapsed * 2.1 + qr.slotIndex) * 0.035;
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
