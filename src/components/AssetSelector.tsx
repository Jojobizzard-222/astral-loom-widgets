import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { StrKey } from '@stellar/stellar-sdk';
import { AssetBadge } from './AssetBadge';
import './AssetSelector.css';

export interface SelectableAsset { code: string; issuer?: string; name?: string; balance?: string; verified?: boolean; }
export interface AssetSelectorProps {
  assets: SelectableAsset[];
  value?: SelectableAsset | null;
  onChange: (asset: SelectableAsset) => void;
  allowCustomAsset?: boolean;
  placeholder?: string;
  label?: string;
  disabled?: boolean;
  className?: string;
}
const validCode = (code: string) => /^[a-zA-Z0-9]{1,12}$/.test(code);
const assetId = (asset: SelectableAsset) => `${asset.code}:${asset.issuer ?? 'native'}`;
export function AssetSelector({ assets, value, onChange, allowCustomAsset = false, placeholder = 'Search assets…', label = 'Select asset', disabled = false, className = '' }: AssetSelectorProps): React.ReactElement {
  const id = useId(); const inputId = `${id}-input`; const listId = `${id}-list`;
  const [query,setQuery]=useState(value ? value.code : ''); const [open,setOpen]=useState(false); const [active,setActive]=useState(-1);
  const [code,setCode]=useState(''); const [issuer,setIssuer]=useState(''); const [customError,setCustomError]=useState('');
  const root=useRef<HTMLDivElement>(null); const input=useRef<HTMLInputElement>(null);
  useEffect(()=>{setQuery(value?.code ?? '');},[value?.code,value?.issuer]);
  useEffect(()=>{const close=(event:PointerEvent)=>{if(!root.current?.contains(event.target as Node))setOpen(false);};document.addEventListener('pointerdown',close);return()=>document.removeEventListener('pointerdown',close);},[]);
  const filtered=useMemo(()=>assets.filter(a=>`${a.code} ${a.issuer??''} ${a.name??''}`.toLowerCase().includes(query.trim().toLowerCase())),[assets,query]);
  const choose=(asset:SelectableAsset)=>{onChange(asset);setQuery(asset.code);setOpen(false);};
  const submitCustom=()=>{const cleanCode=code.trim().toUpperCase();const cleanIssuer=issuer.trim();if(!validCode(cleanCode)){setCustomError('Asset code must contain 1–12 letters or numbers.');return;}if(!StrKey.isValidEd25519PublicKey(cleanIssuer)){setCustomError('Enter a valid Stellar issuer public key.');return;}choose({code:cleanCode,issuer:cleanIssuer});setCode('');setIssuer('');setCustomError('');};
  const onKeyDown=(event:React.KeyboardEvent<HTMLInputElement>)=>{if(event.key==='ArrowDown'){event.preventDefault();setOpen(true);setActive(i=>Math.min(i+1,filtered.length-1));}else if(event.key==='ArrowUp'){event.preventDefault();setActive(i=>Math.max(i-1,0));}else if(event.key==='Enter'&&open&&filtered[active]){event.preventDefault();choose(filtered[active]!);}else if(event.key==='Escape'){setOpen(false);}else if(event.key==='Tab'){setOpen(false);}};
  return <div className={`loom-asset-selector ${className}`.trim()} ref={root}>
    <label htmlFor={inputId}>{label}</label>
    <input id={inputId} ref={input} role="combobox" aria-autocomplete="list" aria-expanded={open} aria-controls={listId} aria-activedescendant={open&&filtered[active]?`${id}-option-${active}`:undefined} aria-label={label} value={query} placeholder={placeholder} disabled={disabled} onFocus={()=>setOpen(true)} onChange={e=>{setQuery(e.target.value);setActive(0);setOpen(true);}} onKeyDown={onKeyDown}/>
    {open&&<ul id={listId} role="listbox" className="loom-asset-selector__list" aria-label="Available assets">
      {filtered.map((asset,index)=><li id={`${id}-option-${index}`} role="option" aria-selected={value ? assetId(value)===assetId(asset) : index===active} key={assetId(asset)} className={index===active?'is-active':''} onMouseEnter={()=>setActive(index)} onMouseDown={e=>e.preventDefault()} onClick={()=>choose(asset)}>
        <AssetBadge assetCode={asset.code} issuer={asset.issuer} size="sm"/>{asset.name&&<span className="loom-asset-selector__name">{asset.name}</span>}{asset.verified&&<span className="loom-asset-selector__verified">Verified</span>}{asset.balance!==undefined&&<span className="loom-asset-selector__balance">{asset.balance}</span>}
      </li>)}
      {filtered.length===0&&<li className="loom-asset-selector__empty" role="status">No matching assets found.</li>}
    </ul>}
    {allowCustomAsset&&<details className="loom-asset-selector__custom"><summary>Enter custom CODE:ISSUER asset</summary><div><label>Asset code<input value={code} maxLength={12} onChange={e=>setCode(e.target.value)}/></label><label>Issuer public key<input value={issuer} onChange={e=>setIssuer(e.target.value)} spellCheck={false}/></label><button type="button" onClick={submitCustom} disabled={disabled}>Use custom asset</button>{customError&&<p role="alert">{customError}</p>}</div></details>}
  </div>;
}
