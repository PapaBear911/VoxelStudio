import React from 'react';
import type { AspectRatio, CaptionStyle, WordTiming } from '../../types/studio';
import { getActiveCaptionWindow } from '../../engine/ttsAndWhisper';

interface KineticCaptionsOverlayProps {
  frame: number;
  fps: number;
  wordTimings: WordTiming[];
  style: CaptionStyle;
  enabled: boolean;
  aspectRatio: AspectRatio;
  showSafeZones: boolean;
}

/**
 * Live synchronized Kinetic Captions overlay + TikTok / YouTube Shorts 9:16 Safe Zone guides.
 * Uses CSS container-query sizing (cqw) so typography scales proportionally from mobile to 4K,
 * and respects the right social rail when Safe Zones are active.
 */
export const KineticCaptionsOverlay: React.FC<KineticCaptionsOverlayProps> = ({
  frame,
  fps,
  wordTimings,
  style,
  enabled,
  aspectRatio,
  showSafeZones,
}) => {
  const activeWindow = enabled
    ? getActiveCaptionWindow(wordTimings, frame, fps, aspectRatio === '9:16' ? 3 : 4)
    : null;

  const isVertical = aspectRatio === '9:16';

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden select-none">
      {/* 9:16 TikTok & YouTube Shorts Safe-Zone Framing Guides */}
      {showSafeZones && isVertical && (
        <div className="absolute inset-0" aria-hidden="true">
          {/* Top header safe margin */}
          <div className="absolute inset-x-0 top-0 h-[11%] border-b border-dashed border-white/20 bg-black/15" />
          {/* Right social action rail zone */}
          <div className="absolute right-0 top-[46%] bottom-[18%] w-[16%] border-l border-dashed border-white/20 bg-black/15 flex flex-col items-center justify-center gap-2 text-[9px] sm:text-[10px] font-mono text-white/50">
            <span>LIKE</span>
            <span>CMT</span>
            <span>SHR</span>
          </div>
          {/* Bottom platform caption/title zone */}
          <div className="absolute inset-x-0 bottom-0 h-[18%] border-t border-dashed border-white/20 bg-black/20 flex items-end justify-between px-2.5 pb-1.5 text-[9px] sm:text-[10px] font-mono text-white/50">
            <span className="truncate">Safe Zone</span>
            <span>9:16</span>
          </div>
        </div>
      )}

      {/* Synchronized Kinetic Captions */}
      {activeWindow && (
        <div
          data-testid="kinetic-caption-active"
          className={`absolute flex justify-center ${
            isVertical
              ? showSafeZones
                ? 'left-2 right-[17%] bottom-[22%]'
                : 'inset-x-3 bottom-[22%]'
              : 'inset-x-4 bottom-[10%]'
          }`}
        >
          {style === 'clean_minimal' ? (
            <div className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 rounded-lg border border-white/15 bg-[#0B0D12]/85 px-3 py-1.5 text-center shadow-lg">
              {activeWindow.chunk.map((item, idx) => {
                const isActive = idx === activeWindow.activeIndex;
                return (
                  <span
                    key={item.id}
                    className={`font-sans font-bold tracking-tight transition-transform duration-100 ${
                      isVertical
                        ? 'text-[clamp(11px,5.5cqw,18px)]'
                        : 'text-[clamp(13px,2.4cqw,20px)]'
                    } ${
                      isActive
                        ? 'text-amber-400 scale-105'
                        : idx < activeWindow.activeIndex
                          ? 'text-slate-100'
                          : 'text-slate-400'
                    }`}
                  >
                    {item.word}
                  </span>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-center gap-x-[0.3em] gap-y-0.5 text-center">
              {activeWindow.chunk.map((item, idx) => {
                const isActive = idx === activeWindow.activeIndex;
                const scale = isActive ? 0.96 + activeWindow.wordSpring * 0.14 : 1;
                const bounceY =
                  isActive && style === 'beast_bounce'
                    ? Math.round((1 - activeWindow.wordSpring) * -6)
                    : 0;
                const displayWord =
                  style === 'hormozi_pop' || style === 'arcade_block'
                    ? item.word.toUpperCase()
                    : item.word;

                if (style === 'arcade_block') {
                  return (
                    <span
                      key={item.id}
                      style={{
                        transform: `translateY(${bounceY}px) scale(${scale})`,
                      }}
                      className={`inline-block font-mono font-bold px-1.5 py-0.5 leading-tight ${
                        isVertical
                          ? 'text-[clamp(11px,5.8cqw,20px)]'
                          : 'text-[clamp(14px,2.8cqw,22px)]'
                      } ${
                        isActive
                          ? 'bg-amber-400 text-[#0B0D12] border-2 border-[#0B0D12]'
                          : item.emphasis
                            ? 'bg-[#0B0D12]/85 text-amber-300 border border-amber-400/50'
                            : 'bg-[#0B0D12]/80 text-white border border-white/20'
                      }`}
                    >
                      {displayWord}
                    </span>
                  );
                }

                return (
                  <span
                    key={item.id}
                    style={{
                      transform: `translateY(${bounceY}px) scale(${scale})`,
                      textShadow:
                        '-2px -2px 0 #090B10, 2px -2px 0 #090B10, -2px 2px 0 #090B10, 2px 2px 0 #090B10, 0 3px 8px rgba(0,0,0,0.75)',
                    }}
                    className={`inline-block font-display font-extrabold tracking-wide leading-none ${
                      isVertical
                        ? 'text-[clamp(15px,8.6cqw,30px)]'
                        : 'text-[clamp(18px,4.8cqw,38px)]'
                    } ${
                      isActive
                        ? item.emphasis
                          ? 'text-amber-400'
                          : 'text-sky-400'
                        : item.emphasis
                          ? 'text-amber-200'
                          : 'text-white'
                    }`}
                  >
                    {displayWord}
                  </span>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
