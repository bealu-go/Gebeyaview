import React, { useEffect, useState } from 'react';
import { Check, Lock, Mail, User, X } from 'lucide-react';
import { useTerminalStore } from '../../store/useTerminalStore';
import { Button } from '../ui/Button';
import { Checkbox } from '../ui/Checkbox';
import { GebeyaLogo } from '../ui/GebeyaLogo';

interface AuthModalProps {
  open: boolean;
  initialMode?: 'signin' | 'signup';
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  initialMode = 'signin',
  onClose,
}) => {
  const { signIn, signUp } = useTerminalStore();
  const [mode, setMode] = useState<'signin' | 'signup'>(initialMode);
  const [identifier, setIdentifier] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [keepSignedIn, setKeepSignedIn] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setError(null);
    }
  }, [open, initialMode]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (mode === 'signin') {
      const res = signIn({ identifier, password });
      if (!res.ok) {
        setError(res.error ?? 'Unable to sign in.');
        return;
      }
      onClose();
    } else {
      const res = signUp({ username, email, password });
      if (!res.ok) {
        setError(res.error ?? 'Unable to create account.');
        return;
      }
      onClose();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'signin' ? 'Sign in to GebeyaView' : 'Create GebeyaView account'}
      className="fixed inset-0 z-[90] glass-backdrop flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-[410px] rounded-[var(--radius-lg)] glass-modal overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 pt-4 pb-3 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <GebeyaLogo size={24} showWordmark />
          <Button size="xs" onClick={onClose} aria-label="Close sign in dialog">
            <X className="w-4 h-4" />
          </Button>
        </div>

        <div className="p-5 space-y-4">
          <div className="text-center space-y-1">
            <h2 className="text-[18px] font-bold tracking-tight text-[var(--text-primary)] m-0">
              {mode === 'signin' ? 'Sign in to GebeyaView' : 'Create your account'}
            </h2>
            <p className="text-[13px] text-[var(--text-secondary)] m-0">
              Your layouts, watchlists, drawings, and alerts stay signed in until you log out.
            </p>
          </div>

          <div className="grid grid-cols-2 p-1 rounded-[var(--radius-md)] bg-[var(--bg-input)] border border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setError(null);
              }}
              className={`py-2 text-[13px] font-semibold rounded-[var(--radius-sm)] transition-colors cursor-pointer ${
                mode === 'signin'
                  ? 'bg-[var(--color-accent)] text-white'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError(null);
              }}
              className={`py-2 text-[13px] font-semibold rounded-[var(--radius-sm)] transition-colors cursor-pointer ${
                mode === 'signup'
                  ? 'bg-[var(--color-accent)] text-white'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Sign up
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            {mode === 'signin' ? (
              <div className="space-y-1">
                <label className="text-[12.5px] font-medium text-[var(--text-secondary)]">
                  Username or Email
                </label>
                <div className="relative flex items-center">
                  <User className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 pointer-events-none" />
                  <input
                    type="text"
                    required
                    autoFocus
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="e.g. adikafx5 or trader@domain.com"
                    className="w-full h-9 pl-8 pr-3 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] text-[13px] text-[var(--text-primary)] focus:border-[var(--color-accent)] focus:outline-none"
                  />
                </div>
              </div>
            ) : (
              <>
                <div className="space-y-1">
                  <label className="text-[12.5px] font-medium text-[var(--text-secondary)]">
                    Username
                  </label>
                  <div className="relative flex items-center">
                    <User className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 pointer-events-none" />
                    <input
                      type="text"
                      required
                      autoFocus
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Choose a handle (e.g. abebe_fx)"
                      className="w-full h-9 pl-8 pr-3 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] text-[13px] text-[var(--text-primary)] focus:border-[var(--color-accent)] focus:outline-none"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-[12.5px] font-medium text-[var(--text-secondary)]">
                    Email
                  </label>
                  <div className="relative flex items-center">
                    <Mail className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 pointer-events-none" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full h-9 pl-8 pr-3 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] text-[13px] text-[var(--text-primary)] focus:border-[var(--color-accent)] focus:outline-none"
                    />
                  </div>
                </div>
              </>
            )}

            <div className="space-y-1">
              <label className="text-[12.5px] font-medium text-[var(--text-secondary)]">
                Password
              </label>
              <div className="relative flex items-center">
                <Lock className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 pointer-events-none" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full h-9 pl-8 pr-3 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] text-[13px] text-[var(--text-primary)] focus:border-[var(--color-accent)] focus:outline-none"
                />
              </div>
            </div>

            <Checkbox
              label="Keep me signed in across sessions"
              checked={keepSignedIn}
              onChange={setKeepSignedIn}
            />

            {error && (
              <div className="px-3 py-2 rounded-[var(--radius-sm)] bg-[var(--color-bear-soft)] border border-[var(--color-bear)]/40 text-[13px] text-[var(--color-bear)]">
                {error}
              </div>
            )}

            <Button type="submit" size="md" variant="primary" className="w-full justify-center">
              <Check className="w-4 h-4" />
              <span>{mode === 'signin' ? 'Sign in' : 'Create account'}</span>
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
};
