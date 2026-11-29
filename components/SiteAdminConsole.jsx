import React, { useEffect, useState } from 'react';
import { AlertTriangle, BadgeCheck, Bot, Check, Clipboard, Command, Loader2, Search, Server, Shield, UserRound, X } from 'lucide-react';
import { supabase } from '../supabaseClient';

const examples = [
  'ban username for month 1', 'give username points', 'mute username for week 1', 'mute all for min 10',
  'make username admin', 'remove admin username', 'previous usernames of username', 'check who is username now',
  'change username pfp', 'change username nickname', 'kick username of the voice channel', 'delete bot botusername', 'ban server server-id', 'give server-id verify badge', 'give username verify badge', 'give sandycandy verify badge #F6C453', 'set username verify badge color #60A5FA', 'remove username verify badge', 'clear chat for all',
];

export default function SiteAdminConsole({ userProfile }) {
  const [servers, setServers] = useState([]);
  const [loadingServers, setLoadingServers] = useState(true);
  const [serverError, setServerError] = useState('');
  const [query, setQuery] = useState('');
  const [command, setCommand] = useState('');
  const [running, setRunning] = useState(false);
  const [output, setOutput] = useState([]);
  const [pending, setPending] = useState(null);
  const [promptValue, setPromptValue] = useState('');
  const isSiteOwner = userProfile?.role === 'Owner';

  const loadServers = async () => {
    setLoadingServers(true); setServerError('');
    const { data, error } = await supabase.rpc('site_admin_list_servers');
    if (error) setServerError(`${error.message}. Run the site admin SQL migration first.`);
    else setServers(data || []);
    setLoadingServers(false);
  };
  useEffect(() => { loadServers(); }, []);

  const log = (entry) => setOutput((items) => [{ id: Date.now() + Math.random(), at: new Date(), ...entry }, ...items].slice(0, 30));
  const execute = async (action, params = {}, label = action) => {
    setRunning(true);
    try {
      const { data, error } = action === 'set_user_badge'
        ? await supabase.rpc('site_admin_set_user_verified', { p_username: params.target, p_is_verified: params.verified, p_badge_color: params.color || null })
        : action === 'clear_all_chat'
        ? await supabase.rpc('site_admin_clear_all_chat')
        : action === 'verify_server'
        ? await supabase.rpc('site_admin_verify_server', { p_server_id: params.serverId })
        : await supabase.rpc('site_admin_execute_command', {
        p_action: action,
        p_target: params.target || null,
        p_value: params.value || null,
        p_duration: params.duration ?? null,
        p_unit: params.unit || null,
        p_server_id: params.serverId || null,
      });
      if (error) throw error;
      log({ ok: true, command: label, result: data });
      if (action === 'delete_server' || action === 'delete_bot' || action === 'verify_server') await loadServers();
      if (action === 'set_user_badge') window.dispatchEvent(new Event('hangin-profile-updated'));
      return data;
    } catch (error) {
      log({ ok: false, command: label, result: error.message || 'Command failed.' });
      throw error;
    } finally { setRunning(false); }
  };

  const kickVoiceUser = async (username) => {
    const { data, error } = await supabase.rpc('site_admin_execute_command', {
      p_action: 'kick_voice', p_target: username, p_value: null, p_duration: null, p_unit: null, p_server_id: null,
    });
    if (error) throw error;
    return data;
  };

  const handleCommand = async (event) => {
    event.preventDefault();
    const raw = command.trim().replace(/^\/+/, '');
    if (!raw || running) return;
    const ask = (title, action, params, label, placeholder, kind = 'text') => { setPending({ title, action, params, label, placeholder, kind }); setPromptValue(''); };
    let match;
    try {
      if ((match = raw.match(/^ban\s+(.+?)\s+for\s+(month|year|forever)(?:\s+(\d+))?$/i))) {
        const [, target, unit, amount] = match;
        if (unit.toLowerCase() !== 'forever' && !amount) return ask(`How many ${unit.toLowerCase()}s should ${target} be banned?`, 'ban_user', { target, unit: unit.toLowerCase() }, raw, 'Enter a duration', 'number');
        if (!window.confirm(`Ban ${target} ${unit.toLowerCase() === 'forever' ? 'forever' : `for ${amount} ${unit.toLowerCase()}(s)`}?`)) return;
        await execute('ban_user', { target, unit: unit.toLowerCase(), duration: amount ? Number(amount) : null }, raw);
      } else if ((match = raw.match(/^give\s+(.+?)\s+points(?:\s+(\d+))?$/i))) {
        const [, target, amount] = match;
        if (!amount) return ask(`How many store points should ${target} receive?`, 'give_points', { target }, raw, 'Points', 'number');
        await execute('give_points', { target, duration: Number(amount) }, raw);
      } else if ((match = raw.match(/^mute\s+(all|.+?)\s+for\s+(min|minute|week|month)(?:\s+(\d+))?$/i))) {
        const [, target, unitRaw, amount] = match;
        const unit = unitRaw.toLowerCase() === 'min' ? 'minute' : unitRaw.toLowerCase();
        const action = target.toLowerCase() === 'all' ? 'mute_all' : 'mute_user';
        if (!amount) return ask(`How many ${unit}(s) for ${target}?`, action, { target, unit }, raw, 'Duration', 'number');
        await execute(action, { target, unit, duration: Number(amount) }, raw);
      } else if ((match = raw.match(/^make\s+(.+?)\s+admin$/i))) {
        const [, target] = match;
        if (!window.confirm(`Give ${target} website admin access?`)) return;
        await execute('make_admin', { target }, raw);
      } else if ((match = raw.match(/^remove\s+admin\s+(.+)$/i))) {
        const [, target] = match;
        if (!window.confirm(`Remove website admin access from ${target}?`)) return;
        await execute('remove_admin', { target }, raw);
      } else if ((match = raw.match(/^previous\s+usernames\s+of\s+(.+)$/i))) {
        await execute('previous_usernames', { target: match[1] }, raw);
      } else if ((match = raw.match(/^check\s+who\s+is\s+(.+?)\s+now$/i))) {
        await execute('whois', { target: match[1] }, raw);
      } else if ((match = raw.match(/^change\s+(.+?)\s+pfp(?:\s+(.+))?$/i))) {
        const [, target, url] = match;
        if (!url) return ask(`Enter an image URL for ${target}'s avatar.`, 'change_avatar', { target }, raw, 'https://…');
        await execute('change_avatar', { target, value: url }, raw);
      } else if ((match = raw.match(/^change\s+(.+?)\s+nickname(?:\s+(.+))?$/i))) {
        const [, target, name] = match;
        if (!name) return ask(`Enter a display name for ${target}.`, 'change_nickname', { target }, raw, 'Display name');
        await execute('change_nickname', { target, value: name }, raw);
      } else if ((match = raw.match(/^kick\s+(.+?)\s+of\s+the\s+voice\s+channel$/i))) {
        const [, target] = match;
        if (!window.confirm(`Disconnect ${target} from any active server voice room?`)) return;
        setRunning(true);
        try { const result = await kickVoiceUser(target); log({ ok: true, command: raw, result }); }
        catch (error) { log({ ok: false, command: raw, result: error.message }); }
        finally { setRunning(false); }
      } else if ((match = raw.match(/^delete\s+bot\s+(.+)$/i))) {
        const [, target] = match;
        if (!window.confirm(`Delete bot @${target}? This removes it from every server.`)) return;
        await execute('delete_bot', { target }, raw);
      } else if ((match = raw.match(/^ban\s+server\s+(.+)$/i))) {
        const [, serverId] = match;
        const server = servers.find((item) => item.id === serverId);
        if (!server) throw new Error('Server ID not found in the current registry. Refresh and copy the exact ID.');
        if (!window.confirm(`Delete server “${server.name}” (${server.id}) and all its channels and messages?`)) return;
        await execute('delete_server', { serverId }, raw);
      } else if ((match = raw.match(/^give\s+(.+?)\s+ver(?:ify|fiy)\s+badge(?:\s+(#[0-9a-f]{6}))?$/i))) {
        const [, target, color] = match;
        const server = servers.find((item) => item.id === target);
        if (server) {
          if (color) throw new Error('Server badge colors are not configurable with this command.');
          if (server.is_verified) throw new Error(`${server.name} already has a verified badge.`);
          if (!window.confirm(`Give the verified badge to “${server.name}” (${server.id})?`)) return;
          await execute('verify_server', { serverId: target }, raw);
        } else {
          if (!window.confirm(`Give @${target} a verified account badge${color ? ` in ${color}` : ''}?`)) return;
          await execute('set_user_badge', { target, verified: true, color }, raw);
        }
      } else if ((match = raw.match(/^(?:set|change)\s+(.+?)\s+ver(?:ify|fiy)\s+badge\s+color\s+(#[0-9a-f]{6})$/i))) {
        const [, target, color] = match;
        await execute('set_user_badge', { target, verified: true, color }, raw);
      } else if ((match = raw.match(/^remove\s+(.+?)\s+ver(?:ify|fiy)\s+badge$/i))) {
        const [, target] = match;
        if (!window.confirm(`Remove the verified account badge from @${target}?`)) return;
        await execute('set_user_badge', { target, verified: false }, raw);
      } else if (/^clear\s+chat\s+for\s+all$/i.test(raw)) {
        if (!window.confirm('Permanently delete every server message and direct message on the site? This cannot be undone.')) return;
        await execute('clear_all_chat', {}, raw);
      } else if ((match = raw.match(/^ban\s+ip\s+of\s+(.+?)\s+banned\s+user$/i))) {
        log({ ok: false, command: raw, result: 'IP bans need a trusted server-side Auth hook and an IP collected during sign-in. This browser app cannot read a user’s IP, so no IP ban was applied.' });
      } else {
        throw new Error('Command not recognized. Use one of the command examples below.');
      }
      setCommand('');
    } catch (error) {
      if (error.message !== 'Command was not confirmed.') log({ ok: false, command: raw, result: error.message });
    }
  };

  const submitPrompt = async (event) => {
    event.preventDefault();
    if (!pending || !promptValue.trim()) return;
    try {
      const value = promptValue.trim();
      if (pending.kind === 'number' && (!/^\d+$/.test(value) || Number(value) < 1)) throw new Error('Enter a positive whole number.');
      await execute(pending.action, { ...pending.params, ...(pending.kind === 'number' ? { duration: Number(value) } : { value }) }, pending.label);
      setPending(null); setCommand('');
    } catch (error) { /* execute logs backend errors; validation stays visible below. */ }
  };

  const filteredServers = servers.filter((server) => `${server.name || ''} ${server.id} ${server.owner_username || ''}`.toLowerCase().includes(query.toLowerCase()));

  if (!['Admin', 'Owner'].includes(userProfile?.role)) return <div className="flex min-h-[60vh] items-center justify-center p-6 text-center"><div><Shield className="mx-auto h-9 w-9 text-amber-300" /><h1 className="mt-3 text-lg font-black text-white">Website admin access required</h1><p className="mt-1 text-xs text-slate-400">Server roles do not grant access to this page.</p></div></div>;

  return <div className="mx-auto max-w-7xl space-y-6 p-4 text-white sm:p-6 lg:p-8">
    <header className="flex flex-wrap items-end justify-between gap-4 rounded-3xl border border-indigo-300/15 bg-gradient-to-br from-indigo-400/[0.1] via-[#171925] to-fuchsia-400/[0.05] p-6"><div><p className="text-[10px] font-black uppercase tracking-[.24em] text-indigo-200">Website administration</p><h1 className="mt-2 flex items-center gap-3 text-3xl font-black"><Shield className="h-7 w-7 text-indigo-200" />Site Admin</h1><p className="mt-2 text-sm text-slate-400">Global server registry and protected site-level operations.</p></div><span className={`rounded-full border px-3 py-2 text-[10px] font-black uppercase tracking-wider ${isSiteOwner ? 'border-amber-300/20 bg-amber-300/10 text-amber-100' : 'border-indigo-300/20 bg-indigo-300/10 text-indigo-100'}`}>{userProfile?.role} · Website</span></header>

    <section className="overflow-hidden rounded-2xl border border-white/10 bg-[#12141b]"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] p-4"><div><h2 className="flex items-center gap-2 text-sm font-black"><Server className="h-4 w-4 text-indigo-200" />Server registry and IDs</h2><p className="mt-1 text-[10px] text-slate-500">Visible only to website Admin and Owner roles.</p></div><button type="button" onClick={loadServers} className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-[10px] font-bold text-slate-300 hover:bg-white/10">Refresh</button></div><div className="flex gap-2 border-b border-white/[0.06] p-4"><span className="relative flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a server by name, ID or owner" className="w-full rounded-xl border border-white/10 bg-black/20 py-3 pl-10 pr-3 text-xs text-white outline-none focus:border-indigo-400/50" /></span></div>{serverError && <p role="alert" className="m-4 rounded-xl border border-rose-300/15 bg-rose-300/[0.06] p-3 text-xs text-rose-200">{serverError}</p>}{loadingServers ? <div className="flex justify-center p-10"><Loader2 className="h-5 w-5 animate-spin text-indigo-200" /></div> : <div className="max-h-[50vh] overflow-auto">{filteredServers.length ? filteredServers.map((server) => <div key={server.id} className="grid gap-2 border-b border-white/[0.05] px-4 py-3 last:border-0 sm:grid-cols-[minmax(0,1fr)_minmax(240px,0.8fr)_100px] sm:items-center"><div className="min-w-0"><p className="truncate text-xs font-extrabold text-white">{server.name || 'Unnamed server'}{server.is_verified && <BadgeCheck className="ml-1 inline h-3.5 w-3.5 text-sky-300" title="Verified server" />}</p><p className="mt-0.5 text-[10px] text-slate-500">Owner: {server.owner_username || 'Unknown'} · {server.member_count || 0} members</p></div><code className="truncate rounded-lg bg-black/20 px-2.5 py-2 text-[10px] text-indigo-100">{server.id}</code><button type="button" onClick={async () => { try { await navigator.clipboard.writeText(server.id); } catch (error) { console.warn('Could not copy server ID:', error); } }} className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-[10px] font-bold text-slate-300 hover:bg-white/5"><Clipboard className="h-3.5 w-3.5" />Copy ID</button></div>) : <p className="p-10 text-center text-xs text-slate-500">No matching servers.</p>}</div>}</section>

    {isSiteOwner && <section className="overflow-hidden rounded-2xl border border-amber-300/15 bg-[#11131a]"><div className="border-b border-white/[0.07] bg-amber-300/[0.04] p-4"><h2 className="flex items-center gap-2 text-sm font-black text-amber-100"><Command className="h-4 w-4" />Owner command console</h2><p className="mt-1 text-[10px] leading-5 text-slate-400">Owner-only commands. Destructive commands ask for confirmation before running.</p></div><form onSubmit={handleCommand} className="flex gap-2 p-4"><span className="flex items-center rounded-xl border border-white/10 bg-black/20 px-3 font-mono text-sm text-amber-200">&gt;</span><input value={command} onChange={(event) => setCommand(event.target.value)} disabled={running} placeholder="Type a command, for example: give username points 250" className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/20 px-3 py-3 font-mono text-xs text-white outline-none focus:border-amber-300/40" /><button type="submit" disabled={running || !command.trim()} className="rounded-xl bg-amber-400 px-4 py-3 text-xs font-black text-black disabled:opacity-40">{running ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Run'}</button></form><div className="grid gap-4 px-4 pb-4 lg:grid-cols-[minmax(0,1fr)_minmax(260px,0.7fr)]"><div className="rounded-xl border border-white/[0.07] bg-black/20 p-3"><p className="mb-2 text-[9px] font-black uppercase tracking-wider text-slate-500">Command examples</p><div className="flex flex-wrap gap-1.5">{examples.map((item) => <button key={item} type="button" onClick={() => setCommand(item)} className="rounded-md border border-white/[0.06] bg-white/[0.03] px-2 py-1 font-mono text-[9px] text-slate-400 hover:text-amber-100">{item}</button>)}<button type="button" onClick={() => setCommand('ban ip of username banned user')} className="rounded-md border border-rose-300/10 bg-rose-300/[0.04] px-2 py-1 font-mono text-[9px] text-rose-200">ban ip of username banned user</button></div><p className="mt-3 text-[9px] leading-4 text-slate-500">Ban: add the duration after month/year (e.g. <code>ban alice for month 2</code>). Give points, mute durations, avatar URL and nickname can be supplied in the command or entered when prompted.</p></div><div className="max-h-56 space-y-2 overflow-y-auto rounded-xl border border-white/[0.07] bg-black/20 p-3"><p className="text-[9px] font-black uppercase tracking-wider text-slate-500">Command output</p>{output.length ? output.map((item) => <article key={item.id} className="rounded-lg border border-white/[0.06] bg-white/[0.025] p-2.5"><p className={`flex items-center gap-1.5 text-[9px] font-bold ${item.ok ? 'text-emerald-200' : 'text-rose-200'}`}>{item.ok ? <Check className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}{item.command}</p><pre className="mt-1 whitespace-pre-wrap break-words font-sans text-[10px] leading-4 text-slate-300">{typeof item.result === 'string' ? item.result : JSON.stringify(item.result, null, 2)}</pre></article>) : <p className="py-5 text-center text-[10px] text-slate-600">No commands run in this session.</p>}</div></div></section>}

    {pending && <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"><form onSubmit={submitPrompt} className="w-full max-w-md rounded-2xl border border-white/10 bg-[#151720] p-5 shadow-2xl"><div className="flex items-start justify-between gap-3"><div><h3 className="text-base font-black text-white">{pending.title}</h3><p className="mt-1 text-[10px] text-slate-500">This value will be sent with the owner command.</p></div><button type="button" onClick={() => setPending(null)} className="rounded-lg p-1.5 text-slate-500 hover:bg-white/10"><X className="h-4 w-4" /></button></div><input autoFocus type={pending.kind === 'number' ? 'number' : 'text'} min={pending.kind === 'number' ? 1 : undefined} value={promptValue} onChange={(event) => setPromptValue(event.target.value)} placeholder={pending.placeholder} className="mt-4 w-full rounded-xl border border-white/10 bg-black/20 px-3 py-3 text-sm text-white outline-none focus:border-amber-300/40" /><div className="mt-4 flex justify-end gap-2"><button type="button" onClick={() => setPending(null)} className="rounded-lg px-3 py-2 text-xs font-bold text-slate-400">Cancel</button><button type="submit" disabled={!promptValue.trim() || running} className="rounded-lg bg-amber-400 px-4 py-2 text-xs font-black text-black disabled:opacity-40">Continue</button></div></form></div>}
  </div>;
}
