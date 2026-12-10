import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  Crosshair,
  Layers,
  ListOrdered,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  formatPopulationVi,
  getPopulationForSubgroup,
  MIGRATION_CORRIDORS,
  NATIONAL_THAI_STATS,
  PROVINCE_THAI_DATA,
  ProvinceThaiData,
  THAI_SUBGROUPS,
  ThaiSubgroupId,
} from '../data/thaiPopulationData';
import { CameraPresetId, ScaleMode } from '../three/VietnamMapScene';

type DockTab = 'filter' | 'layers' | 'ranking';

interface ControlDockProps {
  activeSubgroup: ThaiSubgroupId;
  onChangeSubgroup: (id: ThaiSubgroupId) => void;
  activePreset: CameraPresetId;
  onSelectPreset: (preset: CameraPresetId) => void;
  scaleMode: ScaleMode;
  onChangeScaleMode: (mode: ScaleMode) => void;
  showMigration: boolean;
  onToggleMigration: () => void;
  showRegions: boolean;
  onToggleRegions: () => void;
  showRivers: boolean;
  onToggleRivers: () => void;
  selectedProvince: ProvinceThaiData | null;
  hoveredProvince: ProvinceThaiData | null;
  onSelectProvince: (province: ProvinceThaiData | null) => void;
  onFlyToProvince: (provinceId: string) => void;
  collapsed: boolean;
  onToggleCollapsed: () => void;
}

const CAMERA_BUTTONS: { id: CameraPresetId; label: string }[] = [
  { id: 'national', label: 'Toàn quốc' },
  { id: 'northwest', label: 'Tây Bắc' },
  { id: 'north_central', label: 'Thanh - Nghệ' },
  { id: 'highlands', label: 'Tây Nguyên' },
];

