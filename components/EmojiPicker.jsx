import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { EMOJI_CATEGORIES } from '../data/iosEmojis';
import EmojiText from './EmojiText';

/** Shared, searchable full Unicode emoji picker used across chat and profile tools. */
export default function EmojiPicker({ onSelect, className = '', expressions = [], onSelectExpression }) {
  const [category, setCategory] = useState('smileys');
  const [query, setQuery] = useState('');
  const selectedCategory = EMOJI_CATEGORIES.find((item) => item.id === category) || EMOJI_CATEGORIES[0];
  const visibleEmojis = useMemo(() => {
    const normalized = query.trim();
    const source = normalized ? [...new Set(EMOJI_CATEGORIES.flatMap((item) => item.emojis))] : selectedCategory.emojis;
    return normalized ? source.filter((emoji) => emoji.includes(normalized)) : source;
  }, [query, selectedCategory]);

  return <div className={`w-full min-w-0 ${className}`}>
    <div className="relative mb-2"><Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Paste an emoji to find it" aria-label="Find an emoji by character" className="w-full rounded-lg border border-white/10 bg-black/20 py-2 pl-8 pr-3 text-xs text-white placeholder:text-slate-500 outline-none focus:border-indigo-400/60" /></div>
    {!query && <div className="mb-2 flex gap-1 overflow-x-auto pb-1">{EMOJI_CATEGORIES.map((item) => <button key={item.id} type="button" onClick={() => setCategory(item.id)} className={`shrink-0 rounded-md px-2 py-1.5 text-[10px] font-bold ${item.id === category ? 'bg-indigo-500/25 text-indigo-100' : 'text-slate-400 hover:bg-white/10 hover:text-white'}`}>{item.label}</button>)}</div>}
    {!!expressions.length && <div className="mb-2 border-b border-white/10 pb-2"><p className="mb-1.5 text-[9px] font-black uppercase tracking-wider text-slate-500">Server emoji</p><div className="flex max-h-16 flex-wrap gap-1 overflow-y-auto">{expressions.map((item) => <button key={item.id} type="button" title={`:${item.name}:`} onClick={() => onSelectExpression?.(item)} className="rounded p-1 hover:bg-white/10"><img src={item.url} alt={item.name} className="h-7 w-7 object-contain" /></button>)}</div></div>}
    <div className="grid max-h-52 grid-cols-8 gap-0.5 overflow-y-auto sm:grid-cols-9">{visibleEmojis.map((emoji, index) => <button key={`${emoji}-${index}`} type="button" aria-label={`Select emoji ${emoji}`} onClick={() => onSelect(emoji)} className="rounded-md p-1 text-xl leading-none transition hover:scale-110 hover:bg-white/10"><EmojiText text={emoji} /></button>)}</div>
    {!visibleEmojis.length && <p className="py-6 text-center text-xs text-slate-500">No emoji found in this category.</p>}
    <p className="mt-2 text-right text-[9px] text-slate-600">Apple Color Emoji on iPhone, iPad and Mac</p>
  </div>;
}
