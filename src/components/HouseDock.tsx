import React from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Eye,
  EyeOff,
  Footprints,
  Lock,
  RotateCcw,
  RotateCw,
  Unlock,
  User,
} from 'lucide-react';
import {
  HOUSE_TOUR_ZONES,
  HouseTourZone,
  HouseZoneId,
} from '../data/thaiHouseData';
import {
  CharacterCameraView,
  HouseNavigationMode,
} from '../three/ThaiHouseScene';

interface HouseDockProps {
  activeZone: HouseTourZone;
  onSelectZone: (zone: HouseTourZone) => void;
  navMode: HouseNavigationMode;
  onChangeNavMode: (mode: HouseNavigationMode) => void;
  cameraView: CharacterCameraView;
  onToggleCameraView: () => void;
  isViewLocked: boolean;
  onToggleViewLock: () => void;
  characterOnFloor: boolean;
  onJumpFloor: () => void;
  onVirtualMove: (forward: number, strafe: number) => void;
  roofCutaway: boolean;
  onToggleRoofCutaway: () => void;
  autoRotate: boolean;
  onToggleAutoRotate: () => void;
  collapsed: boolean;
  onToggleCollapsed: () => void;
}

export const HouseDock: React.FC<HouseDockProps> = ({
  activeZone,
  onSelectZone,
  navMode,
  onChangeNavMode,
  cameraView,
  onToggleCameraView,
  isViewLocked,
  onToggleViewLock,
  characterOnFloor,
  onJumpFloor,
  onVirtualMove,
  roofCutaway,
  onToggleRoofCutaway,
  autoRotate,
  onToggleAutoRotate,
  collapsed,
  onToggleCollapsed,
}) => {
  const currentIdx = HOUSE_TOUR_ZONES.findIndex((z) => z.id === activeZone.id);

  const handleStep = (dir: -1 | 1) => {
    const nextIdx =
      (currentIdx + dir + HOUSE_TOUR_ZONES.length) % HOUSE_TOUR_ZONES.length;
    onSelectZone(HOUSE_TOUR_ZONES[nextIdx]);
  };

  const handleReset = () => {
    onSelectZone(HOUSE_TOUR_ZONES[0]);
  };

  const selectZoneById = (id: HouseZoneId) => {
    const found = HOUSE_TOUR_ZONES.find((z) => z.id === id);
    if (found) onSelectZone(found);
  };

  const stopMove = () => onVirtualMove(0, 0);

  return (
    <div
      className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-20 w-[min(980px,95vw)] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        collapsed ? 'translate-y-[calc(100%-36px)]' : 'translate-y-0'
      }`}
    >
      {/* Top Collapse / Expand Handle */}
      <div className="flex justify-center mb-1.5">
        <button
          type="button"
          onClick={onToggleCollapsed}
          aria-label={collapsed ? 'Hiện bảng tham quan' : 'Ẩn bảng tham quan'}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-t-lg bg-[#0F172A]/95 border border-b-0 border-slate-700/80 text-xs font-medium text-slate-300 hover:text-amber-300 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
        >
          {collapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>Hiện bảng tham quan (H)</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>Ẩn bảng tham quan (H)</span>
            </>
          )}
        </button>
      </div>

      {/* Unified Dock Body */}
      <div className="bg-[#0F172A]/95 border border-slate-700/80 rounded-xl shadow-2xl overflow-hidden">
        {/* Contextual Cultural Architecture Inspector */}
        <div className="px-4 py-3 border-b border-slate-800 bg-[#131E33]">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="font-display text-lg font-semibold text-slate-50 leading-tight">
                  {activeZone.label}
                </h2>
                <span className="text-xs text-amber-300 font-medium">
                  {activeZone.thaiName}
                </span>
                <span className="text-xs text-slate-400">
                  · {activeZone.category}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                {activeZone.description}
              </p>
              <div className="mt-1.5 text-[11px] text-slate-400">
                {activeZone.details}
              </div>
            </div>

            {/* Step-by-Step Guided Tour Buttons */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => handleStep(-1)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700/80 text-xs font-medium text-slate-300 hover:text-white hover:border-slate-500 transition-colors cursor-pointer whitespace-nowrap"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Trước</span>
              </button>
              <span className="font-mono-tabular text-xs text-slate-400 px-1.5">
                {currentIdx + 1}/{HOUSE_TOUR_ZONES.length}
              </span>
              <button
                type="button"
                onClick={() => handleStep(1)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/40 text-xs font-medium text-amber-200 hover:bg-amber-500/25 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Điểm tiếp</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Waypoints + Character Controls */}
        <div className="p-3.5 flex flex-col gap-3">
          {/* Tour Waypoints Strip */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {HOUSE_TOUR_ZONES.map((zone, idx) => {
              const isActive = zone.id === activeZone.id;
              return (
                <button
                  key={zone.id}
                  type="button"
                  onClick={() => selectZoneById(zone.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-amber-500/15 border-amber-500/60 text-amber-200'
                      : 'bg-slate-900/75 border-slate-800 text-slate-300 hover:border-slate-600 hover:text-white'
                  }`}
                >
                  {idx + 1}. {zone.label}
                </button>
              );
            })}
          </div>

          {/* Navigation Mode, F3 Perspective Toggle, Walk Pad & View Toggles */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
            <div className="flex flex-wrap items-center gap-2">
              {/* Character vs Orbit Mode Switcher */}
              <div
                role="group"
                aria-label="Chế độ di chuyển"
                className="inline-flex items-center p-0.5 rounded-lg bg-slate-950 border border-slate-800"
              >
                <button
                  type="button"
                  onClick={() => onChangeNavMode('character')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    navMode === 'character'
                      ? 'bg-amber-500/20 text-amber-200 border border-amber-500/40'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  <User className="w-3.5 h-3.5" />
                  <span>Nhân vật</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeNavMode('orbit')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    navMode === 'orbit'
                      ? 'bg-amber-500/20 text-amber-200 border border-amber-500/40'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  <Compass className="w-3.5 h-3.5" />
                  <span>Xoay tự do</span>
                </button>
              </div>

              {navMode === 'character' && (
                <>
                  <button
                    type="button"
                    onClick={onToggleCameraView}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      cameraView === 'first_person'
                        ? 'bg-sky-500/15 border-sky-500/50 text-sky-200'
                        : 'bg-indigo-500/15 border-indigo-500/50 text-indigo-200'
                    }`}
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>
                      {cameraView === 'first_person'
                        ? 'Góc nhìn thứ nhất (F3)'
                        : 'Góc nhìn thứ 3 (F3)'}
                    </span>
                  </button>

                  {cameraView === 'first_person' && (
                    <button
                      type="button"
                      onClick={onToggleViewLock}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        isViewLocked
                          ? 'bg-amber-500/20 border-amber-400/70 text-amber-200'
                          : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-amber-400/60 hover:text-amber-200'
                      }`}
                    >
                      {isViewLocked ? (
                        <>
                          <Unlock className="w-3.5 h-3.5" />
                          <span>Mở khóa chuột (ESC)</span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-3.5 h-3.5" />
                          <span>Khóa góc nhìn (L)</span>
                        </>
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={onJumpFloor}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-500/15 border border-emerald-500/45 text-emerald-200 hover:bg-emerald-500/25 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Footprints className="w-3.5 h-3.5" />
                    <span>
                      {characterOnFloor ? 'Xuống sân vườn' : 'Lên sàn nhà'}
                    </span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={onToggleRoofCutaway}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  roofCutaway
                    ? 'bg-amber-500/15 border-amber-500/50 text-amber-200'
                    : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                {roofCutaway ? (
                  <>
                    <EyeOff className="w-3.5 h-3.5" />
                    <span>Đóng mái nhà</span>
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5" />
                    <span>Mở mái</span>
                  </>
                )}
              </button>

              {navMode !== 'character' || cameraView === 'third_person' ? (
                <button
                  type="button"
                  onClick={onToggleAutoRotate}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    autoRotate
                      ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-200'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>Tự xoay</span>
                </button>
              ) : null}

              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-900 border border-slate-800 text-slate-300 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Toàn cảnh</span>
              </button>
            </div>

            {/* Compact On-Screen Walk Pad (when in character mode) + Keyboard Hint */}
            {navMode === 'character' ? (
              <div className="flex items-center gap-3">
                <div
                  className="inline-flex items-center gap-1 select-none"
                  aria-label="Phím điều hướng nhân vật"
                >
                  <button
                    type="button"
                    aria-label="Đi sang trái"
                    onPointerDown={() => onVirtualMove(0, -1)}
                    onPointerUp={stopMove}
                    onPointerLeave={stopMove}
                    onPointerCancel={stopMove}
                    className="w-7 h-7 flex items-center justify-center rounded-md bg-slate-900 border border-slate-700 text-slate-200 hover:border-amber-400 hover:text-amber-300 active:bg-amber-500/20 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Đi tiến"
                    onPointerDown={() => onVirtualMove(1, 0)}
                    onPointerUp={stopMove}
                    onPointerLeave={stopMove}
                    onPointerCancel={stopMove}
                    className="w-7 h-7 flex items-center justify-center rounded-md bg-slate-900 border border-slate-700 text-slate-200 hover:border-amber-400 hover:text-amber-300 active:bg-amber-500/20 cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Đi lùi"
                    onPointerDown={() => onVirtualMove(-1, 0)}
                    onPointerUp={stopMove}
                    onPointerLeave={stopMove}
                    onPointerCancel={stopMove}
                    className="w-7 h-7 flex items-center justify-center rounded-md bg-slate-900 border border-slate-700 text-slate-200 hover:border-amber-400 hover:text-amber-300 active:bg-amber-500/20 cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Đi sang phải"
                    onPointerDown={() => onVirtualMove(0, 1)}
                    onPointerUp={stopMove}
                    onPointerLeave={stopMove}
                    onPointerCancel={stopMove}
                    className="w-7 h-7 flex items-center justify-center rounded-md bg-slate-900 border border-slate-700 text-slate-200 hover:border-amber-400 hover:text-amber-300 active:bg-amber-500/20 cursor-pointer"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                <span className="hidden sm:inline text-[11px] text-slate-400 whitespace-nowrap">
                  <strong className="text-slate-200">WASD</strong> đi ·{' '}
                  <strong className="text-slate-200">Space</strong> nhảy ·{' '}
                  <strong className="text-slate-200">F3</strong> đổi góc nhìn
                </span>
              </div>
            ) : (
              <div className="text-[11px] text-slate-400 whitespace-nowrap">
                Kéo chuột xoay góc nhìn · Cuộn thu phóng · Nhấn <strong className="text-slate-200">F3</strong> về nhân vật
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
