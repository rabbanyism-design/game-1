import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  Activity,
  Box,
  ChevronDown,
  ChevronUp,
  Clock,
  Crown,
  Droplets,
  Eye,
  EyeOff,
  Flame,
  Gauge,
  Glasses,
  HelpCircle,
  Inbox,
  Layers,
  Lightbulb,
  LightbulbOff,
  Lock,
  Microscope,
  PenTool,
  Plus,
  Scissors,
  Settings,
  Thermometer,
  Upload,
  Volume2,
  VolumeX,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  SPARE_PARTS_CATALOG,
  createInitialComponentStates,
  formatOhms,
  generateTicket,
  generateWalkInCustomer,
} from './game/boards';
import { benchAudio } from './game/audio';
import { getTranslations, type Language } from './game/i18n';
import { RepairSceneController, type SceneSyncState } from './game/scene';
import { buildPowerFlowStages } from './game/powerFlow';
import {
  type AssemblyLayerId,
  type AssemblyPartInfo,
} from './game/phoneAssembly';
import type {
  ActiveTicket,
  BoardModelId,
  CameraPreset,
  ComponentRuntimeState,
  ComponentSpec,
  ComponentType,
  CustomModelPartInfo,
  GraphicsQuality,
  HelpStep,
  InspectionInfo,
  MultimeterMode,
  PartSolderState,
  ProbeReading,
  RepairProgressStats,
  StoreTheme,
  TestPointSpec,
  ToolId,
  VerificationResult,
  WalkInCustomer,
} from './game/types';
import { BoardSelector } from './components/BoardSelector';
import { CompletionModal } from './components/CompletionModal';
import { DrawerPanel } from './components/DrawerPanel';
import { HelpGuide } from './components/HelpGuide';
import { InstrumentPanel } from './components/InstrumentPanel';
import { MicroscopeOverlay } from './components/MicroscopeOverlay';
import { PowerFlowPanel } from './components/PowerFlowPanel';
import { SettingsModal } from './components/SettingsModal';
import { VisitorGateModal, type StudentSession } from './components/VisitorGateModal';
import { WalkInCard } from './components/WalkInCard';

const STATS_STORAGE_KEY = 'microlab_repair_stats_v1';
const THEME_STORAGE_KEY = 'microlab_store_theme_v1';
const GRAPHICS_STORAGE_KEY = 'gsm_fix_graphics_v1';
const OPACITY_STORAGE_KEY = 'gsm_fix_ui_opacity_v1';
const SHOP_OPEN_STORAGE_KEY = 'gsm_fix_shop_open_v1';
const LANG_STORAGE_KEY = 'gsm_fix_lang_v1';
const MAT_COLOR_STORAGE_KEY = 'gsm_fix_mat_color_v1';
const SCOPE_COLOR_STORAGE_KEY = 'gsm_fix_scope_color_v1';
const STUDENT_STORAGE_KEY = 'gsm_fix_student_v1';

const DEFAULT_STATS: RepairProgressStats = {
  completedRepairs: 0,
  totalEarned: 0,
  currentStreak: 0,
  bestStreak: 0,
  perfectRepairs: 0,
  history: [],
};

function loadStats(): RepairProgressStats {
  try {
    const raw = localStorage.getItem(STATS_STORAGE_KEY);
    if (!raw) return DEFAULT_STATS;
    return { ...DEFAULT_STATS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_STATS;
  }
}

function loadMatColor(): string {
  try {
    const raw = localStorage.getItem(MAT_COLOR_STORAGE_KEY);
    if (raw && /^#[0-9a-fA-F]{6}$/.test(raw)) return raw;
  } catch {
    // ignore
  }
  return '#cbd2d9';
}

function loadMicroscopeColor(): string {
  try {
    const raw = localStorage.getItem(SCOPE_COLOR_STORAGE_KEY);
    if (raw && /^#[0-9a-fA-F]{6}$/.test(raw)) return raw;
  } catch {
    // ignore
  }
  return '#e8edf2';
}

function loadStudentSession(): StudentSession | null {
  try {
    const raw = localStorage.getItem(STUDENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StudentSession>;
    if (
      typeof parsed.studentKey === 'string' &&
      typeof parsed.fullName === 'string' &&
      typeof parsed.shopName === 'string' &&
      typeof parsed.mobileNumber === 'string' &&
      typeof parsed.batchNumber === 'string'
    ) {
      return parsed as StudentSession;
    }
  } catch {
    // ignore
  }
  return null;
}

function saveStudentSession(student: StudentSession | null) {
  try {
    if (!student) {
      localStorage.removeItem(STUDENT_STORAGE_KEY);
    } else {
      localStorage.setItem(STUDENT_STORAGE_KEY, JSON.stringify(student));
    }
  } catch {
    // ignore
  }
}

function saveStats(stats: RepairProgressStats) {
  try {
    localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // ignore storage quota errors
  }
}

function syncStatsToPhpApi(
  playerKey: string | undefined,
  stats: RepairProgressStats,
  latestRepair?: RepairProgressStats['history'][number],
) {
  if (!playerKey) return;
  try {
    void fetch('./api/stats.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerKey,
        completedRepairs: stats.completedRepairs,
        totalEarned: stats.totalEarned,
        currentStreak: stats.currentStreak,
        bestStreak: stats.bestStreak,
        perfectRepairs: stats.perfectRepairs,
        latestRepair,
      }),
    }).catch(() => {});
  } catch {
    // ignore on static/non-PHP hosts
  }
}

function loadTheme(): StoreTheme {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === 'sunlit_shop' || raw === 'night_market' || raw === 'mall_kiosk') return raw;
  } catch {
    // ignore
  }
  return 'sunlit_shop';
}

function loadGraphicsQuality(): GraphicsQuality {
  try {
    const raw = localStorage.getItem(GRAPHICS_STORAGE_KEY);
    if (raw === 'standard' || raw === 'high') return raw;
  } catch {
    // ignore
  }
  return 'high';
}

function loadUiOpacity(): number {
  try {
    const raw = Number(localStorage.getItem(OPACITY_STORAGE_KEY));
    if (Number.isFinite(raw) && raw >= 30 && raw <= 100) return raw;
  } catch {
    // ignore
  }
  return 95;
}

function loadShopOpen(): boolean {
  try {
    const raw = localStorage.getItem(SHOP_OPEN_STORAGE_KEY);
    if (raw === '0') return false;
  } catch {
    // ignore
  }
  return true;
}

function loadLanguage(): Language {
  try {
    const raw = localStorage.getItem(LANG_STORAGE_KEY);
    if (raw === 'bn' || raw === 'en') return raw;
  } catch {
    // ignore
  }
  return 'en';
}

const STORE_THEMES: Array<{ id: StoreTheme; labelKey: 'themeShop' | 'themeStall' | 'themeKiosk' }> = [
  { id: 'sunlit_shop', labelKey: 'themeShop' },
  { id: 'night_market', labelKey: 'themeStall' },
  { id: 'mall_kiosk', labelKey: 'themeKiosk' },
];

