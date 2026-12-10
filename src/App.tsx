/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  formatPopulationVi,
  NATIONAL_THAI_STATS,
  PROVINCE_THAI_DATA,
  ProvinceThaiData,
  ThaiSubgroupId,
} from './data/thaiPopulationData';
import {
  HOUSE_TOUR_ZONES,
  HouseTourZone,
} from './data/thaiHouseData';
import {
  CameraPresetId,
  ProjectedLabel,
  ScaleMode,
  VietnamMapScene,
} from './three/VietnamMapScene';
import {
  CharacterCameraView,
  HouseHotspotLabel,
  HouseNavigationMode,
  ThaiHouseScene,
} from './three/ThaiHouseScene';
import { ControlDock } from './components/ControlDock';
import { CulturalLookupModal } from './components/CulturalLookupModal';
import { HouseDock } from './components/HouseDock';
import { AppViewMode, StatusBar } from './components/StatusBar';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const mapSceneRef = useRef<VietnamMapScene | null>(null);
  const houseSceneRef = useRef<ThaiHouseScene | null>(null);

  const [viewMode, setViewMode] = useState<AppViewMode>('map');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [webglError, setWebglError] = useState(false);

  // Map mode state
  const [activeSubgroup, setActiveSubgroup] = useState<ThaiSubgroupId>('all');
  const [activePreset, setActivePreset] = useState<CameraPresetId>('national');
  const [scaleMode, setScaleMode] = useState<ScaleMode>('sqrt');
  const [showMigration, setShowMigration] = useState(true);
  const [showRegions, setShowRegions] = useState(true);
  const [showRivers, setShowRivers] = useState(true);
  const [hoveredProvince, setHoveredProvince] =
    useState<ProvinceThaiData | null>(null);
  const [selectedProvince, setSelectedProvince] =
    useState<ProvinceThaiData | null>(null);
  const [projectedLabels, setProjectedLabels] = useState<ProjectedLabel[]>([]);

  // Stilt House tour & controllable character state
  const [activeHouseZone, setActiveHouseZone] = useState<HouseTourZone>(
    HOUSE_TOUR_ZONES[0],
  );
  const [houseNavMode, setHouseNavMode] =
    useState<HouseNavigationMode>('character');
  const [houseCameraView, setHouseCameraView] =
    useState<CharacterCameraView>('first_person');
  const [houseViewLocked, setHouseViewLocked] = useState(false);
  const houseCameraViewRef = useRef<CharacterCameraView>('first_person');
  const houseNavModeRef = useRef<HouseNavigationMode>('character');
  const [characterOnFloor, setCharacterOnFloor] = useState(false);
  const [roofCutaway, setRoofCutaway] = useState(false);
  const [autoRotateHouse, setAutoRotateHouse] = useState(false);
  const [houseLabels, setHouseLabels] = useState<HouseHotspotLabel[]>([]);
  const [nearbyHouseZone, setNearbyHouseZone] = useState<HouseTourZone | null>(
    null,
  );
  const [lookupZone, setLookupZone] = useState<HouseTourZone | null>(null);

  const isFirstPersonHouse =
    viewMode === 'house' &&
    houseNavMode === 'character' &&
    houseCameraView === 'first_person';

  useEffect(() => {
    houseCameraViewRef.current = houseCameraView;
  }, [houseCameraView]);

  useEffect(() => {
    houseNavModeRef.current = houseNavMode;
  }, [houseNavMode]);

  // Mount & cleanly swap WebGL scenes when switching between Map 3D and House 3D
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    setContextLost(false);

    if (viewMode === 'map') {
      try {
        const controller = new VietnamMapScene(mountEl, {
          onHoverProvince: (prov) => setHoveredProvince(prov),
          onSelectProvince: (prov) => setSelectedProvince(prov),
          onLabelsUpdated: (labels) => setProjectedLabels(labels),
          onContextLost: (lost) => setContextLost(lost),
        });
        mapSceneRef.current = controller;

        // Re-apply existing map settings
        controller.setSubgroupFilter(activeSubgroup);
        controller.setScaleMode(scaleMode);
        controller.setLayersVisibility({
          showMigration,
          showRegions,
          showRivers,
        });
        controller.setSelectedProvince(selectedProvince?.id ?? null);

        return () => {
          controller.dispose();
          mapSceneRef.current = null;
        };
      } catch {
        setWebglError(true);
      }
    } else {
      try {
        setCharacterOnFloor(false);
        const houseController = new ThaiHouseScene(mountEl, {
          onSelectZone: (zone) => {
            setActiveHouseZone(zone);
            if (
              zone.isInterior &&
              (houseNavModeRef.current === 'orbit' ||
                houseCameraViewRef.current === 'third_person')
            ) {
              setRoofCutaway(true);
            }
          },
          onLabelsUpdated: (labels) => setHouseLabels(labels),
          onNearbyZoneChanged: (zone) => {
            setNearbyHouseZone(zone);
            if (!zone) setLookupZone(null);
          },
          onInteractZone: (zone) => {
            setLookupZone((prev) => {
              const next = prev?.id === zone.id ? null : zone;
              if (next) {
                houseSceneRef.current?.unlockViewLock();
              }
              return next;
            });
          },
          onCharacterMoved: (pos) => setCharacterOnFloor(pos.onFloor),
          onCameraViewChanged: (view) => {
            setHouseCameraView(view);
            if (view !== 'first_person') {
              setNearbyHouseZone(null);
              setLookupZone(null);
            }
          },
          onNavigationModeChanged: (nav) => {
            setHouseNavMode(nav);
            if (nav !== 'character') {
              setNearbyHouseZone(null);
              setLookupZone(null);
            }
          },
          onViewLockChanged: (locked) => setHouseViewLocked(locked),
          onContextLost: (lost) => setContextLost(lost),
        });
        houseSceneRef.current = houseController;
        houseController.setNavigationMode(houseNavMode);
        houseController.setCharacterCameraView(houseCameraView);
        houseController.setRoofCutaway(roofCutaway);
        houseController.setAutoRotate(autoRotateHouse);

        return () => {
          setHouseViewLocked(false);
          setNearbyHouseZone(null);
          setLookupZone(null);
          houseController.dispose();
          houseSceneRef.current = null;
        };
      } catch {
        setWebglError(true);
      }
    }
    // Only re-instantiate WebGL context when viewMode switches
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode]);

  // Sync Map state without tearing down canvas
  useEffect(() => {
    mapSceneRef.current?.setSubgroupFilter(activeSubgroup);
  }, [activeSubgroup]);

  useEffect(() => {
    mapSceneRef.current?.setScaleMode(scaleMode);
  }, [scaleMode]);

  useEffect(() => {
    mapSceneRef.current?.setLayersVisibility({
      showMigration,
      showRegions,
      showRivers,
    });
  }, [showMigration, showRegions, showRivers]);

  useEffect(() => {
    mapSceneRef.current?.setSelectedProvince(selectedProvince?.id ?? null);
  }, [selectedProvince]);

  // Sync House state without tearing down canvas
  useEffect(() => {
    houseSceneRef.current?.setNavigationMode(houseNavMode);
  }, [houseNavMode]);

  useEffect(() => {
    houseSceneRef.current?.setRoofCutaway(roofCutaway);
  }, [roofCutaway]);

  useEffect(() => {
    houseSceneRef.current?.setAutoRotate(autoRotateHouse);
  }, [autoRotateHouse]);

  const handleSelectPreset = useCallback((preset: CameraPresetId) => {
    setActivePreset(preset);
    mapSceneRef.current?.flyToPreset(preset);
  }, []);

  const handleFlyToProvince = useCallback((provinceId: string) => {
    mapSceneRef.current?.flyToProvince(provinceId);
  }, []);

  const handleSelectHouseZone = useCallback((zone: HouseTourZone) => {
    setActiveHouseZone(zone);
    if (
      zone.isInterior &&
      (houseNavModeRef.current === 'orbit' ||
        houseCameraViewRef.current === 'third_person')
    ) {
      setRoofCutaway(true);
    } else if (zone.id === 'roof' || zone.id === 'overview') {
      setRoofCutaway(false);
    }
    houseSceneRef.current?.flyToZone(zone.id);
  }, []);

  const handleToggleCameraView = useCallback(() => {
    houseSceneRef.current?.toggleCharacterCameraView();
  }, []);

  const handleToggleViewLock = useCallback(() => {
    houseSceneRef.current?.toggleViewLock();
  }, []);

  const handleJumpFloor = useCallback(() => {
    const targetId = characterOnFloor ? 'overview' : 'living';
    const targetZone = HOUSE_TOUR_ZONES.find((z) => z.id === targetId);
    if (targetZone) {
      handleSelectHouseZone(targetZone);
    }
  }, [characterOnFloor, handleSelectHouseZone]);

  const handleVirtualMove = useCallback((forward: number, strafe: number) => {
    houseSceneRef.current?.setVirtualInput(forward, strafe);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      } else if (e.key === 'Escape') {
        if (viewMode === 'map') {
          setSelectedProvince(null);
        } else {
          setLookupZone(null);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewMode]);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0B101B] text-slate-100">
      {/* Top Status & Mode Switch Bar */}
      <StatusBar
        mode={viewMode}
        onChangeMode={setViewMode}
        activeSubgroup={activeSubgroup}
        selectedProvince={selectedProvince}
        hoveredProvince={hoveredProvince}
        activeHouseZone={activeHouseZone}
        roofCutaway={roofCutaway}
        houseNavMode={houseNavMode}
        cameraView={houseCameraView}
        isViewLocked={houseViewLocked}
        characterOnFloor={characterOnFloor}
        onToggleCameraView={handleToggleCameraView}
        onToggleViewLock={handleToggleViewLock}
      />

      {/* Isolated WebGL Canvas Mount */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 w-full h-full"
        aria-label={
          viewMode === 'map'
            ? 'Bản đồ 3D tương tác Việt Nam'
            : 'Không gian tham quan Nhà sàn 3D Người Thái'
        }
      />

      {/* First-Person Crosshair Reticle (crisp amber crosshair when locked, subtle dot when unlocked) */}
      {isFirstPersonHouse && !lookupZone && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center"
        >
          {houseViewLocked ? (
            <div className="relative w-5 h-5 flex items-center justify-center">
              <span className="absolute w-3.5 h-px bg-amber-300/85 shadow-[0_0_3px_rgba(0,0,0,0.9)]" />
              <span className="absolute h-3.5 w-px bg-amber-300/85 shadow-[0_0_3px_rgba(0,0,0,0.9)]" />
            </div>
          ) : (
            <span className="w-1.5 h-1.5 rounded-full bg-white/55 shadow-[0_0_3px_rgba(0,0,0,0.9)]" />
          )}
        </div>
      )}

      {/* Proximity [F] Interaction Prompt in First-Person View */}
      {isFirstPersonHouse && nearbyHouseZone && !lookupZone && (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-20">
          <button
            type="button"
            onClick={() => {
              houseSceneRef.current?.unlockViewLock();
              setLookupZone(nearbyHouseZone);
            }}
            className="flex items-center gap-2.5 px-4 py-2 rounded-xl bg-[#0F172A]/95 border border-amber-400/70 shadow-2xl text-sm text-slate-100 hover:border-amber-300 transition-colors cursor-pointer whitespace-nowrap"
          >
            <kbd className="inline-flex items-center justify-center min-w-[24px] h-6 px-1.5 rounded-md bg-amber-400 text-slate-950 font-bold text-xs shadow-sm">
              F
            </kbd>
            <span className="font-medium">
              Tra cứu · <strong className="text-amber-300">{nearbyHouseZone.label}</strong>
            </span>
          </button>
        </div>
      )}

      {/* Cultural Reference Info Modal triggered by F key */}
      {isFirstPersonHouse && lookupZone && (
        <CulturalLookupModal
          zone={lookupZone}
          onClose={() => setLookupZone(null)}
        />
      )}

      {/* Semantic Projected Labels Layer (Hidden in First-Person House mode) */}
      <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
        {viewMode === 'map'
          ? projectedLabels.map((label) => {
              if (!label.visible) return null;
              if (label.kind === 'archipelago') {
                return (
                  <div
                    key={label.id}
                    style={{
                      transform: `translate3d(${label.x}px, ${label.y}px, 0) translate(-50%, -50%)`,
                    }}
                    className="absolute top-0 left-0 text-[11px] font-medium text-amber-200/75 tracking-wide whitespace-nowrap drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]"
                  >
                    {label.name}
                  </div>
                );
              }

              const isHighlighted = label.isSelected || label.isHovered;
              return (
                <button
                  key={label.id}
                  type="button"
                  onClick={() => {
                    const prov =
                      PROVINCE_THAI_DATA.find((p) => p.id === label.id) ?? null;
                    setSelectedProvince(prov);
                    if (prov) mapSceneRef.current?.flyToProvince(prov.id);
                  }}
                  style={{
                    transform: `translate3d(${label.x}px, ${label.y}px, 0) translate(-50%, -100%)`,
                  }}
                  className={`pointer-events-auto absolute top-0 left-0 px-2 py-0.5 rounded-md text-left transition-colors cursor-pointer whitespace-nowrap border ${
                    isHighlighted
                      ? 'bg-[#0F172A]/95 border-amber-400/80 text-white shadow-lg'
                      : 'bg-[#0B101B]/85 border-slate-700/70 text-slate-200 hover:border-amber-400/60'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-[11px] leading-tight">
                    <span className="font-semibold">{label.name}</span>
                    {label.population > 0 && (
                      <span className="font-mono-tabular text-amber-300">
                        {formatPopulationVi(label.population)}
                      </span>
                    )}
                  </div>
                </button>
              );
            })
          : !isFirstPersonHouse &&
            houseLabels.map((hl) => {
              if (!hl.visible) return null;
              return (
                <button
                  key={hl.id}
                  type="button"
                  onClick={() => {
                    const z = HOUSE_TOUR_ZONES.find((item) => item.id === hl.id);
                    if (z) handleSelectHouseZone(z);
                  }}
                  style={{
                    transform: `translate3d(${hl.x}px, ${hl.y}px, 0) translate(-50%, -100%)`,
                  }}
                  className={`pointer-events-auto absolute top-0 left-0 px-2.5 py-1 rounded-md text-left transition-colors cursor-pointer whitespace-nowrap border ${
                    hl.isActive
                      ? 'bg-[#0F172A]/95 border-amber-400/85 text-white shadow-lg'
                      : 'bg-[#0B101B]/85 border-slate-700/75 text-slate-200 hover:border-amber-400/65'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-[11px] leading-tight">
                    <span className="font-semibold">{hl.label}</span>
                    <span className="text-amber-300">{hl.thaiName}</span>
                  </div>
                </button>
              );
            })}
      </div>

      {/* Sub-header Context Caption (Hidden in First-Person House mode for clean 3D view) */}
      {!isFirstPersonHouse && (
        <div className="pointer-events-none fixed top-16 left-6 z-20 max-w-xl">
          <h1
            className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-50 leading-tight drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)]"
            style={{ textWrap: 'balance' }}
          >
            {viewMode === 'map'
              ? 'Phân bố Dân số Dân tộc Thái tại Việt Nam'
              : 'Kiến trúc Nhà sàn Truyền thống Dân tộc Thái'}
          </h1>
          <p className="mt-1 text-xs text-slate-300/90 leading-snug drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]">
            {viewMode === 'map' ? (
              <>
                {NATIONAL_THAI_STATS.sourceLabel}
                <span aria-hidden="true"> · </span>
                <span className="font-mono-tabular text-amber-300 font-medium">
                  {formatPopulationVi(NATIONAL_THAI_STATS.totalPopulation2019)} người
                </span>
              </>
            ) : (
              'Mái 4 dốc · Biểu tượng Khau cút · Cầu thang 9 bậc · Bếp lửa Tạo phày & Cọn nước'
            )}
          </p>
        </div>
      )}

      {/* WebGL Error / Context Loss Fallback */}
      {(webglError || contextLost) && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0B101B]/95 p-6">
          <div className="max-w-md rounded-xl border border-slate-700 bg-[#0F172A] p-6 text-center">
            <h2 className="font-display text-xl font-semibold text-white">
              {contextLost
                ? 'Đang khôi phục kết nối đồ họa 3D'
                : 'Trình duyệt chưa hỗ trợ WebGL2'}
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              {contextLost
                ? 'Vui lòng chờ giây lát hoặc tải lại trang nếu khung cảnh 3D không tự khôi phục.'
                : 'Vui lòng bật tăng tốc phần cứng trong trình duyệt để trải nghiệm không gian 3D.'}
            </p>
          </div>
        </div>
      )}

      {/* Mode-Specific Unified Collapsible Bottom Dock (Hidden in First-Person House mode) */}
      {viewMode === 'map' ? (
        <ControlDock
          activeSubgroup={activeSubgroup}
          onChangeSubgroup={setActiveSubgroup}
          activePreset={activePreset}
          onSelectPreset={handleSelectPreset}
          scaleMode={scaleMode}
          onChangeScaleMode={setScaleMode}
          showMigration={showMigration}
          onToggleMigration={() => setShowMigration((v) => !v)}
          showRegions={showRegions}
          onToggleRegions={() => setShowRegions((v) => !v)}
          showRivers={showRivers}
          onToggleRivers={() => setShowRivers((v) => !v)}
          selectedProvince={selectedProvince}
          hoveredProvince={hoveredProvince}
          onSelectProvince={setSelectedProvince}
          onFlyToProvince={handleFlyToProvince}
          collapsed={dockCollapsed}
          onToggleCollapsed={() => setDockCollapsed((v) => !v)}
        />
      ) : !isFirstPersonHouse ? (
        <HouseDock
          activeZone={activeHouseZone}
          onSelectZone={handleSelectHouseZone}
          navMode={houseNavMode}
          onChangeNavMode={setHouseNavMode}
          cameraView={houseCameraView}
          onToggleCameraView={handleToggleCameraView}
          isViewLocked={houseViewLocked}
          onToggleViewLock={handleToggleViewLock}
          characterOnFloor={characterOnFloor}
          onJumpFloor={handleJumpFloor}
          onVirtualMove={handleVirtualMove}
          roofCutaway={roofCutaway}
          onToggleRoofCutaway={() => setRoofCutaway((v) => !v)}
          autoRotate={autoRotateHouse}
          onToggleAutoRotate={() => setAutoRotateHouse((v) => !v)}
          collapsed={dockCollapsed}
          onToggleCollapsed={() => setDockCollapsed((v) => !v)}
        />
      ) : null}
    </div>
  );
}
