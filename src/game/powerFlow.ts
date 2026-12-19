import type { BoardSpec } from './types';

export interface PowerFlowStage {
  id: string;
  index: number;
  parentIndex: number | null; // Enables realistic multi-branch PMIC distribution!
  title: string;
  partLabel: string;
  rail: string;
  voltage: string;
  diodeDrop: string;
  expectedAmps: number;
  faultAmps: string;
  color: string;
  x: number;
  z: number;
  description: string;
  ifFailed: string;
}

/**
 * Generates an accurate board-specific multi-branch boot power tree matching real
 * boardview schematics: Battery -> Protection Diode -> Charging IC -> Filter Cap
 * -> PMIC -> fanning out to Enable/Thermistor, SoC/CPU, NAND Storage, and Display.
 */
export function buildPowerFlowStages(board: BoardSpec): PowerFlowStage[] {
  const byType = (types: string[]) =>
    board.components.find((c) => types.includes(c.type));

  const diode = byType(['SMD_DIODE']);
  const chg = byType(['CHARGING_IC']);
  const cap = byType(['SMD_CAP']);
  const pmic = byType(['PMIC']);
  const res = byType(['SMD_RES', 'THERMISTOR']);
  const nand = byType(['NAND_IC']);
  const disp = byType(['DISPLAY_IC']);

  const stages: PowerFlowStage[] = [
    {
      id: 'pf_battery',
      index: 0,
      parentIndex: null,
      title: 'Battery Input',
      partLabel: 'BAT CON',
      rail: 'VBAT_RAW',
      voltage: '4.0V DC',
      diodeDrop: '0.430 V',
      expectedAmps: 0.0,
      faultAmps: '0.00A (No input)',
      color: '#ef4444',
      x: board.batteryConn.x,
      z: board.batteryConn.z,
      description: 'Raw DC power enters from the lithium battery or your bench DC supply.',
      ifFailed: 'Completely dead board — 0.00A draw even when pressing power button.',
    },
  ];

  let spineIdx = 0;

  if (diode) {
    stages.push({
      id: 'pf_diode',
      index: stages.length,
      parentIndex: spineIdx,
      title: 'Protection Diode',
      partLabel: diode.label,
      rail: diode.rail,
      voltage: '3.95V VBAT',
      diodeDrop: `${diode.normalDiode.toFixed(3)} V`,
      expectedAmps: 0.0,
      faultAmps: '1.80A+ (Dead short)',
      color: '#f97316',
      x: diode.x,
      z: diode.z,
      description: 'Clamps charger spikes and blocks reverse polarity before main rails power up.',
      ifFailed: 'Dead short to ground — burns hot on thermal cam with continuous meter beep.',
    });
    spineIdx = stages.length - 1;
  }

  if (chg) {
    stages.push({
      id: 'pf_chg',
      index: stages.length,
      parentIndex: spineIdx,
      title: 'Charging / Power-Path IC',
      partLabel: chg.label,
      rail: chg.rail,
      voltage: '4.0V VDD_MAIN',
      diodeDrop: `${chg.normalDiode.toFixed(3)} V`,
      expectedAmps: 0.01,
      faultAmps: '0.00A or 0.95A leak',
      color: '#f59e0b',
      x: chg.x,
      z: chg.z,
      description: 'Switches between USB 5V and battery to build the main VDD_MAIN / VPH_PWR rail.',
      ifFailed: 'Won’t charge, USB 0.0A, or main system rail missing completely.',
    });
    spineIdx = stages.length - 1;
  }

  if (cap) {
    stages.push({
      id: 'pf_cap',
      index: stages.length,
      parentIndex: spineIdx,
      title: 'Main Filter Capacitor',
      partLabel: cap.label,
      rail: cap.rail,
      voltage: '4.0V Filtered',
      diodeDrop: `${cap.normalDiode.toFixed(3)} V`,
      expectedAmps: 0.01,
      faultAmps: '2.00A (Instant OCP)',
      color: '#eab308',
      x: cap.x,
      z: cap.z,
      description: 'Decouples noise on VDD_MAIN so buck converters start cleanly.',
      ifFailed: '#1 cause of dead shorts! Pulls entire VDD_MAIN rail directly to 0.00V.',
    });
    spineIdx = stages.length - 1;
  }

  let pmicIdx = spineIdx;
  if (pmic) {
    stages.push({
      id: 'pf_pmic',
      index: stages.length,
      parentIndex: spineIdx,
      title: 'PMIC (Main Power Hub)',
      partLabel: pmic.label,
      rail: pmic.rail,
      voltage: '0.8V / 1.8V / 2.8V',
      diodeDrop: `${pmic.normalDiode.toFixed(3)} V`,
      expectedAmps: 0.05,
      faultAmps: '0.03A stuck / warm',
      color: '#10b981',
      x: pmic.x,
      z: pmic.z,
      description: 'Generates all regulated buck & LDO rails fanning out to CPU, RAM, NAND, and display.',
      ifFailed: 'Stuck low current (0.04–0.08A), missing secondary LDO rails, warm PMIC.',
    });
    pmicIdx = stages.length - 1;
  }

  // True multi-branch fan-out from the PMIC hub!
  if (res) {
    stages.push({
      id: 'pf_res',
      index: stages.length,
      parentIndex: pmicIdx,
      title: 'Enable / NTC Sense',
      partLabel: res.label,
      rail: res.rail,
      voltage: '1.8V VIO_PG',
      diodeDrop: `${res.normalDiode.toFixed(3)} V`,
      expectedAmps: 0.06,
      faultAmps: 'False temp error',
      color: '#06b6d4',
      x: res.x,
      z: res.z,
      description: 'Pull-up resistor & thermistor confirm safe temperature and send “Power Good”.',
      ifFailed: 'False “Too Hot/Cold” charging pause or phone refuses to wake up.',
    });
  }

  const socIdx = stages.length;
  stages.push({
    id: 'pf_soc',
    index: socIdx,
    parentIndex: pmicIdx,
    title: 'CPU / SoC Core Boot',
    partLabel: board.socChip.label,
    rail: 'VDD_CORE',
    voltage: '0.85V VCORE',
    diodeDrop: '0.260 V',
    expectedAmps: 0.14,
    faultAmps: '0.11A frozen draw',
    color: '#38bdf8',
    x: board.socChip.x,
    z: board.socChip.z,
    description: 'Processor powers up, starts clock & reset lines, and reads bootloader firmware.',
    ifFailed: 'Frozen fixed current (0.10–0.18A) with permanently black screen.',
  });

  if (nand) {
    stages.push({
      id: 'pf_nand',
      index: stages.length,
      parentIndex: socIdx,
      title: 'NAND / OS Storage',
      partLabel: nand.label,
      rail: nand.rail,
      voltage: '1.8V / 2.8V',
      diodeDrop: `${nand.normalDiode.toFixed(3)} V`,
      expectedAmps: 0.24,
      faultAmps: '0.14→0.00A loop',
      color: '#818cf8',
      x: nand.x,
      z: nand.z,
      description: 'Loads OS partition into RAM so the phone advances beyond the boot logo.',
      ifFailed: 'Bootloops on brand logo with repeating current spikes.',
    });
  }

  if (disp) {
    stages.push({
      id: 'pf_boot',
      index: stages.length,
      parentIndex: pmicIdx,
      title: 'Display & Backlight Boot',
      partLabel: disp.label,
      rail: disp.rail,
      voltage: '±5.5V / LED+',
      diodeDrop: `${disp.normalDiode.toFixed(3)} V`,
      expectedAmps: 0.38,
      faultAmps: '0.35A+ (No image)',
      color: '#e879f9',
      x: disp.x,
      z: disp.z,
      description: 'Boosts backlight & LCD/OLED voltages — the logo illuminates and phone boots ON!',
      ifFailed: 'Vibrates & rings normally, but display stays completely dark.',
    });
  }

  return stages;
}
