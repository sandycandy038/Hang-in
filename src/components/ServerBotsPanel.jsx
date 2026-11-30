import React, { useEffect, useMemo, useState } from 'react';
import { Bot, Plus, Trash2, Save, Loader2, Sparkles, Power, Store, Blocks, Upload, X } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { appAsset } from '../lib/appAsset';
import { isWebsiteOwner } from '../utils/roles';

const BLOCKS = [
  { type: 'welcome', title: 'Welcome message', color: 'from-emerald-400/15 to-emerald-400/[0.02]' },
  { type: 'goodbye', title: 'Goodbye message', color: 'from-sky-400/15 to-sky-400/[0.02]' },
  { type: 'commands', title: 'Moderation commands', color: 'from-rose-400/15 to-rose-400/[0.02]' },
  { type: 'ticket', title: 'Support tickets', color: 'from-cyan-400/15 to-cyan-400/[0.02]' },
  { type: 'auto_role', title: 'Automatic role', color: 'from-violet-400/15 to-violet-400/[0.02]' },
  { type: 'blocked_words', title: 'Blocked words', color: 'from-amber-400/15 to-amber-400/[0.02]' },
];

const defaultBlock = (type) => ({ type, enabled: true, ...(type === 'welcome' ? { text: 'Welcome {user} to {server}!', channel_id: '' } : {}), ...(type === 'goodbye' ? { text: 'Goodbye {user}.', channel_id: '' } : {}), ...(type === 'commands' ? { kick: true, ban: true, mute: true, role: true, ticket: false, ticket_roles: [], ticket_category: 'Tickets', channel_id: '' } : {}), ...(type === 'ticket' ? { ticket: true, ticket_roles: [], ticket_category: 'Tickets', channel_id: '' } : {}), ...(type === 'auto_role' ? { role_name: '' } : {}), ...(type === 'blocked_words' ? { words: [] } : {}) });

