import { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check } from 'lucide-react';

// useLayoutEffect côté client uniquement (évite un warning en SSR éventuel)
const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

// Hook media query (pointeur fin + écran large → desktop)
function useMediaQuery(query) {
  const [matches, setMatches] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mql = window.matchMedia(query);
    const handler = (e) => setMatches(e.matches);
    setMatches(mql.matches);
    if (mql.addEventListener) {
      mql.addEventListener('change', handler);
      return () => mql.removeEventListener('change', handler);
    }
    // Safari < 14
    mql.addListener(handler);
    return () => mql.removeListener(handler);
  }, [query]);

  return matches;
}

const BottomSheetSelect = ({
  value,
  onChange,
  options = [],
  placeholder = 'Sélectionner…',
  icon: Icon = null,
  disabled = false,
}) => {
  const [open, setOpen] = useState(false);
  const [popoverStyle, setPopoverStyle] = useState({});
  const triggerRef = useRef(null);

  // Souris/trackpad + écran large → popover ancré. Sinon (tactile, mobile, fenêtre étroite) → bottom sheet.
  const isDesktop = useMediaQuery('(pointer: fine) and (min-width: 1024px)');
  const selectedOption = options.find((opt) => opt.value === value) || null;

  const handleSelect = (newValue) => {
    onChange(newValue);
    setOpen(false);
  };

  // Positionne le popover sous le trigger, ou au-dessus s'il manque de place
  const updatePopoverPosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const gap = 8;
    const estimatedHeight = Math.min(options.length * 48 + 24, 400);
    const spaceBelow = window.innerHeight - rect.bottom - gap;
    const openAbove = spaceBelow < estimatedHeight && rect.top > spaceBelow;

    setPopoverStyle({
      position: 'fixed',
      left: `${rect.left}px`,
      width: `${rect.width}px`,
      ...(openAbove
        ? { bottom: `${window.innerHeight - rect.top + gap}px` }
        : { top: `${rect.bottom + gap}px` }),
      maxHeight: `${Math.min(400, openAbove ? rect.top - gap : spaceBelow)}px`,
    });
  }, [options.length]);

  // Positionnement synchrone avant paint → pas de "flash" à l'ouverture
  useIsomorphicLayoutEffect(() => {
    if (open && isDesktop) updatePopoverPosition();
  }, [open, isDesktop, updatePopoverPosition]);

  // Écouteurs : clavier + repositionnement desktop / scroll-lock mobile
  useEffect(() => {
    if (!open) return;

    const handleKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', handleKey);

    if (isDesktop) {
      const onScroll = () => updatePopoverPosition();
      const onResize = () => updatePopoverPosition();
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onResize);
      return () => {
        window.removeEventListener('keydown', handleKey);
        window.removeEventListener('scroll', onScroll);
        window.removeEventListener('resize', onResize);
      };
    } else {
      const previousOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        window.removeEventListener('keydown', handleKey);
        document.body.style.overflow = previousOverflow;
      };
    }
  }, [open, isDesktop, updatePopoverPosition]);

  const triggerClassName = `w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-colors active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed ${
    open
      ? 'bg-white/10 border border-violet-500/60 ring-2 ring-violet-500/30 text-white'
      : 'bg-white/5 border border-white/20 text-white hover:bg-white/10'
  }`;

  const optionsList = (
    <div className="space-y-1">
      {options.map((opt) => {
        const isSelected = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="option"
            aria-selected={isSelected}
            onClick={() => handleSelect(opt.value)}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-colors ${
              isSelected
                ? 'bg-violet-600 text-white'
                : 'bg-white/5 text-slate-300 hover:bg-white/10 active:bg-white/15'
            }`}
          >
            <span className="flex-1">{opt.label}</span>
            {isSelected && <Check size={18} className="text-white shrink-0" />}
          </button>
        );
      })}
    </div>
  );

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={triggerClassName}
      >
        {Icon && <Icon size={18} className="text-slate-400 shrink-0" />}
        <span className="flex-1 truncate">
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          size={18}
          className={`text-slate-400 shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {/* ── Desktop : popover ancré sous le trigger ── */}
      {open && isDesktop &&
        createPortal(
          <>
            {/* Backdrop invisible : clic extérieur → fermeture, sans assombrir la page */}
            <div
              className="fixed inset-0 z-40"
              onClick={() => setOpen(false)}
              aria-hidden="true"
            />
            <div
              role="listbox"
              aria-label={placeholder}
              style={{
                ...popoverStyle,
                visibility:
                  popoverStyle.top || popoverStyle.bottom ? 'visible' : 'hidden',
              }}
              className="z-50 bg-slate-900 border border-white/10 rounded-xl p-2 overflow-y-auto overscroll-contain shadow-2xl"
            >
              {optionsList}
            </div>
          </>,
          document.body
        )}

      {/* ── Mobile / tactile : bottom sheet (comportement strictement inchangé) ── */}
      {open && !isDesktop &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm"
              onClick={() => setOpen(false)}
              aria-hidden="true"
            />
            <div
              role="listbox"
              aria-label={placeholder}
              className="fixed bottom-0 left-0 right-0 z-50 bg-slate-900 border-t border-white/10 rounded-t-3xl p-4 max-h-[70vh] overflow-y-auto animate-slide-up"
              style={{ paddingBottom: 'calc(1rem + env(safe-area-inset-bottom))' }}
            >
              <div className="w-12 h-1.5 bg-white/20 rounded-full mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-white mb-4 text-center">
                {placeholder}
              </h3>
              {optionsList}
            </div>
          </>,
          document.body
        )}
    </>
  );
};

export default BottomSheetSelect;