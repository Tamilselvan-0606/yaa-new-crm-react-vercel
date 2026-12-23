import React, { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Info } from 'lucide-react';

export interface SettingInfoContent {
  title: string;
  whatIsThis: string;
  howItIsUsed: string;
  whyToUse: string;
}

interface SettingsInfoPopoverProps {
  info: SettingInfoContent;
  iconClassName?: string;
}

/**
 * Rich dark popover info card ("What is this?", "How it is used?", "Why to use?")
 * rendered via portal so it never clips inside overflow containers.
 */
export const SettingsInfoPopover: React.FC<SettingsInfoPopoverProps> = ({
  info,
  iconClassName = 'w-3.5 h-3.5 text-slate-400',
}) => {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    arrowLeft: number;
    placeBelow: boolean;
  }>({ top: 0, left: 0, arrowLeft: 150, placeBelow: false });
  const triggerRef = useRef<HTMLSpanElement>(null);

  const updatePosition = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cardWidth = 310;
    const padding = 12;

    const triggerCenterX = rect.left + rect.width / 2;
    let left = triggerCenterX - cardWidth / 2;
    if (left < padding) left = padding;
    if (left + cardWidth > window.innerWidth - padding) {
      left = window.innerWidth - padding - cardWidth;
    }

    const arrowLeft = Math.max(16, Math.min(cardWidth - 16, triggerCenterX - left));
    const placeBelow = rect.top < 250;
    const top = placeBelow ? rect.bottom + 10 : rect.top - 10;

    setCoords({ top, left, arrowLeft, placeBelow });
  };

  const handleOpen = () => {
    updatePosition();
    setOpen(true);
  };

  return (
    <>
      <span
        ref={triggerRef}
        role="button"
        tabIndex={0}
        aria-label={`Info about ${info.title}`}
        onMouseEnter={handleOpen}
        onMouseLeave={() => setOpen(false)}
        onFocus={handleOpen}
        onBlur={() => setOpen(false)}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (open) {
            setOpen(false);
          } else {
            handleOpen();
          }
        }}
        className="inline-flex items-center text-slate-400 hover:text-primary-text transition-colors cursor-help shrink-0"
      >
        <Info className={iconClassName} />
      </span>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              width: 310,
              transform: coords.placeBelow ? 'translateY(0)' : 'translateY(-100%)',
            }}
            className="z-[9999] pointer-events-none animate-in fade-in duration-150"
          >
            <div className="relative bg-ink-raised text-white rounded-md shadow-2xl p-4 text-left border border-white/10">
              {/* Caret Arrow */}
              <div
                style={{ left: coords.arrowLeft, transform: 'translateX(-50%)' }}
                className={
                  coords.placeBelow
                    ? 'absolute -top-2 w-0 h-0 border-l-[7px] border-l-transparent border-r-[7px] border-r-transparent border-b-[8px] border-b-fg-secondary'
                    : 'absolute -bottom-2 w-0 h-0 border-l-[7px] border-l-transparent border-r-[7px] border-r-transparent border-t-[8px] border-t-fg-secondary'
                }
              />

              <div className="text-[13px] font-bold text-white mb-2.5 leading-snug">
                {info.title}
              </div>

              <div className="space-y-2.5 text-xs">
                <div>
                  <div className="font-bold text-white mb-0.5">What is this?</div>
                  <p className="text-slate-100/95 leading-relaxed">{info.whatIsThis}</p>
                </div>

                <div>
                  <div className="font-bold text-white mb-0.5">How it is used?</div>
                  <p className="text-slate-100/95 leading-relaxed">{info.howItIsUsed}</p>
                </div>

                <div>
                  <div className="font-bold text-white mb-0.5">Why to use?</div>
                  <p className="text-slate-100/95 leading-relaxed">{info.whyToUse}</p>
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
};
