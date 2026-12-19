import * as THREE from 'three';

export type GhostHandPose = 'idle' | 'hold_nozzle' | 'pinch' | 'probe' | 'pry' | 'dab';

export interface HandWaypoint {
  x: number;
  y: number;
  z: number;
  pose: GhostHandPose;
  duration: number;
  opacity?: number;
}

const _vec3 = new THREE.Vector3();

/**
 * Translucent frosted-glass anatomical 3D hand rig that physically reaches to
 * each benchtop tool station, grabs the tool, carries it across the workbench,
 * and performs animated repair actions while keeping tiny SMD pads visible.
 */
export class GhostHandRig {
  public readonly group = new THREE.Group();

  private readonly bodyMat: THREE.MeshPhysicalMaterial;
  private readonly edgeMat: THREE.MeshBasicMaterial;
  private readonly cuffMat: THREE.MeshStandardMaterial;

  private fingers: Array<{ pivot: THREE.Group; tip: THREE.Group }> = [];
  private thumbPivot: THREE.Group;
  private thumbTip: THREE.Group;

  private activeTimer = 0;
  private holdContinuous = false;
  private stayVisibleAtEnd = false;
  private pose: GhostHandPose = 'idle';
  private targetPos = new THREE.Vector3(2.8, 2.2, 4.5);
  private restPos = new THREE.Vector3(5.2, 2.9, 6.2);
  private targetOpacity = 0;
  private currentOpacity = 0;

  private sequence: HandWaypoint[] = [];
  private sequenceTimer = 0;

  // Target curl per pose [index, middle, ring, pinky, thumb]
  private curCurls = [0.25, 0.3, 0.35, 0.4, 0.25];

