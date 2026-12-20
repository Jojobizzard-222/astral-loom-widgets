import React, { useEffect, useRef, useState } from 'react';
import './SessionTimeoutNotice.css';

export interface SessionTimeoutNoticeProps {
  reason: 'expired' | 'account-switched' | 'disconnected';
  previousPublicKey?: string;
  currentPublicKey?: string;
  onReconnect: () => void | Promise<void>;
  onDismiss?: () => void;
  variant?: 'banner' | 'modal';
}
const shortKey = (key?: string) => key ? `${key.slice(0, 6)}…${key.slice(-6)}` : 'Unknown account';

export function SessionTimeoutNotice({ reason, previousPublicKey, currentPublicKey, onReconnect, onDismiss, variant = 'banner' }: SessionTimeoutNoticeProps): React.ReactElement {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (variant !== 'modal') return;
    previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const first = root.current?.querySelector<HTMLElement>('button');
    first?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && onDismiss) { event.preventDefault(); onDismiss(); }
      if (event.key !== 'Tab' || !root.current) return;
      const items = Array.from(root.current.querySelectorAll<HTMLElement>('button:not(:disabled), [href], input:not(:disabled), [tabindex="0"]'));
      if (!items.length) return;
      const firstItem = items[0]; const lastItem = items[items.length - 1];
      if (event.shiftKey && document.activeElement === firstItem) { event.preventDefault(); lastItem?.focus(); }
      else if (!event.shiftKey && document.activeElement === lastItem) { event.preventDefault(); firstItem?.focus(); }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => { document.removeEventListener('keydown', onKeyDown); previousFocus.current?.focus(); };
  }, [variant, onDismiss]);
  const copy = reason === 'account-switched'
    ? { title: 'Wallet account changed', message: 'Your wallet is now connected to a different account.' }
    : reason === 'expired'
      ? { title: 'Wallet session expired', message: 'Your wallet session has expired. Reconnect to continue securely.' }
      : { title: 'Wallet disconnected', message: 'Your wallet is no longer connected. Reconnect to continue.' };
  const reconnect = async () => {
    if (loading) return;
    setLoading(true); setError(null);
    try { await onReconnect(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to reconnect. Please try again.'); }
    finally { setLoading(false); }
  };
  return <div className={`loom-session-notice loom-session-notice--${variant}`} ref={root} role={variant === 'modal' ? 'dialog' : 'alert'} aria-modal={variant === 'modal' ? true : undefined} aria-labelledby="loom-session-title" aria-live="assertive">
    <div className="loom-session-notice__content">
      <div><h3 id="loom-session-title">{copy.title}</h3><p>{copy.message}</p>
        {reason === 'account-switched' && <div className="loom-session-notice__accounts"><span>Previous: <b dir="ltr">{shortKey(previousPublicKey)}</b></span><span>Current: <b dir="ltr">{shortKey(currentPublicKey)}</b></span></div>}
        {error && <p className="loom-session-notice__error">{error}</p>}
      </div>
      <div className="loom-session-notice__actions"><button type="button" onClick={() => void reconnect()} disabled={loading}>{loading ? 'Reconnecting…' : 'Reconnect wallet'}</button>{onDismiss && <button type="button" className="loom-session-notice__dismiss" onClick={onDismiss} disabled={loading}>Dismiss</button>}</div>
    </div>
  </div>;
}
