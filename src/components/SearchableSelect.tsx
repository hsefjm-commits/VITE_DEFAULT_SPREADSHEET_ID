import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';

export interface SearchableOption {
  value: string;
  code: string;
  label: string;
  sublabel?: string;
  meta?: string;
  group?: string;
  searchText: string;
}

interface SearchableSelectProps {
  value: string;
  options: SearchableOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  disabled?: boolean;
  ariaLabel?: string;
  showGroupTabs?: boolean;
}

export const SearchableSelect: React.FC<SearchableSelectProps> = ({
  value,
  options,
  onChange,
  placeholder = 'Pilih opsi...',
  searchPlaceholder = 'Ketik kode atau nama...',
  emptyText = 'Tidak ada data yang cocok.',
  disabled = false,
  ariaLabel,
  showGroupTabs = false,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeGroup, setActiveGroup] = useState<string>('ALL');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const selectedOption = useMemo(
    () => options.find((o) => String(o.value) === String(value)) || null,
    [options, value]
  );

  const groups = useMemo(() => {
    if (!showGroupTabs) return [];
    return Array.from(new Set(options.map((o) => o.group).filter(Boolean) as string[]));
  }, [options, showGroupTabs]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return options.filter((o) => {
      if (showGroupTabs && activeGroup !== 'ALL' && o.group !== activeGroup) return false;
      if (!q) return true;
      return o.searchText.toLowerCase().includes(q);
    });
  }, [options, query, activeGroup, showGroupTabs]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 10);
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={() => {
          if (!disabled) {
            setOpen((prev) => !prev);
            setQuery('');
          }
        }}
        className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-left text-xs text-slate-800 transition-colors hover:border-slate-400 focus:border-[#087E8B] focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400"
      >
        <div className="min-w-0 flex-1 truncate">
          {selectedOption ? (
            <span className="inline-flex max-w-full items-baseline gap-1.5 truncate">
              <span className="shrink-0 font-mono font-bold text-[#0B1F30]">
                {selectedOption.code}
              </span>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className="truncate font-medium text-slate-800">{selectedOption.label}</span>
            </span>
          ) : (
            <span className="text-slate-400">{placeholder}</span>
          )}
        </div>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 z-40 mt-1.5 min-w-[280px] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
          {/* Search input */}
          <div className="border-b border-slate-100 p-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-7 text-xs text-slate-900 focus:border-[#087E8B] focus:bg-white focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  aria-label="Hapus pencarian"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {showGroupTabs && groups.length > 1 && (
              <div className="mt-2 flex flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => setActiveGroup('ALL')}
                  className={`rounded px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                    activeGroup === 'ALL'
                      ? 'bg-[#0B1F30] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  Semua ({options.length})
                </button>
                {groups.map((grp) => {
                  const shortCode = grp.split(' - ')[0] || grp;
                  return (
                    <button
                      key={grp}
                      type="button"
                      onClick={() => setActiveGroup(grp)}
                      title={grp}
                      className={`rounded px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                        activeGroup === grp
                          ? 'bg-[#087E8B] text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {shortCode}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Options list */}
          <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <div className="px-3 py-6 text-center text-xs text-slate-400">{emptyText}</div>
            ) : (
              filtered.map((opt) => {
                const isSelected = String(opt.value) === String(value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={`flex w-full items-start justify-between gap-2.5 px-3 py-2 text-left text-xs transition-colors ${
                      isSelected ? 'bg-[#087E8B]/8' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="shrink-0 font-mono font-bold text-[#0B1F30]">
                          {opt.code}
                        </span>
                        <span className="truncate font-medium text-slate-900">{opt.label}</span>
                      </div>
                      {opt.sublabel && (
                        <div className="mt-0.5 truncate text-[11px] text-slate-500">
                          {opt.sublabel}
                        </div>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5 pt-0.5">
                      {opt.meta && (
                        <span className="font-mono text-[10px] font-semibold tabular-nums text-slate-500 whitespace-nowrap">
                          {opt.meta}
                        </span>
                      )}
                      {isSelected && <Check className="h-3.5 w-3.5 text-[#087E8B]" />}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          <div className="border-t border-slate-100 bg-slate-50 px-3 py-1.5 text-[10px] text-slate-500">
            Menampilkan {filtered.length} dari {options.length} referensi
          </div>
        </div>
      )}
    </div>
  );
};
