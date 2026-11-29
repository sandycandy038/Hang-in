import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Film, Loader2, Smile, Sticker, X } from 'lucide-react';
import { searchGiphy } from '../utils/giphy';
import EmojiPicker from './EmojiPicker';


export default function ChatMediaPicker({ expressions, onEmoji, onSticker, onGif }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('emoji');
  const [query, setQuery] = useState('');
  const [gifs, setGifs] = useState([]);
  const [loading, setLoading] = useState(false);
  const pickerRef = useRef(null);
  const [panelPosition, setPanelPosition] = useState({ left: 12, bottom: 100 });

  useEffect(() => {
    if (!open) return undefined;
    const updatePosition = () => {
      const rect = pickerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const width = Math.min(360, window.innerWidth - 24);
      setPanelPosition({ left: Math.max(12, Math.min(rect.left, window.innerWidth - width - 12)), bottom: Math.max(12, window.innerHeight - rect.top + 8), width });
    };
    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, tab]);

  useEffect(() => {
    if (!open || tab !== 'gif') return;
    const timer = setTimeout(async () => {
      setLoading(true);
      try { setGifs(await searchGiphy(query)); }
      catch (error) { console.warn('Could not search GIPHY:', error); setGifs([]); }
      finally { setLoading(false); }
    }, query.trim() ? 350 : 0);
    return () => clearTimeout(timer);
  }, [open, tab, query]);

  const select = (callback, value) => { callback(value); setOpen(false); };

  return <div ref={pickerRef} className="relative flex items-center gap-0.5" style={{ fontFamily: "'Apple Color Emoji', 'Segoe UI Emoji', sans-serif" }}>
    <button type="button" title="Stickers" onClick={() => { setTab('sticker'); setOpen((value) => !value || tab !== 'sticker'); }} className="rounded-lg p-1.5 text-amber-300 transition hover:bg-white/10 hover:text-white"><Sticker className="h-5 w-5" /></button>
    <button type="button" title="GIFs from GIPHY" onClick={() => { setTab('gif'); setOpen((value) => !value || tab !== 'gif'); }} className="rounded-lg p-1.5 text-fuchsia-300 transition hover:bg-white/10 hover:text-white"><Film className="h-5 w-5" /></button>
    <button type="button" title="iOS emoji" onClick={() => { setTab('emoji'); setOpen((value) => !value || tab !== 'emoji'); }} className="rounded-lg p-1.5 text-yellow-300 transition hover:bg-white/10 hover:text-white"><Smile className="h-5 w-5" /></button>
    {open && createPortal(<div style={panelPosition} className="fixed z-[9999] max-h-[min(420px,70vh)] overflow-y-auto rounded-xl border border-[#393b47] bg-[#1e1f26] p-3 shadow-2xl">
      <div className="mb-3 flex items-center gap-1 border-b border-white/10 pb-2">
        {['emoji','sticker','gif'].map((item) => <button key={item} type="button" onClick={() => setTab(item)} className={`rounded-md px-3 py-1.5 text-xs font-bold capitalize ${tab === item ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-white'}`}>{item === 'gif' ? 'GIF' : item}</button>)}
        <button type="button" onClick={() => setOpen(false)} className="ml-auto rounded p-1 text-slate-500 hover:bg-white/10 hover:text-white"><X className="h-4 w-4" /></button>
      </div>
      {tab === 'emoji' && <EmojiPicker onSelect={(emoji) => select(onEmoji, emoji)} expressions={expressions.filter((item) => item.kind === 'emoji')} onSelectExpression={(item) => select(onEmoji, `:${item.name}:`)} />}
      {tab === 'sticker' && <div className="grid max-h-64 grid-cols-3 gap-2 overflow-y-auto">{expressions.filter((item) => item.kind === 'sticker').map((item) => <button key={item.id} title={item.name} type="button" onClick={() => select(onSticker, item.url)} className="rounded-lg bg-black/20 p-2 hover:bg-white/10"><img src={item.url} alt={item.name} className="h-20 w-full object-contain" /><span className="mt-1 block truncate text-[10px] text-slate-400">{item.name}</span></button>)}{!expressions.some((item) => item.kind === 'sticker') && <p className="col-span-3 py-8 text-center text-xs text-slate-500">No server stickers yet.</p>}</div>}
      {tab === 'gif' && <div><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search GIPHY" className="mb-2 w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-xs text-white outline-none focus:border-indigo-400" /><div className="grid max-h-64 grid-cols-2 gap-2 overflow-y-auto">{gifs.map((gif) => <button key={gif.id} type="button" title={gif.title} onClick={() => select(onGif, gif.url)} className="overflow-hidden rounded-lg bg-black/20 hover:ring-2 hover:ring-indigo-400"><img src={gif.preview || gif.url} alt={gif.title} className="h-24 w-full object-cover" /></button>)}</div>{loading && <div className="flex justify-center py-4"><Loader2 className="h-5 w-5 animate-spin text-indigo-300" /></div>}{!loading && !gifs.length && <p className="py-3 text-center text-xs text-slate-500">No GIFs found.</p>}<a href="https://giphy.com" target="_blank" rel="noreferrer" className="mt-2 block text-right text-[10px] font-bold text-slate-400">Powered by GIPHY</a></div>}
    </div>, document.body)}
  </div>;
}