  constructor() {
    this.bodyMat = new THREE.MeshPhysicalMaterial({
      color: '#7dd3fc',
      emissive: '#38bdf8',
      emissiveIntensity: 0.38,
      roughness: 0.25,
      metalness: 0.08,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.FrontSide,
    });

    this.edgeMat = new THREE.MeshBasicMaterial({
      color: '#e0f2fe',
      transparent: true,
      opacity: 0,
      wireframe: true,
      depthWrite: false,
    });

    this.cuffMat = new THREE.MeshStandardMaterial({
      color: '#0ea5e9',
      emissive: '#0284c7',
      emissiveIntensity: 0.28,
      roughness: 0.4,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });

    // Forearm wrist cuff entering from +Z side
    const wrist = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.48, 1.55, 16),
      this.cuffMat,
    );
    wrist.rotation.x = Math.PI / 2;
    wrist.position.set(0, 0.05, 1.48);
    wrist.renderOrder = 40;
    this.group.add(wrist);

    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.44, 0.045, 8, 24),
      this.edgeMat,
    );
    band.position.set(0, 0.05, 0.72);
    band.renderOrder = 41;
    this.group.add(band);

    // Palm
    const palm = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.26, 1.05),
      this.bodyMat,
    );
    palm.position.set(0, 0, 0.2);
    palm.renderOrder = 40;
    this.group.add(palm);

    const palmWire = new THREE.Mesh(
      new THREE.BoxGeometry(0.96, 0.27, 1.06),
      this.edgeMat,
    );
    palmWire.position.copy(palm.position);
    palmWire.renderOrder = 41;
    this.group.add(palmWire);

    // 4 articulated fingers
    const fingerSpecs = [
      { x: -0.34, len1: 0.46, len2: 0.36, r: 0.095 },
      { x: -0.11, len1: 0.52, len2: 0.4, r: 0.098 },
      { x: 0.13, len1: 0.48, len2: 0.36, r: 0.094 },
      { x: 0.35, len1: 0.38, len2: 0.3, r: 0.082 },
    ];

    fingerSpecs.forEach((f) => {
      const pivot = new THREE.Group();
      pivot.position.set(f.x, 0.02, -0.32);

      const seg1 = new THREE.Mesh(
        new THREE.CapsuleGeometry(f.r, f.len1, 6, 10),
        this.bodyMat,
      );
      seg1.rotation.x = Math.PI / 2;
      seg1.position.set(0, 0, -f.len1 / 2);
      seg1.renderOrder = 40;
      pivot.add(seg1);

      const tip = new THREE.Group();
      tip.position.set(0, 0, -f.len1);
      const seg2 = new THREE.Mesh(
        new THREE.CapsuleGeometry(f.r * 0.88, f.len2, 6, 10),
        this.bodyMat,
      );
      seg2.rotation.x = Math.PI / 2;
      seg2.position.set(0, 0, -f.len2 / 2);
      seg2.renderOrder = 40;
      tip.add(seg2);

      pivot.add(tip);
      this.group.add(pivot);
      this.fingers.push({ pivot, tip });
    });

    // Opposable thumb
    this.thumbPivot = new THREE.Group();
    this.thumbPivot.position.set(-0.48, -0.02, 0.32);
    this.thumbPivot.rotation.y = 0.58;
    const tSeg1 = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.11, 0.4, 6, 10),
      this.bodyMat,
    );
    tSeg1.rotation.x = Math.PI / 2;
    tSeg1.position.set(0, 0, -0.2);
    tSeg1.renderOrder = 40;
    this.thumbPivot.add(tSeg1);

    this.thumbTip = new THREE.Group();
    this.thumbTip.position.set(0, 0, -0.4);
    const tSeg2 = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.095, 0.32, 6, 10),
      this.bodyMat,
    );
    tSeg2.rotation.x = Math.PI / 2;
    tSeg2.position.set(0, 0, -0.16);
    tSeg2.renderOrder = 40;
    this.thumbTip.add(tSeg2);

    this.thumbPivot.add(this.thumbTip);
    this.group.add(this.thumbPivot);

    this.group.position.copy(this.restPos);
    this.group.visible = false;
  }

  /**
   * Plays a multi-step choreography (e.g., reach to station -> grab tool -> lift -> carry to PCB).
   */
  public playSequence(steps: HandWaypoint[], stayVisibleAtEnd = false) {
    if (steps.length === 0) return;
    this.holdContinuous = false;
    this.sequence = steps.slice();
    this.stayVisibleAtEnd = stayVisibleAtEnd;
    const first = this.sequence[0];
    this.pose = first.pose;
    this.targetPos.set(first.x, first.y, first.z);
    this.targetOpacity = first.opacity ?? 0.4;
    this.sequenceTimer = first.duration;
    this.group.visible = true;
  }

  public trigger(pose: GhostHandPose, worldX: number, worldY: number, worldZ: number, duration = 0.72) {
    this.sequence = [];
    this.stayVisibleAtEnd = false;
    this.pose = pose;
    this.holdContinuous = false;
    this.activeTimer = duration;
    this.targetOpacity = 0.38;
    this.targetPos.set(worldX + 0.55, worldY + 1.35, worldZ + 1.15);
    this.group.visible = true;
  }

  public setContinuousHold(active: boolean, pose: GhostHandPose, worldX: number, worldY: number, worldZ: number) {
    if (active) {
      this.sequence = [];
      this.pose = pose;
      this.holdContinuous = true;
      this.stayVisibleAtEnd = true;
      this.targetOpacity = 0.4;
      this.targetPos.set(worldX + 0.65, worldY + 1.75, worldZ + 1.25);
      this.group.visible = true;
    } else if (this.holdContinuous) {
      this.holdContinuous = false;
      this.activeTimer = 0.14;
    }
  }

  public getCurrentPosition(out: THREE.Vector3): THREE.Vector3 {
    return out.copy(this.group.position);
  }

  public update(dt: number, elapsed: number) {
    if (this.sequence.length > 0) {
      this.sequenceTimer -= dt;
      if (this.sequenceTimer <= 0) {
        this.sequence.shift();
        if (this.sequence.length > 0) {
          const next = this.sequence[0];
          this.pose = next.pose;
          this.targetPos.set(next.x, next.y, next.z);
          this.targetOpacity = next.opacity ?? 0.4;
          this.sequenceTimer = next.duration;
        } else if (this.stayVisibleAtEnd) {
          this.activeTimer = 999; // keep subtly hovering while holding tool
          this.targetOpacity = 0.24;
        } else {
          this.activeTimer = 0.12;
        }
      }
    } else if (!this.holdContinuous) {
      if (this.activeTimer > 0) {
        this.activeTimer -= dt;
        this.targetOpacity = this.stayVisibleAtEnd ? 0.22 : 0.36;
      } else {
        this.targetOpacity = 0;
        this.pose = 'idle';
      }
    }

    const fadeK = 1 - Math.exp(-8.5 * dt);
    this.currentOpacity = THREE.MathUtils.lerp(this.currentOpacity, this.targetOpacity, fadeK);
    this.bodyMat.opacity = this.currentOpacity;
    this.edgeMat.opacity = this.currentOpacity * 0.26;
    this.cuffMat.opacity = this.currentOpacity * 0.85;

    if (this.currentOpacity < 0.015 && this.targetOpacity === 0) {
      this.group.visible = false;
      return;
    }

    const dest = this.targetOpacity > 0.05 ? this.targetPos : this.restPos;
    const moveK = 1 - Math.exp(-8.8 * dt);
    _vec3.copy(dest);
    if (this.pose === 'hold_nozzle' && this.holdContinuous) {
      _vec3.x += Math.cos(elapsed * 6.5) * 0.14;
      _vec3.z += Math.sin(elapsed * 6.5) * 0.14;
    } else if (this.stayVisibleAtEnd && this.sequence.length === 0 && !this.holdContinuous) {
      // Gentle alive breathing hover while holding active tool near board
      _vec3.y += Math.sin(elapsed * 2.8) * 0.08;
    }
    this.group.position.lerp(_vec3, moveK);

    // Orient wrist naturally approaching from technician side
    let rx = -0.35;
    let rz = 0.28;
    let ry = -0.45;
    let curls = [0.22, 0.26, 0.3, 0.35, 0.22];

    if (this.pose === 'hold_nozzle') {
      rx = -0.52;
      rz = 0.42;
      ry = -0.35;
      curls = [0.85, 0.92, 0.98, 1.05, 0.72];
    } else if (this.pose === 'pinch') {
      rx = -0.6;
      rz = 0.22;
      ry = -0.38;
      curls = [0.95, 0.45, 0.55, 0.65, 0.85];
    } else if (this.pose === 'probe') {
      rx = -0.48;
      rz = 0.18;
      ry = -0.32;
      curls = [0.75, 0.88, 0.92, 0.95, 0.62];
    } else if (this.pose === 'pry') {
      rx = -0.22;
      rz = 0.15;
      ry = -0.2;
      curls = [0.65, 0.72, 0.78, 0.82, 0.55];
    } else if (this.pose === 'dab') {
      rx = -0.42;
      rz = 0.3;
      ry = -0.4;
      curls = [0.68, 0.85, 0.9, 0.94, 0.58];
    }

    this.group.rotation.x = THREE.MathUtils.damp(this.group.rotation.x, rx, 9, dt);
    this.group.rotation.y = THREE.MathUtils.damp(this.group.rotation.y, ry, 9, dt);
    this.group.rotation.z = THREE.MathUtils.damp(this.group.rotation.z, rz, 9, dt);

    const fK = 1 - Math.exp(-10 * dt);
    for (let i = 0; i < 4; i++) {
      this.curCurls[i] = THREE.MathUtils.lerp(this.curCurls[i], curls[i], fK);
      this.fingers[i].pivot.rotation.x = -this.curCurls[i] * 0.72;
      this.fingers[i].tip.rotation.x = -this.curCurls[i] * 0.85;
    }
    this.curCurls[4] = THREE.MathUtils.lerp(this.curCurls[4], curls[4], fK);
    this.thumbPivot.rotation.x = -this.curCurls[4] * 0.48;
    this.thumbTip.rotation.x = -this.curCurls[4] * 0.62;
  }

  public dispose() {
    this.group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).geometry.dispose();
      }
    });
    this.bodyMat.dispose();
    this.edgeMat.dispose();
    this.cuffMat.dispose();
  }
}
