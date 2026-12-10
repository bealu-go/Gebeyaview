import React, { useEffect, useState } from 'react';
import { Calendar, Code2, Edit3, LayoutGrid, LogOut, Save, ShieldCheck, X } from 'lucide-react';
import { useTerminalStore } from '../../store/useTerminalStore';
import { Button } from '../ui/Button';

interface ProfileModalProps {
  open: boolean;
  onClose: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({ open, onClose }) => {
  const {
    currentUser,
    updateProfile,
    signOut,
    savedLayouts,
    scripts,
    alerts,
    watchlist,
    loadLayout,
  } = useTerminalStore();

  const [tab, setTab] = useState<'ideas' | 'scripts' | 'layouts'>('ideas');
  const [editing, setEditing] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');

  useEffect(() => {
    if (open && currentUser) {
      setDisplayName(currentUser.displayName);
      setBio(currentUser.bio);
      setEditing(false);
    }
  }, [open, currentUser]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !currentUser) return null;

  const joinedDate = new Date(currentUser.joinedAt).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const initial = (currentUser.displayName || currentUser.username || 'G')[0].toUpperCase();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Trader profile"
      className="fixed inset-0 z-[90] glass-backdrop flex items-center justify-center p-3 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-[680px] max-h-[86vh] rounded-[var(--radius-lg)] glass-modal flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="px-5 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 text-[14px] font-semibold text-[var(--text-primary)]">
            <span>Profile</span>
            <span className="text-[var(--text-muted)]">·</span>
            <span className="text-[var(--color-brand-teal)] text-[13px] inline-flex items-center gap-1">
              <ShieldCheck className="w-4 h-4" />
              Session active
            </span>
          </div>
          <Button size="xs" onClick={onClose} aria-label="Close profile">
            <X className="w-4 h-4" />
          </Button>
        </div>

        {/* Hero Profile Header */}
        <div className="p-5 border-b border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-4 min-w-0">
            <div
              className="w-16 h-16 rounded-full flex items-center justify-center text-[26px] font-bold text-white shrink-0 shadow-md"
              style={{ backgroundColor: currentUser.avatarColor }}
            >
              {initial}
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-[20px] font-bold tracking-tight text-[var(--text-primary)] m-0 truncate">
                  {currentUser.displayName}
                </h2>
                <span className="text-[13px] text-[var(--color-bull)] font-medium">
                  Online
                </span>
              </div>
              <div className="text-[13px] text-[var(--text-secondary)] flex items-center gap-2 flex-wrap">
                <span>@{currentUser.username}</span>
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" />
                  Joined {joinedDate}
                </span>
              </div>
              <p className="text-[13px] text-[var(--text-secondary)] m-0 pt-0.5">
                {currentUser.bio}
              </p>

              {/* Stats row — clean tabular numbers, wraps on phone */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pt-2 text-[13px] tabular-nums">
                <div>
                  <span className="text-[var(--text-muted)]">Watchlist </span>
                  <span className="font-semibold text-[var(--text-primary)]">{watchlist.length}</span>
                </div>
                <div>
                  <span className="text-[var(--text-muted)]">Layouts </span>
                  <span className="font-semibold text-[var(--text-primary)]">{savedLayouts.length}</span>
                </div>
                <div>
                  <span className="text-[var(--text-muted)]">Alerts </span>
                  <span className="font-semibold text-[var(--text-primary)]">{alerts.length}</span>
                </div>
                <div>
                  <span className="text-[var(--text-muted)]">Scripts </span>
                  <span className="font-semibold text-[var(--text-primary)]">{scripts.length}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex sm:flex-col gap-2 shrink-0">
            <Button size="sm" variant="secondary" onClick={() => setEditing((v) => !v)}>
              <Edit3 className="w-3.5 h-3.5" />
              <span>{editing ? 'Cancel Edit' : 'Edit Profile'}</span>
            </Button>
            <Button
              size="sm"
              variant="danger"
              onClick={() => {
                signOut();
                onClose();
              }}
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Log out</span>
            </Button>
          </div>
        </div>

        {/* Inline Edit Drawer */}
        {editing && (
          <div className="px-5 py-3 bg-[var(--bg-elevated)]/60 border-b border-[var(--border-subtle)] flex flex-col sm:flex-row items-stretch sm:items-end gap-2">
            <div className="flex-1 space-y-1">
              <label className="text-[12px] text-[var(--text-muted)]">Display Name</label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full h-9 sm:h-8 px-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] text-[13px]"
              />
            </div>
            <div className="flex-[2] space-y-1">
              <label className="text-[12px] text-[var(--text-muted)]">Bio</label>
              <input
                type="text"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full h-9 sm:h-8 px-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] text-[13px]"
              />
            </div>
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                updateProfile({
                  displayName: displayName.trim() || currentUser.username,
                  bio: bio.trim(),
                });
                setEditing(false);
              }}
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save</span>
            </Button>
          </div>
        )}

        {/* Profile Tabs */}
        <div className="px-5 border-b border-[var(--border-subtle)] flex items-center gap-4 overflow-x-auto no-scrollbar shrink-0">
          {(
            [
              { id: 'ideas', label: 'Overview' },
              { id: 'layouts', label: `Saved Layouts (${savedLayouts.length})` },
              { id: 'scripts', label: `Scripts (${scripts.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`py-2.5 text-[13px] font-medium border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
                tab === t.id
                  ? 'border-[var(--color-accent)] text-[var(--text-primary)]'
                  : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {tab === 'ideas' && (
            <div className="py-6 text-center space-y-2">
              <div className="text-[15px] font-semibold text-[var(--text-primary)]">
                Workspace synced to @{currentUser.username}
              </div>
              <p className="text-[13px] text-[var(--text-secondary)] max-w-md mx-auto m-0">
                Your chart layouts, technical indicator presets, symbol watchlists, drawings, and alert rules remain persisted across reloads until you click Log out.
              </p>
            </div>
          )}

          {tab === 'layouts' && (
            <div className="space-y-2">
              {savedLayouts.length === 0 ? (
                <div className="py-6 text-center text-[13px] text-[var(--text-muted)]">
                  No saved layouts yet. Use the layout menu in the top bar to save your current workspace.
                </div>
              ) : (
                savedLayouts.map((l) => (
                  <div
                    key={l.id}
                    className="flex items-center justify-between px-3 py-2.5 rounded-[var(--radius-md)] bg-[var(--bg-elevated)]/60 border border-[var(--border-subtle)]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <LayoutGrid className="w-4 h-4 text-[var(--color-accent)] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-[13.5px] font-medium text-[var(--text-primary)] truncate">
                          {l.name}
                        </div>
                        <div className="text-[12px] text-[var(--text-muted)] font-mono-num">
                          {l.activeSymbol} · {l.timeframe} · {l.splitMode}
                        </div>
                      </div>
                    </div>
                    <Button
                      size="xs"
                      variant="secondary"
                      onClick={() => {
                        loadLayout(l.id);
                        onClose();
                      }}
                    >
                      Open
                    </Button>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'scripts' && (
            <div className="space-y-2">
              {scripts.map((sc) => (
                <div
                  key={sc.id}
                  className="flex items-center justify-between px-3 py-2.5 rounded-[var(--radius-md)] bg-[var(--bg-elevated)]/60 border border-[var(--border-subtle)]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Code2 className="w-4 h-4 text-[var(--color-brand-teal)] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-medium text-[var(--text-primary)] truncate">
                        {sc.name}
                      </div>
                      <div className="text-[12px] text-[var(--text-muted)]">
                        {sc.kind} · {sc.enabled ? 'Active on chart' : 'Disabled'}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
