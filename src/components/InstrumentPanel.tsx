import { Eye, EyeOff, Flame, PenTool, Power, Thermometer, Zap } from 'lucide-react';
import type { MultimeterMode, ProbeReading, ToolId } from '../game/types';

interface InstrumentPanelProps {
  tool: ToolId;
  collapsed: boolean;
  onToggleCollapse: () => void;
  multimeterMode: MultimeterMode;
  onMultimeterModeChange: (mode: MultimeterMode) => void;
  lastReading: ProbeReading | null;
  dcPowerOn: boolean;
  dcCurrent: number;
  dcVoltage: number;
  onToggleDcPower: () => void;
  onVerifyBoot: () => void;
  thermalCamOn: boolean;
  onToggleThermalCam: () => void;
  hotAirTemp: number;
  hotAirFlow: number;
  onHotAirTempChange: (v: number) => void;
  onHotAirFlowChange: (v: number) => void;
  solderingTemp: number;
  onSolderingTempChange: (v: number) => void;
  heatingInfo: {
    label: string;
    temp: number;
    meltPct: number;
    state: string;
    tooCool?: boolean;
    minTemp?: number;
  } | null;
}

export function InstrumentPanel({
  tool,
  collapsed,
  onToggleCollapse,
  multimeterMode,
  onMultimeterModeChange,
  lastReading,
  dcPowerOn,
  dcCurrent,
  dcVoltage,
  onToggleDcPower,
  onVerifyBoot,
  thermalCamOn,
  onToggleThermalCam,
  hotAirTemp,
  hotAirFlow,
  onHotAirTempChange,
  onHotAirFlowChange,
  solderingTemp,
  onSolderingTempChange,
  heatingInfo,
}: InstrumentPanelProps) {
  if (tool === 'multimeter') {
    if (collapsed) {
      return (
        <button
          type="button"
          onClick={onToggleCollapse}
          className="fixed right-2.5 bottom-20 z-25 flex items-center gap-1.5 rounded-lg border border-emerald-500/45 bg-[#0e141c]/95 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300 shadow-lg sm:static"
        >
          <Eye className="h-3.5 w-3.5" />
          Meter {lastReading ? `(${lastReading.valueText})` : ''}
        </button>
      );
    }

    const statusLabel =
      lastReading?.status === 'short'
        ? 'SHORT / BEEP'
        : lastReading?.status === 'open'
          ? 'OPEN (OL)'
          : lastReading?.status === 'low'
            ? 'ABNORMAL LOW'
            : lastReading?.status === 'high'
              ? 'DRIFTED HIGH'
              : lastReading?.status === 'normal'
                ? 'NORMAL'
                : 'READY';

    const statusClass =
      lastReading?.status === 'short' ||
      lastReading?.status === 'open' ||
      lastReading?.status === 'low' ||
      lastReading?.status === 'high'
        ? 'text-red-400'
        : lastReading?.status === 'normal'
          ? 'text-emerald-400'
          : 'text-slate-400';

    const unitLabel =
      multimeterMode === 'diode' ? 'V DROP' : multimeterMode === 'ohms' ? 'OHMS' : 'DC';

    return (
      <div className="fixed right-2 bottom-20 z-25 w-[224px] rounded-xl border border-slate-700/80 bg-[#0e141c]/95 p-2.5 shadow-2xl sm:static sm:w-[260px] sm:p-3">
        <div className="flex items-center justify-between gap-1.5 pb-2">
          <span className="text-xs font-semibold text-slate-200">Meter</span>
          <div className="flex items-center gap-1">
            <div className="flex items-center gap-0.5 rounded-md bg-slate-800 p-0.5">
              {(['diode', 'ohms', 'voltage'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onMultimeterModeChange(m)}
                  className={`rounded px-1.5 py-0.5 text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 sm:px-2 sm:text-[11px] ${
                    multimeterMode === m
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {m === 'diode' ? 'Diode' : m === 'ohms' ? 'Ω' : 'DC V'}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Hide panel"
              aria-label="Hide Multimeter panel"
              className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <EyeOff className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="rounded-lg border border-slate-700 bg-[#14201c] px-2.5 py-2 sm:px-3 sm:py-2.5">
          <div className="flex items-baseline justify-between gap-2 font-mono tabular-nums">
            <span className="text-xl font-bold tracking-tight text-emerald-300 sm:text-2xl">
              {lastReading
                ? lastReading.valueText
                : multimeterMode === 'diode'
                  ? '-.---'
                  : multimeterMode === 'ohms'
                    ? '--- Ω'
                    : '0.00 V'}
            </span>
            <span className="text-[10px] text-emerald-400/75 sm:text-[11px]">{unitLabel}</span>
          </div>
          <div className="mt-1 flex items-center justify-between gap-2 text-[10px] font-mono sm:text-[11px]">
            <span className="truncate text-slate-300">
              {lastReading ? lastReading.pointLabel : 'Tap TP_* or part'}
            </span>
            <span className={`font-semibold whitespace-nowrap ${statusClass}`}>{statusLabel}</span>
          </div>
        </div>

        {lastReading && (
          <p className="mt-1.5 text-[10px] leading-snug text-slate-300 sm:mt-2 sm:text-[11px]">
            {lastReading.note}
          </p>
        )}
      </div>
    );
  }

  if (tool === 'dc_power') {
    if (collapsed) {
      return (
        <button
          type="button"
          onClick={onToggleCollapse}
          className="fixed right-2.5 bottom-20 z-25 flex items-center gap-1.5 rounded-lg border border-amber-500/45 bg-[#0e141c]/95 px-2.5 py-1.5 text-[11px] font-semibold text-amber-300 shadow-lg sm:static"
        >
          <Eye className="h-3.5 w-3.5" />
          DC {dcPowerOn ? `${dcCurrent.toFixed(2)}A` : 'OFF'}
        </button>
      );
    }

    const highCurrent = dcPowerOn && dcCurrent >= 0.9;
    return (
      <div className="fixed right-2 bottom-20 z-25 w-[224px] rounded-xl border border-slate-700/80 bg-[#0e141c]/95 p-2.5 shadow-2xl sm:static sm:w-[260px] sm:p-3">
        <div className="flex items-center justify-between gap-2 pb-2">
          <span className="text-xs font-semibold text-slate-200">DC Power</span>
          <div className="flex items-center gap-1.5">
            <span
              className={`text-[10px] font-mono font-semibold sm:text-[11px] ${
                dcPowerOn ? (highCurrent ? 'text-red-400' : 'text-emerald-400') : 'text-slate-400'
              }`}
            >
              {dcPowerOn ? (highCurrent ? 'OVERLOAD' : 'ON') : 'STANDBY'}
            </span>
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Hide panel"
              aria-label="Hide DC Power panel"
              className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <EyeOff className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 rounded-lg border border-slate-700 bg-[#0a0f16] px-2.5 py-2 font-mono tabular-nums sm:px-3">
          <div>
            <div className="text-[10px] text-slate-400">Voltage</div>
            <div className="text-base font-bold text-amber-400 sm:text-lg">
              {dcPowerOn ? `${dcVoltage.toFixed(2)}V` : '0.00V'}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[10px] text-slate-400">Current</div>
            <div
              className={`text-base font-bold sm:text-lg ${
                highCurrent ? 'text-red-400' : dcPowerOn ? 'text-sky-300' : 'text-slate-500'
              }`}
            >
              {dcPowerOn ? `${dcCurrent.toFixed(2)}A` : '0.00A'}
            </div>
          </div>
        </div>

        <div className="mt-2 flex items-center gap-1.5 sm:mt-2.5 sm:gap-2">
          <button
            type="button"
            onClick={onToggleDcPower}
            className={`flex flex-1 items-center justify-center gap-1 rounded-lg px-2 py-2 text-[11px] font-semibold transition-colors whitespace-nowrap sm:text-xs ${
              dcPowerOn
                ? 'bg-red-500/20 text-red-300 border border-red-500/40 hover:bg-red-500/30'
                : 'bg-slate-800 text-slate-100 border border-slate-600 hover:bg-slate-700'
            }`}
          >
            <Power className="h-3.5 w-3.5" />
            {dcPowerOn ? 'Off' : 'Power On'}
          </button>
          <button
            type="button"
            onClick={onToggleThermalCam}
            title="Toggle Thermal Camera"
            className={`flex items-center justify-center gap-1 rounded-lg px-2 py-2 text-[11px] font-medium border transition-colors whitespace-nowrap sm:px-2.5 sm:text-xs ${
              thermalCamOn
                ? 'bg-amber-500 text-slate-950 border-amber-400'
                : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
            }`}
          >
            <Thermometer className="h-3.5 w-3.5" />
            IR
          </button>
        </div>

        <button
          type="button"
          onClick={onVerifyBoot}
          className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-[11px] font-semibold text-white transition-colors hover:bg-emerald-500 sm:text-xs"
        >
          <Zap className="h-3.5 w-3.5" />
          Test &amp; Verify Boot
        </button>
      </div>
    );
  }

  if (tool === 'hot_air') {
    if (collapsed) {
      return (
        <button
          type="button"
          onClick={onToggleCollapse}
          className="fixed right-2.5 bottom-20 z-25 flex items-center gap-1.5 rounded-lg border border-amber-500/50 bg-[#0e141c]/95 px-2.5 py-1.5 text-[11px] font-semibold text-amber-300 shadow-lg sm:static"
        >
          <Flame className="h-3.5 w-3.5 text-amber-400" />
          {hotAirTemp}°C · {hotAirFlow}%
        </button>
      );
    }

    const isTooHot = hotAirTemp > 420;
    return (
      /* Mobile: cleanly pinned to the RIGHT CORNER so thumb controls never block the PCB */
      <div className="fixed right-2 bottom-20 z-25 w-[186px] rounded-xl border border-amber-500/40 bg-[#0e141c]/95 p-2.5 shadow-2xl sm:static sm:w-[260px] sm:border-slate-700/80 sm:p-3">
        <div className="flex items-center justify-between gap-1.5 pb-1.5 sm:pb-2">
          <span className="flex items-center gap-1 text-[11px] font-semibold text-slate-200 sm:gap-1.5 sm:text-xs">
            <Flame className="h-3.5 w-3.5 text-amber-400" />
            Hot Air
          </span>
          <div className="flex items-center gap-1">
            <span
              className={`font-mono text-[11px] font-bold tabular-nums sm:text-xs ${
                isTooHot ? 'text-red-400' : 'text-amber-400'
              }`}
            >
              {hotAirTemp}°C
            </span>
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Hide Hot Air panel"
              aria-label="Hide Hot Air panel"
              className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <EyeOff className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="space-y-2 sm:space-y-2.5">
          <div>
            <div className="mb-1 flex justify-between text-[10px] text-slate-300 sm:text-[11px]">
              <span>Temp</span>
              <span className="font-mono tabular-nums text-slate-400">325–380°C</span>
            </div>
            <input
              type="range"
              min={180}
              max={460}
              step={5}
              value={hotAirTemp}
              onChange={(e) => onHotAirTempChange(Number(e.target.value))}
              className="bench-slider w-full"
            />
          </div>

          <div>
            <div className="mb-1 flex justify-between text-[10px] text-slate-300 sm:text-[11px]">
              <span>Air Volume</span>
              <span className="font-mono tabular-nums text-slate-400">{hotAirFlow}%</span>
            </div>
            <input
              type="range"
              min={20}
              max={100}
              step={5}
              value={hotAirFlow}
              onChange={(e) => onHotAirFlowChange(Number(e.target.value))}
              className="bench-slider w-full"
            />
          </div>
        </div>

        {heatingInfo ? (
          <div className="mt-2 rounded-lg border border-slate-700 bg-slate-900/90 p-2 sm:mt-2.5">
            <div className="flex items-center justify-between text-[10px] sm:text-[11px]">
              <span className="font-mono font-semibold text-slate-200">{heatingInfo.label}</span>
              <span className="font-mono tabular-nums text-amber-400">
                {Math.round(heatingInfo.temp)}°C
              </span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full transition-all duration-100 ${
                  heatingInfo.meltPct >= 99
                    ? 'bg-emerald-500'
                    : heatingInfo.tooCool
                      ? 'bg-sky-500'
                      : 'bg-amber-500'
                }`}
                style={{ width: `${Math.min(100, heatingInfo.meltPct)}%` }}
              />
            </div>
            <div
              className={`mt-1 text-[10px] ${
                heatingInfo.tooCool ? 'font-semibold text-amber-300' : 'text-slate-400'
              }`}
            >
              {heatingInfo.tooCool && heatingInfo.minTemp
                ? `Raise temp ≥ ${heatingInfo.minTemp}°C`
                : heatingInfo.state}
            </div>
          </div>
        ) : (
          <p className="mt-1.5 text-[10px] leading-snug text-slate-400 sm:mt-2 sm:text-[11px]">
            Hold any IC or passive part to melt or attach.
          </p>
        )}
      </div>
    );
  }

  if (tool === 'soldering_iron') {
    if (collapsed) {
      return (
        <button
          type="button"
          onClick={onToggleCollapse}
          className="fixed right-2.5 bottom-20 z-25 flex items-center gap-1.5 rounded-lg border border-sky-500/50 bg-[#0e141c]/95 px-2.5 py-1.5 text-[11px] font-semibold text-sky-300 shadow-lg sm:static"
        >
          <PenTool className="h-3.5 w-3.5 text-sky-400" />
          Solder {solderingTemp}°C
        </button>
      );
    }

    const isTooHot = solderingTemp > 400;
    return (
      <div className="fixed right-2 bottom-20 z-25 w-[186px] rounded-xl border border-sky-500/40 bg-[#0e141c]/95 p-2.5 shadow-2xl sm:static sm:w-[260px] sm:border-slate-700/80 sm:p-3">
        <div className="flex items-center justify-between gap-1.5 pb-1.5 sm:pb-2">
          <span className="flex items-center gap-1 text-[11px] font-semibold text-slate-200 sm:gap-1.5 sm:text-xs">
            <PenTool className="h-3.5 w-3.5 text-sky-400" />
            Soldering Iron
          </span>
          <div className="flex items-center gap-1">
            <span
              className={`font-mono text-[11px] font-bold tabular-nums sm:text-xs ${
                isTooHot ? 'text-red-400' : 'text-sky-400'
              }`}
            >
              {solderingTemp}°C
            </span>
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Hide Soldering Iron panel"
              aria-label="Hide Soldering Iron panel"
              className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <EyeOff className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="space-y-2 sm:space-y-2.5">
          <div>
            <div className="mb-1 flex justify-between text-[10px] text-slate-300 sm:text-[11px]">
              <span>Tip Temp</span>
              <span className="font-mono tabular-nums text-slate-400">340–370°C</span>
            </div>
            <input
              type="range"
              min={260}
              max={420}
              step={5}
              value={solderingTemp}
              onChange={(e) => onSolderingTempChange(Number(e.target.value))}
              className="bench-slider w-full"
            />
          </div>
        </div>

        {heatingInfo ? (
          <div className="mt-2 rounded-lg border border-slate-700 bg-slate-900/90 p-2 sm:mt-2.5">
            <div className="flex items-center justify-between text-[10px] sm:text-[11px]">
              <span className="font-mono font-semibold text-slate-200">{heatingInfo.label}</span>
              <span className="font-mono tabular-nums text-sky-400">
                {Math.round(heatingInfo.temp)}°C
              </span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full transition-all duration-100 ${
                  heatingInfo.meltPct >= 99
                    ? 'bg-emerald-500'
                    : heatingInfo.tooCool
                      ? 'bg-slate-500'
                      : 'bg-sky-500'
                }`}
                style={{ width: `${Math.min(100, heatingInfo.meltPct)}%` }}
              />
            </div>
            <div
              className={`mt-1 text-[10px] ${
                heatingInfo.tooCool ? 'font-semibold text-amber-300' : 'text-slate-400'
              }`}
            >
              {heatingInfo.tooCool && heatingInfo.minTemp
                ? `Raise tip temp ≥ ${heatingInfo.minTemp}°C`
                : heatingInfo.state}
            </div>
          </div>
        ) : (
          <p className="mt-1.5 text-[10px] leading-snug text-slate-400 sm:mt-2 sm:text-[11px]">
            Press &amp; hold any placed part, 2-pin SMD, or custom joint to tin &amp; solder.
          </p>
        )}
      </div>
    );
  }

  return null;
}
