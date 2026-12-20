import * as THREE from 'three';
import type { BoardSpec } from './types';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export function configureColorTexture(tex: THREE.CanvasTexture, maxAniso: number): THREE.CanvasTexture {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso || 4);
  tex.needsUpdate = true;
  return tex;
}

export function configureDataTexture(tex: THREE.CanvasTexture, maxAniso: number): THREE.CanvasTexture {
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = Math.min(8, maxAniso || 4);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates realistic procedural PCB top texture (albedo, bump, roughness)
 * mapped in board XZ coordinates [-4..4] x [-5..5]
 */
export function createPCBTextures(
  board: BoardSpec,
  maxAniso: number,
): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 1024;
  const [cColor, ctx] = makeCanvas(size, size);
  const [cBump, bCtx] = makeCanvas(size, size);
  const [cRough, rCtx] = makeCanvas(size, size);

  const worldMinX = -4.0;
  const worldSpanX = 8.0;
  const worldMinZ = -5.0;
  const worldSpanZ = 10.0;
  const tx = (wx: number) => ((wx - worldMinX) / worldSpanX) * size;
  const tz = (wz: number) => ((wz - worldMinZ) / worldSpanZ) * size;

  // Base solder mask
  ctx.fillStyle = board.pcbColor;
  ctx.fillRect(0, 0, size, size);

  // Subtle woven FR-4 fiberglass grain under solder mask
  ctx.fillStyle = 'rgba(255,255,255,0.025)';
  for (let i = 0; i < size; i += 8) {
    ctx.fillRect(i, 0, 1, size);
    ctx.fillRect(0, i, size, 1);
  }

  bCtx.fillStyle = '#505050';
  bCtx.fillRect(0, 0, size, size);

  // Solder mask slightly satin-matte (roughness ~0.48)
  rCtx.fillStyle = '#7c7c7c';
  rCtx.fillRect(0, 0, size, size);

  // Copper pour islands under solder mask
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  for (let i = 0; i < 16; i++) {
    const px = 80 + ((i * 197) % 860);
    const py = 60 + ((i * 251) % 880);
    ctx.fillRect(px, py, 90 + (i % 3) * 35, 65 + (i % 2) * 45);
  }

  // Intricate copper routing traces connecting SoC, PMIC, NAND, RF, Display, Audio
  const hubs = [
    { x: board.socChip.x, z: board.socChip.z },
    ...board.components.map((c) => ({ x: c.x, z: c.z })),
    ...board.testPoints.map((t) => ({ x: t.x, z: t.z })),
  ];

  const drawTrace = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    width: number,
    color: string,
  ) => {
    const sx1 = tx(x1);
    const sz1 = tz(z1);
    const sx2 = tx(x2);
    const sz2 = tz(z2);
    const midX = sx1 + (sx2 - sx1) * 0.5;

    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(sx1, sz1);
    ctx.lineTo(midX, sz1);
    ctx.lineTo(midX, sz2);
    ctx.lineTo(sx2, sz2);
    ctx.stroke();

    bCtx.strokeStyle = '#909090';
    bCtx.lineWidth = width + 0.5;
    bCtx.beginPath();
    bCtx.moveTo(sx1, sz1);
    bCtx.lineTo(midX, sz1);
    bCtx.lineTo(midX, sz2);
    bCtx.lineTo(sx2, sz2);
    bCtx.stroke();

    rCtx.strokeStyle = '#5a5a5a';
    rCtx.lineWidth = width + 0.5;
    rCtx.beginPath();
    rCtx.moveTo(sx1, sz1);
    rCtx.lineTo(midX, sz1);
    rCtx.lineTo(midX, sz2);
    rCtx.lineTo(sx2, sz2);
    rCtx.stroke();
  };

  for (let i = 0; i < hubs.length; i++) {
    const a = hubs[i];
    const b = hubs[(i + 1) % hubs.length];
    for (let lane = -2; lane <= 2; lane++) {
      const off = lane * 0.08;
      drawTrace(a.x + off, a.z, b.x, b.z + off, lane === 0 ? 3.2 : 1.7, board.traceColor);
    }
  }

  // Extra fine bus lines across PCB
  for (let k = 0; k < 28; k++) {
    const sx = tx(-2.8 + (k * 0.21) % 5.6);
    const sy = tz(-4.0 + ((k * 1.13) % 7.5));
    const len = 60 + (k % 5) * 45;
    ctx.strokeStyle = board.traceColor;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + len * 0.4, sy);
    ctx.lineTo(sx + len * 0.65, sy + 24 * (k % 2 === 0 ? 1 : -1));
    ctx.lineTo(sx + len, sy + 24 * (k % 2 === 0 ? 1 : -1));
    ctx.stroke();

    // Micro via circles
    ctx.fillStyle = '#c8a651';
    ctx.beginPath();
    ctx.arc(sx, sy, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#11161d';
    ctx.beginPath();
    ctx.arc(sx, sy, 1.0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Gold edge ground pads along outline border
  ctx.strokeStyle = '#c5a149';
  ctx.lineWidth = 5;
  ctx.beginPath();
  board.outline.forEach((pt, idx) => {
    const px = tx(pt.x);
    const pz = tz(pt.z);
    if (idx === 0) ctx.moveTo(px, pz);
    else ctx.lineTo(px, pz);
  });
  ctx.closePath();
  ctx.stroke();

  // Scattered stitched ground vias around shield perimeter
  const s = board.shield;
  for (let x = s.x - s.w / 2 - 0.14; x <= s.x + s.w / 2 + 0.14; x += 0.3) {
    [s.z - s.d / 2 - 0.14, s.z + s.d / 2 + 0.14].forEach((z) => {
      ctx.fillStyle = '#d4af37';
      ctx.beginPath();
      ctx.arc(tx(x), tz(z), 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#141920';
      ctx.beginPath();
      ctx.arc(tx(x), tz(z), 1.8, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // Silkscreen markings & component outlines
  ctx.strokeStyle = 'rgba(235, 244, 240, 0.55)';
  ctx.fillStyle = board.silkscreenColor;
  ctx.lineWidth = 1.6;
  ctx.font = 'bold 14px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';

  // Board code silkscreen
  ctx.fillText(board.boardCode, tx(board.socChip.x), tz(board.socChip.z + board.socChip.d / 2 + 0.34));

  // Component courtyard boxes + designators
  board.components.forEach((comp) => {
    const cx = tx(comp.x);
    const cz = tz(comp.z);
    const cw = (comp.w / worldSpanX) * size;
    const cd = (comp.d / worldSpanZ) * size;

    ctx.strokeStyle = 'rgba(235,244,240,0.45)';
    ctx.strokeRect(cx - cw / 2 - 4, cz - cd / 2 - 4, cw + 8, cd + 8);

    // Pin 1 triangle indicator
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(cx - cw / 2 - 8, cz - cd / 2 - 8, 3, 0, Math.PI * 2);
    ctx.fill();

    // Label below IC
    ctx.fillStyle = board.silkscreenColor;
    ctx.font = 'bold 12px "JetBrains Mono", monospace';
    ctx.fillText(comp.label, cx, cz + cd / 2 + 16);
  });

  // Test point silkscreen labels
  board.testPoints.forEach((tp) => {
    const px = tx(tp.x);
    const pz = tz(tp.z);
    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 11px "JetBrains Mono", monospace';
    ctx.fillText(tp.label, px, pz + 20);
  });

  // Shield frame solder pad outline
  const sx = tx(s.x);
  const sz = tz(s.z);
  const sw = (s.w / worldSpanX) * size;
  const sd = (s.d / worldSpanZ) * size;
  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 4;
  ctx.setLineDash([14, 6]);
  ctx.strokeRect(sx - sw / 2, sz - sd / 2, sw, sd);
  ctx.setLineDash([]);

  // Roughness: exposed gold pads shinier (darker in roughness map)
  rCtx.fillStyle = '#2a2a2a';
  board.testPoints.forEach((tp) => {
    rCtx.beginPath();
    rCtx.arc(tx(tp.x), tz(tp.z), 10, 0, Math.PI * 2);
    rCtx.fill();
  });

  const map = configureColorTexture(new THREE.CanvasTexture(cColor), maxAniso);
  const bumpMap = configureDataTexture(new THREE.CanvasTexture(cBump), maxAniso);
  const roughnessMap = configureDataTexture(new THREE.CanvasTexture(cRough), maxAniso);
  return { map, bumpMap, roughnessMap };
}

/**
 * Generates laser-etched top texture for an IC epoxy chip package
 */
export function createICTopTexture(
  label: string,
  subLabel: string,
  burnt: boolean,
  maxAniso: number,
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);

  // Dark matte silicon-epoxy body
  ctx.fillStyle = burnt ? '#2a1d19' : '#1b1f26';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle molded micro-grain
  for (let i = 0; i < 900; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Slight chamfer border inside top surface
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 236, 236);

  // Laser-etched pin-1 dimple
  ctx.fillStyle = burnt ? '#6b4226' : '#c8d1dc';
  ctx.beginPath();
  ctx.arc(34, 34, 9, 0, Math.PI * 2);
  ctx.fill();

  // Laser-etched markings
  ctx.fillStyle = burnt ? 'rgba(205, 160, 130, 0.55)' : 'rgba(218, 226, 235, 0.85)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 34px "JetBrains Mono", monospace';
  ctx.fillText(label, 128, 114);

  ctx.font = '500 18px "JetBrains Mono", monospace';
  ctx.fillStyle = burnt ? 'rgba(180, 130, 100, 0.45)' : 'rgba(155, 170, 190, 0.72)';
  ctx.fillText(subLabel, 128, 158);

  if (burnt) {
    // Subtle dark scorch mark in center
    const grad = ctx.createRadialGradient(140, 128, 10, 140, 128, 95);
    grad.addColorStop(0, 'rgba(12, 8, 6, 0.85)');
    grad.addColorStop(0.55, 'rgba(92, 42, 18, 0.42)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }

  return configureColorTexture(new THREE.CanvasTexture(canvas), maxAniso);
}

/**
 * Generates brushed metallic EMI shield label texture
 */
export function createShieldTexture(label: string, maxAniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#aeb6bf';
  ctx.fillRect(0, 0, 512, 512);

  // Horizontal brushed nickel streaks
  for (let y = 0; y < 512; y += 2) {
    const shade = 158 + Math.floor(Math.sin(y * 0.27) * 14 + (Math.random() - 0.5) * 16);
    ctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 9})`;
    ctx.fillRect(0, y, 512, 2);
  }

  // Border frame
  ctx.strokeStyle = 'rgba(40,48,58,0.45)';
  ctx.lineWidth = 8;
  ctx.strokeRect(16, 16, 480, 480);

  // Stamped vent holes
  ctx.fillStyle = '#2d3748';
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 5; col++) {
      ctx.fillRect(88 + col * 72, 92 + row * 290, 38, 18);
    }
  }

  ctx.fillStyle = 'rgba(32, 41, 52, 0.65)';
  ctx.font = 'bold 28px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label, 256, 248);
  ctx.font = '500 18px "JetBrains Mono", monospace';
  ctx.fillText('PRY TO ACCESS', 256, 286);

  return configureColorTexture(new THREE.CanvasTexture(canvas), maxAniso);
}

/**
 * Generates BGA gold solder pads footprint exposed when a chip is lifted
 */
export function createBGAPadTexture(cols: number, rows: number, maxAniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#122922';
  ctx.fillRect(0, 0, 256, 256);

  const margin = 24;
  const usable = 256 - margin * 2;
  const stepX = cols > 1 ? usable / (cols - 1) : 0;
  const stepY = rows > 1 ? usable / (rows - 1) : 0;
  const r = Math.max(4, Math.min(18, usable / (Math.max(cols, rows) * 2.5)));

  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      const px = cols === 1 ? 128 : margin + gx * stepX;
      const py = rows === 1 ? 128 : margin + gy * stepY;
      // Outer solder ring
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
      // Shiny silver-tin highlight
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.arc(px - r * 0.2, py - r * 0.2, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return configureColorTexture(new THREE.CanvasTexture(canvas), maxAniso);
}

/**
 * Generates magnetic heat-insulation silicone repair mat texture inspired by
 * multi-compartment technician pads (no brand text) with dynamic base color.
 */
export function createESDMatTexture(maxAniso: number, baseHex = '#cbd2d9'): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(1024, 1024);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 1024, 1024);

  // Subtle silicone micro-grain
  for (let i = 0; i < 6500; i++) {
    const x = (i * 193) % 1024;
    const y = (i * 311) % 1024;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(15,23,42,0.035)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Outer raised silicone rim shadow
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.24)';
  ctx.lineWidth = 10;
  ctx.strokeRect(18, 18, 988, 988);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, 976, 976);

  // Upper partitioned cubby & tray strip (matching top pockets on silicone pad)
  const drawTraySlot = (x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.08)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 3, y + 3, w - 6, h - 6);
  };

  // Top row long storage slots
  drawTraySlot(42, 40, 210, 56);
  drawTraySlot(266, 40, 175, 56);
  drawTraySlot(454, 40, 165, 56);
  drawTraySlot(632, 40, 225, 56);

  // Circular magnetic dish + badge ring on upper right
  ctx.fillStyle = 'rgba(15, 23, 42, 0.1)';
  ctx.beginPath();
  ctx.arc(926, 78, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(926, 78, 30, 0, Math.PI * 2);
  ctx.stroke();

  // Second row small screw compartments (left & center) + tool pocket (right)
  for (let i = 0; i < 6; i++) {
    drawTraySlot(42 + i * 94, 112, 84, 62);
  }
  drawTraySlot(616, 112, 240, 62);

  // Clean recessed central work zone
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.beginPath();
  ctx.roundRect(44, 198, 706, 710, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.18)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Faint micro-rework alignment lines inside center zone
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.075)';
  ctx.lineWidth = 1;
  for (let gx = 92; gx < 730; gx += 48) {
    ctx.beginPath();
    ctx.moveTo(gx, 212);
    ctx.lineTo(gx, 892);
    ctx.stroke();
  }
  for (let gy = 240; gy < 892; gy += 48) {
    ctx.beginPath();
    ctx.moveTo(58, gy);
    ctx.lineTo(736, gy);
    ctx.stroke();
  }

  // Right-side numbered screw organizer grid matrix (like lower-right of reference pad)
  drawTraySlot(768, 198, 214, 710);
  for (let row = 0; row < 12; row++) {
    for (let col = 0; col < 6; col++) {
      const hx = 790 + col * 34;
      const hy = 230 + row * 54;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
      ctx.beginPath();
      ctx.arc(hx, hy, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  // Precision metric ruler markings along bottom front border
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.42)';
  ctx.fillStyle = 'rgba(15, 23, 42, 0.56)';
  ctx.font = 'bold 14px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  for (let cm = 0; cm <= 30; cm++) {
    const x = 64 + (cm / 30) * 896;
    ctx.beginPath();
    ctx.moveTo(x, 976);
    ctx.lineTo(x, cm % 5 === 0 ? 948 : 962);
    ctx.stroke();
    if (cm % 5 === 0) {
      ctx.fillText(`${cm}`, x, 938);
    }
  }

  // Subtle corner silicone texture spec box (no brand text)
  ctx.fillStyle = 'rgba(15, 23, 42, 0.12)';
  ctx.fillRect(838, 932, 134, 46);
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(838, 932, 134, 46);

  return configureColorTexture(new THREE.CanvasTexture(canvas), maxAniso);
}

/**
 * Generates dark walnut / laminate workbench surface texture
 */
export function createDeskWoodTexture(maxAniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#1b1d22';
  ctx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 2) {
    const v = Math.sin(y * 0.05) * 6 + Math.cos(y * 0.21) * 3;
    const base = Math.round(28 + v);
    ctx.fillStyle = `rgb(${base}, ${base + 2}, ${base + 6})`;
    ctx.fillRect(0, y, 512, 2);
  }

  const tex = configureColorTexture(new THREE.CanvasTexture(canvas), maxAniso);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

/**
 * Generates soft radial contact shadow alpha map
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  const grad = ctx.createRadialGradient(128, 128, 16, 128, 128, 122);
  grad.addColorStop(0, 'rgba(0,0,0,0.68)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates soft radial ironbow thermal hotspot sprite texture
 */
export function createThermalGlowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  const grad = ctx.createRadialGradient(128, 128, 4, 128, 128, 122);
  grad.addColorStop(0, 'rgba(255, 255, 210, 1)');
  grad.addColorStop(0.24, 'rgba(255, 200, 45, 0.92)');
  grad.addColorStop(0.5, 'rgba(245, 72, 18, 0.72)');
  grad.addColorStop(0.75, 'rgba(130, 12, 120, 0.35)');
  grad.addColorStop(1, 'rgba(40, 5, 80, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates crisp SMD passive/sensor top markings for resistor, diode, thermistor
 */
export function createPassiveTopTexture(
  kind: 'SMD_RES' | 'SMD_DIODE' | 'THERMISTOR' | 'SMD_CAP',
  code: string,
  burnt: boolean,
  maxAniso: number,
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 128);

  if (kind === 'SMD_RES') {
    ctx.fillStyle = burnt ? '#2a1a16' : '#14171c';
    ctx.fillRect(0, 0, 256, 128);
    // Silver end terminations
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, 0, 32, 128);
    ctx.fillRect(224, 0, 32, 128);
    ctx.fillStyle = burnt ? 'rgba(210, 140, 110, 0.5)' : '#f8fafc';
    ctx.font = 'bold 46px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(burnt ? 'OPEN' : code, 128, 66);
  } else if (kind === 'SMD_DIODE') {
    ctx.fillStyle = burnt ? '#2b1b16' : '#1d222b';
    ctx.fillRect(0, 0, 256, 128);
    // Silver end pins
    ctx.fillStyle = '#d1d5db';
    ctx.fillRect(0, 0, 24, 128);
    ctx.fillRect(232, 0, 24, 128);
    // Distinct cathode polarity stripe on right side
    ctx.fillStyle = burnt ? '#854d0e' : '#e2e8f0';
    ctx.fillRect(178, 6, 26, 116);
    ctx.fillStyle = burnt ? '#fca5a5' : '#94a3b8';
    ctx.font = 'bold 34px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(code, 102, 66);
  } else if (kind === 'THERMISTOR') {
    ctx.fillStyle = burnt ? '#2b2419' : '#0f5c6e';
    ctx.fillRect(0, 0, 256, 128);
    // Gold/silver end pads
    ctx.fillStyle = '#d4af37';
    ctx.fillRect(0, 0, 28, 128);
    ctx.fillRect(228, 0, 28, 128);
    ctx.fillStyle = burnt ? '#fdba74' : '#e0f2fe';
    ctx.font = 'bold 38px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(burnt ? 'HOT!' : 'NTC', 128, 66);
  } else {
    ctx.fillStyle = burnt ? '#3b2116' : '#b88952';
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = '#d1d5db';
    ctx.fillRect(0, 0, 32, 128);
    ctx.fillRect(224, 0, 32, 128);
    if (burnt) {
      ctx.fillStyle = 'rgba(12, 8, 6, 0.78)';
      ctx.beginPath();
      ctx.arc(128, 64, 48, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (burnt) {
    ctx.fillStyle = 'rgba(10, 6, 4, 0.45)';
    ctx.beginPath();
    ctx.ellipse(128, 64, 62, 34, 0.15, 0, Math.PI * 2);
    ctx.fill();
  }

  return configureColorTexture(new THREE.CanvasTexture(canvas), maxAniso);
}

/**
 * Generates local repair store signboard texture
 */
export function createStoreSignTexture(
  title: string,
  subtitle: string,
  bgColor: string,
  textColor: string,
  accentColor: string,
  maxAniso: number,
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(1024, 256);
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 1024, 256);

  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 10;
  ctx.strokeRect(16, 16, 992, 224);

  ctx.fillStyle = textColor;
  ctx.font = 'bold 74px "Outfit", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 512, 104);

  ctx.fillStyle = accentColor;
  ctx.font = 'bold 30px "JetBrains Mono", monospace';
  ctx.fillText(subtitle, 512, 178);

  return configureColorTexture(new THREE.CanvasTexture(canvas), maxAniso);
}

/**
 * Generates tiled shop floor texture
 */
export function createShopFloorTexture(
  baseHex: string,
  groutHex: string,
  maxAniso: number,
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = groutHex;
  ctx.fillRect(0, 0, 512, 512);

  const tiles = 4;
  const tileSize = 512 / tiles;
  for (let y = 0; y < tiles; y++) {
    for (let x = 0; x < tiles; x++) {
      ctx.fillStyle = baseHex;
      ctx.fillRect(x * tileSize + 3, y * tileSize + 3, tileSize - 6, tileSize - 6);
      // subtle sheen variation
      if ((x + y) % 2 === 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.03)';
        ctx.fillRect(x * tileSize + 3, y * tileSize + 3, tileSize - 6, tileSize - 6);
      }
    }
  }

  const tex = configureColorTexture(new THREE.CanvasTexture(canvas), maxAniso);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  return tex;
}

/**
 * Generates glowing digital oscilloscope waveform screen texture
 */
export function createOscilloscopeScreenTexture(maxAniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 320);
  ctx.fillStyle = '#071618';
  ctx.fillRect(0, 0, 512, 320);

  // Graticule grid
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

  // CH1 yellow PWM square wave
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const x0 = 36 + i * 74;
    ctx.lineTo(x0, 128);
    ctx.lineTo(x0, 72);
    ctx.lineTo(x0 + 36, 72);
    ctx.lineTo(x0 + 36, 128);
  }
  ctx.stroke();

  // CH2 cyan ripple sine wave
  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  for (let x = 36; x <= 476; x += 4) {
    const y = 212 + Math.sin((x - 36) * 0.055) * 32;
    if (x === 36) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Mini readout overlay
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 18px "JetBrains Mono", monospace';
  ctx.fillText('CH1 1.8V  25MHz', 38, 286);
  ctx.fillStyle = '#22d3ee';
  ctx.fillText('CH2 3.9V  I2C OK', 278, 286);

  return configureColorTexture(new THREE.CanvasTexture(canvas), maxAniso);
}

/**
 * Generates benchtop digital station LCD texture (Hot Air / Soldering / Meter)
 */
export function createStationLCDTexture(
  line1: string,
  line2: string,
  accentColor: string,
  bgColor: string,
  maxAniso: number,
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 120);

  ctx.fillStyle = accentColor;
  ctx.font = 'bold 54px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(line1, 128, 52);

  ctx.fillStyle = 'rgba(226,232,240,0.8)';
  ctx.font = 'bold 20px "JetBrains Mono", monospace';
  ctx.fillText(line2, 128, 98);

  return configureColorTexture(new THREE.CanvasTexture(canvas), maxAniso);
}


