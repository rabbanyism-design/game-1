import * as THREE from 'three';
import type { BoardSpec } from './types';

export type AssemblyLayerId =
  | 'back_glass'
  | 'screws_brackets'
  | 'battery_wireless'
  | 'cameras_lidar'
  | 'biometrics_earpiece'
  | 'audio_haptics'
  | 'charging_antennas'
  | 'housing_frame';

export interface AssemblyPartInfo {
  id: string;
  layer: AssemblyLayerId;
  name: string;
  category: string;
  description: string;
}

export interface AssemblyLayerSpec {
  id: AssemblyLayerId;
  label: string;
  shortLabel: string;
  parts: string[];
  explodeOffset: THREE.Vector3;
}

export const ASSEMBLY_LAYERS: AssemblyLayerSpec[] = [
  {
    id: 'back_glass',
    label: 'Back Glass & Flash Ring',
    shortLabel: 'Back Glass',
    parts: ['Back Glass Panel', 'MagSafe Glass Ring', 'Flash Diffuser'],
    explodeOffset: new THREE.Vector3(6.8, 3.8, 0.2),
  },
  {
    id: 'screws_brackets',
    label: 'Screws & EMI Brackets',
    shortLabel: 'Screws/Brackets',
    parts: ['Pentalobe & Tri-Point Screws', 'Display Flex Bracket', 'Battery Clamp Bracket'],
    explodeOffset: new THREE.Vector3(4.2, 2.7, -2.5),
  },
  {
    id: 'battery_wireless',
    label: 'Battery, Coil & MagSafe',
    shortLabel: 'Battery/Coil',
    parts: ['Lithium-Ion Battery', 'Wireless Charging Coil', 'MagSafe Magnet Array'],
    explodeOffset: new THREE.Vector3(-6.2, 2.4, 0.3),
  },
  {
    id: 'cameras_lidar',
    label: 'Rear Cameras, LiDAR & Flash',
    shortLabel: 'Cameras/LiDAR',
    parts: ['Triple Rear Camera Module', 'LiDAR Scanner', 'True Tone LED Flash'],
    explodeOffset: new THREE.Vector3(-3.8, 3.1, -3.5),
  },
  {
    id: 'biometrics_earpiece',
    label: 'Front Cam, Face/Touch ID & Earpiece',
    shortLabel: 'FaceID/Front',
    parts: ['Front Camera', 'Face ID / Touch ID Sensors', 'Earpiece Speaker'],
    explodeOffset: new THREE.Vector3(3.4, 2.8, -4.4),
  },
  {
    id: 'audio_haptics',
    label: 'Loudspeaker, Mics & Taptic',
    shortLabel: 'Audio/Taptic',
    parts: ['Loudspeaker', 'Microphones', 'Taptic Engine', 'Flex Cables'],
    explodeOffset: new THREE.Vector3(-4.2, 2.0, 4.4),
  },
  {
    id: 'charging_antennas',
    label: 'Charging Flex, SIM & Antennas',
    shortLabel: 'Port/SIM/Ant',
    parts: ['Charging Port Flex Assembly', 'SIM Card Tray', '5G/Cellular Antennas'],
    explodeOffset: new THREE.Vector3(4.6, 1.8, 4.2),
  },
  {
    id: 'housing_frame',
    label: 'Housing Frame & Physical Buttons',
    shortLabel: 'Frame/Buttons',
    parts: ['Metal Housing Frame', 'Power & Volume Buttons', 'Antenna Bands'],
    explodeOffset: new THREE.Vector3(0, -0.55, 0),
  },
];

