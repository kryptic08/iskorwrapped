import React from 'react';
import type { HeatwavePalette, PlaceRecord } from '../types';
import { PLACE_LEVEL_LABELS, formatNumberCompact } from '../config';
import Heatwave, { type HeatwaveShape } from './Heatwave';

/**
 * Classic Old Weighing Scale ("Timbangan") Logo for IskorWrapped?.
 */
export const WeighingScaleLogo: React.FC<{
  className?: string;
  color?: string;
}> = ({ className = 'w-6 h-6', color = 'currentColor' }) => (
  <svg
    viewBox="0 0 40 40"
    fill="none"
    className={className}
      aria-label="IskorWrapped? Weighing Scale Logo"
  >
    <circle cx="20" cy="6.2" r="2.2" stroke={color} strokeWidth="2.1" />
    <path
      d="M20 8.5V32.5"
      stroke={color}
      strokeWidth="2.4"
      strokeLinecap="round"
    />
    <path
      d="M7.5 13.5C11.5 11 16 10.6 20 12.2C24 10.6 28.5 11 32.5 13.5"
      stroke={color}
      strokeWidth="2.3"
      strokeLinecap="round"
    />
    <path
      d="M8.5 13.5L4.8 23.2M8.5 13.5L12.2 23.2"
      stroke={color}
      strokeWidth="1.5"
      strokeLinecap="round"
    />
    <path
      d="M3.8 23.2H13.2C12.7 26.2 10.9 27.6 8.5 27.6C6.1 27.6 4.3 26.2 3.8 23.2Z"
      fill={color}
    />
    <path
      d="M31.5 13.5L27.8 23.2M31.5 13.5L35.2 23.2"
      stroke={color}
      strokeWidth="1.5"
      strokeLinecap="round"
    />
    <path
      d="M26.8 23.2H36.2C35.7 26.2 33.9 27.6 31.5 27.6C29.1 27.6 27.3 26.2 26.8 23.2Z"
      fill={color}
    />
    <path
      d="M14.2 32.5H25.8M11.5 35.5H28.5"
      stroke={color}
      strokeWidth="2.4"
      strokeLinecap="round"
    />
  </svg>
);

/**
 * Live WebGL2 Heatwave Organic Thermal Shader Backdrop.
 */
export const HeatwaveStage: React.FC<{
  palette: HeatwavePalette;
  variant?: 'landing' | 'story' | 'preview';
  shape?: HeatwaveShape;
  source?: 'bottom' | 'top' | 'left' | 'right' | 'center';
  opacity?: number;
}> = ({
  palette,
  variant = 'story',
  shape = 'question',
  source = 'center',
  opacity,
}) => {
  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{ backgroundColor: palette.bg }}
    >
      <Heatwave
        colors={palette.colors}
        backgroundColor={palette.bg}
        shape={shape}
        source={source}
        tilt={variant === 'story' ? -5 : 0}
        spacing={variant === 'preview' ? 0.94 : 1.02}
        spread={variant === 'landing' ? 1.52 : 1.44}
        stretch={1}
        sharpness={0.96}
        heat={variant === 'preview' ? 0.98 : 0.94}
        fill={0.22}
        haze={0.34}
        shimmer={0.36}
        speed={0.62}
        grain={0.14}
        fade={0.07}
        opacity={opacity ?? (variant === 'preview' ? 0.95 : 0.88)}
        mouseInteraction={variant === 'landing' || variant === 'preview'}
        clickWave={variant === 'landing' || variant === 'preview'}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            variant === 'preview'
              ? 'linear-gradient(180deg, rgba(8,10,18,0.45) 0%, rgba(8,10,18,0.22) 45%, rgba(8,10,18,0.82) 100%)'
              : variant === 'landing'
              ? 'radial-gradient(circle at 50% 48%, rgba(8,10,18,0.34) 0%, rgba(8,10,18,0.82) 100%)'
              : 'radial-gradient(ellipse at 50% 52%, rgba(7,9,16,0.76) 28%, rgba(7,9,16,0.52) 72%, rgba(7,9,16,0.86) 100%)',
        }}
      />
    </div>
  );
};