export default function ServerBotsPanel({ hangId, hangName, channels, roles, currentUserId, isAppOwner, canManageBots, standalone = false, onClose }) {
  const [catalog, setCatalog] = useState([]);
  const [installed, setInstalled] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [builderOpen, setBuilderOpen] = useState(false);
  const [editingBotId, setEditingBotId] = useState(null);
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [bannerUrl, setBannerUrl] = useState('');
  const [blocks, setBlocks] = useState([]);
  const [notice, setNotice] = useState('');
  const [canPublishBots, setCanPublishBots] = useState(!!isAppOwner);
  const textChannels = useMemo(() => channels.filter((channel) => channel.type !== 'voice'), [channels]);

  const loadBots = async () => {
    setLoading(true);
    const botRequest = supabase.from('hang_bots').select('*').order('created_at', { ascending: false });
    const installRequest = standalone ? Promise.resolve({ data: [], error: null }) : supabase.from('hang_bot_installs').select('*, bot:bot_id(*)').eq('hang_id', hangId).order('created_at', { ascending: false });
    const [{ data: botRows, error: botError }, { data: installRows, error: installError }] = await Promise.all([botRequest, installRequest]);
    if (botError || installError) setNotice(`Could not load bots: ${(botError || installError).message}. Apply the server bots SQL migration first.`);
    setCatalog(botRows || []);
    setInstalled(installRows || []);
    setLoading(false);
  };

  useEffect(() => { loadBots(); }, [hangId, standalone]);

  useEffect(() => {
    let cancelled = false;
    if (isAppOwner) { setCanPublishBots(true); return undefined; }
    if (!currentUserId) { setCanPublishBots(false); return undefined; }
    supabase.from('profiles').select('role').eq('id', currentUserId).maybeSingle().then(({ data, error }) => {
      if (cancelled) return;
      setCanPublishBots(!error && isWebsiteOwner(data?.role));
    }).catch(() => { if (!cancelled) setCanPublishBots(false); });
    return () => { cancelled = true; };
  }, [currentUserId, isAppOwner]);

  const openBuilder = (bot = null) => {
    setEditingBotId(bot?.id || null);
    setUsername(bot?.username || ''); setDisplayName(bot?.display_name || '');
    setAvatarUrl(bot?.avatar_url || ''); setBannerUrl(bot?.banner_url || '');
    setBlocks(Array.isArray(bot?.program?.blocks) ? bot.program.blocks : []);
    setBuilderOpen(true); setNotice('');
  };

  const saveBot = async (event) => {
    event.preventDefault();
    if (!canPublishBots) return setNotice('Only the HangIn app owner can create or edit bots.');
    if (!username.trim() || !displayName.trim()) return setNotice('Add both a bot username and display name.');
    setSaving(true); setNotice('');
    const row = { username: username.trim().replace(/\s+/g, '_').toLowerCase(), display_name: displayName.trim(), avatar_url: avatarUrl.trim() || null, banner_url: bannerUrl.trim() || null, program: { blocks } };
    const result = editingBotId
      ? await supabase.from('hang_bots').update(row).eq('id', editingBotId).select().single()
      : await supabase.from('hang_bots').insert({ ...row, created_by: currentUserId }).select().single();
    setSaving(false);
    if (result.error) return setNotice(`Could not save bot: ${result.error.message}`);
    await loadBots(); setBuilderOpen(false);
  };

  const installBot = async (bot) => {
    if (!canManageBots) return setNotice('The server owner or a member with Add Bots permission can install bots.');
    const duplicate = installed.find((entry) => entry.bot_id === bot.id);
    if (duplicate) return setNotice(`${bot.display_name} is already installed in this server.`);
    const config = structuredClone(bot.program || { blocks: [] });
    const { data, error } = await supabase.from('hang_bot_installs').insert({ hang_id: hangId, bot_id: bot.id, installed_by: currentUserId, config, enabled: true }).select('*, bot:bot_id(*)').single();
    if (error) return setNotice(`Could not add bot: ${error.message}`);
    setInstalled((items) => [data, ...items]); setNotice(`${bot.display_name} added to ${hangName}.`);
  };

  const updateConfig = async (installation, config) => {
    const { error } = await supabase.from('hang_bot_installs').update({ config }).eq('id', installation.id).eq('hang_id', hangId);
    if (error) return setNotice(`Could not update bot settings: ${error.message}`);
    setInstalled((items) => items.map((item) => item.id === installation.id ? { ...item, config } : item));
  };

  const updateEnabled = async (installation, enabled) => {
    const { error } = await supabase.from('hang_bot_installs').update({ enabled }).eq('id', installation.id).eq('hang_id', hangId);
    if (error) return setNotice(`Could not change bot status: ${error.message}`);
    setInstalled((items) => items.map((item) => item.id === installation.id ? { ...item, enabled } : item));
  };

  const removeBot = async (installation) => {
    if (!canManageBots) return;
    if (!window.confirm(`Remove ${installation.bot?.display_name || 'this bot'} from ${hangName}?`)) return;
    const { error } = await supabase.from('hang_bot_installs').delete().eq('id', installation.id).eq('hang_id', hangId);
    if (error) return setNotice(`Could not remove bot: ${error.message}`);
    setInstalled((items) => items.filter((item) => item.id !== installation.id));
  };

  const changeBlock = (index, updates) => setBlocks((items) => items.map((block, i) => i === index ? { ...block, ...updates } : block));

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-indigo-300" /></div>;

  return <div className="space-y-7">
    <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-indigo-300/15 bg-gradient-to-br from-indigo-400/[0.09] to-fuchsia-400/[0.035] p-5"><div><p className="text-[10px] font-black uppercase tracking-[.2em] text-indigo-200">Automation studio</p><h2 className="mt-2 text-2xl font-black text-white">{standalone ? 'Bot creator' : 'Server bots'}</h2><p className="mt-1 max-w-2xl text-xs leading-5 text-slate-400">{standalone ? 'Build and publish reusable bot programs with visual blocks. You can add them to servers from each server’s Bot Library.' : 'Add prebuilt bots to this server. App owners build the bot programs with blocks; server owners and members with Add Bots permission install them.'}</p></div><div className="flex items-center gap-2">{standalone && canPublishBots && <button type="button" onClick={() => openBuilder()} className="inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-4 py-2.5 text-xs font-black text-white hover:bg-indigo-400"><Plus className="h-4 w-4" />Create bot</button>}<span className="rounded-full border border-white/10 bg-black/20 px-3 py-2 text-[10px] font-bold text-slate-300">{standalone ? `${catalog.length} published` : `${installed.length} installed`}</span>{standalone && <button type="button" onClick={onClose} className="rounded-xl border border-white/10 bg-white/[0.05] p-2 text-slate-300 hover:bg-white/10" aria-label="Close bot creator"><X className="h-4 w-4" /></button>}</div></div>
    {notice && <p role="status" className="rounded-xl border border-indigo-300/15 bg-indigo-400/[0.07] px-4 py-3 text-xs text-indigo-100">{notice}</p>}
    {!standalone && <section><div className="mb-3 flex items-center justify-between"><h3 className="flex items-center gap-2 text-sm font-black text-white"><Power className="h-4 w-4 text-emerald-300" />Installed in this server</h3></div>{installed.length ? <div className="grid gap-3 lg:grid-cols-2">{installed.map((entry) => <InstalledBotCard key={entry.id} entry={entry} canManageBots={canManageBots} channels={textChannels} roles={roles} onUpdate={(config) => updateConfig(entry, config)} onToggle={(enabled) => updateEnabled(entry, enabled)} onRemove={() => removeBot(entry)} />)}</div> : <p className="rounded-xl border border-dashed border-white/10 p-7 text-center text-xs text-slate-500">No bots are installed in this server yet.</p>}</section>}
    <section><div className="mb-3 flex items-center justify-between"><h3 className="flex items-center gap-2 text-sm font-black text-white"><Store className="h-4 w-4 text-fuchsia-200" />Bot library</h3>{canPublishBots && !standalone && <button type="button" onClick={() => openBuilder()} className="inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-4 py-2.5 text-xs font-black text-white hover:bg-indigo-400"><Plus className="h-4 w-4" />Create bot</button>}</div>{catalog.length ? <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{catalog.map((bot) => { const active = installed.some((entry) => entry.bot_id === bot.id); return <article key={bot.id} className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#11131a]"><div className="h-20 bg-cover bg-center" style={{ backgroundImage: bot.banner_url ? `linear-gradient(90deg,#090a10aa,#090a1044),url(${bot.banner_url})` : 'radial-gradient(ellipse at 80% 20%,#a78bfa44,transparent 60%),linear-gradient(120deg,#22223a,#14151d)' }} /><div className="px-4 pb-4"><div className="-mt-8 flex items-end justify-between"><img src={bot.avatar_url || appAsset('hangin-icon.png')} alt="" className="h-16 w-16 rounded-2xl border-4 border-[#11131a] bg-[#20212a] object-cover" /><div className="flex gap-1">{canPublishBots && <button type="button" onClick={() => openBuilder(bot)} className="rounded-lg bg-white/[0.06] p-2 text-slate-300 hover:bg-white/10" title="Edit bot"><Blocks className="h-4 w-4" /></button>}{canManageBots && !standalone && <button type="button" onClick={() => installBot(bot)} disabled={active} className="rounded-lg bg-indigo-500 px-3 py-2 text-[10px] font-black text-white disabled:bg-white/10 disabled:text-slate-500">{active ? 'Added' : 'Add to server'}</button>}</div></div><h4 className="mt-3 text-sm font-black text-white">{bot.display_name}</h4><p className="text-[10px] text-slate-500">@{bot.username}</p><p className="mt-2 text-[10px] text-slate-400">{bot.program?.blocks?.length || 0} automation blocks</p></div></article>; })}</div> : <p className="rounded-xl border border-dashed border-white/10 p-7 text-center text-xs text-slate-500">The bot library is empty. Only the app owner can publish bots.</p>}</section>

    {builderOpen && <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-6"><form onSubmit={saveBot} className="flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-white/10 bg-[#12141c] shadow-2xl"><header className="flex items-center justify-between border-b border-white/10 px-5 py-4"><div><p className="text-[10px] font-black uppercase tracking-wider text-indigo-200">Scratch-like blocks</p><h3 className="mt-1 text-lg font-black text-white">{editingBotId ? 'Edit bot' : 'Create a bot'}</h3></div><button type="button" onClick={() => setBuilderOpen(false)} className="rounded-lg p-2 text-slate-400 hover:bg-white/10"><X className="h-5 w-5" /></button></header>
      <div className="flex-1 space-y-5 overflow-y-auto p-5"><div className="grid gap-3 sm:grid-cols-2"><label className="text-xs font-bold text-slate-300">Bot username<input required value={username} onChange={(event) => setUsername(event.target.value)} maxLength={32} placeholder="welcome_helper" className="mt-2 w-full rounded-xl border border-white/10 bg-black/20 px-3 py-3 text-sm text-white" /></label><label className="text-xs font-bold text-slate-300">Display name<input required value={displayName} onChange={(event) => setDisplayName(event.target.value)} maxLength={48} placeholder="Welcome Helper" className="mt-2 w-full rounded-xl border border-white/10 bg-black/20 px-3 py-3 text-sm text-white" /></label><label className="text-xs font-bold text-slate-300">Avatar image URL<input value={avatarUrl} onChange={(event) => setAvatarUrl(event.target.value)} placeholder="https://…" className="mt-2 w-full rounded-xl border border-white/10 bg-black/20 px-3 py-3 text-xs text-white" /></label><label className="text-xs font-bold text-slate-300">Banner image URL<input value={bannerUrl} onChange={(event) => setBannerUrl(event.target.value)} placeholder="https://…" className="mt-2 w-full rounded-xl border border-white/10 bg-black/20 px-3 py-3 text-xs text-white" /></label></div>
      <div className="rounded-2xl border border-white/[0.07] bg-black/15 p-4"><div className="flex items-center justify-between gap-3"><div><h4 className="text-sm font-black text-white">Block palette</h4><p className="mt-1 text-[10px] text-slate-500">Add behavior blocks to the program canvas.</p></div><div className="flex flex-wrap gap-1">{BLOCKS.map((block) => <button key={block.type} type="button" onClick={() => setBlocks((items) => [...items, defaultBlock(block.type)])} className="rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1.5 text-[9px] font-bold text-slate-300 hover:bg-indigo-400/10"><Plus className="mr-1 inline h-3 w-3" />{block.title}</button>)}</div></div></div>
      <div className="space-y-3"><h4 className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-slate-400"><Blocks className="h-4 w-4" />Program canvas</h4>{blocks.length ? blocks.map((block, index) => <BlockEditor key={`${block.type}-${index}`} block={block} index={index} roles={roles} channels={textChannels} onChange={(updates) => changeBlock(index, updates)} onRemove={() => setBlocks((items) => items.filter((_, i) => i !== index))} />) : <p className="rounded-xl border border-dashed border-white/10 p-8 text-center text-xs text-slate-500">Drop a block from the palette to start building.</p>}</div></div>
      <footer className="flex justify-between gap-3 border-t border-white/10 px-5 py-4"><span className="self-center text-[10px] text-slate-500">{blocks.length} blocks in this program</span><div className="flex gap-2"><button type="button" onClick={() => setBuilderOpen(false)} className="rounded-xl px-4 py-2.5 text-xs font-bold text-slate-400 hover:bg-white/5">Cancel</button><button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-5 py-2.5 text-xs font-black text-white disabled:opacity-50">{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}Save bot</button></div></footer></form></div>}
  </div>;
}

function BlockEditor({ block, index, roles, channels = [], onChange, onRemove }) {
  const meta = BLOCKS.find((item) => item.type === block.type);
  const toggle = <label className="flex items-center gap-2 text-[10px] font-bold text-slate-400"><input type="checkbox" checked={block.enabled !== false} onChange={(event) => onChange({ enabled: event.target.checked })} />Enabled</label>;
  return <section className={`rounded-2xl border border-white/10 bg-gradient-to-r ${meta?.color || 'from-indigo-400/15 to-transparent'} p-4`}><div className="mb-3 flex items-center gap-2"><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-black/20 text-indigo-100"><Sparkles className="h-4 w-4" /></span><b className="flex-1 text-xs font-black text-white">{index + 1}. {meta?.title}</b>{toggle}<button type="button" onClick={onRemove} className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-400/10 hover:text-rose-300" title="Remove block"><Trash2 className="h-3.5 w-3.5" /></button></div>
    {['welcome', 'goodbye'].includes(block.type) && <label className="block text-[10px] font-bold text-slate-300">Message template<input value={block.text || ''} onChange={(event) => onChange({ text: event.target.value })} maxLength={400} placeholder="{user} and {server} are available" className="mt-1.5 w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2.5 text-xs text-white" /><span className="mt-1 block text-[9px] text-slate-500">Use {'{user}'} and {'{server}'} placeholders. Choose the channel when adding the bot.</span></label>}
    {['commands', 'ticket'].includes(block.type) && <div className="space-y-3"><label className="block text-[10px] font-bold text-slate-300">Commands run in this channel<select value={block.channel_id || ''} onChange={(event) => onChange({ channel_id: event.target.value })} className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#12141c] px-3 py-2.5 text-xs text-white"><option value="">Choose a channel</option>{channels.map((channel) => <option key={channel.id} value={channel.id}># {channel.name}</option>)}</select></label>{block.type === 'commands' && <div className="flex flex-wrap gap-3">{[['ban', 'Ban user: !ban @username'], ['mute', 'Mute user: !mute @username hours'], ['role', 'Assign role: !role @username role name']].map(([key, label]) => <label key={key} className="flex items-center gap-2 rounded-lg bg-black/15 px-3 py-2 text-[10px] font-bold text-slate-300"><input type="checkbox" checked={block[key] !== false} onChange={(event) => onChange({ [key]: event.target.checked })} />{label}</label>)}</div>}<label className="flex items-center gap-2 rounded-lg bg-black/15 px-3 py-2 text-[10px] font-bold text-slate-300"><input type="checkbox" checked={block.type === 'ticket' || block.ticket === true} disabled={block.type === 'ticket'} onChange={(event) => onChange({ ticket: event.target.checked })} />Enable tickets: members use !ticket; authorized staff use !close-ticket</label>{(block.type === 'ticket' || block.ticket) && <><label className="block text-[10px] font-bold text-slate-300">Ticket category<input value={block.ticket_category || 'Tickets'} onChange={(event) => onChange({ ticket_category: event.target.value })} maxLength={60} className="mt-1.5 w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2.5 text-xs text-white" /></label><fieldset className="rounded-xl border border-white/10 p-3"><legend className="px-1 text-[10px] font-bold text-slate-300">Roles that can view tickets</legend><div className="flex flex-wrap gap-2">{roles.map((role) => <label key={role.id} className="flex items-center gap-1.5 rounded-lg bg-white/[0.04] px-2 py-1.5 text-[10px] text-slate-300"><input type="checkbox" checked={(block.ticket_roles || []).includes(role.name)} onChange={(event) => onChange({ ticket_roles: event.target.checked ? [...new Set([...(block.ticket_roles || []), role.name])] : (block.ticket_roles || []).filter((name) => name !== role.name) })} />{role.emoji || ''} {role.name}</label>)}</div></fieldset><p className="text-[9px] leading-4 text-slate-500">Ticket openers can always see their ticket. Closing it deletes the channel and its messages.</p></>}</div>}
    {block.type === 'auto_role' && <label className="block text-[10px] font-bold text-slate-300">Role assigned when a member joins<select value={block.role_name || ''} onChange={(event) => onChange({ role_name: event.target.value })} className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#12141c] px-3 py-2.5 text-xs text-white"><option value="">Choose role</option>{roles.map((role) => <option key={role.id} value={role.name}>{role.emoji || ''} {role.name}</option>)}</select></label>}
    {block.type === 'blocked_words' && <label className="block text-[10px] font-bold text-slate-300">Words to block<textarea value={(block.words || []).join(', ')} onChange={(event) => onChange({ words: event.target.value.split(',').map((word) => word.trim()).filter(Boolean) })} rows={2} placeholder="word one, word two" className="mt-1.5 w-full resize-y rounded-lg border border-white/10 bg-black/20 px-3 py-2.5 text-xs text-white" /><span className="mt-1 block text-[9px] text-slate-500">Separate words with commas. Matching is case-insensitive.</span></label>}
  </section>;
}

function InstalledBotCard({ entry, canManageBots, channels, roles, onUpdate, onToggle, onRemove }) {
  const config = entry.config || { blocks: [] };
  const blocks = config.blocks || [];
  const [expanded, setExpanded] = useState(false);
  const updateBlock = (index, updates) => onUpdate({ ...config, blocks: blocks.map((block, i) => i === index ? { ...block, ...updates } : block) });
  return <article className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#11131a]"><div className="flex items-center gap-3 p-4"><img src={entry.bot?.avatar_url || appAsset('hangin-icon.png')} alt="" className="h-11 w-11 rounded-xl bg-white/5 object-cover" /><div className="min-w-0 flex-1"><h4 className="truncate text-sm font-black text-white">{entry.bot?.display_name || 'Bot'}</h4><p className="text-[10px] text-slate-500">@{entry.bot?.username || 'bot'} · {blocks.length} blocks</p></div><span className={`rounded-full px-2 py-1 text-[9px] font-black ${entry.enabled ? 'bg-emerald-400/10 text-emerald-200' : 'bg-slate-500/10 text-slate-400'}`}>{entry.enabled ? 'ACTIVE' : 'PAUSED'}</span></div><div className="flex gap-2 border-t border-white/[0.07] p-3"><button type="button" disabled={!canManageBots} onClick={() => onToggle(!entry.enabled)} className="flex-1 rounded-lg bg-white/[0.05] px-3 py-2 text-[10px] font-bold text-slate-300 disabled:opacity-40">{entry.enabled ? 'Pause bot' : 'Resume bot'}</button><button type="button" disabled={!canManageBots} onClick={() => setExpanded((open) => !open)} className="rounded-lg bg-indigo-400/10 px-3 py-2 text-[10px] font-bold text-indigo-100 disabled:opacity-40">{expanded ? 'Close settings' : 'Configure'}</button><button type="button" disabled={!canManageBots} onClick={onRemove} className="rounded-lg bg-rose-400/10 p-2 text-rose-200 disabled:opacity-40" title="Remove bot"><Trash2 className="h-3.5 w-3.5" /></button></div>{expanded && <div className="space-y-3 border-t border-white/[0.07] p-4">{blocks.map((block, index) => <div key={`${block.type}-${index}`} className="rounded-xl border border-white/[0.07] bg-black/15 p-3"><p className="mb-2 text-[10px] font-black text-slate-200">{BLOCKS.find((item) => item.type === block.type)?.title || block.type}</p>{['welcome', 'goodbye'].includes(block.type) && <><select disabled={!canManageBots} value={block.channel_id || ''} onChange={(event) => updateBlock(index, { channel_id: event.target.value })} className="w-full rounded-lg border border-white/10 bg-[#0c0d12] px-3 py-2 text-xs text-white"><option value="">Choose a channel</option>{channels.map((channel) => <option key={channel.id} value={channel.id}># {channel.name}</option>)}</select><input disabled={!canManageBots} value={block.text || ''} onChange={(event) => updateBlock(index, { text: event.target.value })} placeholder="Message template" className="mt-2 w-full rounded-lg border border-white/10 bg-[#0c0d12] px-3 py-2 text-xs text-white" /></>}{block.type === 'auto_role' && <select disabled={!canManageBots} value={block.role_name || ''} onChange={(event) => updateBlock(index, { role_name: event.target.value })} className="w-full rounded-lg border border-white/10 bg-[#0c0d12] px-3 py-2 text-xs text-white"><option value="">Choose automatic role</option>{roles.map((role) => <option key={role.id} value={role.name}>{role.name}</option>)}</select>}{block.type === 'blocked_words' && <textarea disabled={!canManageBots} value={(block.words || []).join(', ')} onChange={(event) => updateBlock(index, { words: event.target.value.split(',').map((word) => word.trim()).filter(Boolean) })} className="w-full rounded-lg border border-white/10 bg-[#0c0d12] px-3 py-2 text-xs text-white" placeholder="word one, word two" />}{['commands', 'ticket'].includes(block.type) && <div className="space-y-3"><label className="block text-[10px] font-bold text-slate-300">Commands run in this channel<select disabled={!canManageBots} value={block.channel_id || ''} onChange={(event) => updateBlock(index, { channel_id: event.target.value })} className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#0c0d12] px-3 py-2 text-xs text-white"><option value="">Choose a channel</option>{channels.map((channel) => <option key={channel.id} value={channel.id}># {channel.name}</option>)}</select></label>{block.type === 'commands' && <div className="flex flex-wrap gap-2">{[['kick', 'Kick user: !kick @username'], ['ban', 'Ban user: !ban @username'], ['mute', 'Mute user: !mute @username hours'], ['role', 'Assign role: !role @username role name']].map(([key, label]) => <label key={key} className="flex items-center gap-2 rounded-lg bg-black/15 px-3 py-2 text-[10px] font-bold text-slate-300"><input disabled={!canManageBots} type="checkbox" checked={block[key] !== false} onChange={(event) => updateBlock(index, { [key]: event.target.checked })} />{label}</label>)}</div>}<label className="flex items-center gap-2 text-[10px] font-bold text-slate-300"><input type="checkbox" disabled={!canManageBots || block.type === 'ticket'} checked={block.type === 'ticket' || block.ticket === true} onChange={(event) => updateBlock(index, { ticket: event.target.checked })} />{block.type === 'ticket' ? 'Post a ticket panel with an Open Ticket button in this channel' : 'Enable ticket panels in this channel'}</label>{(block.type === 'ticket' || block.ticket) && <><input disabled={!canManageBots} value={block.ticket_category || 'Tickets'} onChange={(event) => updateBlock(index, { ticket_category: event.target.value })} placeholder="Ticket category" className="w-full rounded-lg border border-white/10 bg-[#0c0d12] px-3 py-2 text-xs text-white" /><div className="flex flex-wrap gap-2">{roles.map((role) => <label key={role.id} className="flex items-center gap-1 rounded-lg bg-white/[0.04] px-2 py-1 text-[10px] text-slate-300"><input type="checkbox" disabled={!canManageBots} checked={(block.ticket_roles || []).includes(role.name)} onChange={(event) => updateBlock(index, { ticket_roles: event.target.checked ? [...new Set([...(block.ticket_roles || []), role.name])] : (block.ticket_roles || []).filter((name) => name !== role.name) })} />{role.emoji || ''} {role.name}</label>)}</div></>}</div>}</div>)}<p className="text-[9px] text-slate-500">Command actions require the sender to hold the matching server permission. Tickets use the button posted to the selected channel.</p></div>}</article>;
}