function createChipLabelTex(line1: string, line2: string, accent: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#181e26';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, 246, 118);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 34px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(line1, 128, 48);
  ctx.fillStyle = accent;
  ctx.font = 'bold 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(line2, 128, 88);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Full interactive 3D smartphone/feature-phone teardown housing & modular sub-assemblies
 * surrounding the live motherboard. Supports both manual layer-by-layer removal and
 * smooth animated Auto-Open / Auto-Close.
 */
export class PhoneAssemblyRig {
  public readonly group = new THREE.Group();
  public readonly extraBoardChips = new THREE.Group();

  private layerGroups = new Map<AssemblyLayerId, THREE.Group>();
  private layerProgress = new Map<AssemblyLayerId, number>();
  private layerTarget = new Map<AssemblyLayerId, number>();
  private layerOffsets = new Map<AssemblyLayerId, THREE.Vector3>();
  private hitboxes: THREE.Mesh[] = [];
  private resources: Array<{ dispose: () => void }> = [];

  constructor() {
    this.group.visible = false;
    this.extraBoardChips.visible = true;
  }

  private track<T extends { dispose: () => void }>(res: T): T {
    this.resources.push(res);
    return res;
  }

  private tagPart(obj: THREE.Object3D, info: AssemblyPartInfo) {
    obj.userData = {
      kind: 'assembly_part',
      id: info.id,
      label: `${info.name} (${info.category})`,
      assemblyInfo: info,
    };
    if ((obj as THREE.Mesh).isMesh) {
      this.hitboxes.push(obj as THREE.Mesh);
    }
  }

  public rebuildForBoard(board: BoardSpec, pcbTopY: number) {
    this.clear();
    const isClassic = board.category === 'button_phone';

    // 1) Extra labeled logic-board connectivity chips (Wi-Fi/BT, NFC, UWB) right on the PCB
    const chipSpecs = isClassic
      ? [
          { id: 'wifi_bt_chip', x: -1.6, z: -2.2, w: 0.72, d: 0.62, l1: 'BT 3.0', l2: 'RADIO', col: '#38bdf8', desc: 'Classic Bluetooth & FM radio transceiver module.' },
        ]
      : [
          { id: 'wifi_bt_chip', x: -1.65, z: -1.9, w: 0.78, d: 0.66, l1: 'Wi-Fi/BT', l2: 'USIv2', col: '#38bdf8', desc: 'Dual-band Wi-Fi 6E/7 & Bluetooth combo chip.' },
          { id: 'nfc_chip', x: 1.55, z: -2.3, w: 0.64, d: 0.54, l1: 'NFC', l2: 'SN210', col: '#fbbf24', desc: 'Near Field Communication chip for contactless pay & tags.' },
          { id: 'uwb_chip', x: 1.68, z: 0.85, w: 0.62, d: 0.52, l1: 'UWB', l2: 'U2', col: '#a855f7', desc: 'Ultra Wideband spatial precision-finding chip.' },
        ];

    chipSpecs.forEach((cs) => {
      const tex = this.track(createChipLabelTex(cs.l1, cs.l2, cs.col));
      const sideMat = this.track(new THREE.MeshStandardMaterial({ color: '#141920', roughness: 0.45, metalness: 0.35 }));
      const topMat = this.track(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35, metalness: 0.25 }));
      const geo = this.track(new THREE.BoxGeometry(cs.w, 0.14, cs.d));
      const mesh = new THREE.Mesh(geo, [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]);
      mesh.position.set(cs.x, pcbTopY + 0.1, cs.z);
      mesh.castShadow = true;
      this.tagPart(mesh, {
        id: cs.id,
        layer: 'housing_frame',
        name: `${cs.l1} Chip`,
        category: 'Logic Board IC',
        description: cs.desc,
      });
      this.extraBoardChips.add(mesh);
    });

    // Shared materials
    const frameMat = this.track(
      new THREE.MeshStandardMaterial({
        color: isClassic ? '#1d4ed8' : '#334155',
        metalness: isClassic ? 0.2 : 0.86,
        roughness: isClassic ? 0.48 : 0.26,
      }),
    );
    const darkPlastic = this.track(
      new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.55, metalness: 0.22 }),
    );
    const copperMat = this.track(
      new THREE.MeshStandardMaterial({ color: '#d97706', metalness: 0.9, roughness: 0.24 }),
    );
    const chromeMat = this.track(
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.95, roughness: 0.18 }),
    );
    const flexMat = this.track(
      new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.42, metalness: 0.3 }),
    );

    const phoneW = isClassic ? 5.2 : 7.0;
    const phoneD = isClassic ? 10.6 : 12.2;

    const makeLayer = (spec: AssemblyLayerSpec) => {
      const g = new THREE.Group();
      this.layerGroups.set(spec.id, g);
      this.layerProgress.set(spec.id, 0);
      this.layerTarget.set(spec.id, 0);
      this.layerOffsets.set(spec.id, spec.explodeOffset.clone());
      this.group.add(g);
      return g;
    };

    // === 1. HOUSING FRAME, PHYSICAL BUTTONS & ANTENNA BANDS ===
    const gFrame = makeLayer(ASSEMBLY_LAYERS[7]);
    const railH = 0.85;
    const wallT = 0.28;
    const railGeoTB = this.track(new THREE.BoxGeometry(phoneW, railH, wallT));
    const railGeoLR = this.track(new THREE.BoxGeometry(wallT, railH, phoneD - wallT * 2));
    const topRail = new THREE.Mesh(railGeoTB, frameMat);
    topRail.position.set(0, 0.2, -phoneD / 2 + wallT / 2);
    const botRail = new THREE.Mesh(railGeoTB, frameMat);
    botRail.position.set(0, 0.2, phoneD / 2 - wallT / 2);
    const leftRail = new THREE.Mesh(railGeoLR, frameMat);
    leftRail.position.set(-phoneW / 2 + wallT / 2, 0.2, 0);
    const rightRail = new THREE.Mesh(railGeoLR, frameMat);
    rightRail.position.set(phoneW / 2 - wallT / 2, 0.2, 0);
    const midPlate = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(phoneW - 0.3, 0.08, phoneD - 0.3)),
      this.track(new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.65, metalness: 0.5 })),
    );
    midPlate.position.set(0, -0.05, 0);
    this.tagPart(topRail, {
      id: 'housing_frame',
      layer: 'housing_frame',
      name: 'Housing Frame',
      category: 'Chassis',
      description: 'CNC aluminum/titanium midframe holding the logic board, display, battery, and antenna bands.',
    });
    gFrame.add(topRail, botRail, leftRail, rightRail, midPlate);

    // Physical power + volume buttons along outer side rails
    [
      { x: phoneW / 2 + 0.09, z: -1.6, d: 1.45, name: 'Power / Side Button' },
      { x: -phoneW / 2 - 0.09, z: -2.4, d: 0.9, name: 'Volume Up Button' },
      { x: -phoneW / 2 - 0.09, z: -1.1, d: 0.9, name: 'Volume Down Button' },
    ].forEach((b, idx) => {
      const btn = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(0.16, 0.24, b.d)),
        chromeMat,
      );
      btn.position.set(b.x, 0.25, b.z);
      this.tagPart(btn, {
        id: `physical_btn_${idx}`,
        layer: 'housing_frame',
        name: b.name,
        category: 'Physical Buttons',
        description: 'Tactile external switch pressing the internal side-button flex dome.',
      });
      gFrame.add(btn);
    });

    // === 2. CHARGING PORT FLEX, SIM CARD TRAY & ANTENNAS ===
    const gCharge = makeLayer(ASSEMBLY_LAYERS[6]);
    const portFlex = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(phoneW - 1.2, 0.14, 1.05)),
      flexMat,
    );
    portFlex.position.set(0, 0.22, phoneD / 2 - 1.1);
    this.tagPart(portFlex, {
      id: 'charging_flex',
      layer: 'charging_antennas',
      name: 'Charging Port Flex Assembly',
      category: 'Power Flex',
      description: 'Sub-board flex carrying USB-C/Lightning charging port, bottom mic, and cellular antenna contact.',
    });
    gCharge.add(portFlex);

    const simTray = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.32, 0.18, 1.25)),
      chromeMat,
    );
    simTray.position.set(-phoneW / 2 + 0.1, 0.25, 1.45);
    this.tagPart(simTray, {
      id: 'sim_tray',
      layer: 'charging_antennas',
      name: 'SIM Card Tray (Regional)',
      category: 'Cellular',
      description: 'Removable nano-SIM reader tray (replaced by eSIM in some regional models).',
    });
    gCharge.add(simTray);

    const antBar = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(phoneW * 0.65, 0.12, 0.22)),
      this.track(new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.4, metalness: 0.6 })),
    );
    antBar.position.set(0, 0.34, phoneD / 2 - 0.52);
    this.tagPart(antBar, {
      id: 'antennas',
      layer: 'charging_antennas',
      name: '5G / Cellular / Wi-Fi Antennas',
      category: 'RF Connectivity',
      description: 'Perimeter antenna array & coaxial jumpers routing RF signal from the modem.',
    });
    gCharge.add(antBar);

    // === 3. LOUDSPEAKER, MICROPHONES, TAPTIC ENGINE & FLEX CABLES ===
    const gAudio = makeLayer(ASSEMBLY_LAYERS[5]);
    const spk = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(2.55, 0.38, 1.1)),
      darkPlastic,
    );
    spk.position.set(1.5, 0.32, phoneD / 2 - 1.55);
    this.tagPart(spk, {
      id: 'loudspeaker',
      layer: 'audio_haptics',
      name: 'Loudspeaker Enclosure',
      category: 'Audio',
      description: 'Acoustic chamber bottom speaker for calls, media, and ringtones.',
    });
    gAudio.add(spk);

    const taptic = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(2.35, 0.34, 0.95)),
      this.track(new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.78, roughness: 0.28 })),
    );
    taptic.position.set(-1.55, 0.32, phoneD / 2 - 1.55);
    this.tagPart(taptic, {
      id: 'taptic_engine',
      layer: 'audio_haptics',
      name: 'Taptic Engine',
      category: 'Haptics',
      description: 'Linear resonant actuator delivering crisp vibration feedback & alerts.',
    });
    gAudio.add(taptic);

    const mic = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.45, 0.16, 0.35)),
      chromeMat,
    );
    mic.position.set(-0.2, 0.36, phoneD / 2 - 1.15);
    this.tagPart(mic, {
      id: 'microphones',
      layer: 'audio_haptics',
      name: 'MEMS Microphones',
      category: 'Audio',
      description: 'Voice & noise-cancellation microphones along bottom, top, and rear camera array.',
    });
    gAudio.add(mic);

    const ribbon = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.32, 0.05, 4.4)),
      flexMat,
    );
    ribbon.position.set(0.15, 0.56, 2.3);
    this.tagPart(ribbon, {
      id: 'flex_cables',
      layer: 'audio_haptics',
      name: 'Interconnect Flex Cables',
      category: 'FPC Harness',
      description: 'Flat flexible polyimide cables carrying display, touch, power, and button signals.',
    });
    gAudio.add(ribbon);

    // === 4. FRONT CAMERA, FACE ID / TOUCH ID & EARPIECE ===
    const gBio = makeLayer(ASSEMBLY_LAYERS[4]);
    const ear = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(1.75, 0.28, 0.72)),
      darkPlastic,
    );
    ear.position.set(0, 0.62, -phoneD / 2 + 0.92);
    this.tagPart(ear, {
      id: 'earpiece_speaker',
      layer: 'biometrics_earpiece',
      name: 'Earpiece Speaker',
      category: 'Audio',
      description: 'Top receiver speaker providing call audio and upper stereo channel.',
    });
    gBio.add(ear);

    const fCam = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.28, 0.28, 0.26, 18)),
      this.track(new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.7, roughness: 0.15 })),
    );
    fCam.position.set(-1.35, 0.62, -phoneD / 2 + 1.05);
    this.tagPart(fCam, {
      id: 'front_camera',
      layer: 'biometrics_earpiece',
      name: 'Front Camera',
      category: 'Optics',
      description: 'High-resolution selfie & video-call optical sensor.',
    });
    gBio.add(fCam);

    if (!isClassic) {
      const bio = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(1.45, 0.24, 0.68)),
        this.track(new THREE.MeshStandardMaterial({ color: '#0e7490', metalness: 0.55, roughness: 0.3 })),
      );
      bio.position.set(1.55, 0.62, -phoneD / 2 + 1.05);
      this.tagPart(bio, {
        id: 'biometrics',
        layer: 'biometrics_earpiece',
        name: 'Face ID / Touch ID Sensors',
        category: 'Biometrics',
        description: 'Infrared dot projector, flood illuminator, and biometric authentication module.',
      });
      gBio.add(bio);
    }

    // === 5. REAR CAMERAS, LIDAR & TRUE TONE FLASH ===
    const gCam = makeLayer(ASSEMBLY_LAYERS[3]);
    const camBump = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(isClassic ? 1.4 : 2.85, 0.42, isClassic ? 1.4 : 2.85)),
      darkPlastic,
    );
    camBump.position.set(-1.55, 0.85, -phoneD / 2 + 2.35);
    this.tagPart(camBump, {
      id: 'rear_cameras',
      layer: 'cameras_lidar',
      name: isClassic ? 'Rear Camera' : 'Rear Camera Module (Triple)',
      category: 'Optics',
      description: 'Main wide, ultra-wide, and telephoto optical-stabilized camera sensors.',
    });
    gCam.add(camBump);

    const lensCoords = isClassic
      ? [[0, 0]]
      : [
          [-0.65, -0.62],
          [-0.65, 0.62],
          [0.65, 0.0],
        ];
    lensCoords.forEach(([lx, lz], lIdx) => {
      const ring = new THREE.Mesh(
        this.track(new THREE.CylinderGeometry(0.46, 0.46, 0.14, 20)),
        chromeMat,
      );
      ring.position.set(-1.55 + lx, 1.08, -phoneD / 2 + 2.35 + lz);
      const glass = new THREE.Mesh(
        this.track(new THREE.CylinderGeometry(0.36, 0.36, 0.16, 18)),
        this.track(new THREE.MeshStandardMaterial({ color: '#0b192c', roughness: 0.08, metalness: 0.85 })),
      );
      glass.position.copy(ring.position);
      const camInfo: AssemblyPartInfo = {
        id: `rear_camera_lens_${lIdx}`,
        layer: 'cameras_lidar',
        name: isClassic ? 'Rear Camera' : 'Rear Camera Module (Triple)',
        category: 'Optics',
        description: 'Main wide, ultra-wide, and telephoto optical-stabilized camera sensors.',
      };
      this.tagPart(ring, camInfo);
      this.tagPart(glass, camInfo);
      gCam.add(ring, glass);
    });

    if (!isClassic) {
      const lidar = new THREE.Mesh(
        this.track(new THREE.CylinderGeometry(0.28, 0.28, 0.16, 16)),
        this.track(new THREE.MeshStandardMaterial({ color: '#090b10', roughness: 0.2, metalness: 0.4 })),
      );
      lidar.position.set(-0.88, 1.09, -phoneD / 2 + 3.05);
      this.tagPart(lidar, {
        id: 'lidar_scanner',
        layer: 'cameras_lidar',
        name: 'LiDAR Scanner',
        category: 'Depth Sensor',
        description: 'Time-of-flight laser depth scanner for fast autofocus and AR mapping.',
      });
      gCam.add(lidar);

      const flash = new THREE.Mesh(
        this.track(new THREE.CylinderGeometry(0.24, 0.24, 0.16, 16)),
        this.track(new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#fde047', emissiveIntensity: 0.25 })),
      );
      flash.position.set(-0.88, 1.09, -phoneD / 2 + 1.68);
      this.tagPart(flash, {
        id: 'true_tone_flash',
        layer: 'cameras_lidar',
        name: 'True Tone LED Flash',
        category: 'Lighting',
        description: 'Adaptive multi-color flash matching ambient lighting temperature.',
      });
      gCam.add(flash);
    }

    // === 6. LITHIUM-ION BATTERY, WIRELESS CHARGING COIL & MAGSAFE ===
    const gBat = makeLayer(ASSEMBLY_LAYERS[2]);
    const batMesh = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(isClassic ? 3.5 : 3.7, 0.44, isClassic ? 4.4 : 6.4)),
      this.track(new THREE.MeshStandardMaterial({ color: '#17171a', roughness: 0.45, metalness: 0.32 })),
    );
    batMesh.position.set(-1.1, 0.64, isClassic ? 1.8 : 0.85);
    this.tagPart(batMesh, {
      id: 'battery_pack',
      layer: 'battery_wireless',
      name: 'Lithium-Ion Battery',
      category: 'Power Pack',
      description: 'High-density rechargeable cell with protection circuit board (BMS) and pull tabs.',
    });
    gBat.add(batMesh);

    if (!isClassic) {
      const coil = new THREE.Mesh(
        this.track(new THREE.TorusGeometry(1.55, 0.2, 8, 36)),
        copperMat,
      );
      coil.rotation.x = Math.PI / 2;
      coil.position.set(0, 0.92, 0.45);
      this.tagPart(coil, {
        id: 'wireless_coil',
        layer: 'battery_wireless',
        name: 'Wireless Charging Coil',
        category: 'Qi2 Induction',
        description: 'Wound copper induction coil receiving magnetic wireless power.',
      });
      gBat.add(coil);

      const magRing = new THREE.Mesh(
        this.track(new THREE.TorusGeometry(2.05, 0.12, 8, 32)),
        chromeMat,
      );
      magRing.rotation.x = Math.PI / 2;
      magRing.position.set(0, 0.94, 0.45);
      this.tagPart(magRing, {
        id: 'magsafe_ring',
        layer: 'battery_wireless',
        name: 'MagSafe Magnets',
        category: 'Magnetic Mount',
        description: 'Circular neodymium magnet array aligning wireless chargers & accessories.',
      });
      gBat.add(magRing);
    }

    // === 7. SCREWS & RETENTION BRACKETS ===
    const gScrews = makeLayer(ASSEMBLY_LAYERS[1]);
    const bracketMat = this.track(
      new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.9, roughness: 0.22 }),
    );
    [
      { x: 1.5, z: -1.1, w: 1.55, d: 0.72 },
      { x: 1.15, z: 2.35, w: 1.85, d: 0.65 },
    ].forEach((br, idx) => {
      const brk = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(br.w, 0.08, br.d)),
        bracketMat,
      );
      brk.position.set(br.x, 1.0, br.z);
      this.tagPart(brk, {
        id: `bracket_${idx}`,
        layer: 'screws_brackets',
        name: 'Metal Retention Bracket',
        category: 'Mechanical',
        description: 'Shielding plate screwed over FPC flex connectors so drops never unplug them.',
      });
      gScrews.add(brk);
    });

    // Tiny stainless screws around perimeter & brackets
    const screwGeo = this.track(new THREE.CylinderGeometry(0.08, 0.08, 0.12, 10));
    [
      [-2.9, -5.2], [2.9, -5.2], [-2.9, 5.2], [2.9, 5.2],
      [0.85, -1.1], [2.15, -1.1], [0.45, 2.35], [1.85, 2.35],
    ].forEach(([sx, sz], i) => {
      const s = new THREE.Mesh(screwGeo, chromeMat);
      s.position.set(sx, 1.04, sz);
      this.tagPart(s, {
        id: `screw_${i}`,
        layer: 'screws_brackets',
        name: i < 2 ? 'Pentalobe Screw' : 'Tri-Point / Phillips Screw',
        category: 'Fasteners',
        description: 'Precision micro-screws securing brackets and housing seal.',
      });
      gScrews.add(s);
    });

    // === 8. BACK GLASS COVER ===
    const gGlass = makeLayer(ASSEMBLY_LAYERS[0]);
    const backGlass = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(phoneW, 0.16, phoneD)),
      this.track(
        new THREE.MeshPhysicalMaterial({
          color: isClassic ? '#1e40af' : '#1e293b',
          roughness: isClassic ? 0.35 : 0.12,
          metalness: isClassic ? 0.1 : 0.38,
          transparent: true,
          opacity: 0.72,
        }),
      ),
    );
    backGlass.position.set(0, 1.18, 0);
    this.tagPart(backGlass, {
      id: 'back_glass',
      layer: 'back_glass',
      name: isClassic ? 'Rear Battery Shell' : 'Back Glass Panel',
      category: 'Exterior',
      description: 'Protective rear glass allowing wireless charging & MagSafe magnetic coupling.',
    });
    gGlass.add(backGlass);
  }

  public setState(visible: boolean, removedLayers: Record<AssemblyLayerId, boolean>) {
    this.group.visible = visible;
    ASSEMBLY_LAYERS.forEach((l) => {
      this.layerTarget.set(l.id, removedLayers[l.id] ? 1 : 0);
    });
  }

  public getRaycastTargets(): THREE.Object3D[] {
    if (!this.group.visible) return [];
    return this.hitboxes;
  }

  public update(dt: number) {
    if (!this.group.visible) return;
    ASSEMBLY_LAYERS.forEach((l) => {
      const grp = this.layerGroups.get(l.id);
      const offset = this.layerOffsets.get(l.id);
      if (!grp || !offset) return;
      const cur = this.layerProgress.get(l.id) ?? 0;
      const tgt = this.layerTarget.get(l.id) ?? 0;
      const next = THREE.MathUtils.damp(cur, tgt, 5.2, dt);
      this.layerProgress.set(l.id, next);
      grp.position.set(offset.x * next, offset.y * next, offset.z * next);
    });
  }

  public clear() {
    while (this.group.children.length > 0) this.group.remove(this.group.children[0]);
    while (this.extraBoardChips.children.length > 0)
      this.extraBoardChips.remove(this.extraBoardChips.children[0]);
    this.layerGroups.clear();
    this.layerProgress.clear();
    this.layerTarget.clear();
    this.layerOffsets.clear();
    this.hitboxes = [];
    this.resources.forEach((r) => {
      try {
        r.dispose();
      } catch {
        // ignore
      }
    });
    this.resources = [];
  }

  public dispose() {
    this.clear();
  }
}