/**
 * Wrapped-Style Stepped Geometric Opening Stage!
 * Each slide (0..5) gets its own Spotify-Wrapped-inspired architectural motif
 * whose layered shapes physically PART OPEN on slide entry to reveal the story.
 */
export const SlideOpeningStage: React.FC<{
  slide: number;
  palette: HeatwavePalette;
  triggerKey: string;
}> = ({ slide, palette, triggerKey }) => {
  const c0 = palette.colors[0] || '#0b2154';
  const c1 = palette.colors[1] || '#0038a8';
  const c2 = palette.colors[2] || '#ce1126';
  const c3 = palette.colors[3] || '#fcd116';
  const c4 = palette.colors[4] || '#f7f4ea';

  const steps = [0, 1, 2, 3, 4];

  return (
    <div
      key={triggerKey}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none z-10"
    >
      {/* Subtle center seam light flash right as the shapes part open */}
      <div
        className="seam-flash absolute left-8 right-8 top-1/2 -translate-y-1/2 h-[2px] rounded-full"
        style={{
          background: `linear-gradient(90deg, transparent, ${c3}, ${c4}, ${c2}, transparent)`,
        }}
      />

      {/* SLIDE 0: Top Rippled Waves + Corner Stepped Prisms (Cover Stage) */}
      {slide === 0 && (
        <>
          <div
            className="horizon-orb-open absolute -top-28 -left-16 w-[135%] h-[300px] rounded-b-[55%] opacity-75 blur-[1px]"
            style={{
              background: `radial-gradient(ellipse at 38% 18%, ${c3}66 0%, ${c2}55 34%, ${c1}55 62%, transparent 78%)`,
            }}
          />
          {steps.slice(0, 4).map((i) => (
            <div
              key={`s0-tl-${i}`}
              className="prism-gate-top absolute rounded-xl shadow-[0_14px_30px_rgba(0,0,0,0.6)]"
              style={{
                width: `${210 - i * 32}px`,
                height: `${120 - i * 18}px`,
                top: `${-46 + i * 11}px`,
                left: `${-48 + i * 14}px`,
                animationDelay: `${i * 45}ms`,
                background: `linear-gradient(145deg, ${i % 2 === 0 ? c1 : c2}, ${
                  i === 3 ? c3 : c0
                } 88%)`,
                border: '1px solid rgba(255,255,255,0.12)',
              }}
            />
          ))}
        </>
      )}

      {/* SLIDE 1: Classic Stepped Geometric Diamonds Parting Top & Bottom (Image 3 DNA!) */}
      {slide === 1 && (
        <>
          {/* Top 5-Layer Stepped Cascade */}
          <div className="absolute inset-x-0 top-0 h-[220px] flex justify-center">
            {steps.map((i) => {
              const size = 270 - i * 38;
              return (
                <div
                  key={`s1-t-${i}`}
                  className="prism-gate-top absolute shadow-[0_18px_36px_rgba(0,0,0,0.72)]"
                  style={{
                    width: `${size}px`,
                    height: `${size * 0.72}px`,
                    top: `${-96 + i * 15}px`,
                    marginLeft: `${(i - 2) * 18}px`,
                    animationDelay: `${i * 48}ms`,
                    background: `linear-gradient(165deg, ${c3} 0%, ${c2} 46%, #14050b 96%)`,
                    border: '1px solid rgba(255,255,255,0.14)',
                  }}
                />
              );
            })}
          </div>

          {/* Bottom 5-Layer Stepped Cascade */}
          <div className="absolute inset-x-0 bottom-0 h-[220px] flex justify-center">
            {steps.map((i) => {
              const size = 270 - i * 38;
              return (
                <div
                  key={`s1-b-${i}`}
                  className="prism-gate-bottom absolute shadow-[0_-18px_36px_rgba(0,0,0,0.72)]"
                  style={{
                    width: `${size}px`,
                    height: `${size * 0.72}px`,
                    bottom: `${-98 + i * 15}px`,
                    marginLeft: `${(2 - i) * 18}px`,
                    animationDelay: `${i * 48}ms`,
                    background: `linear-gradient(345deg, ${c3} 0%, ${c2} 46%, #14050b 96%)`,
                    border: '1px solid rgba(255,255,255,0.14)',
                  }}
                />
              );
            })}
          </div>
        </>
      )}

      {/* SLIDE 2: Radial Side-Wings Parting Left & Right (Image 1 Card 3 DNA!) */}
      {slide === 2 && (
        <>
          {steps.slice(0, 4).map((i) => (
            <div
              key={`s2-l-${i}`}
              className="wing-part-left absolute rounded-2xl shadow-[12px_0_32px_rgba(0,0,0,0.65)]"
              style={{
                width: `${150 - i * 22}px`,
                height: `${320 - i * 48}px`,
                left: `${-98 + i * 11}px`,
                top: `${90 + i * 28}px`,
                animationDelay: `${i * 45}ms`,
                background: `linear-gradient(125deg, ${c1}, ${c2} 62%, #0a0c16 98%)`,
                border: '1px solid rgba(255,255,255,0.12)',
              }}
            />
          ))}
          {steps.slice(0, 4).map((i) => (
            <div
              key={`s2-r-${i}`}
              className="wing-part-right absolute rounded-2xl shadow-[-12px_0_32px_rgba(0,0,0,0.65)]"
              style={{
                width: `${150 - i * 22}px`,
                height: `${320 - i * 48}px`,
                right: `${-98 + i * 11}px`,
                bottom: `${84 + i * 28}px`,
                animationDelay: `${i * 45}ms`,
                background: `linear-gradient(305deg, ${c3}, ${c1} 62%, #0a0c16 98%)`,
                border: '1px solid rgba(255,255,255,0.12)',
              }}
            />
          ))}
        </>
      )}

      {/* SLIDE 3: Thermal Border Frame Unveil */}
      {slide === 3 && (
        <div
          className="frame-unveil absolute inset-x-2.5 sm:inset-x-3 top-[64px] sm:top-[76px] bottom-[34px] sm:bottom-[36px] rounded-[20px] p-[2px]"
          style={{
            background: `linear-gradient(155deg, ${c3} 0%, ${c2} 35%, ${c1} 72%, ${c3} 100%)`,
          }}
        >
          <div className="w-full h-full rounded-[18px] bg-[#080a12]/94" />
        </div>
      )}

      {/* SLIDE 4: Glowing Top Horizon Globe Arc (Image 1 Card 1 & Image 2 Card 4 Twin DNA!) */}
      {slide === 4 && (
        <div className="horizon-orb-open absolute -top-[155px] sm:-top-[130px] left-1/2 -translate-x-1/2 w-[132%] h-[270px] sm:h-[330px] rounded-b-full overflow-hidden shadow-[0_24px_70px_rgba(0,56,168,0.45)] border-b border-white/20">
          <div
            className="w-full h-full"
            style={{
              background: `radial-gradient(circle at 52% 68%, ${c3}e6 0%, ${c2}cc 28%, ${c1}dd 58%, ${c0} 88%)`,
            }}
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 30% 45%, rgba(255,255,255,0.28) 0%, transparent 45%)',
            }}
          />
        </div>
      )}

      {/* SLIDE 5: Top Stepped Ribbon Blade Burst + Solid Velvet Lower Stage */}
      {slide === 5 && (
        <>
          <div className="burst-fan-open absolute inset-x-0 top-0 h-[30%] overflow-hidden opacity-85">
            {steps.map((i) => (
              <div
                key={`s5-fan-${i}`}
                className="prism-gate-top absolute shadow-[0_14px_30px_rgba(0,0,0,0.65)]"
                style={{
                  width: '130%',
                  height: `${155 - i * 22}px`,
                  left: '-15%',
                  top: `${-8 + i * 16}px`,
                  transform: `rotate(${(i - 2) * 6}deg)`,
                  animationDelay: `${i * 42}ms`,
                  background: `linear-gradient(95deg, ${c0} 0%, ${
                    i % 2 === 0 ? c1 : c2
                  } 48%, ${c3} 96%)`,
                  borderBottom: '1px solid rgba(255,255,255,0.16)',
                }}
              />
            ))}
          </div>
          {/* Clean dark lower stage so the poster KPIs and ledger table stay crisp */}
          <div
            className="absolute inset-x-0 bottom-0 h-[78%]"
            style={{
              background:
                'linear-gradient(180deg, rgba(7,9,15,0) 0%, rgba(7,9,15,0.92) 14%, #07090f 24%)',
            }}
          />
        </>
      )}
    </div>
  );
};