export const ControlDock: React.FC<ControlDockProps> = ({
  activeSubgroup,
  onChangeSubgroup,
  activePreset,
  onSelectPreset,
  scaleMode,
  onChangeScaleMode,
  showMigration,
  onToggleMigration,
  showRegions,
  onToggleRegions,
  showRivers,
  onToggleRivers,
  selectedProvince,
  hoveredProvince,
  onSelectProvince,
  onFlyToProvince,
  collapsed,
  onToggleCollapsed,
}) => {
  const [activeTab, setActiveTab] = useState<DockTab>('filter');

  const inspectedProvince = selectedProvince ?? hoveredProvince;
  const activeSubgroupMeta =
    THAI_SUBGROUPS.find((s) => s.id === activeSubgroup) ?? THAI_SUBGROUPS[0];

  const sortedProvinces = [...PROVINCE_THAI_DATA]
    .map((p) => ({
      province: p,
      value: getPopulationForSubgroup(p, activeSubgroup),
    }))
    .filter((item) => item.value > 0)
    .sort((a, b) => b.value - a.value);

  const totalForSubgroup = sortedProvinces.reduce(
    (sum, item) => sum + item.value,
    0,
  );

  return (
    <div
      className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-20 w-[min(940px,94vw)] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        collapsed ? 'translate-y-[calc(100%-36px)]' : 'translate-y-0'
      }`}
    >
      <div className="flex justify-center mb-1.5">
        <button
          type="button"
          onClick={onToggleCollapsed}
          aria-label={collapsed ? 'Hiện bảng điều khiển' : 'Ẩn bảng điều khiển'}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-t-lg bg-[#0F172A]/95 border border-b-0 border-slate-700/80 text-xs font-medium text-slate-300 hover:text-amber-300 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
        >
          {collapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>Hiện điều khiển (H)</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>Ẩn điều khiển (H)</span>
            </>
          )}
        </button>
      </div>

      <div className="bg-[#0F172A]/95 border border-slate-700/80 rounded-xl shadow-2xl overflow-hidden">
        {inspectedProvince && (
          <div className="px-4 py-3 border-b border-slate-800 bg-[#131E33]">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2 className="font-display text-lg font-semibold text-slate-50 leading-tight">
                    {inspectedProvince.name}
                  </h2>
                  <span className="text-xs text-slate-400">
                    {inspectedProvince.region} · {inspectedProvince.riverBasin}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-300 leading-relaxed line-clamp-2">
                  {inspectedProvince.culturalHighlight}
                </p>
                <div className="mt-1.5 text-[11px] text-slate-400">
                  Địa bàn tiêu biểu: {inspectedProvince.keyDistricts.join(', ')}
                </div>
              </div>

              <div className="flex items-center gap-5 shrink-0">
                <div className="text-right">
                  <div className="text-[11px] text-slate-400">
                    Dân số Thái ({activeSubgroupMeta.shortLabel})
                  </div>
                  <div className="font-mono-tabular text-base font-semibold text-amber-400">
                    {formatPopulationVi(
                      getPopulationForSubgroup(inspectedProvince, activeSubgroup),
                    )}{' '}
                    <span className="text-xs font-normal text-slate-400">người</span>
                  </div>
                </div>

                <div className="text-right border-l border-slate-700/70 pl-4">
                  <div className="text-[11px] text-slate-400">Tỷ trọng</div>
                  <div className="font-mono-tabular text-xs font-medium text-slate-200">
                    {inspectedProvince.shareOfNationalThaiPct}% toàn quốc ·{' '}
                    {inspectedProvince.shareOfProvincePct}% dân số tỉnh
                  </div>
                </div>

                {selectedProvince && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onFlyToProvince(selectedProvince.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/40 text-xs font-medium text-amber-300 hover:bg-amber-500/25 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Crosshair className="w-3.5 h-3.5" />
                      <span>Phóng tới</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectProvince(null)}
                      aria-label="Đóng thông tin tỉnh"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-4 px-4 py-2 border-b border-slate-800/90 bg-[#0B1120]">
          <div className="flex items-center gap-1" role="tablist" aria-label="Bảng điều khiển bản đồ">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'filter'}
              onClick={() => setActiveTab('filter')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'filter'
                  ? 'bg-slate-800 text-amber-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Nhóm Thái & Góc nhìn</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'layers'}
              onClick={() => setActiveTab('layers')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'layers'
                  ? 'bg-slate-800 text-amber-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Lớp bản đồ & Di cư</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'ranking'}
              onClick={() => setActiveTab('ranking')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'ranking'
                  ? 'bg-slate-800 text-amber-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <ListOrdered className="w-3.5 h-3.5" />
              <span>Xếp hạng tỉnh ({sortedProvinces.length})</span>
            </button>
          </div>

          <div className="hidden sm:flex items-center gap-2 text-xs text-slate-400 whitespace-nowrap shrink-0">
            <span>Tổng hiển thị:</span>
            <span className="font-mono-tabular font-semibold text-slate-100">
              {formatPopulationVi(
                activeSubgroup === 'all'
                  ? NATIONAL_THAI_STATS.totalPopulation2019
                  : totalForSubgroup,
              )}
            </span>
            <span aria-hidden="true">·</span>
            <span>Người Thái</span>
          </div>
        </div>

        <div className="p-3.5">
          {activeTab === 'filter' && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {THAI_SUBGROUPS.map((group) => {
                    const isActive = activeSubgroup === group.id;
                    return (
                      <button
                        key={group.id}
                        type="button"
                        onClick={() => onChangeSubgroup(group.id)}
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          isActive
                            ? 'bg-amber-500/15 border-amber-500/60 text-amber-200'
                            : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-600 hover:text-white'
                        }`}
                      >
                        <span
                          className="w-2 h-2 rounded-xs shrink-0"
                          style={{ backgroundColor: group.accentHex }}
                          aria-hidden="true"
                        />
                        <span>{group.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 mr-1">
                    <Compass className="w-3.5 h-3.5" />
                    <span>Góc nhìn:</span>
                  </span>
                  {CAMERA_BUTTONS.map((btn) => (
                    <button
                      key={btn.id}
                      type="button"
                      onClick={() => onSelectPreset(btn.id)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        activePreset === btn.id
                          ? 'bg-slate-700 text-white'
                          : 'bg-slate-900 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2.5 text-[11px] text-slate-400 shrink-0">
                  <span>Mật độ:</span>
                  <span>Thấp</span>
                  <div
                    className="w-28 h-2 rounded-xs"
                    style={{
                      background:
                        'linear-gradient(90deg, #38BDF8 0%, #34D399 28%, #D97706 58%, #F59E0B 78%, #E11D48 100%)',
                    }}
                    aria-hidden="true"
                  />
                  <span>Cao (Sơn La)</span>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'layers' && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={onToggleMigration}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      showMigration
                        ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-200'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {showMigration ? 'Đang bật: ' : 'Đang tắt: '}Luồng di cư lịch sử & mới
                  </button>

                  <button
                    type="button"
                    onClick={onToggleRegions}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      showRegions
                        ? 'bg-amber-500/15 border-amber-500/50 text-amber-200'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {showRegions ? 'Đang bật: ' : 'Đang tắt: '}Vùng tụ cư trọng điểm
                  </button>

                  <button
                    type="button"
                    onClick={onToggleRivers}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      showRivers
                        ? 'bg-sky-500/15 border-sky-500/50 text-sky-200'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {showRivers ? 'Đang bật: ' : 'Đang tắt: '}Hệ thống sông chính
                  </button>
                </div>

                <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-900 border border-slate-800 shrink-0">
                  <button
                    type="button"
                    onClick={() => onChangeScaleMode('sqrt')}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      scaleMode === 'sqrt'
                        ? 'bg-slate-700 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Tỷ lệ căn bậc hai
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeScaleMode('linear')}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      scaleMode === 'linear'
                        ? 'bg-slate-700 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Tỷ lệ tuyến tính
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-2 border-t border-slate-800/80 text-[11px] text-slate-300">
                {MIGRATION_CORRIDORS.slice(0, 2).map((c) => (
                  <div key={c.id} className="flex items-baseline gap-2">
                    <span className="w-2 h-2 rounded-xs bg-amber-400 shrink-0" aria-hidden="true" />
                    <span className="font-medium text-slate-200 whitespace-nowrap">
                      {c.label} ({c.period}):
                    </span>
                    <span className="text-slate-400 truncate">{c.description}</span>
                  </div>
                ))}
                {MIGRATION_CORRIDORS.slice(2, 4).map((c) => (
                  <div key={c.id} className="flex items-baseline gap-2">
                    <span className="w-2 h-2 rounded-xs bg-emerald-400 shrink-0" aria-hidden="true" />
                    <span className="font-medium text-slate-200 whitespace-nowrap">
                      {c.label} ({c.period}):
                    </span>
                    <span className="text-slate-400 truncate">{c.description}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'ranking' && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
              {sortedProvinces.map(({ province, value }, index) => {
                const isSelected = selectedProvince?.id === province.id;
                return (
                  <button
                    key={province.id}
                    type="button"
                    onClick={() => {
                      onSelectProvince(province);
                      onFlyToProvince(province.id);
                    }}
                    className={`flex flex-col items-start px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer shrink-0 min-w-[144px] ${
                      isSelected
                        ? 'bg-amber-500/15 border-amber-500/60 text-white'
                        : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full gap-2">
                      <span className="text-xs font-semibold truncate">
                        {index + 1}. {province.name}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-amber-400">
                        {province.shareOfNationalThaiPct}%
                      </span>
                    </div>
                    <div className="mt-1 font-mono-tabular text-xs text-slate-200">
                      {formatPopulationVi(value)} người
                    </div>
                    <div className="text-[10px] text-slate-400 truncate w-full">
                      {province.region}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
