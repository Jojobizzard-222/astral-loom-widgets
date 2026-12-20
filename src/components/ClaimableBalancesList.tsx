import React, { useEffect, useState } from 'react';
import { Horizon, StrKey } from '@stellar/stellar-sdk';
import { NETWORK_PRESETS, NetworkName } from '../network';
import { AssetBadge } from './AssetBadge';
import './ClaimableBalancesList.css';

export type ClaimPredicate = { unconditional: true } | { abs_before: string } | { rel_before: string } | { and: ClaimPredicate[] } | { or: ClaimPredicate[] } | { not: ClaimPredicate };
export interface ClaimableBalanceItem { id: string; amount: string; asset: string; sponsor?: string; last_modified_time?: string; claimants: Array<{ destination: string; predicate: ClaimPredicate }>; [key: string]: unknown; }
export type ClaimableBalanceStatus = 'claimable' | 'locked' | 'expired';
export function evaluateClaimPredicate(predicate: ClaimPredicate, now = Date.now(), createdAt?: number): ClaimableBalanceStatus {
  if ('unconditional' in predicate) return 'claimable';
  if ('abs_before' in predicate) return now < Date.parse(predicate.abs_before) ? 'claimable' : 'expired';
  if ('rel_before' in predicate) { if (createdAt === undefined) return 'locked'; return now < createdAt + Number(predicate.rel_before) * 1000 ? 'claimable' : 'expired'; }
  if ('and' in predicate) { const states = predicate.and.map(p => evaluateClaimPredicate(p, now, createdAt)); if (states.includes('expired')) return 'expired'; return states.every(s => s === 'claimable') ? 'claimable' : 'locked'; }
  if ('or' in predicate) { const states = predicate.or.map(p => evaluateClaimPredicate(p, now, createdAt)); if (states.includes('claimable')) return 'claimable'; return states.every(s => s === 'expired') ? 'expired' : 'locked'; }
  if ('not' in predicate) { const state = evaluateClaimPredicate(predicate.not, now, createdAt); return state === 'claimable' ? 'expired' : state === 'expired' ? 'claimable' : 'locked'; }
  return 'locked';
}
function parseAsset(asset: string) { if (asset === 'native') return { code: 'XLM' }; const [code, issuer] = asset.split(':'); return { code: code || 'Asset', issuer }; }
export interface ClaimableBalancesListProps { publicKey: string; network?: NetworkName; horizonUrl?: string; onClaim?: (balance: ClaimableBalanceItem) => Promise<void>; className?: string; }
export function ClaimableBalancesList({ publicKey, network='testnet', horizonUrl, onClaim, className='' }: ClaimableBalancesListProps): React.ReactElement {
 const [items,setItems]=useState<ClaimableBalanceItem[]>([]);const [loading,setLoading]=useState(false);const [error,setError]=useState<string|null>(null);const [claiming,setClaiming]=useState<string|null>(null);const [claimError,setClaimError]=useState<Record<string,string>>({});
 useEffect(()=>{const controller=new AbortController();if(!StrKey.isValidEd25519PublicKey(publicKey)){setItems([]);setError('Invalid Stellar public key.');setLoading(false);return()=>controller.abort();}
 const load=async()=>{setLoading(true);setError(null);try{const server=new Horizon.Server(horizonUrl||NETWORK_PRESETS[network].horizonUrl);const response=await server.claimableBalances().claimant(publicKey).call();if(!controller.signal.aborted)setItems((response.records||[]) as unknown as ClaimableBalanceItem[]);}catch(cause){if(!controller.signal.aborted)setError(cause instanceof Error?cause.message:'Unable to load claimable balances.');}finally{if(!controller.signal.aborted)setLoading(false);}};void load();return()=>controller.abort();},[publicKey,network,horizonUrl]);
 const claim=async(item:ClaimableBalanceItem)=>{if(!onClaim||claiming)return;setClaiming(item.id);setClaimError(old=>({...old,[item.id]:''}));try{await onClaim(item);}catch(cause){setClaimError(old=>({...old,[item.id]:cause instanceof Error?cause.message:'Claim failed. Please try again.'}));}finally{setClaiming(null);}};
 return <section className={`loom-claimable-list ${className}`.trim()} aria-busy={loading}><h3>Claimable balances</h3>{loading&&<p role="status">Loading claimable balances…</p>}{error&&<p className="loom-claimable-error" role="alert">{error}</p>}{!loading&&!error&&items.length===0&&<p className="loom-claimable-muted">No claimable balances found.</p>}
 {!loading&&!error&&items.map(item=>{const claimant=item.claimants?.find(c=>c.destination===publicKey)||item.claimants?.[0];const created=item.last_modified_time?Date.parse(item.last_modified_time):undefined;const status=claimant?evaluateClaimPredicate(claimant.predicate,Date.now(),created):'locked';const asset=parseAsset(item.asset);const date=claimant&&'abs_before'in claimant.predicate?new Date(claimant.predicate.abs_before).toLocaleString():claimant&&'rel_before'in claimant.predicate&&created!==undefined?new Date(created+Number(claimant.predicate.rel_before)*1000).toLocaleString():null;
 return <article className="loom-claimable-item" key={item.id}><div className="loom-claimable-main"><AssetBadge assetCode={asset.code} {...(asset.issuer ? { issuer: asset.issuer } : {})}/><strong>{item.amount}</strong><span className={`loom-claimable-status loom-claimable-status--${status}`}>{status==='claimable'?'Claimable':status==='expired'?'Expired':'Locked'}</span></div>{item.sponsor&&<p>Sponsor: <code>{item.sponsor}</code></p>}{date&&<p>{status==='claimable'?'Predicate deadline':'Available until'}: {date}</p>}{claimError[item.id]&&<p className="loom-claimable-error" role="alert">{claimError[item.id]}</p>}{onClaim&&<button type="button" disabled={status!=='claimable'||claiming!==null} onClick={()=>void claim(item)}>{claiming===item.id?'Claiming…':'Claim'}</button>}</article>})}</section>;
}
