import React from 'react';
import { Home, Map } from 'lucide-react';
import {
  formatPopulationVi,
  getPopulationForSubgroup,
  NATIONAL_THAI_STATS,
  ProvinceThaiData,
  THAI_SUBGROUPS,
  ThaiSubgroupId,
} from '../data/thaiPopulationData';
import { HouseTourZone } from '../data/thaiHouseData';
import {
  CharacterCameraView,
  HouseNavigationMode,
} from '../three/ThaiHouseScene';

export type AppViewMode = 'map' | 'house';

interface StatusBarProps {
  mode: AppViewMode;
  onChangeMode: (mode: AppViewMode) => void;
  activeSubgroup: ThaiSubgroupId;
  selectedProvince: ProvinceThaiData | null;
  hoveredProvince: ProvinceThaiData | null;
  activeHouseZone: HouseTourZone;
  roofCutaway: boolean;
  houseNavMode: HouseNavigationMode;
  cameraView: CharacterCameraView;
  isViewLocked: boolean;
  characterOnFloor: boolean;
  onToggleCameraView?: () => void;
  onToggleViewLock?: () => void;
}

export const StatusBar: React.FC<StatusBarProps> = ({
  mode,
  onChangeMode,
  activeSubgroup,
  selectedProvince,
  hoveredProvince,
  activeHouseZone,
  roofCutaway,
  houseNavMode,
  cameraView,
  isViewLocked,
  characterOnFloor,
  onToggleCameraView,
  onToggleViewLock,
}) => {
  const subgroupMeta =
    THAI_SUBGROUPS.find((s) => s.id === activeSubgroup) ?? THAI_SUBGROUPS[0];
  const inspectedProvince = selectedProvince ?? hoveredProvince;
  const isFirstPerson =
    mode === 'house' &&
    houseNavMode === 'character' &&
    cameraView === 'first_person';

  return (
    <header className="fixed top-0 left-0 right-0 z-30 h-13 px-4 sm:px-6 bg-[#0B101B]/95 border-b border-slate-800/90 flex items-center justify-between gap-4 sm:gap-8">
      {/* Zone 1: Single-line Wordmark */}
      <span className="font-display text-base sm:text-lg font-bold tracking-tight text-slate-50 whitespace-nowrap shrink-0">
        Dân tộc Thái Việt Nam
      </span>

      {/* Zone 2: Live Unboxed Status Readout (clean typographic separators, zero pills/dots) */}
      <div className="hidden lg:flex flex-1 items-center justify-center gap-2 text-xs text-slate-300 min-w-0 overflow-hidden">
        {mode === 'map' ? (
          <>
            <span className="text-slate-400 whitespace-nowrap shrink-0">
              <strong className="font-medium text-slate-100">Bản đồ 3D</strong>
            </span>
            <span aria-hidden="true" className="text-slate-600 shrink-0">·</span>
            <span className="text-slate-400 whitespace-nowrap shrink-0">
              Nhóm: <strong className="font-medium text-amber-300">{subgroupMeta.label}</strong>
            </span>
            <span aria-hidden="true" className="text-slate-600 shrink-0">·</span>
            {inspectedProvince ? (
              <span className="text-slate-200 whitespace-nowrap truncate min-w-0">
                <strong className="font-semibold text-white">
                  {inspectedProvince.name}
                </strong>{' '}
                (
                <span className="font-mono-tabular text-amber-300">
                  {formatPopulationVi(
                    getPopulationForSubgroup(inspectedProvince, activeSubgroup),
                  )}
                </span>{' '}
                người)
              </span>
            ) : (
              <span className="text-slate-400 whitespace-nowrap truncate min-w-0">
                Tổng:{' '}
                <span className="font-mono-tabular font-medium text-slate-100">
                  {formatPopulationVi(NATIONAL_THAI_STATS.totalPopulation2019)}
                </span>{' '}
                người ({NATIONAL_THAI_STATS.provincesPresent} tỉnh)
              </span>
            )}
          </>
        ) : isFirstPerson ? (
          <>
            <button
              type="button"
              onClick={onToggleCameraView}
              className="text-slate-200 hover:text-amber-300 transition-colors cursor-pointer whitespace-nowrap shrink-0 font-medium"
            >
              Thứ nhất (F3)
            </button>
            <span aria-hidden="true" className="text-slate-600 shrink-0">·</span>
            <button
              type="button"
              onClick={onToggleViewLock}
              className={`transition-colors cursor-pointer whitespace-nowrap shrink-0 font-medium ${
                isViewLocked
                  ? 'text-amber-300 hover:text-amber-200'
                  : 'text-slate-300 hover:text-amber-300'
              }`}
            >
              {isViewLocked ? 'Đang khóa chuột (ESC)' : 'Khóa góc nhìn (L)'}
            </button>
            <span aria-hidden="true" className="text-slate-600 shrink-0">·</span>
            <span className="text-slate-400 whitespace-nowrap shrink-0">
              WASD đi · <strong className="text-slate-200">Space</strong> nhảy · Lại gần nhấn{' '}
              <strong className="text-amber-300">F</strong> tra cứu
            </span>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={onToggleCameraView}
              className="text-slate-200 hover:text-amber-300 transition-colors cursor-pointer whitespace-nowrap shrink-0 font-medium"
            >
              {houseNavMode === 'orbit' ? 'Camera tự do' : 'Thứ 3 (F3)'}
            </button>
            <span aria-hidden="true" className="text-slate-600 shrink-0">·</span>
            <span className="whitespace-nowrap shrink-0">
              <strong
                className={`font-medium ${
                  characterOnFloor ? 'text-emerald-300' : 'text-sky-300'
                }`}
              >
                {characterOnFloor ? 'Trong nhà sàn' : 'Ngoài sân'}
              </strong>
            </span>
            <span aria-hidden="true" className="text-slate-600 shrink-0">·</span>
            <span className="text-slate-200 whitespace-nowrap truncate min-w-0">
              <strong className="font-medium text-amber-300">
                {activeHouseZone.label}
              </strong>{' '}
              ({activeHouseZone.thaiName})
            </span>
            {roofCutaway && (
              <>
                <span aria-hidden="true" className="text-slate-600 shrink-0">·</span>
                <span className="text-slate-400 whitespace-nowrap shrink-0">Mở mái</span>
              </>
            )}
          </>
        )}
      </div>

      {/* Zone 3: Mode Switcher */}
      <nav
        aria-label="Chuyển đổi không gian 3D"
        className="flex items-center gap-1 p-1 rounded-lg bg-slate-900 border border-slate-800 shrink-0"
      >
        <button
          type="button"
          onClick={() => onChangeMode('map')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            mode === 'map'
              ? 'bg-amber-500/20 text-amber-200 border border-amber-500/40'
              : 'text-slate-400 hover:text-slate-100 border border-transparent'
          }`}
        >
          <Map className="w-3.5 h-3.5" />
          <span>Bản đồ Dân số 3D</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeMode('house')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            mode === 'house'
              ? 'bg-amber-500/20 text-amber-200 border border-amber-500/40'
              : 'text-slate-400 hover:text-slate-100 border border-transparent'
          }`}
        >
          <Home className="w-3.5 h-3.5" />
          <span>Nhà sàn 3D Người Thái</span>
        </button>
      </nav>
    </header>
  );
};
