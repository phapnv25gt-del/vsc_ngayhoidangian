import React from 'react';
import { BookOpen, Compass, Hammer, Sparkles, X } from 'lucide-react';
import { HouseTourZone } from '../data/thaiHouseData';

interface CulturalLookupModalProps {
  zone: HouseTourZone;
  onClose: () => void;
}

export const CulturalLookupModal: React.FC<CulturalLookupModalProps> = ({
  zone,
  onClose,
}) => {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lookup-zone-title"
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-slate-950/65"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl bg-[#0F172A] border border-amber-500/45 shadow-2xl overflow-hidden text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-[#131E33] border-b border-slate-800 flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-amber-300 font-medium">
              <BookOpen className="w-3.5 h-3.5" />
              <span>Thông tin tra cứu · {zone.category}</span>
            </div>
            <h2
              id="lookup-zone-title"
              className="mt-1 font-display text-xl font-bold text-white leading-snug"
            >
              {zone.label}
            </h2>
            <p className="text-xs text-amber-200/90 mt-0.5">
              Tên tiếng Thái: <strong>{zone.thaiName}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng thông tin tra cứu"
            className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 hover:text-white hover:border-slate-500 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="px-5 py-4 space-y-3.5 text-sm">
          <p className="text-slate-200 leading-relaxed">{zone.description}</p>

          <div className="grid grid-cols-1 gap-2.5 pt-1">
            <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-300">
                <Compass className="w-3.5 h-3.5" />
                <span>Kiến trúc &amp; Bố trí</span>
              </div>
              <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                {zone.architectureNote}
              </p>
            </div>

            <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                <Hammer className="w-3.5 h-3.5" />
                <span>Chất liệu truyền thống</span>
              </div>
              <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                {zone.materialsUsed}
              </p>
            </div>

            <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Ý nghĩa văn hóa</span>
              </div>
              <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                {zone.culturalMeaning}
              </p>
            </div>
          </div>

          <div className="text-[11px] text-slate-400 pt-0.5">
            Đặc trưng nổi bật: <span className="text-slate-200">{zone.details}</span>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-slate-950/75 border-t border-slate-800 flex items-center justify-between gap-3">
          <span className="text-xs text-slate-400">
            Nhấn <strong className="text-slate-200">F</strong> hoặc{' '}
            <strong className="text-slate-200">ESC</strong> để đóng và tiếp tục tham quan
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg bg-amber-500/20 border border-amber-500/60 text-xs font-semibold text-amber-200 hover:bg-amber-500/30 transition-colors cursor-pointer"
          >
            Đóng (F)
          </button>
        </div>
      </div>
    </div>
  );
};
