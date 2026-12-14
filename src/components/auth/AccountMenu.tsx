import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronRight,
  Globe,
  HelpCircle,
  Keyboard,
  LogIn,
  LogOut,
  Moon,
  PenTool,
  User as UserIcon,
  UserPlus,
} from 'lucide-react';
import { useTerminalStore } from '../../store/useTerminalStore';
import { GebeyaLogo } from '../ui/GebeyaLogo';

interface AccountMenuProps {
  onOpenAuth: (mode: 'signin' | 'signup') => void;
  onOpenProfile: () => void;
  onOpenShortcuts: () => void;
  onOpenSettingsData: () => void;
  onBeforeOpen?: () => void;
}

export const AccountMenu: React.FC<AccountMenuProps> = ({
  onOpenAuth,
  onOpenProfile,
  onOpenShortcuts,
  onOpenSettingsData,
  onBeforeOpen,
}) => {
  const {
    currentUser,
    signOut,
    theme,
    setTheme,
    language,
    setLanguage,
    drawingsPanelVisible,
    setDrawingsPanelVisible,
  } = useTerminalStore();

  const [open, setOpen] = useState(false);
  const [langSubOpen, setLangSubOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
        setLangSubOpen(false);
      }
    };
    document.addEventListener('pointerdown', onDocClick);
    return () => document.removeEventListener('pointerdown', onDocClick);
  }, []);

  const initial = currentUser
    ? (currentUser.displayName || currentUser.username || 'G')[0].toUpperCase()
    : '';

  const handleToggle = () => {
    if (!open) onBeforeOpen?.();
    setOpen((v) => !v);
  };

  return (
    <div className="relative shrink-0" ref={menuRef}>
      {currentUser ? (
        <button
          type="button"
          onClick={handleToggle}
          aria-label="Account menu"
          title={`Signed in as ${currentUser.username}`}
          className="w-7 h-7 rounded-full flex items-center justify-center text-[12px] font-bold text-white cursor-pointer transition-transform hover:scale-105 ring-1 ring-white/20 shrink-0"
          style={{ backgroundColor: currentUser.avatarColor }}
        >
          {initial}
        </button>
      ) : (
        <button
          type="button"
          onClick={handleToggle}
          aria-label="Account menu"
          className="h-7 w-7 md:w-auto md:px-2 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)] backdrop-blur-md hover:bg-[var(--bg-hover)] border border-[var(--border-default)] shadow-[inset_0_1px_0_var(--glass-highlight)] flex items-center justify-center gap-1.5 text-[12.5px] font-semibold text-[var(--text-primary)] cursor-pointer whitespace-nowrap shrink-0"
        >
          <UserIcon className="w-[15px] h-[15px] text-[var(--color-brand-teal)] shrink-0" strokeWidth={1.65} />
          <span className="hidden md:inline">Sign in</span>
        </button>
      )}

      {open && (
        <div className="fixed sm:absolute left-2 sm:left-0 top-12 sm:top-full sm:mt-1.5 w-72 max-w-[calc(100vw-16px)] rounded-[var(--radius-md)] glass-menu py-2 z-[80] select-none max-h-[80vh] overflow-y-auto">
          {/* Header Brand + Plan row matching TradingView */}
          <div className="px-4 py-2.5 flex items-center justify-between border-b border-[var(--border-subtle)]">
            <GebeyaLogo size={20} showWordmark />
            <span className="text-[12px] font-semibold text-[var(--text-secondary)]">
              {currentUser ? currentUser.plan : 'Guest'}
            </span>
          </div>

          {/* User identity or Sign in / Sign up */}
          {currentUser ? (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenProfile();
              }}
              className="w-full px-4 py-3 flex items-center gap-3 hover:bg-[var(--bg-hover)] transition-colors cursor-pointer text-left border-b border-[var(--border-subtle)]"
            >
              <span
                className="w-8 h-8 rounded-full flex items-center justify-center text-[14px] font-bold text-white shrink-0"
                style={{ backgroundColor: currentUser.avatarColor }}
              >
                {initial}
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[14px] font-semibold text-[var(--text-primary)] truncate">
                  {currentUser.displayName}
                </div>
                <div className="text-[12px] text-[var(--text-muted)] truncate">
                  @{currentUser.username} · View profile
                </div>
              </div>
            </button>
          ) : (
            <div className="p-2.5 border-b border-[var(--border-subtle)] grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenAuth('signin');
                }}
                className="h-9 px-3 rounded-[var(--radius-sm)] bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] text-white text-[13px] font-medium flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>Sign in</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenAuth('signup');
                }}
                className="h-9 px-3 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] border border-[var(--border-default)] text-[var(--text-primary)] text-[13px] font-medium flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>Join</span>
              </button>
            </div>
          )}

          {/* Menu Items matching TradingView */}
          <div className="py-1">
            {currentUser && (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenProfile();
                }}
                className="w-full px-4 py-2.5 flex items-center gap-2.5 text-[13.5px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer text-left"
              >
                <UserIcon className="w-4 h-4 text-[var(--text-secondary)]" />
                <span>Your profile</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenSettingsData();
              }}
              className="w-full px-4 py-2.5 flex items-center gap-2.5 text-[13.5px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer text-left"
            >
              <HelpCircle className="w-4 h-4 text-[var(--text-secondary)]" />
              <span>Help & Data source</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenShortcuts();
              }}
              className="w-full px-4 py-2.5 flex items-center gap-2.5 text-[13.5px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer text-left"
            >
              <Keyboard className="w-4 h-4 text-[var(--text-secondary)]" />
              <span>Keyboard shortcuts</span>
            </button>
          </div>

          {/* Toggles: Dark theme, Drawings panel, Language */}
          <div className="py-1 border-t border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="w-full px-4 py-2.5 flex items-center justify-between text-[13.5px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <Moon className="w-4 h-4 text-[var(--text-secondary)]" />
                <span>Dark theme</span>
              </span>
              <span
                className={`w-8 h-[18px] rounded-full p-0.5 transition-colors flex items-center ${
                  theme === 'dark' ? 'bg-[var(--color-accent)] justify-end' : 'bg-[var(--border-strong)] justify-start'
                }`}
              >
                <span className="w-3.5 h-3.5 rounded-full bg-white shadow-sm" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => setDrawingsPanelVisible(!drawingsPanelVisible)}
              className="w-full px-4 py-2.5 flex items-center justify-between text-[13.5px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <PenTool className="w-4 h-4 text-[var(--text-secondary)]" />
                <span>Drawings panel</span>
              </span>
              <span
                className={`w-8 h-[18px] rounded-full p-0.5 transition-colors flex items-center ${
                  drawingsPanelVisible ? 'bg-[var(--color-accent)] justify-end' : 'bg-[var(--border-strong)] justify-start'
                }`}
              >
                <span className="w-3.5 h-3.5 rounded-full bg-white shadow-sm" />
              </span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setLangSubOpen((v) => !v)}
                className="w-full px-4 py-2.5 flex items-center justify-between text-[13.5px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <Globe className="w-4 h-4 text-[var(--text-secondary)]" />
                  <span>Language</span>
                </span>
                <span className="flex items-center gap-1 text-[12px] text-[var(--text-muted)]">
                  <span>{language === 'am' ? 'አማርኛ' : 'English'}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </span>
              </button>

              {langSubOpen && (
                <div className="mx-2.5 mb-1.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-subtle)] py-1">
                  <button
                    type="button"
                    onClick={() => {
                      setLanguage('en');
                      setLangSubOpen(false);
                    }}
                    className={`w-full px-3 py-2 text-left text-[13px] cursor-pointer hover:bg-[var(--bg-hover)] ${
                      language === 'en' ? 'text-[var(--color-accent)] font-semibold' : 'text-[var(--text-primary)]'
                    }`}
                  >
                    English
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLanguage('am');
                      setLangSubOpen(false);
                    }}
                    className={`w-full px-3 py-2 text-left text-[13px] cursor-pointer hover:bg-[var(--bg-hover)] ${
                      language === 'am' ? 'text-[var(--color-accent)] font-semibold' : 'text-[var(--text-primary)]'
                    }`}
                  >
                    አማርኛ (Amharic)
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Explicit Log Out — ONLY clears session when user clicks Log out */}
          {currentUser && (
            <div className="pt-1 border-t border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => {
                  signOut();
                  setOpen(false);
                }}
                className="w-full px-4 py-2.5 flex items-center gap-2.5 text-[13.5px] text-[var(--color-bear)] hover:bg-[var(--color-bear-soft)] cursor-pointer text-left"
              >
                <LogOut className="w-4 h-4" />
                <span>Log out</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