/**
 * Circular Wrapped Centerpiece Emblem (Inspired by Image 1 Card 2 — Zero politicians named!).
 */
export const PlaceCircleEmblem: React.FC<{
  place: PlaceRecord;
  palette: HeatwavePalette;
  sizeClass?: string;
}> = ({ place, palette, sizeClass = 'w-28 h-28' }) => {
  const code =
    place.level === 'national'
      ? 'PH'
      : place.level === 'island'
      ? place.name.slice(0, 3).toUpperCase()
      : place.psgcCode
      ? place.psgcCode.slice(0, 4)
      : place.name.slice(0, 3).toUpperCase();

  return (
    <div
      className={`emblem-pop relative rounded-full border-2 border-white/30 shadow-[0_18px_45px_rgba(0,0,0,0.75)] flex flex-col items-center justify-center text-center select-none overflow-hidden shrink-0 ${sizeClass}`}
      style={{
        background: `radial-gradient(circle at 35% 28%, ${palette.colors[1]}dd 0%, ${palette.colors[0]}f2 58%, #070910 100%)`,
      }}
    >
      <svg
        viewBox="0 0 120 120"
        className="absolute inset-0 w-full h-full opacity-25"
        aria-hidden="true"
      >
        <circle
          cx="60"
          cy="60"
          r="48"
          fill="none"
          stroke={palette.accent}
          strokeWidth="1"
          strokeDasharray="4 4"
        />
        <circle cx="60" cy="60" r="34" fill="none" stroke="#ffffff" strokeWidth="0.8" />
      </svg>
      <WeighingScaleLogo className="relative z-10 w-7 h-7 mb-0.5" color={palette.accent} />
      <span className="relative z-10 font-display text-2xl leading-none text-white tracking-wider">
        {code}
      </span>
      <span className="relative z-10 text-[10px] font-mono-num text-white/80 mt-1">
        {PLACE_LEVEL_LABELS[place.level]}
      </span>
    </div>
  );
};