const TOOLS: Array<{ id: ToolId; icon: typeof Eye }> = [
  { id: 'inspect', icon: Eye },
  { id: 'spudger', icon: Wrench },
  { id: 'dc_power', icon: Zap },
  { id: 'multimeter', icon: Gauge },
  { id: 'flux', icon: Droplets },
  { id: 'hot_air', icon: Flame },
  { id: 'soldering_iron', icon: PenTool },
  { id: 'tweezers', icon: Scissors },
];

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<RepairSceneController | null>(null);

  const [storeTheme, setStoreTheme] = useState<StoreTheme>(() => loadTheme());
  const [stats, setStats] = useState<RepairProgressStats>(() => loadStats());
  const [ticket, setTicket] = useState<ActiveTicket>(() => generateTicket('random'));
  const [components, setComponents] = useState<Record<string, ComponentRuntimeState>>(() =>
    createInitialComponentStates(ticket),
  );

  // Walk-in customers state
  const [incomingCustomer, setIncomingCustomer] = useState<WalkInCustomer | null>(null);
  const [waitingCustomers, setWaitingCustomers] = useState<WalkInCustomer[]>([]);

  const [tool, setTool] = useState<ToolId>('inspect');
  const [multimeterMode, setMultimeterMode] = useState<MultimeterMode>('diode');
  const [selectedSpare, setSelectedSpare] = useState<ComponentType | null>(null);
  const [shieldRemoved, setShieldRemoved] = useState(false);
  const [dcPowerOn, setDcPowerOn] = useState(false);
  const [thermalCamOn, setThermalCamOn] = useState(false);
  const [hotAirTemp, setHotAirTemp] = useState(355);
  const [hotAirFlow, setHotAirFlow] = useState(65);
  const [solderingTemp, setSolderingTemp] = useState(350);

  const [lastReading, setLastReading] = useState<ProbeReading | null>(null);
  const [probedIds, setProbedIds] = useState<Record<string, boolean>>({});
  const [testedDcPower, setTestedDcPower] = useState(false);
  const [inspection, setInspection] = useState<InspectionInfo | null>(null);
  const [hoverLabel, setHoverLabel] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [partsCost, setPartsCost] = useState(0);
  const [wrongSwaps, setWrongSwaps] = useState(0);
  const [heatingCompId, setHeatingCompId] = useState<string | null>(null);

  const [showHelp, setShowHelp] = useState(false);
  const [drawerViewOpen, setDrawerViewOpen] = useState(false);
  const [showTicketModal, setShowTicketModal] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [graphicsQuality, setGraphicsQuality] = useState<GraphicsQuality>(() => loadGraphicsQuality());
  const [uiOpacity, setUiOpacity] = useState<number>(() => loadUiOpacity());
  const [matColor, setMatColor] = useState<string>(() => loadMatColor());
  const [microscopeColor, setMicroscopeColor] = useState<string>(() => loadMicroscopeColor());
  const [student, setStudent] = useState<StudentSession | null>(() => loadStudentSession());
  const [proRefreshBusy, setProRefreshBusy] = useState(false);
  const [customModel, setCustomModel] = useState<{
    fileName: string;
    parts: CustomModelPartInfo[];
    faultyPartId: string;
  } | null>(null);
  const glbInputRef = useRef<HTMLInputElement | null>(null);
  const solderWarnRef = useRef(0);
  const [blockedMessage, setBlockedMessage] = useState<string | null>(null);
  const [shopOpen, setShopOpen] = useState<boolean>(() => loadShopOpen());
  const [lang, setLang] = useState<Language>(() => loadLanguage());
  const t = useMemo(() => getTranslations(lang), [lang]);
  const [upperLightOn, setUpperLightOn] = useState(true);
  const [powerFlowOn, setPowerFlowOn] = useState(false);
  const [powerFlowIndex, setPowerFlowIndex] = useState(0);
  const [powerFlowFaultIndex, setPowerFlowFaultIndex] = useState<number | null>(null);
  const [powerFlowPlaying, setPowerFlowPlaying] = useState(true);
  const [powerFlowCollapsed, setPowerFlowCollapsed] = useState(false);

  // Full Phone Teardown & Exploded Assembly state (default: phone arrives CLOSED; tap parts directly to remove)
  const [teardownVisible, setTeardownVisible] = useState(true);
  const [removedLayers, setRemovedLayers] = useState<Record<AssemblyLayerId, boolean>>({
    back_glass: false,
    screws_brackets: false,
    battery_wireless: false,
    cameras_lidar: false,
    biometrics_earpiece: false,
    audio_haptics: false,
    charging_antennas: false,
    housing_frame: false,
  });
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [symptomHidden, setSymptomHidden] = useState(false);
  const [instrumentCollapsed, setInstrumentCollapsed] = useState(false);
  const [walkInCollapsed, setWalkInCollapsed] = useState(false);
  const [vrActive, setVrActive] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [muted, setMuted] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('board');
  const [microscopeState, setMicroscopeState] = useState({
    active: false,
    diving: false,
    magnification: 24,
  });
  const [verificationResult, setVerificationResult] = useState<VerificationResult | null>(null);
  const [dcCurrent, setDcCurrent] = useState(0);
  const reflowLockRef = useRef<Set<string>>(new Set());

  const toastTimerRef = useRef<number | null>(null);
  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2600);
  }, []);

  // Refs for latest state inside Three.js event callbacks
  const stateRef = useRef({
    ticket,
    components,
    tool,
    multimeterMode,
    selectedSpare,
    shieldRemoved,
    dcPowerOn,
    thermalCamOn,
    hotAirTemp,
    hotAirFlow,
    solderingTemp,
    customModel,
  });

  useEffect(() => {
    stateRef.current = {
      ticket,
      components,
      tool,
      multimeterMode,
      selectedSpare,
      shieldRemoved,
      dcPowerOn,
      thermalCamOn,
      hotAirTemp,
      hotAirFlow,
      solderingTemp,
      customModel,
    };
  }, [
    ticket,
    components,
    tool,
    multimeterMode,
    selectedSpare,
    shieldRemoved,
    dcPowerOn,
    thermalCamOn,
    hotAirTemp,
    hotAirFlow,
    solderingTemp,
    customModel,
  ]);

  // Periodically spawn walk-in customers arriving through the shop doorway ONLY when shop is OPEN and student verified
  useEffect(() => {
    if (!shopOpen || !student || blockedMessage) return;
    const firstDelay = 9000;
    const scheduleNext = (delayMs: number) =>
      window.setTimeout(() => {
        if (shopOpen && student && !blockedMessage && !incomingCustomer && waitingCustomers.length < 4) {
          const cust = generateWalkInCustomer();
          setIncomingCustomer(cust);
          setWalkInCollapsed(false);
          sceneRef.current?.showWalkInCustomer(cust.shirtColor);
          benchAudio.playCustomerBell();
        }
      }, delayMs);

    const t = scheduleNext(firstDelay);
    return () => window.clearTimeout(t);
    // Re-arm timer whenever an active incoming customer clears or shop re-opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incomingCustomer === null, shopOpen, student?.studentKey, blockedMessage]);

  const returnedToastRef = useRef<Set<string>>(new Set());

  // Live 1-second timer for queued customer deadlines & 3D waiting line / drawer sync
  useEffect(() => {
    sceneRef.current?.syncWaitingQueue(
      waitingCustomers.map((c) => ({
        id: c.id,
        shirtColor: c.shirtColor,
        name: c.name,
        seated: (c.promisedMinutes ?? 30) <= 30,
      })),
    );
  }, [waitingCustomers]);

  // Toast when a 1h/2h customer who left the shop returns after timer ends
  useEffect(() => {
    waitingCustomers.forEach((c) => {
      if (
        (c.promisedMinutes ?? 30) > 30 &&
        c.deadlineAt &&
        nowMs >= c.deadlineAt &&
        !returnedToastRef.current.has(c.id)
      ) {
        returnedToastRef.current.add(c.id);
        showToast(t.toastCustomerReturned(c.name));
      }
    });
  }, [nowMs, showToast, t, waitingCustomers]);

  useEffect(() => {
    if (waitingCustomers.length === 0 && !ticket.deadlineAt) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [waitingCustomers.length, ticket.deadlineAt]);

  // Theme switch handler
  const handleSelectTheme = useCallback((nextTheme: StoreTheme) => {
    setStoreTheme(nextTheme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    } catch {
      // ignore
    }
    sceneRef.current?.setStoreTheme(nextTheme);
  }, []);

  const powerFlowStages = useMemo(() => buildPowerFlowStages(ticket.board), [ticket.board]);

  useEffect(() => {
    setPowerFlowIndex(0);
    setPowerFlowFaultIndex(null);
  }, [ticket.board.id]);

  useEffect(() => {
    sceneRef.current?.setPowerFlowState(
      powerFlowOn,
      powerFlowStages,
      powerFlowIndex,
      powerFlowFaultIndex,
    );
  }, [powerFlowOn, powerFlowStages, powerFlowIndex, powerFlowFaultIndex, ticket.ticketNumber]);

  useEffect(() => {
    if (!powerFlowOn || !powerFlowPlaying || powerFlowStages.length <= 1) return;
    const id = window.setInterval(() => {
      setPowerFlowIndex((i) => (i + 1) % powerFlowStages.length);
    }, 2400);
    return () => window.clearInterval(id);
  }, [powerFlowOn, powerFlowPlaying, powerFlowStages.length]);

  const handleChangeGraphics = useCallback((nextQuality: GraphicsQuality) => {
    setGraphicsQuality(nextQuality);
    try {
      localStorage.setItem(GRAPHICS_STORAGE_KEY, nextQuality);
    } catch {
      // ignore
    }
    sceneRef.current?.setGraphicsQuality(nextQuality);
  }, []);

  const handleChangeMatColor = useCallback((hex: string) => {
    setMatColor(hex);
    try {
      localStorage.setItem(MAT_COLOR_STORAGE_KEY, hex);
    } catch {
      // ignore
    }
    sceneRef.current?.setMatColor(hex);
  }, []);

  const handleChangeMicroscopeColor = useCallback((hex: string) => {
    setMicroscopeColor(hex);
    try {
      localStorage.setItem(SCOPE_COLOR_STORAGE_KEY, hex);
    } catch {
      // ignore
    }
    sceneRef.current?.setMicroscopeColor(hex);
  }, []);

  const refreshStudentStatus = useCallback(
    async (manual = false) => {
      if (!student) return;
      if (manual) setProRefreshBusy(true);
      try {
        const res = await fetch(
          `./api/student.php?key=${encodeURIComponent(student.studentKey)}&mobile=${encodeURIComponent(student.mobileNumber)}`,
        );
        const ctype = res.headers.get('content-type') || '';
        if (!ctype.includes('application/json')) return;
        const data = (await res.json()) as {
          ok?: boolean;
          blocked?: boolean;
          found?: boolean;
          error?: string;
          student?: StudentSession;
        };
        if (res.status === 403 || data.blocked) {
          setBlockedMessage(
            data.error || 'Your account has been blocked in the database by the admin.',
          );
          return;
        }
        if (res.status === 404 || data.found === false) {
          saveStudentSession(null);
          setStudent(null);
          return;
        }
        if (res.ok && data.ok && data.student) {
          setBlockedMessage(null);
          setStudent(data.student);
          saveStudentSession(data.student);
          sceneRef.current?.setShopName(data.student.shopName);
          if (manual) {
            showToast(
              data.student.isPro
                ? 'Pro version unlocked! Upload .GLB / .GLTF is now active.'
                : 'Still locked — contact 01998888122 to unlock Pro in database.',
            );
          }
        }
      } catch {
        if (manual) {
          showToast('Could not reach database — check connection.');
        }
      } finally {
        if (manual) setProRefreshBusy(false);
      }
    },
    [showToast, student],
  );

  // Verify visitor against DB on mount and every 30s so admin blocks/Pro unlocks apply immediately
  useEffect(() => {
    if (!student?.studentKey) return;
    void refreshStudentStatus(false);
    const id = window.setInterval(() => {
      void refreshStudentStatus(false);
    }, 30000);
    return () => {
      window.clearInterval(id);
    };
  }, [refreshStudentStatus, student?.studentKey]);

  useEffect(() => {
    if (!student?.studentKey) return;
    let cancelled = false;
    fetch(`./api/stats.php?player=${encodeURIComponent(student.studentKey)}`)
      .then(async (res) => {
        const ctype = res.headers.get('content-type') || '';
        if (!ctype.includes('application/json')) return;
        const data = (await res.json()) as {
          ok?: boolean;
          found?: boolean;
          blocked?: boolean;
          error?: string;
          stats?: RepairProgressStats;
        };
        if (!cancelled && (res.status === 403 || data.blocked)) {
          setBlockedMessage(
            data.error || 'Your account has been blocked in the database by the admin.',
          );
          return;
        }
        if (!cancelled && res.ok && data.ok && data.found && data.stats) {
          setStats(data.stats);
          saveStats(data.stats);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [student?.studentKey]);

  const handleResetStats = useCallback(() => {
    setStats(DEFAULT_STATS);
    saveStats(DEFAULT_STATS);
    if (student?.studentKey) {
      void fetch(`./api/stats.php?player=${encodeURIComponent(student.studentKey)}`, {
        method: 'DELETE',
      }).catch(() => {});
    }
    showToast('Shop stats reset to zero.');
  }, [showToast, student?.studentKey]);

  useEffect(() => {
    document.documentElement.style.setProperty('--ui-opacity', String(uiOpacity / 100));
    try {
      localStorage.setItem(OPACITY_STORAGE_KEY, String(uiOpacity));
    } catch {
      // ignore
    }
  }, [uiOpacity]);

  const handleToggleUpperLight = useCallback(() => {
    setUpperLightOn((prev) => {
      const next = !prev;
      sceneRef.current?.setUpperLightOn(next);
      return next;
    });
  }, []);

  const handleToggleShopOpen = useCallback(() => {
    setShopOpen((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SHOP_OPEN_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // ignore
      }
      sceneRef.current?.setShopOpen(next);
      if (!next && incomingCustomer) {
        setIncomingCustomer(null);
        sceneRef.current?.dismissWalkInCustomer();
      }
      showToast(next ? t.toastShopOpen : t.toastShopClosed);
      return next;
    });
  }, [incomingCustomer, showToast, t.toastShopClosed, t.toastShopOpen]);

  const handleToggleLanguage = useCallback(() => {
    setLang((prev) => {
      const next: Language = prev === 'en' ? 'bn' : 'en';
      try {
        localStorage.setItem(LANG_STORAGE_KEY, next);
      } catch {
        // ignore
      }
      sceneRef.current?.setLanguage(next);
      showToast(getTranslations(next).toastLangSwitched);
      return next;
    });
  }, [showToast]);

  useEffect(() => {
    sceneRef.current?.setAssemblyState(teardownVisible, removedLayers, false);
  }, [teardownVisible, removedLayers, ticket.ticketNumber]);

  const handleAssemblyPartClick = useCallback(
    (info: AssemblyPartInfo) => {
      if (info.layer !== 'housing_frame') {
        setRemovedLayers((prev) => {
          const nextOpen = !prev[info.layer];
          if (nextOpen) {
            benchAudio.playShieldPop(true);
            showToast(`Removed ${info.name}`);
          } else {
            benchAudio.playTweezerClick();
            showToast(`Reinstalled ${info.name}`);
          }
          return { ...prev, [info.layer]: nextOpen };
        });
      }
      if (info.layer === 'housing_frame' || stateRef.current.tool === 'inspect') {
        setInspection({
          title: info.name,
          subtitle: info.category,
          rail: t.teardownTitle,
          description: info.description,
        });
      }
    },
    [showToast, t.teardownTitle],
  );

  // Dynamic Help Guide steps
  const helpSteps = useMemo<HelpStep[]>(() => {
    const targetComp = ticket.board.components.find((c) => c.id === ticket.faultyComponentId)!;
    const targetRt = components[targetComp.id];
    const targetTp = ticket.board.testPoints.find(
      (t) => t.linkedComponentId === targetComp.id,
    );
    const probeHighlight = targetTp ? targetTp.id : targetComp.id;
    const probeLabel = targetTp ? targetTp.label : targetComp.label;
    const needsShieldOff = targetComp.underShield;
    const isPassive =
      targetComp.type === 'SMD_RES' ||
      targetComp.type === 'THERMISTOR' ||
      targetComp.type === 'SMD_CAP' ||
      targetComp.type === 'SMD_DIODE';

    const isFixedAndReflowed =
      targetRt &&
      !targetRt.isFaultyInstalled &&
      targetRt.installedType === targetComp.type &&
      targetRt.solderState === 'reflowed';
    const isRemoved = targetRt?.solderState === 'removed';
    const isPlaced = targetRt?.solderState === 'placed';

    const recModeLabel =
      targetComp.type === 'SMD_RES' || targetComp.type === 'THERMISTOR'
        ? 'Ohms (Ω)'
        : 'Diode or DC V';

    const spareInfo = SPARE_PARTS_CATALOG.find((p) => p.type === targetComp.type);

    const partLabel = `${spareInfo?.label ?? targetComp.type}${isPassive ? ` (${targetComp.pinCountLabel})` : ''}`;

    const list: HelpStep[] = [
      {
        id: 'step_dc',
        title: t.helpSteps.dcTitle,
        instruction: t.helpSteps.dcInst,
        recommendedTool: 'dc_power',
        highlightId: 'battery_conn',
        completed: testedDcPower || Boolean(isFixedAndReflowed),
      },
    ];

    if (needsShieldOff) {
      list.push({
        id: 'step_shield',
        title: t.helpSteps.shieldTitle,
        instruction: t.helpSteps.shieldInst(ticket.board.shield.label),
        recommendedTool: 'spudger',
        highlightId: ticket.board.shield.id,
        completed: shieldRemoved || Boolean(isFixedAndReflowed),
      });
    }

    list.push({
      id: 'step_probe',
      title: t.helpSteps.probeTitle(probeLabel),
      instruction: t.helpSteps.probeInst(recModeLabel, probeLabel, targetComp.rail),
      recommendedTool: 'multimeter',
      highlightId: probeHighlight,
      completed:
        Boolean(probedIds[probeHighlight]) ||
        Boolean(probedIds[targetComp.id]) ||
        Boolean(isFixedAndReflowed),
    });

    list.push({
      id: 'step_flux',
      title: t.helpSteps.fluxTitle(targetComp.label),
      instruction: t.helpSteps.fluxInst(targetComp.name, targetComp.label),
      recommendedTool: 'flux',
      highlightId: targetComp.id,
      completed: Boolean(targetRt?.fluxApplied) || isRemoved || isPlaced || Boolean(isFixedAndReflowed),
    });

    list.push({
      id: 'step_remove',
      title: t.helpSteps.removeTitle(targetComp.label),
      instruction: t.helpSteps.removeInst(targetComp.idealTemp, targetComp.label),
      recommendedTool: 'hot_air',
      highlightId: targetComp.id,
      completed: Boolean(isRemoved || isPlaced || isFixedAndReflowed),
    });

    list.push({
      id: 'step_place',
      title: t.helpSteps.placeTitle(spareInfo?.label ?? targetComp.type),
      instruction: t.helpSteps.placeInst(partLabel),
      recommendedTool: 'tweezers',
      highlightId: targetComp.id,
      completed: Boolean(isPlaced || isFixedAndReflowed),
    });

    list.push({
      id: 'step_reflow',
      title: t.helpSteps.reflowTitle,
      instruction: t.helpSteps.reflowInst,
      recommendedTool: 'hot_air',
      highlightId: targetComp.id,
      completed: Boolean(isFixedAndReflowed),
    });

    if (needsShieldOff) {
      list.push({
        id: 'step_reshield',
        title: t.helpSteps.reshieldTitle,
        instruction: t.helpSteps.reshieldInst,
        recommendedTool: 'spudger',
        highlightId: ticket.board.shield.id,
        completed: !shieldRemoved,
      });
    }

    list.push({
      id: 'step_verify',
      title: t.helpSteps.verifyTitle,
      instruction: t.helpSteps.verifyInst,
      recommendedTool: 'dc_power',
      highlightId: 'battery_conn',
      completed: Boolean(verificationResult?.passed),
    });

    return list;
  }, [components, probedIds, shieldRemoved, t, testedDcPower, ticket, verificationResult]);

  const currentHelpHighlight = useMemo(() => {
    if (!showHelp) return null;
    return helpSteps.find((s) => !s.completed)?.highlightId ?? null;
  }, [showHelp, helpSteps]);

  // Simulate realistic DC current draw waveform while DC Power is ON
  useEffect(() => {
    if (!dcPowerOn) {
      setDcCurrent(0);
      return;
    }

    const computeTargetCurrent = (tSec: number) => {
      if (customModel) {
        const faultyPart = customModel.parts.find((p) => p.isFaulty);
        const removedPart = customModel.parts.find((p) => p.solderState === 'removed');
        if (!faultyPart && !removedPart) return 0.36 + Math.sin(tSec * 2.1) * 0.025;
        if (removedPart) return 0.03 + Math.sin(tSec * 3) * 0.005;
        if (faultyPart?.faultKind === 'short_cap') return 1.48 + Math.sin(tSec * 4) * 0.03;
        if (faultyPart?.faultKind === 'burnt_ic') return 0.96 + Math.sin(tSec * 3.5) * 0.02;
        return 0.12 + Math.sin(tSec * 3) * 0.01;
      }

      const targetRt = components[ticket.faultyComponentId];
      const targetSpec = ticket.board.components.find((c) => c.id === ticket.faultyComponentId);
      const isRepaired =
        targetRt &&
        !targetRt.isFaultyInstalled &&
        targetRt.installedType === targetSpec?.type &&
        targetRt.solderState === 'reflowed';

      if (isRepaired) return 0.34 + Math.sin(tSec * 2.2) * 0.03;
      if (targetRt?.solderState === 'removed') return 0.02 + Math.sin(tSec * 3) * 0.005;
      if (ticket.fault.dcBootBehavior === 'bootloop') {
        const phase = tSec % 3.2;
        if (phase < 0.8) return 0.14;
        if (phase < 1.9) return ticket.fault.dcBootCurrentPeak + (Math.random() - 0.5) * 0.02;
        return 0.01;
      }
      const base =
        ticket.fault.dcIdleCurrent > 0
          ? ticket.fault.dcIdleCurrent
          : ticket.fault.dcBootCurrentPeak;
      return Math.max(0, base + Math.sin(tSec * 4) * 0.015);
    };

    const start = Date.now();
    setDcCurrent(computeTargetCurrent(0));
    const timer = window.setInterval(() => {
      setDcCurrent(computeTargetCurrent((Date.now() - start) / 1000));
    }, 180);
    return () => window.clearInterval(timer);
  }, [dcPowerOn, components, ticket, customModel]);

  // Natural cooling loop for both built-in PCB components and uploaded .GLB/.GLTF model parts
  useEffect(() => {
    const timer = window.setInterval(() => {
      setComponents((prev) => {
        let changed = false;
        const next: Record<string, ComponentRuntimeState> = { ...prev };
        Object.keys(prev).forEach((id) => {
          const rt = prev[id];
          if (id === heatingCompId) return;
          if (rt.temperature > 27) {
            changed = true;
            next[id] = { ...rt, temperature: Math.max(26, rt.temperature - 14) };
          }
        });
        return changed ? next : prev;
      });
      setCustomModel((prev) => {
        if (!prev) return prev;
        let changed = false;
        const nextParts = prev.parts.map((p) => {
          if (p.id === heatingCompId || p.temperature <= 27) return p;
          changed = true;
          return { ...p, temperature: Math.max(26, p.temperature - 14) };
        });
        return changed ? { ...prev, parts: nextParts } : prev;
      });
    }, 180);
    return () => window.clearInterval(timer);
  }, [heatingCompId]);

  // Shared multimeter measurement calculator for BOTH Test Points & discrete components
  const runMeterReading = useCallback(
    (
      pointId: string,
      pointLabel: string,
      railName: string,
      linkedComponentId: string,
      normalDiode: number,
      normalOhms: number,
      normalVolt: number,
      px: number,
      pz: number,
    ) => {
      const { ticket: tk, components: comps, multimeterMode: mode } = stateRef.current;
      sceneRef.current?.triggerProbeAnimation(px, pz);
      setProbedIds((prev) => ({ ...prev, [pointId]: true, [linkedComponentId]: true }));

      const linkedRt = comps[linkedComponentId];
      const linkedSpec = tk.board.components.find((c) => c.id === linkedComponentId);
      const jitter = tk.measurementJitter[pointId] ?? 0;

      const isFaulty = Boolean(linkedRt?.isFaultyInstalled);
      const isRemoved = linkedRt?.solderState === 'removed';
      const isCold = linkedRt?.solderState === 'placed';
      const isWrong = Boolean(
        linkedRt && linkedSpec && linkedRt.installedType !== linkedSpec.type,
      );

      let valueText = '';
      let numericValue: number | null = null;
      let status: ProbeReading['status'] = 'normal';
      let note = '';

      if (mode === 'diode') {
        if (isRemoved || isCold) {
          valueText = 'OL';
          status = 'open';
          note = isRemoved
            ? 'Open circuit — component pads are empty.'
            : 'Open reading — replacement not reflowed yet!';
        } else if (isFaulty || isWrong) {
          const b = tk.fault.dcBootBehavior;
          if (b === 'dead_short' || b === 'blown_diode' || b === 'boot_no_audio' || isWrong) {
            numericValue = 0.002 + Math.abs(jitter * 0.08);
            valueText = numericValue.toFixed(3);
            status = 'short';
            note = `Continuity beep! Short circuit detected on ${railName}.`;
          } else {
            valueText = 'OL';
            status = 'open';
            note = `Open line (OL) on ${railName} — failed component connection.`;
          }
        } else {
          numericValue = Math.max(0.15, normalDiode + jitter);
          valueText = numericValue.toFixed(3);
          status = 'normal';
          note = `Healthy diode drop on ${railName}.`;
        }
        benchAudio.playProbeTouch(status === 'short', status === 'open');
      } else if (mode === 'ohms') {
        if (isRemoved || isCold) {
          valueText = 'OL';
          status = 'open';
          note = 'Infinite resistance — pads open or not reflowed.';
        } else if (isFaulty || isWrong) {
          if (linkedSpec?.type === 'SMD_RES') {
            valueText = 'OL';
            status = 'open';
            note = `Open resistor! Expected ${formatOhms(normalOhms)}.`;
          } else if (linkedSpec?.type === 'THERMISTOR') {
            numericValue = 820;
            valueText = formatOhms(numericValue);
            status = 'low';
            note = `Drifted NTC thermistor! Reads 820 Ω instead of ${formatOhms(normalOhms)} (causes false heat warning).`;
          } else {
            numericValue = 1.4;
            valueText = '1.4 Ω';
            status = 'short';
            note = `Continuity beep! Near-zero short on ${railName}.`;
          }
        } else {
          numericValue = Math.max(10, normalOhms * (1 + jitter));
          valueText = formatOhms(numericValue);
          status = 'normal';
          note = `Resistance within spec on ${pointLabel}.`;
        }
        benchAudio.playProbeTouch(status === 'short', status === 'open');
      } else {
        if (isRemoved || isCold) {
          numericValue = 0;
          valueText = '0.00 V';
          status = 'low';
          note = 'No voltage present — part removed or not soldered.';
        } else if (isFaulty || isWrong) {
          const b = tk.fault.dcBootBehavior;
          if (b === 'dead_short' || b === 'blown_diode') {
            numericValue = 0.04;
            valueText = '0.04 V';
            status = 'short';
            note = `${railName} pulled down to ground by short.`;
          } else {
            numericValue = 0.09 + Math.abs(jitter);
            valueText = `${numericValue.toFixed(2)} V`;
            status = 'low';
            note = `Missing expected ${normalVolt.toFixed(2)}V on ${railName}.`;
          }
        } else {
          numericValue = normalVolt + jitter * 2;
          valueText = `${numericValue.toFixed(2)} V`;
          status = 'normal';
          note = `${railName} regulating normally.`;
        }
        benchAudio.playProbeTouch(status === 'short', false);
      }

      setLastReading({
        pointLabel,
        railName,
        mode,
        valueText,
        numericValue,
        status,
        note,
        timestamp: Date.now(),
      });
    },
    [],
  );

  // Action Handlers
  const handleToggleShield = useCallback(() => {
    const { shieldRemoved: rem, tool: curTool } = stateRef.current;
    if (curTool === 'inspect') {
      setInspection({
        title: stateRef.current.ticket.board.shield.label,
        subtitle: 'EMI / RF Shield Can',
        rail: 'GND Shielding',
        description: rem
          ? 'Removed and stored safely in the magnetic tray.'
          : 'Protects PMIC & Charging ICs. Switch to Shield tool to pry it open.',
      });
      return;
    }
    sceneRef.current?.triggerSpudgerAnimation();
    benchAudio.playShieldPop(!rem);
    setShieldRemoved(!rem);
    showToast(!rem ? 'EMI shield moved to parts tray.' : 'EMI shield snapped back into place.');
  }, [showToast]);

  const handleProbeTestPoint = useCallback(
    (tp: TestPointSpec) => {
      if (stateRef.current.tool === 'inspect') {
        setInspection({
          title: tp.label,
          subtitle: 'Gold Test Point',
          rail: tp.railName,
          description: `Normal: ${tp.normalDiode.toFixed(3)} diode · ${formatOhms(tp.normalOhms)} · ${tp.normalVolt.toFixed(2)}V.`,
        });
        return;
      }
      if (stateRef.current.tool !== 'multimeter') {
        showToast('Switch to Meter tool to probe test points.');
        return;
      }
      runMeterReading(
        tp.id,
        tp.label,
        tp.railName,
        tp.linkedComponentId,
        tp.normalDiode,
        tp.normalOhms,
        tp.normalVolt,
        tp.x,
        tp.z,
      );
    },
    [runMeterReading, showToast],
  );

  const handleComponentClick = useCallback(
    (comp: ComponentSpec) => {
      const {
        tool: curTool,
        components: comps,
        selectedSpare: spare,
        dcPowerOn: pwrOn,
      } = stateRef.current;
      const rt = comps[comp.id];
      if (!rt) return;

      if (curTool === 'multimeter') {
        runMeterReading(
          comp.id,
          comp.label,
          comp.rail,
          comp.id,
          comp.normalDiode,
          comp.normalOhms,
          comp.normalVolt,
          comp.x,
          comp.z,
        );
        return;
      }

      if (curTool === 'inspect') {
        setInspection({
          title: `${comp.name} (${comp.label})`,
          subtitle: `${comp.pinCountLabel} · ${formatOhms(comp.normalOhms)} · ${comp.idealTemp}°C`,
          rail: comp.rail,
          description: comp.description,
          extra: `State: ${
            rt.solderState === 'removed'
              ? 'Removed (empty pads)'
              : rt.solderState === 'placed'
                ? 'Placed (needs reflow)'
                : rt.solderState === 'reflowed'
                  ? 'Replacement reflowed'
                  : 'Factory soldered'
          }${rt.fluxApplied ? ' · Flux applied' : ''}`,
        });
        return;
      }

      if (curTool === 'flux') {
        setComponents((prev) => ({
          ...prev,
          [comp.id]: { ...prev[comp.id], fluxApplied: true },
        }));
        sceneRef.current?.triggerFluxAnimation(comp.x, comp.z);
        benchAudio.playFluxBrush();
        showToast(`Applied rosin flux to ${comp.label}.`);
        return;
      }

      if (curTool === 'tweezers') {
        if (rt.solderState === 'factory') {
          showToast(`Melt ${comp.label} solder with Hot Air first before lifting.`);
          return;
        }
        if (rt.solderState === 'removed') {
          if (!spare) {
            showToast('Pick a replacement part from the Spare Parts tray first.');
            return;
          }
          const catalogItem = SPARE_PARTS_CATALOG.find((p) => p.type === spare);
          const isMatch = spare === comp.type;
          if (!isMatch) {
            setWrongSwaps((w) => w + 1);
            benchAudio.playWarningBuzz();
          } else {
            benchAudio.playTweezerClick();
          }
          sceneRef.current?.triggerTweezerAnimation(comp.x, comp.z);
          setPartsCost((c) => c + (catalogItem?.price ?? 5));
          setComponents((prev) => ({
            ...prev,
            [comp.id]: {
              ...prev[comp.id],
              installedType: spare,
              isFaultyInstalled: !isMatch,
              isReplacementPart: true,
              solderState: 'placed',
              meltProgress: 0,
              overheatDamage: 0,
            },
          }));
          showToast(
            isMatch
              ? `Placed new ${catalogItem?.shortName ?? spare}. Reflow with Hot Air!`
              : `Placed ${catalogItem?.shortName ?? spare} — double-check part type!`,
          );
          return;
        }
        if (rt.solderState === 'placed') {
          showToast(`Switch to Hot Air and reflow ${comp.label} onto its pads.`);
          return;
        }
        showToast(`${comp.label} is already soldered.`);
        return;
      }

      if (curTool === 'dc_power' && !pwrOn) {
        sceneRef.current?.triggerDcClipAnimation();
        benchAudio.playRelayClick(true);
        setDcPowerOn(true);
        setTestedDcPower(true);
      }
    },
    [runMeterReading, showToast],
  );

  const handleHotAirHeatTick = useCallback(
    (compId: string, dt: number, tempC: number, airflowPct: number) => {
      // Prevent re-melting a newly attached chip while the player is still holding down pointer/trigger
      if (reflowLockRef.current.has(compId)) return;

      setHeatingCompId(compId);

      // Custom .GLB/.GLTF 3D model heating & reflow
      if (stateRef.current.customModel) {
        const curPart = stateRef.current.customModel.parts.find((p) => p.id === compId);
        if (!curPart || curPart.solderState === 'removed') return;

        benchAudio.startHotAir(tempC, airflowPct, curPart.fluxApplied);
        let stopAfter = false;

        setCustomModel((prev) => {
          if (!prev || reflowLockRef.current.has(compId)) return prev;
          const idx = prev.parts.findIndex((p) => p.id === compId);
          if (idx === -1) return prev;
          const part = prev.parts[idx];
          if (part.solderState === 'removed') return prev;

          const heatRate = (55 + airflowPct * 0.65) * dt * (part.fluxApplied ? 1.3 : 1.0);
          const nextTemp = Math.min(tempC, part.temperature + heatRate);
          let nextMelt = part.meltProgress;
          let nextState: PartSolderState = part.solderState;
          let nextFlux = part.fluxApplied;
          let nextFaulty = part.isFaulty;

          if (nextTemp >= 290) {
            const speed = (part.fluxApplied ? 0.68 : 0.48) * (0.78 + airflowPct / 200);
            nextMelt = Math.min(1, part.meltProgress + speed * dt);
          }

          if (nextMelt >= 1) {
            if (part.solderState === 'placed') {
              nextState = 'reflowed';
              nextMelt = 0;
              nextFlux = false;
              nextFaulty = false;
              stopAfter = true;
              reflowLockRef.current.add(compId);
              benchAudio.playSolderReflowComplete();
              showToast(`${part.name} attached & reflowed cleanly!`);
            } else {
              nextState = 'removed';
              nextMelt = 0;
              nextFlux = false;
              stopAfter = true;
              reflowLockRef.current.add(compId);
              benchAudio.playShieldPop(true);
              showToast(`${part.name} desoldered! Use Tweezers to place replacement.`);
            }
          }

          const nextParts = [...prev.parts];
          nextParts[idx] = {
            ...part,
            temperature: nextTemp,
            meltProgress: nextMelt,
            solderState: nextState,
            fluxApplied: nextFlux,
            isFaulty: nextFaulty,
          };
          return { ...prev, parts: nextParts };
        });

        if (stopAfter) {
          window.setTimeout(() => {
            sceneRef.current?.stopActiveHeat();
          }, 0);
        }
        return;
      }

      const spec = stateRef.current.ticket.board.components.find((c) => c.id === compId);
      if (!spec) return;

      const cur = stateRef.current.components[compId];
      if (!cur || cur.solderState === 'removed') return;

      benchAudio.startHotAir(tempC, airflowPct, cur.fluxApplied);

      let completedReflow = false;

      setComponents((prev) => {
        const rt = prev[compId];
        if (!rt || rt.solderState === 'removed' || reflowLockRef.current.has(compId)) return prev;

        const heatRate = (55 + airflowPct * 0.65) * dt * (rt.fluxApplied ? 1.3 : 1.0);
        const nextTemp = Math.min(tempC, rt.temperature + heatRate);

        let nextDamage = rt.overheatDamage;
        if (tempC > 415) {
          nextDamage = Math.min(100, nextDamage + (tempC - 410) * 0.35 * dt);
        } else if (!rt.fluxApplied && rt.solderState !== 'placed' && nextTemp > 275) {
          nextDamage = Math.min(100, nextDamage + 4.5 * dt);
        }

        const meltThreshold = spec.idealTemp - 55;
        let nextMelt = rt.meltProgress;
        let nextState: PartSolderState = rt.solderState;
        let nextFlux = rt.fluxApplied;

        if (nextTemp >= meltThreshold) {
          const speed =
            rt.solderState === 'placed'
              ? 0.65 * (0.8 + airflowPct / 200)
              : (rt.fluxApplied ? 0.65 : 0.42) * (0.78 + airflowPct / 200);
          nextMelt = Math.min(1, rt.meltProgress + speed * dt);
        }

        if (nextMelt >= 1) {
          if (
            rt.solderState === 'factory' ||
            rt.solderState === 'heating_off' ||
            rt.solderState === 'reflowed'
          ) {
            nextState = 'removed';
            nextMelt = 0;
            nextFlux = false;
            benchAudio.playShieldPop(true);
            showToast(`${spec.label} desoldered! Use Tweezers to place replacement.`);
          } else if (rt.solderState === 'placed') {
            nextState = 'reflowed';
            nextMelt = 0;
            nextFlux = false;
            completedReflow = true;
            reflowLockRef.current.add(compId);
            benchAudio.playSolderReflowComplete();
            showToast(`${spec.label} attached & reflowed cleanly!`);
          }
        }

        return {
          ...prev,
          [compId]: {
            ...rt,
            temperature: nextTemp,
            meltProgress: nextMelt,
            solderState: nextState,
            fluxApplied: nextFlux,
            overheatDamage: nextDamage,
          },
        };
      });

      if (completedReflow) {
        // Immediately stop the hot air gun so the newly soldered chip stays firmly attached
        window.setTimeout(() => {
          sceneRef.current?.stopActiveHeat();
        }, 0);
      }
    },
    [showToast],
  );

  const handleHotAirStop = useCallback(() => {
    setHeatingCompId(null);
    reflowLockRef.current.clear();
    benchAudio.stopHotAir();
  }, []);

  const handleSolderingHeatTick = useCallback(
    (compId: string, dt: number, tempC: number) => {
      if (reflowLockRef.current.has(compId)) return;
      setHeatingCompId(compId);

      // Custom .GLB / .GLTF model soldering iron
      if (stateRef.current.customModel) {
        const curPart = stateRef.current.customModel.parts.find((p) => p.id === compId);
        if (!curPart || curPart.solderState === 'removed') return;

        benchAudio.startHotAir(tempC, 42, curPart.fluxApplied || true);
        let stopAfter = false;

        setCustomModel((prev) => {
          if (!prev || reflowLockRef.current.has(compId)) return prev;
          const idx = prev.parts.findIndex((p) => p.id === compId);
          if (idx === -1) return prev;
          const part = prev.parts[idx];
          if (part.solderState === 'removed') return prev;

          const heatRate = 135 * dt * (part.fluxApplied ? 1.25 : 1.0);
          const nextTemp = Math.min(tempC, part.temperature + heatRate);
          let nextMelt = part.meltProgress;
          let nextState: PartSolderState = part.solderState;
          let nextFlux = part.fluxApplied;
          let nextFaulty = part.isFaulty;

          if (nextTemp >= 285) {
            nextMelt = Math.min(1, part.meltProgress + 0.9 * dt);
          }

          if (nextMelt >= 1) {
            if (
              part.solderState === 'placed' ||
              (part.isFaulty &&
                (part.faultKind === 'cold_joint' || part.faultKind === 'open_trace'))
            ) {
              nextState = 'reflowed';
              nextFaulty = false;
              nextMelt = 0;
              nextFlux = false;
              stopAfter = true;
              reflowLockRef.current.add(compId);
              benchAudio.playSolderReflowComplete();
              showToast(`${part.name} soldered cleanly!`);
            } else {
              nextState = 'removed';
              nextMelt = 0;
              nextFlux = false;
              stopAfter = true;
              reflowLockRef.current.add(compId);
              benchAudio.playShieldPop(true);
              showToast(`${part.name} desoldered! Use Tweezers to place replacement.`);
            }
          }

          const nextParts = [...prev.parts];
          nextParts[idx] = {
            ...part,
            temperature: nextTemp,
            meltProgress: nextMelt,
            solderState: nextState,
            fluxApplied: nextFlux,
            isFaulty: nextFaulty,
          };
          return { ...prev, parts: nextParts };
        });

        if (stopAfter) {
          window.setTimeout(() => {
            sceneRef.current?.stopActiveSolder();
          }, 0);
        }
        return;
      }

      // Built-in PCB Soldering Iron logic:
      // 1) Reflows/solders ANY newly placed component (IC or passive) cleanly.
      // 2) Desolders 2-pin SMD passives (Cap, Resistor, Diode, Thermistor).
      const spec = stateRef.current.ticket.board.components.find((c) => c.id === compId);
      if (!spec) return;
      const cur = stateRef.current.components[compId];
      if (!cur || cur.solderState === 'removed') return;

      const isPassive =
        spec.type === 'SMD_CAP' ||
        spec.type === 'SMD_RES' ||
        spec.type === 'SMD_DIODE' ||
        spec.type === 'THERMISTOR';

      if (cur.solderState !== 'placed' && !isPassive) {
        const now = Date.now();
        if (now - solderWarnRef.current > 2000) {
          solderWarnRef.current = now;
          showToast(
            `Use Hot Air to remove ${spec.label} BGA IC; use Soldering Iron to tin placed parts!`,
          );
        }
        window.setTimeout(() => sceneRef.current?.stopActiveSolder(), 0);
        return;
      }

      benchAudio.startHotAir(tempC, 40, cur.fluxApplied);
      let stopAfter = false;

      setComponents((prev) => {
        const rt = prev[compId];
        if (!rt || rt.solderState === 'removed' || reflowLockRef.current.has(compId)) return prev;

        const heatRate = 140 * dt * (rt.fluxApplied ? 1.25 : 1.0);
        const nextTemp = Math.min(tempC, rt.temperature + heatRate);
        let nextMelt = rt.meltProgress;
        let nextState: PartSolderState = rt.solderState;
        let nextFlux = rt.fluxApplied;

        if (nextTemp >= 285) {
          nextMelt = Math.min(1, rt.meltProgress + 0.95 * dt);
        }

        if (nextMelt >= 1) {
          if (rt.solderState === 'placed') {
            nextState = 'reflowed';
            nextMelt = 0;
            nextFlux = false;
            stopAfter = true;
            reflowLockRef.current.add(compId);
            benchAudio.playSolderReflowComplete();
            showToast(`${spec.label} soldered cleanly with iron!`);
          } else {
            nextState = 'removed';
            nextMelt = 0;
            nextFlux = false;
            stopAfter = true;
            reflowLockRef.current.add(compId);
            benchAudio.playShieldPop(true);
            showToast(`${spec.label} desoldered! Use Tweezers to place replacement.`);
          }
        }

        return {
          ...prev,
          [compId]: {
            ...rt,
            temperature: nextTemp,
            meltProgress: nextMelt,
            solderState: nextState,
            fluxApplied: nextFlux,
          },
        };
      });

      if (stopAfter) {
        window.setTimeout(() => sceneRef.current?.stopActiveSolder(), 0);
      }
    },
    [showToast],
  );

  const handleSolderingStop = useCallback(() => {
    setHeatingCompId(null);
    reflowLockRef.current.clear();
    benchAudio.stopHotAir();
  }, []);

  const handleBatteryConnClick = useCallback(() => {
    sceneRef.current?.triggerDcClipAnimation();
    setDcPowerOn((prev) => {
      const next = !prev;
      benchAudio.playRelayClick(next);
      if (next) setTestedDcPower(true);
      showToast(next ? 'DC Power Supply connected (4.00V).' : 'DC Power disconnected.');
      return next;
    });
  }, [showToast]);

  const handleCustomPartClick = useCallback(
    (partId: string, worldPos: { x: number; y: number; z: number }) => {
      const cm = stateRef.current.customModel;
      if (!cm) return;
      const part = cm.parts.find((p) => p.id === partId);
      if (!part) return;

      const curTool = stateRef.current.tool;
      const mode = stateRef.current.multimeterMode;
      const px = worldPos.x / 0.44;
      const pz = worldPos.z / 0.44;

      if (curTool === 'inspect') {
        const faultDesc = part.isFaulty
          ? part.faultKind === 'short_cap'
            ? 'Detected short circuit to ground. Apply Flux, desolder with Hot Air / Soldering Iron, place new part with Tweezers & resolder.'
            : part.faultKind === 'cold_joint'
              ? 'Micro-cracked cold solder joint. Resolder directly with Soldering Iron or Hot Air.'
              : part.faultKind === 'open_trace'
                ? 'Open solder joint / broken pad. Reflow or bridge cleanly with Soldering Iron.'
                : 'Overheating damaged IC. Desolder, replace with Tweezers, and solder cleanly.'
          : 'Healthy assembly component — no fault detected on inspection.';
        setInspection({
          title: part.name,
          subtitle: `${cm.fileName} · Custom 3D Part`,
          rail: part.isFaulty ? 'FAULTY RAIL' : 'NORMAL RAIL',
          description: faultDesc,
          extra: `State: ${part.solderState.toUpperCase()}${part.fluxApplied ? ' · Flux applied' : ''}`,
        });
        return;
      }

      if (curTool === 'multimeter') {
        sceneRef.current?.triggerProbeAnimation(px, pz);
        let valueText = '';
        let numericValue: number | null = null;
        let status: ProbeReading['status'] = 'normal';
        let note = '';

        if (part.solderState === 'removed' || part.solderState === 'placed') {
          valueText = mode === 'voltage' ? '0.00 V' : 'OL';
          status = 'open';
          note =
            part.solderState === 'removed'
              ? 'Empty pads — solder replacement part first.'
              : 'Placed part not soldered yet.';
        } else if (part.isFaulty) {
          if (part.faultKind === 'short_cap') {
            valueText = mode === 'diode' ? '0.003' : mode === 'ohms' ? '1.2 Ω' : '0.04 V';
            numericValue = 0.003;
            status = 'short';
            note = `Continuity beep! Dead short detected at ${part.name}.`;
          } else if (part.faultKind === 'burnt_ic') {
            valueText = mode === 'diode' ? '0.042' : mode === 'ohms' ? '18 Ω' : '0.45 V';
            numericValue = 0.45;
            status = 'low';
            note = `Abnormal low impedance at ${part.name}.`;
          } else {
            valueText = mode === 'voltage' ? '0.08 V' : 'OL';
            status = 'open';
            note = `Open solder connection (${part.faultKind.replace('_', ' ')}) at ${part.name}.`;
          }
        } else {
          if (mode === 'diode') {
            numericValue = part.normalDiode;
            valueText = part.normalDiode.toFixed(3);
          } else if (mode === 'ohms') {
            numericValue = part.normalOhms;
            valueText = formatOhms(part.normalOhms);
          } else {
            numericValue = part.normalVolt;
            valueText = `${part.normalVolt.toFixed(2)} V`;
          }
          status = 'normal';
          note = `${part.name} reading within normal spec.`;
        }

        benchAudio.playProbeTouch(status === 'short', status === 'open');
        setLastReading({
          pointLabel: part.name,
          railName: cm.fileName,
          mode,
          valueText,
          numericValue,
          status,
          note,
          timestamp: Date.now(),
        });
        return;
      }

      if (curTool === 'flux') {
        sceneRef.current?.triggerFluxAnimation(px, pz);
        benchAudio.playFluxBrush();
        setCustomModel((prev) =>
          prev
            ? {
                ...prev,
                parts: prev.parts.map((p) => (p.id === partId ? { ...p, fluxApplied: true } : p)),
              }
            : prev,
        );
        showToast(`Applied rosin flux to ${part.name}.`);
        return;
      }

      if (curTool === 'tweezers') {
        if (part.solderState === 'removed') {
          sceneRef.current?.triggerTweezerAnimation(px, pz);
          benchAudio.playTweezerClick();
          setPartsCost((c) => c + 12);
          setCustomModel((prev) =>
            prev
              ? {
                  ...prev,
                  parts: prev.parts.map((p) =>
                    p.id === partId
                      ? { ...p, solderState: 'placed', isFaulty: false, meltProgress: 0 }
                      : p,
                  ),
                }
              : prev,
          );
          showToast(`Placed new part on ${part.name}. Solder with Soldering Iron or Hot Air!`);
        } else if (part.solderState === 'placed') {
          showToast(`Use Soldering Iron or Hot Air to solder ${part.name}.`);
        } else {
          showToast(`Heat & remove ${part.name} with Hot Air or Soldering Iron first.`);
        }
        return;
      }

      if (curTool === 'dc_power') {
        handleBatteryConnClick();
      }
    },
    [handleBatteryConnClick, showToast],
  );

  // Sync custom 3D model thermal & solder state into Three.js visuals
  useEffect(() => {
    if (customModel) {
      sceneRef.current?.updateCustomPartVisuals(customModel.parts, thermalCamOn, dcPowerOn);
    }
  }, [customModel, thermalCamOn, dcPowerOn]);

  // Mount Three.js scene once
  useEffect(() => {
    if (!canvasMountRef.current) return;
    const initialSync: SceneSyncState = {
      tool: stateRef.current.tool,
      selectedSpare: stateRef.current.selectedSpare,
      shieldRemoved: stateRef.current.shieldRemoved,
      dcPowerOn: stateRef.current.dcPowerOn,
      thermalCamOn: stateRef.current.thermalCamOn,
      hotAirTemp: stateRef.current.hotAirTemp,
      hotAirFlow: stateRef.current.hotAirFlow,
      solderingTemp: stateRef.current.solderingTemp,
      helpHighlightId: null,
      components: stateRef.current.components,
    };

    const controller = new RepairSceneController(
      canvasMountRef.current,
      initialSync,
      storeTheme,
      {
        onTestPointClick: handleProbeTestPoint,
        onComponentClick: handleComponentClick,
        onShieldClick: handleToggleShield,
        onBatteryConnClick: handleBatteryConnClick,
        onHotAirHeatTick: handleHotAirHeatTick,
        onHotAirStop: handleHotAirStop,
        onSolderingHeatTick: handleSolderingHeatTick,
        onSolderingStop: handleSolderingStop,
        onRandomProblemClick: () => {
          const curCustom = stateRef.current.customModel;
          if (curCustom && curCustom.parts.length > 0) {
            const faultKinds: CustomModelPartInfo['faultKind'][] = [
              'short_cap',
              'cold_joint',
              'open_trace',
              'burnt_ic',
            ];
            const pick = curCustom.parts[Math.floor(Math.random() * curCustom.parts.length)];
            const kind = faultKinds[Math.floor(Math.random() * faultKinds.length)];
            setCustomModel({
              ...curCustom,
              faultyPartId: pick.id,
              parts: curCustom.parts.map((p) => ({
                ...p,
                isFaulty: p.id === pick.id,
                faultKind: p.id === pick.id ? kind : p.faultKind,
                solderState: 'factory',
                fluxApplied: false,
                temperature: 26,
                meltProgress: 0,
              })),
            });
            setLastReading(null);
            setInspection(null);
            setVerificationResult(null);
            setDcPowerOn(false);
            benchAudio.playShieldPop(true);
            showToast(t.toastRandomProblem);
          } else {
            const nextTk = generateTicket('random');
            setTicket(nextTk);
            setComponents(createInitialComponentStates(nextTk));
            setShieldRemoved(false);
            setDcPowerOn(false);
            setThermalCamOn(false);
            setLastReading(null);
            setProbedIds({});
            setTestedDcPower(false);
            setInspection(null);
            setPartsCost(0);
            setWrongSwaps(0);
            setVerificationResult(null);
            setSelectedSpare(null);
            benchAudio.playShieldPop(true);
            showToast(t.toastRandomProblem);
          }
        },
        onCustomPartClick: handleCustomPartClick,
        onHoverChange: (label) => setHoverLabel(label),
        onVrStateChange: (active) => setVrActive(active),
        onAssemblyPartClick: handleAssemblyPartClick,
        onMicroscopeChange: (next) => setMicroscopeState(next),
      },
    );
    sceneRef.current = controller;
    controller.setGraphicsQuality(graphicsQuality);
    controller.setShopOpen(shopOpen);
    controller.setLanguage(lang);
    controller.setMatColor(matColor);
    controller.setMicroscopeColor(microscopeColor);
    if (student?.shopName) {
      controller.setShopName(student.shopName);
    }
    controller.loadTicket(stateRef.current.ticket, initialSync);

    return () => {
      benchAudio.stopHotAir();
      controller.dispose();
      sceneRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!sceneRef.current) return;
    sceneRef.current.loadTicket(ticket, {
      tool,
      selectedSpare,
      shieldRemoved,
      dcPowerOn,
      thermalCamOn,
      hotAirTemp,
      hotAirFlow,
      solderingTemp,
      helpHighlightId: currentHelpHighlight,
      components,
      dcCurrent,
      isHeating: heatingCompId !== null,
      meterText: lastReading?.valueText ?? '---',
      meterMode: multimeterMode === 'ohms' ? 'OHMS' : multimeterMode === 'voltage' ? 'DC V' : 'DIODE',
      meterStatus: lastReading?.status ?? 'ready',
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ticket]);

  useEffect(() => {
    sceneRef.current?.sync({
      tool,
      selectedSpare,
      shieldRemoved,
      dcPowerOn,
      thermalCamOn,
      hotAirTemp,
      hotAirFlow,
      solderingTemp,
      helpHighlightId: currentHelpHighlight,
      components,
      dcCurrent,
      isHeating: heatingCompId !== null,
      meterText: lastReading?.valueText ?? '---',
      meterMode: multimeterMode === 'ohms' ? 'OHMS' : multimeterMode === 'voltage' ? 'DC V' : 'DIODE',
      meterStatus: lastReading?.status ?? 'ready',
    });
  }, [
    tool,
    selectedSpare,
    shieldRemoved,
    dcPowerOn,
    thermalCamOn,
    hotAirTemp,
    hotAirFlow,
    solderingTemp,
    currentHelpHighlight,
    components,
    dcCurrent,
    heatingCompId,
    lastReading,
    multimeterMode,
  ]);

  const loadTicketIntoBench = useCallback((nextTicket: ActiveTicket) => {
    setCustomModel(null);
    sceneRef.current?.clearCustomModel(false);
    setTicket(nextTicket);
    setComponents(createInitialComponentStates(nextTicket));
    setShieldRemoved(false);
    setDcPowerOn(false);
    setThermalCamOn(false);
    setLastReading(null);
    setProbedIds({});
    setTestedDcPower(false);
    setInspection(null);
    setPartsCost(0);
    setWrongSwaps(0);
    setVerificationResult(null);
    setSelectedSpare(null);
    setShowTicketModal(false);
    setCameraPreset('board');
    // Every arriving customer phone starts CLOSED so the player performs teardown first
    setRemovedLayers({
      back_glass: false,
      screws_brackets: false,
      battery_wireless: false,
      cameras_lidar: false,
      biometrics_earpiece: false,
      audio_haptics: false,
      charging_antennas: false,
      housing_frame: false,
    });
    setTeardownVisible(true);
    benchAudio.stopHotAir();
  }, []);

  const handleGlbUploadTrigger = useCallback(() => {
    if (!student?.isPro) {
      setShowSettings(true);
      showToast('Pro locked — contact 01998888122 to unlock in database.');
      return;
    }
    glbInputRef.current?.click();
  }, [showToast, student?.isPro]);

  const handleGlbFileSelected = useCallback(
    async (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      if (!student?.isPro) {
        setShowSettings(true);
        showToast('Pro locked — contact 01998888122 to unlock in database.');
        return;
      }
      if (!sceneRef.current) return;
      try {
        const res = await sceneRef.current.loadCustomGltfFile(file);
        const faultKinds: CustomModelPartInfo['faultKind'][] = [
          'short_cap',
          'cold_joint',
          'open_trace',
          'burnt_ic',
        ];
        const faultyIdx = Math.floor(Math.random() * Math.max(1, res.parts.length));
        const parts: CustomModelPartInfo[] = res.parts.map((p, idx) => ({
          id: p.id,
          name: p.name,
          isFaulty: idx === faultyIdx,
          faultKind: faultKinds[(idx + Math.floor(Math.random() * faultKinds.length)) % faultKinds.length],
          solderState: 'factory',
          fluxApplied: false,
          temperature: 26,
          meltProgress: 0,
          normalDiode: 0.38 + (idx % 4) * 0.04,
          normalOhms: 1000 * (idx + 1),
          normalVolt: 1.8 + (idx % 3) * 1.1,
        }));
        setTeardownVisible(false);
        setPowerFlowOn(false);
        setDrawerViewOpen(false);
        setVerificationResult(null);
        setLastReading(null);
        setInspection(null);
        setDcPowerOn(false);
        setCustomModel({
          fileName: res.fileName,
          parts,
          faultyPartId: parts[faultyIdx]?.id ?? '',
        });
        benchAudio.playShieldPop(true);
        showToast(
          `Loaded ${res.fileName} (${res.meshCount} meshes) centered under microscope!`,
        );
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to load 3D model.');
      }
    },
    [showToast, student?.isPro],
  );

  const handleClearCustomModel = useCallback(() => {
    sceneRef.current?.clearCustomModel(true);
    setCustomModel(null);
    setLastReading(null);
    setInspection(null);
    setVerificationResult(null);
    showToast('Returned to workbench phone repair.');
  }, [showToast]);

  const handleStartNewTicket = useCallback(
    (boardId: BoardModelId | 'random') => {
      loadTicketIntoBench(generateTicket(boardId));
    },
    [loadTicketIntoBench],
  );

  const handleAcceptWalkIn = useCallback(
    (cust: WalkInCustomer) => {
      const fromIncoming = incomingCustomer?.id === cust.id;
      setIncomingCustomer(null);
      setWaitingCustomers((q) => q.filter((c) => c.id !== cust.id));
      if (drawerViewOpen) {
        setDrawerViewOpen(false);
        sceneRef.current?.setDrawerViewOpen(false);
      }

      const applyTicket = () => {
        loadTicketIntoBench({
          ...cust.ticket,
          startedAt: Date.now(),
          promisedMinutes: cust.promisedMinutes,
          deadlineAt: cust.deadlineAt,
          timeBonus: cust.timeBonus,
        });
      };

      if (fromIncoming && sceneRef.current) {
        showToast(t.toastServeAnim);
        sceneRef.current.playCustomerHandover('microscope', applyTicket);
      } else {
        sceneRef.current?.dismissWalkInCustomer();
        applyTicket();
        showToast(`Serving ${cust.name}'s ${cust.ticket.board.phoneName}.`);
      }
    },
    [drawerViewOpen, incomingCustomer?.id, loadTicketIntoBench, showToast, t.toastServeAnim],
  );

  const handleToggleDrawer = useCallback(() => {
    setDrawerViewOpen((prev) => {
      const next = !prev;
      if (next) {
        setPowerFlowOn(false);
        setTeardownVisible(false);
        setShowHelp(false);
      }
      sceneRef.current?.setDrawerViewOpen(next);
      return next;
    });
  }, []);

  const handleQueueWithTime = useCallback(
    (cust: WalkInCustomer, minutes: number, bonus: number) => {
      const deadlineAt = Date.now() + minutes * 60 * 1000;
      const queuedCust: WalkInCustomer = {
        ...cust,
        promisedMinutes: minutes,
        deadlineAt,
        timeBonus: bonus,
      };
      setIncomingCustomer(null);
      const timeLabel = t.formatQueueTime(minutes);
      showToast(t.toastDrawerAnim(timeLabel, cust.name));

      if (sceneRef.current) {
        sceneRef.current.playCustomerHandover('drawer', () => {
          setWaitingCustomers((q) => [...q, queuedCust]);
        });
      } else {
        setWaitingCustomers((q) => [...q, queuedCust]);
      }
    },
    [showToast, t],
  );

  const handleDismissWalkIn = useCallback(() => {
    setIncomingCustomer(null);
    sceneRef.current?.dismissWalkInCustomer();
  }, []);

  const handleToggleVr = useCallback(async () => {
    if (!sceneRef.current) return;
    const status = await sceneRef.current.toggleVr();
    if (status === 'unsupported') {
      showToast('Open this page in Meta Quest 2 browser to enter live VR.');
    } else if (status === 'error') {
      showToast('Could not start VR session — check headset permissions.');
    }
  }, [showToast]);

  const handleVerifyBoot = useCallback(() => {
    if (customModel) {
      const issues: string[] = [];
      customModel.parts.forEach((p) => {
        if (p.solderState === 'removed') {
          issues.push(`${p.name} pads are empty — place replacement with Tweezers.`);
        } else if (p.solderState === 'placed') {
          issues.push(`${p.name} is placed but not soldered yet.`);
        } else if (p.isFaulty) {
          issues.push(
            `${p.name} still has an active fault (${p.faultKind.replace('_', ' ')}). Use Meter / Thermal Cam & repair it.`,
          );
        }
      });

      const timeSec = Math.max(1, Math.round((Date.now() - ticket.startedAt) / 1000));
      if (issues.length > 0) {
        benchAudio.playWarningBuzz();
        setVerificationResult({
          passed: false,
          title: '3D Model Boot Check Failed',
          summary: `${customModel.fileName} still has unresolved hardware faults.`,
          issues,
          accuracy: 0,
          heatScore: 95,
          timeSec,
          earned: 0,
          partsCost,
          shieldReplaced: true,
        });
        return;
      }

      benchAudio.playBootChime();
      const earned = Math.max(95, 160 - partsCost);
      setVerificationResult({
        passed: true,
        title: 'Custom 3D Model Passes QA!',
        summary: `${customModel.fileName} repaired & verified cleanly under the microscope.`,
        issues: [],
        accuracy: 100,
        heatScore: 100,
        timeSec,
        earned,
        partsCost,
        shieldReplaced: true,
      });

      setStats((prev) => {
        const entry = {
          ticketNumber: `GLB-${Math.floor(1000 + Math.random() * 9000)}`,
          phoneName: customModel.fileName,
          faultTitle: 'Custom 3D Model Repair',
          timeSec,
          accuracy: 100,
          earned,
          timestamp: Date.now(),
        };
        const next: RepairProgressStats = {
          completedRepairs: prev.completedRepairs + 1,
          totalEarned: prev.totalEarned + earned,
          currentStreak: prev.currentStreak + 1,
          bestStreak: Math.max(prev.bestStreak, prev.currentStreak + 1),
          perfectRepairs: prev.perfectRepairs + 1,
          history: [entry, ...prev.history.slice(0, 19)],
        };
        saveStats(next);
        syncStatsToPhpApi(student?.studentKey, next, entry);
        return next;
      });
      return;
    }

    const targetSpec = ticket.board.components.find((c) => c.id === ticket.faultyComponentId)!;
    const targetRt = components[targetSpec.id];
    const issues: string[] = [];
    if (!targetRt) return;

    if (targetRt.solderState === 'removed') {
      issues.push(`${targetSpec.name} (${targetSpec.label}) pads are empty — install a replacement first.`);
    } else if (targetRt.solderState === 'placed') {
      issues.push(`${targetSpec.name} is placed but not yet reflowed with Hot Air.`);
    } else if (targetRt.installedType !== targetSpec.type) {
      issues.push(`Wrong replacement part installed on ${targetSpec.label} footprint.`);
    } else if (targetRt.isFaultyInstalled) {
      issues.push(
        `Original fault is still active (${ticket.fault.title}). Test ${ticket.fault.targetTestPointLabel} using Meter or Thermal Cam.`,
      );
    }

    Object.values(components).forEach((rt) => {
      if (rt.id !== targetSpec.id && rt.solderState === 'removed') {
        const other = ticket.board.components.find((c) => c.id === rt.id);
        issues.push(`${other?.label ?? 'Another part'} was left removed from the board!`);
      }
      if (rt.id !== targetSpec.id && rt.solderState === 'placed') {
        const other = ticket.board.components.find((c) => c.id === rt.id);
        issues.push(`${other?.label ?? 'Another part'} needs to be reflowed with Hot Air.`);
      }
    });

    const timeSec = Math.max(1, Math.round((Date.now() - ticket.startedAt) / 1000));
    const maxDamage = Math.max(...Object.values(components).map((c) => c.overheatDamage));
    const heatScore = Math.max(40, Math.round(100 - maxDamage));

    if (issues.length > 0) {
      benchAudio.playWarningBuzz();
      setVerificationResult({
        passed: false,
        title: 'Phone Failed Boot Test',
        summary: 'Current draw and rail checks indicate the repair is not complete yet.',
        issues,
        accuracy: 0,
        heatScore,
        timeSec,
        earned: 0,
        partsCost,
        shieldReplaced: !shieldRemoved,
      });
      return;
    }

    benchAudio.playBootChime();
    const shieldPenalty = targetSpec.underShield && shieldRemoved ? 10 : 0;
    const onTimeBonus =
      ticket.deadlineAt && Date.now() <= ticket.deadlineAt && ticket.timeBonus
        ? ticket.timeBonus
        : 0;
    const accuracy = Math.max(60, 100 - wrongSwaps * 15 - (maxDamage > 35 ? 10 : 0));
    const earned = Math.max(40, ticket.fault.reward + onTimeBonus - partsCost - shieldPenalty);

    setVerificationResult({
      passed: true,
      title: 'Phone Boots & Passes QA',
      summary: `${targetSpec.name} (${targetSpec.label}) replaced and reflowed cleanly. All rails verified normal.`,
      issues: [],
      accuracy,
      heatScore,
      timeSec,
      earned,
      partsCost,
      shieldReplaced: !shieldRemoved,
      onTimeBonus,
    });

    setStats((prev) => {
      const entry = {
        ticketNumber: ticket.ticketNumber,
        phoneName: ticket.board.phoneName,
        faultTitle: ticket.fault.title,
        timeSec,
        accuracy,
        earned,
        timestamp: Date.now(),
      };
      const next: RepairProgressStats = {
        completedRepairs: prev.completedRepairs + 1,
        totalEarned: prev.totalEarned + earned,
        currentStreak: prev.currentStreak + 1,
        bestStreak: Math.max(prev.bestStreak, prev.currentStreak + 1),
        perfectRepairs: prev.perfectRepairs + (accuracy >= 95 ? 1 : 0),
        history: [entry, ...prev.history.slice(0, 19)],
      };
      saveStats(next);
      syncStatsToPhpApi(student?.studentKey, next, entry);
      return next;
    });
  }, [components, customModel, partsCost, shieldRemoved, student?.studentKey, ticket, wrongSwaps]);

  const handleCycleCamera = useCallback(() => {
    const order: CameraPreset[] = ['board', 'angle', 'shop'];
    const idx = order.indexOf(cameraPreset);
    const next = order[(idx + 1) % order.length];
    setCameraPreset(next);
    sceneRef.current?.setCameraPreset(next);
  }, [cameraPreset]);

  const handleCameraPreset = useCallback((preset: CameraPreset) => {
    setCameraPreset(preset);
    sceneRef.current?.setCameraPreset(preset);
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      benchAudio.setMuted(!prev);
      return !prev;
    });
  }, []);

  const heatingInfo = useMemo(() => {
    if (!heatingCompId) return null;
    const isIron = tool === 'soldering_iron';
    const activeSetTemp = isIron ? solderingTemp : hotAirTemp;

    if (customModel) {
      const cp = customModel.parts.find((p) => p.id === heatingCompId);
      if (!cp) return null;
      const minTemp = isIron ? 285 : 290;
      return {
        label: cp.name,
        temp: cp.temperature,
        meltPct: Math.round(cp.meltProgress * 100),
        tooCool: activeSetTemp < minTemp,
        minTemp,
        state:
          cp.solderState === 'placed' || isIron
            ? 'Tinning & soldering joint...'
            : cp.fluxApplied
              ? 'Flux active — melting solder...'
              : 'Heating joint...',
      };
    }

    const spec = ticket.board.components.find((c) => c.id === heatingCompId);
    const rt = components[heatingCompId];
    if (!spec || !rt) return null;
    const minTemp = isIron ? 285 : spec.idealTemp - 55;
    const tooCool = activeSetTemp < minTemp;
    return {
      label: spec.label,
      temp: rt.temperature,
      meltPct: Math.round(rt.meltProgress * 100),
      tooCool,
      minTemp,
      state:
        rt.solderState === 'placed'
          ? 'Attaching & soldering part...'
          : rt.fluxApplied
            ? 'Flux active — melting solder...'
            : 'Dry heating (apply flux for faster melt)',
    };
  }, [heatingCompId, ticket, components, hotAirTemp, solderingTemp, tool, customModel]);

  const targetActive =
    tool === 'multimeter' ||
    tool === 'dc_power' ||
    tool === 'hot_air' ||
    tool === 'soldering_iron';

  const cameraLabel =
    cameraPreset === 'board'
      ? t.camAngle
      : cameraPreset === 'angle'
        ? t.camShop
        : t.camTop;

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0e1319] text-slate-100">
      {/* Isolated full-viewport WebGL Canvas Mount */}
      <div ref={canvasMountRef} className="absolute inset-0 h-full w-full" />

      {/* Optical Stereo-Microscope Eyepiece Overlay (shown when zoomed in / diving through scope) */}
      <MicroscopeOverlay
        active={microscopeState.active}
        diving={microscopeState.diving}
        magnification={microscopeState.magnification}
        scopeLabel={t.scopeLabel}
        exitLabel={t.exitScope}
        onExit={() => {
          setCameraPreset('board');
          sceneRef.current?.exitMicroscopeView();
        }}
      />

      {/* Compact Non-Overlapping Upper Menu Bar with EN / বাং Switch */}
      <header className="hud-opacity pointer-events-none fixed inset-x-0 top-0 z-20 flex items-center justify-between gap-2 border-b border-white/10 bg-[#0d1219]/92 px-2.5 py-1 sm:px-3.5">
        <div className="dock-scroll pointer-events-auto flex min-w-0 items-center gap-1.5 overflow-x-auto sm:gap-2">
          <h1 className="font-display text-xs font-bold tracking-tight text-white whitespace-nowrap shrink-0 sm:text-[13px]">
            {student ? (
              <span className="flex items-center gap-1.5">
                <span className="truncate max-w-[150px] sm:max-w-[220px]">{student.shopName}</span>
                <span className="hidden sm:inline rounded border border-amber-400/40 bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200">
                  {student.batchNumber}
                </span>
              </span>
            ) : (
              <>
                <span className="xl:hidden">{t.shopShort}</span>
                <span className="hidden xl:inline">{t.shopTitle}</span>
              </>
            )}
          </h1>

          {/* 3-Option Local Store Theme Switcher */}
          <div className="flex items-center gap-0.5 rounded-md bg-slate-800/90 p-0.5 shrink-0">
            {STORE_THEMES.map((th) => (
              <button
                key={th.id}
                type="button"
                onClick={() => handleSelectTheme(th.id)}
                className={`rounded px-1.5 py-0.5 text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 sm:px-2 sm:text-[11px] ${
                  storeTheme === th.id
                    ? 'bg-amber-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {t[th.labelKey]}
              </button>
            ))}
          </div>

          {/* Shop OPEN / CLOSED Sign Switch */}
          <button
            type="button"
            onClick={handleToggleShopOpen}
            title={shopOpen ? t.toastShopOpen : t.toastShopClosed}
            className={`flex min-h-[26px] items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-bold tracking-wide transition-colors whitespace-nowrap shrink-0 sm:px-2 ${
              shopOpen
                ? 'border-emerald-500/50 bg-emerald-950/70 text-emerald-300 hover:bg-emerald-900/70'
                : 'border-red-500/50 bg-red-950/70 text-red-300 hover:bg-red-900/70'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${shopOpen ? 'bg-emerald-400' : 'bg-red-400'}`}
            />
            {shopOpen ? t.shopOpen : t.shopClosed}
          </button>

          {/* Language Toggle (English / বাংলা) */}
          <button
            type="button"
            onClick={handleToggleLanguage}
            title={lang === 'en' ? 'Switch to Bangla (বাংলা)' : 'Switch to English'}
            className={`flex min-h-[26px] items-center rounded-md border px-2 py-0.5 text-[10px] font-bold transition-colors whitespace-nowrap shrink-0 sm:text-[11px] ${
              lang === 'bn'
                ? 'border-amber-400/70 bg-amber-500/25 text-amber-200'
                : 'border-slate-600 bg-slate-800/90 text-slate-200 hover:bg-slate-700'
            }`}
          >
            {lang === 'en' ? 'বাংলা' : 'EN'}
          </button>

          <div className="hidden items-center gap-1.5 text-[11px] text-slate-300 2xl:flex truncate">
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="font-mono tabular-nums text-emerald-400">${stats.totalEarned}</span>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              setPowerFlowOn((on) => {
                const next = !on;
                if (next) {
                  setPowerFlowCollapsed(false);
                  setPowerFlowIndex(0);
                  setShowHelp(false);
                  if (drawerViewOpen) {
                    setDrawerViewOpen(false);
                    sceneRef.current?.setDrawerViewOpen(false);
                  }
                }
                return next;
              });
            }}
            title={t.powerFlow}
            className={`flex min-h-[28px] items-center gap-1 rounded-md px-1.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 sm:px-2 ${
              powerFlowOn
                ? 'bg-cyan-400 text-slate-950'
                : 'border border-cyan-500/45 bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/25'
            }`}
          >
            <Activity className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">{t.powerFlow}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleVr}
            title={vrActive ? t.exitVr : t.vr}
            className={`flex min-h-[28px] items-center gap-1 rounded-md px-1.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 sm:px-2 ${
              vrActive
                ? 'bg-sky-400 text-slate-950'
                : 'border border-sky-500/45 bg-sky-500/15 text-sky-300 hover:bg-sky-500/25'
            }`}
          >
            <Glasses className="h-3.5 w-3.5" />
            <span className="hidden md:inline">{vrActive ? t.exitVr : t.vr}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setShowHelp((h) => {
                const next = !h;
                if (next && drawerViewOpen) {
                  setDrawerViewOpen(false);
                  sceneRef.current?.setDrawerViewOpen(false);
                }
                return next;
              })
            }
            title={t.help}
            className={`flex min-h-[28px] items-center gap-1 rounded-md px-1.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 sm:px-2 ${
              showHelp
                ? 'bg-amber-500 text-slate-950'
                : 'border border-slate-700 bg-slate-800/90 text-slate-100 hover:bg-slate-700'
            }`}
          >
            <HelpCircle className="h-3.5 w-3.5" />
            <span className="hidden md:inline">{t.help}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowTicketModal(true)}
            className="flex min-h-[28px] items-center gap-1 rounded-md border border-slate-700 bg-slate-800/90 px-1.5 py-1 text-[11px] font-medium text-slate-100 transition-colors hover:bg-slate-700 whitespace-nowrap shrink-0 sm:px-2"
          >
            <Plus className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">
              {t.tickets}
              {waitingCustomers.length > 0 ? ` (${waitingCustomers.length})` : ''}
            </span>
            <span className="sm:hidden">
              {waitingCustomers.length > 0 ? `${waitingCustomers.length}` : t.newBtn}
            </span>
          </button>

          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="hidden min-h-[28px] min-w-[28px] items-center justify-center rounded-md border border-slate-700 bg-slate-800/90 text-slate-200 transition-colors hover:bg-slate-700 shrink-0 sm:flex"
          >
            {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => setShowSettings(true)}
            title={t.settingsTitle}
            aria-label={t.settingsTitle}
            className="flex min-h-[28px] min-w-[28px] items-center justify-center rounded-md border border-slate-700 bg-slate-800/90 text-slate-200 transition-colors hover:bg-slate-700 shrink-0"
          >
            <Settings className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      {/* Responsive HUD Overlay (all panels individually hideable for mobile clarity) */}
      <div className="hud-opacity pointer-events-none fixed inset-x-3 top-11 z-20 flex flex-col gap-2 sm:inset-x-4 sm:top-12 sm:flex-row sm:items-start sm:justify-between">
        {/* Left Column: Customer Symptom & Help Guide / Component Info */}
        <div className="flex flex-col items-start gap-2">
          {symptomHidden ? (
            <button
              type="button"
              onClick={() => setSymptomHidden(false)}
              className="pointer-events-auto flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#0e141c]/92 px-2.5 py-1 text-[11px] font-medium text-slate-200 shadow-lg hover:text-white"
            >
              <Eye className="h-3 w-3 text-amber-400" />
              {t.jobInfo}
            </button>
          ) : (
            <div className="pointer-events-auto max-w-[272px] rounded-xl border border-slate-700/75 bg-[#0e141c]/92 px-3 py-2 shadow-lg">
              {customModel ? (
                <>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-sky-300">
                    <span className="flex items-center gap-1 truncate">
                      <Box className="h-3 w-3 shrink-0" />
                      {customModel.fileName}
                    </span>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={handleClearCustomModel}
                        title={t.clearGlbBtn}
                        className="rounded border border-red-500/40 bg-red-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-red-300 hover:bg-red-500/25"
                      >
                        {t.clearGlbBtn}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSymptomHidden(true)}
                        title="Hide symptom card"
                        aria-label="Hide symptom card"
                        className="rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                      >
                        <EyeOff className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                  <div className="mt-1 text-[11px] font-semibold text-amber-300">
                    Custom 3D Model Under Microscope
                  </div>
                  <p className="mt-0.5 text-xs leading-snug text-slate-200">
                    Rotate &amp; zoom freely. Tap any sub-part to Inspect, Meter, Flux, Hot Air,
                    Soldering Iron, Tweezers &amp; Test Boot.
                  </p>
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
                    <span className="truncate">
                      {ticket.customerName ? `${ticket.customerName} · ` : ''}
                      {ticket.board.phoneName}
                    </span>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <span className="text-emerald-400 tabular-nums">${ticket.fault.reward}</span>
                      <button
                        type="button"
                        onClick={() => setSymptomHidden(true)}
                        title="Hide symptom card"
                        aria-label="Hide symptom card"
                        className="rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                      >
                        <EyeOff className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                  <div className="mt-1 text-[11px] font-semibold text-amber-300">
                    {t.faults[ticket.fault.id]?.title ?? ticket.fault.title}
                  </div>
                  <p className="mt-0.5 text-xs leading-snug text-slate-200">
                    {t.faults[ticket.fault.id]?.customerSymptom ?? ticket.fault.customerSymptom}
                  </p>
                  {ticket.deadlineAt && (
                    <div
                      className={`mt-1.5 flex items-center gap-1 font-mono text-[10px] tabular-nums ${
                        ticket.deadlineAt - nowMs <= 0 ? 'text-red-400' : 'text-amber-300'
                      }`}
                    >
                      <Clock className="h-3 w-3" />
                      {ticket.deadlineAt - nowMs <= 0
                        ? t.promisedTimePassed
                        : t.leftBonus(
                            `${Math.floor((ticket.deadlineAt - nowMs) / 60000)}:${String(
                              Math.floor(((ticket.deadlineAt - nowMs) % 60000) / 1000),
                            ).padStart(2, '0')}`,
                            ticket.timeBonus ?? 0,
                          )}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {powerFlowOn && (
            <div className="pointer-events-auto">
              <PowerFlowPanel
                phoneName={ticket.board.phoneName}
                stages={powerFlowStages}
                activeIndex={powerFlowIndex}
                faultIndex={powerFlowFaultIndex}
                playing={powerFlowPlaying}
                collapsed={powerFlowCollapsed}
                onToggleCollapse={() => setPowerFlowCollapsed((c) => !c)}
                onSelectStage={(idx) => {
                  setPowerFlowPlaying(false);
                  setPowerFlowIndex(idx);
                }}
                onToggleFaultAtStage={(idx) => {
                  setPowerFlowPlaying(false);
                  setPowerFlowFaultIndex((cur) => (cur === idx ? null : idx));
                }}
                onTogglePlay={() => setPowerFlowPlaying((p) => !p)}
                onFocusStage={(stage) => {
                  setPowerFlowPlaying(false);
                  sceneRef.current?.focusBoardPoint(stage.x, stage.z);
                }}
                onClose={() => {
                  setPowerFlowOn(false);
                  setPowerFlowFaultIndex(null);
                }}
              />
            </div>
          )}

          {drawerViewOpen && (
            <div className="pointer-events-auto">
              <DrawerPanel
                customers={waitingCustomers}
                nowMs={nowMs}
                t={t}
                onServeFromDrawer={handleAcceptWalkIn}
                onClose={handleToggleDrawer}
              />
            </div>
          )}

          {showHelp && !powerFlowOn && !drawerViewOpen && (
            <div className="pointer-events-auto">
              <HelpGuide
                steps={helpSteps}
                symptomClue={t.faults[ticket.fault.id]?.symptomClue ?? ticket.fault.hints.symptomClue}
                t={t}
                onSelectTool={(nextTool) => {
                  setTool(nextTool);
                  setInstrumentCollapsed(false);
                  if (nextTool === 'dc_power') setDockCollapsed(false);
                  sceneRef.current?.playToolGrabAnimation(nextTool);
                }}
                onFocusTarget={() => handleCameraPreset('closeup')}
                onClose={() => setShowHelp(false)}
              />
            </div>
          )}

          {inspection && !showHelp && (
            <div className="pointer-events-auto max-w-[258px] rounded-xl border border-slate-700 bg-[#0e141c]/95 p-3 shadow-xl">
              <div className="flex items-start justify-between gap-2">
                <div className="text-xs font-semibold text-white">{inspection.title}</div>
                <button
                  type="button"
                  onClick={() => setInspection(null)}
                  className="text-[11px] text-slate-400 hover:text-white"
                >
                  ×
                </button>
              </div>
              <div className="mt-0.5 font-mono text-[10px] text-amber-400">
                {inspection.rail} · {inspection.subtitle}
              </div>
              <p className="mt-1.5 text-[11px] leading-snug text-slate-300">
                {inspection.description}
              </p>
              {inspection.extra && (
                <p className="mt-1.5 text-[11px] font-medium text-sky-300">{inspection.extra}</p>
              )}
            </div>
          )}
        </div>

        {/* Right Column: Active Instrument & Walk-In Customer Prompt */}
        <div className="flex flex-col items-start gap-2 sm:items-end">
          {targetActive && (
            <div className="pointer-events-auto">
              <InstrumentPanel
                tool={tool}
                collapsed={instrumentCollapsed}
                onToggleCollapse={() => setInstrumentCollapsed((c) => !c)}
                multimeterMode={multimeterMode}
                onMultimeterModeChange={setMultimeterMode}
                lastReading={lastReading}
                dcPowerOn={dcPowerOn}
                dcCurrent={dcCurrent}
                dcVoltage={4.0}
                onToggleDcPower={handleBatteryConnClick}
                onVerifyBoot={handleVerifyBoot}
                thermalCamOn={thermalCamOn}
                onToggleThermalCam={() => setThermalCamOn((v) => !v)}
                hotAirTemp={hotAirTemp}
                hotAirFlow={hotAirFlow}
                onHotAirTempChange={setHotAirTemp}
                onHotAirFlowChange={setHotAirFlow}
                solderingTemp={solderingTemp}
                onSolderingTempChange={setSolderingTemp}
                heatingInfo={heatingInfo}
              />
            </div>
          )}

          {incomingCustomer && (
            <div className="pointer-events-auto">
              <WalkInCard
                customer={incomingCustomer}
                lang={lang}
                t={t}
                collapsed={walkInCollapsed}
                onToggleCollapse={() => setWalkInCollapsed((c) => !c)}
                onSeeCustomer={() => handleCameraPreset('shop')}
                onAccept={handleAcceptWalkIn}
                onQueueWithTime={handleQueueWithTime}
                onDismiss={handleDismissWalkIn}
              />
            </div>
          )}
        </div>
      </div>

      {/* Subtle Hover Label / Action Toast (shifted down slightly when Scope badge is active) */}
      {(toastMsg || hoverLabel) && (
        <div
          className={`pointer-events-none fixed left-1/2 z-20 -translate-x-1/2 ${
            microscopeState.active ? 'top-20 sm:top-22' : 'top-11 sm:top-12'
          }`}
        >
          <div className="rounded-lg border border-slate-700/80 bg-[#0e141c]/92 px-3 py-1.5 text-xs font-medium text-slate-100 shadow-lg whitespace-nowrap">
            {toastMsg ?? hoverLabel}
          </div>
        </div>
      )}

      {/* Collapsible Bottom Workbench Dock */}
      <div className="hud-opacity pointer-events-none fixed inset-x-0 bottom-0 z-30 flex flex-col items-center px-2 pb-2.5 sm:pb-4">
        <button
          type="button"
          onClick={() => setDockCollapsed((c) => !c)}
          className="pointer-events-auto mb-1 flex items-center gap-1 rounded-t-lg border border-b-0 border-slate-700/80 bg-[#0e141c]/95 px-3 py-1 text-[11px] font-medium text-slate-300 hover:text-white"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" />
              {t.showTools}
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" />
              {t.hideTools}
            </>
          )}
        </button>

        {!dockCollapsed && (
          <div className="pointer-events-auto flex w-full max-w-[960px] flex-col gap-2 rounded-2xl border border-slate-700/80 bg-[#0e141c]/95 p-2 shadow-2xl">
            {/* Expanded 10-Part Spare Tray (ICs + Capacitors + Resistors + Diodes + Thermistors) */}
            {tool === 'tweezers' && (
              <div className="dock-scroll flex items-center gap-1.5 overflow-x-auto border-b border-slate-800 pb-2">
                <span className="shrink-0 px-2 text-[11px] font-medium text-slate-400">
                  {t.spares}
                </span>
                {SPARE_PARTS_CATALOG.map((part) => (
                  <button
                    key={part.type}
                    type="button"
                    onClick={() => setSelectedSpare(part.type)}
                    className={`flex min-h-[38px] shrink-0 flex-col items-start justify-center rounded-lg border px-2.5 py-1 text-left transition-colors ${
                      selectedSpare === part.type
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500 hover:text-white'
                    }`}
                  >
                    <span className="text-[11px] font-semibold leading-none whitespace-nowrap">
                      {part.label}
                    </span>
                    <span className="mt-0.5 font-mono text-[10px] text-slate-400 tabular-nums leading-none">
                      ${part.price}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {/* Main Tool Row + Camera Controls */}
            <div className="dock-scroll flex items-center justify-between gap-2 overflow-x-auto">
              <div className="flex items-center gap-1">
                {TOOLS.map(({ id, icon: Icon }) => {
                  const active = tool === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        benchAudio.unlock();
                        setTool(id);
                        setInstrumentCollapsed(false);
                        sceneRef.current?.playToolGrabAnimation(id);
                      }}
                      className={`flex min-h-[44px] min-w-[56px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl px-2.5 py-1.5 text-[11px] font-medium transition-colors sm:min-w-[66px] ${
                        active
                          ? 'bg-amber-500 text-slate-950 font-semibold'
                          : 'bg-slate-800/70 text-slate-200 hover:bg-slate-700/80'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span className="whitespace-nowrap">{t.tools[id]}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1 border-l border-slate-800 pl-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setTeardownVisible((v) => {
                      const next = !v;
                      if (next) {
                        setPowerFlowOn(false);
                        if (drawerViewOpen) {
                          setDrawerViewOpen(false);
                          sceneRef.current?.setDrawerViewOpen(false);
                        }
                        sceneRef.current?.setAssemblyState(true, removedLayers, false);
                      }
                      return next;
                    });
                  }}
                  title={t.teardown}
                  className={`flex min-h-[44px] items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    teardownVisible
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'bg-slate-800/70 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <Layers className="h-4 w-4" />
                  <span className="hidden md:inline">{t.teardown}</span>
                </button>

                <button
                  type="button"
                  onClick={handleToggleDrawer}
                  title={t.drawerTitle}
                  className={`relative flex min-h-[44px] items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    drawerViewOpen
                      ? 'bg-sky-400 text-slate-950 font-semibold'
                      : 'bg-slate-800/70 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <Inbox className="h-4 w-4" />
                  <span className="hidden md:inline">{t.drawerBtn}</span>
                  {waitingCustomers.length > 0 && (
                    <span
                      className={`ml-0.5 rounded-full px-1.5 py-0.5 text-[9px] font-bold tabular-nums leading-none ${
                        drawerViewOpen
                          ? 'bg-slate-950 text-sky-300'
                          : 'bg-sky-500 text-slate-950'
                      }`}
                    >
                      {waitingCustomers.length}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleToggleUpperLight}
                  title={upperLightOn ? t.lightOn : t.lightOff}
                  className={`flex min-h-[44px] items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    upperLightOn
                      ? 'bg-emerald-500/25 border border-emerald-400/60 text-emerald-200 font-semibold'
                      : 'bg-slate-800/70 text-slate-400 hover:bg-slate-700 hover:text-slate-200'
                  }`}
                >
                  {upperLightOn ? (
                    <Lightbulb className="h-4 w-4 text-emerald-300" />
                  ) : (
                    <LightbulbOff className="h-4 w-4" />
                  )}
                  <span className="hidden md:inline">{upperLightOn ? t.lightOn : t.lightOff}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setThermalCamOn((v) => !v)}
                  title={t.thermal}
                  className={`flex min-h-[44px] items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    thermalCamOn
                      ? 'bg-orange-500 text-slate-950 font-semibold'
                      : 'bg-slate-800/70 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <Thermometer className="h-4 w-4" />
                  <span className="hidden md:inline">{t.thermal}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (microscopeState.active) {
                      setCameraPreset('board');
                      sceneRef.current?.exitMicroscopeView();
                    } else {
                      setCameraPreset('closeup');
                      sceneRef.current?.setCameraPreset('closeup');
                    }
                  }}
                  title={t.scope}
                  className={`flex min-h-[44px] items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    microscopeState.active
                      ? 'bg-sky-400 text-slate-950 font-semibold'
                      : 'bg-slate-800/70 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <Microscope className="h-4 w-4" />
                  <span className="hidden md:inline">{t.scope}</span>
                </button>

                <button
                  type="button"
                  onClick={handleCycleCamera}
                  className="flex min-h-[44px] items-center rounded-xl bg-slate-800/70 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 transition-colors hover:bg-slate-700 whitespace-nowrap"
                >
                  {cameraLabel}
                </button>

                <input
                  ref={glbInputRef}
                  type="file"
                  accept=".glb,.gltf"
                  className="hidden"
                  onChange={handleGlbFileSelected}
                />
                <button
                  type="button"
                  onClick={handleGlbUploadTrigger}
                  title={
                    student?.isPro
                      ? t.uploadGlbBtn
                      : 'Pro Feature — Contact 01998888122 to unlock in database'
                  }
                  className={`relative flex min-h-[44px] items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    customModel
                      ? 'bg-emerald-500 text-slate-950 font-semibold'
                      : student?.isPro
                        ? 'border border-emerald-500/45 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                        : 'border border-amber-500/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                  }`}
                >
                  {student?.isPro ? <Upload className="h-4 w-4" /> : <Lock className="h-3.5 w-3.5" />}
                  <span className="hidden md:inline">{t.uploadGlbBtn}</span>
                  {!student?.isPro && (
                    <span className="ml-0.5 rounded bg-amber-500 px-1 py-0.5 text-[9px] font-bold leading-none text-slate-950">
                      <Crown className="inline h-2.5 w-2.5 mr-0.5" />
                      {t.proBadge}
                    </span>
                  )}
                </button>
                {customModel && (
                  <button
                    type="button"
                    onClick={handleClearCustomModel}
                    title={t.clearGlbBtn}
                    className="flex min-h-[44px] items-center gap-1 rounded-xl border border-red-500/40 bg-red-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-red-200 hover:bg-red-500/25 whitespace-nowrap"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span className="hidden lg:inline">{t.clearGlbBtn}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleVerifyBoot}
                  className="flex min-h-[44px] items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-emerald-500 whitespace-nowrap"
                >
                  <Zap className="h-3.5 w-3.5" />
                  <span>{t.testBoot}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Verification Modal */}
      {verificationResult && (
        <CompletionModal
          ticket={ticket}
          result={verificationResult}
          onContinueWorking={() => setVerificationResult(null)}
          onNextTicket={() => handleStartNewTicket('random')}
        />
      )}

      {/* Tickets / Waiting Customers / 9-Board Selector Modal */}
      {showTicketModal && (
        <BoardSelector
          stats={stats}
          waitingCustomers={waitingCustomers}
          nowMs={nowMs}
          onAcceptCustomer={handleAcceptWalkIn}
          onStartTicket={handleStartNewTicket}
          onClose={() => setShowTicketModal(false)}
        />
      )}

      {/* Shop Settings & Hostinger Deploy Pack Modal */}
      {showSettings && (
        <SettingsModal
          muted={muted}
          graphicsQuality={graphicsQuality}
          uiOpacity={uiOpacity}
          matColor={matColor}
          microscopeColor={microscopeColor}
          completedRepairs={stats.completedRepairs}
          totalEarned={stats.totalEarned}
          isPro={Boolean(student?.isPro)}
          studentMobile={student?.mobileNumber}
          refreshingPro={proRefreshBusy}
          onRefreshProStatus={() => void refreshStudentStatus(true)}
          onTriggerGlbUpload={handleGlbUploadTrigger}
          onToggleMute={toggleMute}
          onChangeGraphics={handleChangeGraphics}
          onChangeOpacity={setUiOpacity}
          onChangeMatColor={handleChangeMatColor}
          onChangeMicroscopeColor={handleChangeMicroscopeColor}
          onResetStats={handleResetStats}
          onClose={() => setShowSettings(false)}
        />
      )}

      {/* Mandatory Visitor Registration & Database Block Enforcement Gate */}
      {(!student || blockedMessage !== null) && (
        <VisitorGateModal
          lang={lang}
          blockedMessage={blockedMessage}
          onToggleLanguage={handleToggleLanguage}
          onVerified={(verifiedStudent) => {
            setBlockedMessage(null);
            setStudent(verifiedStudent);
            saveStudentSession(verifiedStudent);
            sceneRef.current?.setShopName(verifiedStudent.shopName);
          }}
          onBlocked={(reason) => {
            setBlockedMessage(reason);
          }}
        />
      )}
    </div>
  );
}
