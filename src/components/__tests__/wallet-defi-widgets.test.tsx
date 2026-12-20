import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { AssetSelector } from '../AssetSelector';
import { SessionTimeoutNotice } from '../SessionTimeoutNotice';
import { ClaimableBalancesList, evaluateClaimPredicate } from '../ClaimableBalancesList';
import { LiquidityPoolCard } from '../LiquidityPoolCard';

afterEach(() => cleanup());

describe('AssetSelector', () => {
  it('filters assets and supports keyboard selection', () => {
    const onChange = vi.fn();
    render(<AssetSelector assets={[{ code: 'XLM' }, { code: 'USDC', issuer: 'G'.repeat(56), name: 'USD Coin' }]} onChange={onChange} />);
    const input = screen.getByRole('combobox');
    fireEvent.change(input, { target: { value: 'usd' } });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ code: 'USDC' }));
  });
  it('shows a clean empty state', () => {
    render(<AssetSelector assets={[]} onChange={vi.fn()} />);
    fireEvent.focus(screen.getByRole('combobox'));
    expect(screen.getByText('No matching assets found.')).toBeTruthy();
  });
});

describe('SessionTimeoutNotice', () => {
  it('announces account switches and reports reconnect failures', async () => {
    render(<SessionTimeoutNotice reason="account-switched" previousPublicKey="GOLD" currentPublicKey="GNEW" onReconnect={async () => { throw new Error('Wallet unavailable'); }} />);
    expect(screen.getByText('Wallet account changed')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Reconnect wallet' }));
    expect(await screen.findByText('Wallet unavailable')).toBeTruthy();
  });
});

describe('claim predicate evaluation', () => {
  const now = Date.parse('2026-12-20T12:00:00Z');
  it('evaluates unconditional, absolute and relative predicates', () => {
    expect(evaluateClaimPredicate({ unconditional: true }, now)).toBe('claimable');
    expect(evaluateClaimPredicate({ abs_before: '2026-12-21T12:00:00Z' }, now)).toBe('claimable');
    expect(evaluateClaimPredicate({ abs_before: '2026-12-19T12:00:00Z' }, now)).toBe('expired');
    expect(evaluateClaimPredicate({ rel_before: '3600' }, now, now - 1000)).toBe('claimable');
  });
  it('handles nested boolean predicates', () => {
    expect(evaluateClaimPredicate({ and: [{ unconditional: true }, { abs_before: '2026-12-21T12:00:00Z' }] }, now)).toBe('claimable');
    expect(evaluateClaimPredicate({ or: [{ abs_before: '2026-12-19T12:00:00Z' }, { unconditional: true }] }, now)).toBe('claimable');
    expect(evaluateClaimPredicate({ not: { unconditional: true } }, now)).toBe('expired');
  });
});

describe('network-backed widgets', () => {
  it('rejects invalid account keys without requesting Horizon', async () => {
    render(<ClaimableBalancesList publicKey="invalid" />);
    expect((await screen.findByRole('alert')).textContent).toContain('Invalid Stellar public key');
  });
  it('validates liquidity pool IDs before fetching', async () => {
    render(<LiquidityPoolCard poolId="not-a-pool-id" />);
    expect((await screen.findByRole('alert')).textContent).toContain('64 hexadecimal characters');
  });
});