/**
 * Square Wrapped Poster Emblem (Inspired by Image 4 Summary Centerpiece).
 */
export const PlaceSealTile: React.FC<{
  place: PlaceRecord;
  palette: HeatwavePalette;
  className?: string;
}> = ({ place, palette, className = 'w-24 h-24' }) => {
  const code =
    place.level === 'national'
      ? 'PH'
      : place.level === 'island'
      ? place.name.slice(0, 3).toUpperCase()
      : place.psgcCode
      ? place.psgcCode.slice(0, 4)
      : place.name.slice(0, 3).toUpperCase();

  return (
    <div
      className={`emblem-pop relative overflow-hidden shrink-0 rounded-xl border border-white/28 shadow-[0_18px_44px_rgba(0,0,0,0.8)] flex flex-col items-center justify-between p-2.5 text-center select-none ${className}`}
      style={{
        background: `linear-gradient(150deg, ${palette.colors[1]}e6 0%, ${palette.colors[0]}f5 55%, #080a12 100%)`,
      }}
    >
      <span className="relative z-10 text-[9.5px] font-mono-num text-white/80">
        {PLACE_LEVEL_LABELS[place.level]}
      </span>

      <div className="relative z-10 my-auto flex flex-col items-center">
        <WeighingScaleLogo className="w-6 h-6 mb-0.5" color={palette.accent} />
        <span className="font-display text-2xl leading-none text-white tracking-wider">
          {code}
        </span>
      </div>

      <span className="relative z-10 text-[9px] font-mono-num text-white/80">
        {place.pop2024 > 0 ? `Pop ${formatNumberCompact(place.pop2024)}` : 'PH recap'}
      </span>
    </div>
  );
};
