export type ToolId =
  | 'inspect'
  | 'spudger'
  | 'dc_power'
  | 'multimeter'
  | 'flux'
  | 'hot_air'
  | 'soldering_iron'
  | 'tweezers';

export type MultimeterMode = 'diode' | 'ohms' | 'voltage';

export type CameraPreset = 'board' | 'angle' | 'closeup' | 'shield' | 'shop';

export type StoreTheme = 'sunlit_shop' | 'night_market' | 'mall_kiosk';

export type GraphicsQuality = 'standard' | 'high';

export type BoardCategory = 'smartphone' | 'button_phone';

export type BoardModelId =
  | 'apex_pro_15'
  | 'apex_pro_16_max'
  | 'nova_ultra_s24'
  | 'nova_fold_z6'
  | 'pixelia_9_pro'
  | 'volt_x14_5g'
  | 'onepulse_13_pro'
  | 'kira_3310'
  | 'metro_k220';

export type ComponentType =
  | 'PMIC'
  | 'CHARGING_IC'
  | 'DISPLAY_IC'
  | 'AUDIO_IC'
  | 'NAND_IC'
  | 'RF_IC'
  | 'SMD_CAP'
  | 'SMD_RES'
  | 'SMD_DIODE'
  | 'THERMISTOR';

export type FaultType =
  | 'vdd_main_short'
  | 'pmic_short'
  | 'no_charge_ic'
  | 'open_resistor'
  | 'blown_diode'
  | 'bad_thermistor'
  | 'no_display_ic'
  | 'no_audio_ic'
  | 'bootloop_nand'
  | 'no_service_rf';

export type PartSolderState =
  | 'factory'     // original soldered part
  | 'heating_off' // currently being heated for removal
  | 'removed'     // lifted off, empty pads exposed
  | 'placed'      // new part set on pads, not yet reflowed
  | 'reflowed';   // new part properly soldered with hot air

export interface ComponentSpec {
  id: string;
  type: ComponentType;
  label: string;        // silkscreen code e.g. PM8550, C402, R12, D301, TH1
  name: string;         // human readable name
  rail: string;         // associated power/signal rail
  description: string;
  underShield: boolean; // covered by removable EMI shield
  x: number;            // board-local X (world units)
  z: number;            // board-local Z (world units)
  w: number;            // width
  d: number;            // depth
  h: number;            // height
  idealTemp: number;    // °C recommended hot air temp
  pinCountLabel: string;
  normalDiode: number;  // e.g. 0.420 V drop
  normalOhms: number;   // nominal resistance in ohms (e.g. 10000 for 10k resistor/thermistor)
  normalVolt: number;   // e.g. 3.85 V
  replacementPrice: number;
}

export interface TestPointSpec {
  id: string;
  label: string;        // e.g. TP_VDD
  railName: string;
  linkedComponentId: string;
  x: number;
  z: number;
  underShield: boolean;
  normalDiode: number;
  normalOhms: number;
  normalVolt: number;
}

export interface ShieldSpec {
  id: string;
  label: string;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
}

export interface BoardOutlinePoint {
  x: number;
  z: number;
}

export interface BoardSpec {
  id: BoardModelId;
  category: BoardCategory;
  phoneName: string;
  boardCode: string;
  year: number;
  pcbColor: string;
  pcbEdgeColor: string;
  traceColor: string;
  silkscreenColor: string;
  accentColor: string;
  outline: BoardOutlinePoint[];
  shield: ShieldSpec;
  components: ComponentSpec[];
  testPoints: TestPointSpec[];
  batteryConn: { x: number; z: number; w: number; d: number };
  usbPort: { x: number; z: number; w: number; d: number };
  socChip: { x: number; z: number; w: number; d: number; label: string };
  fpcConnectors: Array<{ x: number; z: number; w: number; d: number; rot?: number }>;
  inductors: Array<{ x: number; z: number; w: number; d: number; h: number }>;
  keypadDomes?: Array<{ x: number; z: number; r: number }>;
  speakerPads?: { x: number; z: number };
}

export interface ComponentRuntimeState {
  id: string;
  installedType: ComponentType;
  isFaultyInstalled: boolean;
  solderState: PartSolderState;
  fluxApplied: boolean;
  meltProgress: number;     // 0 -> 1
  temperature: number;      // local component °C
  overheatDamage: number;   // 0 -> 100
  isReplacementPart: boolean;
}

export interface FaultScenario {
  id: FaultType;
  title: string;
  customerSymptom: string;
  faultyComponentType: ComponentType;
  targetTestPointLabel: string;
  dcIdleCurrent: number;      // amps when connected before power button
  dcBootCurrentPeak: number;  // amps after power press
  dcBootBehavior:
    | 'dead_short'
    | 'no_charge'
    | 'open_res'
    | 'blown_diode'
    | 'thermal_error'
    | 'boot_no_disp'
    | 'boot_no_audio'
    | 'bootloop'
    | 'boot_no_rf';
  reward: number;
  hints: {
    symptomClue: string;
    probeClue: string;
    thermalClue: string;
    repairClue: string;
  };
}

export interface ActiveTicket {
  ticketNumber: string;
  board: BoardSpec;
  fault: FaultScenario;
  faultyComponentId: string;
  measurementJitter: Record<string, number>;
  startedAt: number;
  customerName?: string;
  promisedMinutes?: number;
  deadlineAt?: number;
  timeBonus?: number;
}

export interface WalkInCustomer {
  id: string;
  name: string;
  greeting: string;
  shirtColor: string;
  ticket: ActiveTicket;
  arrivedAt: number;
  promisedMinutes?: number;
  deadlineAt?: number;
  timeBonus?: number;
}

export interface ProbeReading {
  pointLabel: string;
  railName: string;
  mode: MultimeterMode;
  valueText: string;     // e.g. "0.002", "10.0 kΩ", "OL", "5.04 V"
  numericValue: number | null;
  status: 'normal' | 'short' | 'open' | 'low' | 'high';
  note: string;
  timestamp: number;
}

export interface InspectionInfo {
  title: string;
  subtitle: string;
  rail: string;
  description: string;
  extra?: string;
}

export interface RepairProgressStats {
  completedRepairs: number;
  totalEarned: number;
  currentStreak: number;
  bestStreak: number;
  perfectRepairs: number;
  history: Array<{
    ticketNumber: string;
    phoneName: string;
    faultTitle: string;
    timeSec: number;
    accuracy: number;
    earned: number;
    timestamp: number;
  }>;
}

export interface VerificationResult {
  passed: boolean;
  title: string;
  summary: string;
  issues: string[];
  accuracy: number;
  heatScore: number;
  timeSec: number;
  earned: number;
  partsCost: number;
  shieldReplaced: boolean;
  onTimeBonus?: number;
}

export interface HelpStep {
  id: string;
  title: string;
  instruction: string;
  recommendedTool: ToolId;
  highlightId: string | null;
  completed: boolean;
}

export interface CustomModelPartInfo {
  id: string;
  name: string;
  isFaulty: boolean;
  faultKind: 'short_cap' | 'cold_joint' | 'open_trace' | 'burnt_ic';
  solderState: PartSolderState;
  fluxApplied: boolean;
  temperature: number;
  meltProgress: number;
  normalDiode: number;
  normalOhms: number;
  normalVolt: number;
}

