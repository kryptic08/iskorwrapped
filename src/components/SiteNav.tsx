import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import { BRAND } from '../config';
import { WeighingScaleLogo } from './ThermalVisuals';

export type AppRoute = '/' | '/compare' | '/method' | '/privacy';

interface SiteNavProps {
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
  onOpenNational?: () => void;
}

export const SiteNav: React.FC<SiteNavProps> = ({
  route,
  onNavigate,
  onOpenNational,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [route]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileOpen]);

  const navItems: { path: AppRoute; label: string }[] = [
    { path: '/', label: 'Ledger' },
    { path: '/compare', label: 'Compare places' },
    { path: '/method', label: 'Methodology' },
    { path: '/privacy', label: 'Privacy & transparency' },
  ];

  const handleClick = (e: React.MouseEvent, target: AppRoute) => {
    e.preventDefault();
    setMobileOpen(false);
    onNavigate(target);
  };

  return (
    <header className="sticky top-0 z-30 bg-[#0b0e16]/95 backdrop-blur-md border-b border-[#f2f0ea]/[0.08]">
      {/* Subtle 2px Philippine Flag civic hairline */}
      <div className="h-[2px] w-full flex" aria-hidden="true">
        <div className="flex-1 bg-[#0038a8]" />
        <div className="w-16 bg-[#fcd116]" />
        <div className="flex-1 bg-[#ce1126]" />
      </div>

      <div className="max-w-[1360px] h-14 sm:h-16 mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-4">
        {/* Flat Weighing Scale mark + Syne wordmark */}
        <a
          href="/"
          onClick={(e) => handleClick(e, '/')}
          className="flex items-center gap-2 sm:gap-2.5 text-[#f2f0ea] hover:opacity-90 transition-opacity shrink-0 whitespace-nowrap"
        >
          <WeighingScaleLogo className="w-6 h-6 shrink-0" color="#fcd116" />
          <span className="flex flex-col gap-0.5">
            <span className="font-heading font-semibold text-base tracking-[-0.01em] leading-none">
              {BRAND.name}
            </span>
            <span className="hidden min-[360px]:block text-[11px] font-mono-num text-[#9ea6b8] leading-none">
              {BRAND.tagline}
            </span>
          </span>
        </a>

        {/* Desktop sentence-case navigation */}
        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-1.5"
        >
          {navItems.map((item) => {
            const active = route === item.path;
            return (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => handleClick(e, item.path)}
                className={`h-9 px-3 rounded-lg text-sm flex items-center whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#1a2030] text-[#f2f0ea] font-medium border border-[#f2f0ea]/[0.10]'
                    : 'text-[#9ea6b8] hover:text-[#f2f0ea] hover:bg-[#131824]'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* Right actions: Desktop primary CTA + Mobile compact CTA & drawer toggle */}
        <div className="flex items-center gap-2 shrink-0">
          {onOpenNational ? (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenNational();
              }}
              className="h-8 sm:h-9 px-2.5 sm:px-4 rounded-lg bg-[#fcd116] hover:bg-[#f0c50f] active:scale-[0.98] text-[#080b14] text-xs sm:text-sm font-medium inline-flex items-center gap-1 sm:gap-1.5 whitespace-nowrap transition-[background-color,transform] cursor-pointer"
            >
              <span className="sm:hidden">Receipt</span>
              <span className="hidden sm:inline">National receipt</span>
              <ArrowUpRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" strokeWidth={1.75} />
            </button>
          ) : (
            <a
              href="/"
              onClick={(e) => handleClick(e, '/')}
              className="h-8 sm:h-9 px-2.5 sm:px-4 rounded-lg bg-[#fcd116] hover:bg-[#f0c50f] text-[#080b14] text-xs sm:text-sm font-medium inline-flex items-center gap-1 sm:gap-1.5 whitespace-nowrap transition-colors"
            >
              <span>Open ledger</span>
            </a>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-primary-nav"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden w-9 h-9 rounded-lg border border-[#f2f0ea]/[0.10] bg-[#131824] hover:bg-[#1a2030] text-[#f2f0ea] inline-flex items-center justify-center transition-colors cursor-pointer"
          >
            {mobileOpen ? (
              <X className="w-4 h-4" strokeWidth={1.75} />
            ) : (
              <Menu className="w-4 h-4" strokeWidth={1.75} />
            )}
          </button>
        </div>
      </div>

      {/* Collapsible mobile navigation menu */}
      {mobileOpen && (
        <nav
          id="mobile-primary-nav"
          aria-label="Mobile navigation"
          className="md:hidden border-t border-[#f2f0ea]/[0.08] bg-[#0c1019] px-4 py-3 space-y-1"
        >
          {navItems.map((item) => {
            const active = route === item.path;
            return (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => handleClick(e, item.path)}
                className={`min-h-[44px] px-3.5 rounded-lg text-sm flex items-center justify-between transition-colors ${
                  active
                    ? 'bg-[#1a2030] text-[#f2f0ea] font-medium border border-[#f2f0ea]/[0.10]'
                    : 'text-[#9ea6b8] hover:text-[#f2f0ea] hover:bg-[#131824]'
                }`}
              >
                <span>{item.label}</span>
                {active && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#fcd116]" />
                )}
              </a>
            );
          })}
        </nav>
      )}
    </header>
  );
};

export const CreatorCredit: React.FC<{ className?: string }> = ({
  className = '',
}) => (
  <p className={`text-[11px] text-[#8e97ab]/85 ${className}`}>
    Made by{' '}
    <a
      href={BRAND.creatorUrl}
      target="_blank"
      rel="noreferrer"
      className="text-[#cfd5e2] hover:text-[#fcd116] underline underline-offset-2 transition-colors"
    >
      {BRAND.creatorName}
    </a>{' '}
    — of the people, by the people, for the people.
  </p>
);
