import { useEffect, useMemo, useState } from 'react';
import { ImagePlus, Loader2, MessageSquare, Plus, Search, Send, UserMinus, UserPlus, Users, X } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { uploadToTelegram } from '../lib/telegramMedia';
import { appAsset } from '../lib/appAsset';
import { useTranslation } from 'react-i18next';

export default function GroupDMCenter({ user, onClose }) {
  const { t } = useTranslation();
  const [groups, setGroups] = useState([]);
  const [activeGroup, setActiveGroup] = useState(null);
  const [members, setMembers] = useState([]);
  const [messages, setMessages] = useState([]);
  const [profiles, setProfiles] = useState({});
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [groupName, setGroupName] = useState('');
  const [groupImage, setGroupImage] = useState(null);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const isOwner = activeGroup?.owner_id === user?.id;

  const loadGroups = async (chooseId = activeGroup?.id) => {
    if (!user?.id) return;
    const { data: membershipRows, error: memberError } = await supabase.from('dm_group_members').select('group_id').eq('user_id', user.id);
    if (memberError) { setError(`${memberError.message}. Apply the group messaging SQL migration.`); return; }
    const ids = (membershipRows || []).map((row) => row.group_id);
    if (!ids.length) { setGroups([]); setActiveGroup(null); return; }
    const { data, error: groupError } = await supabase.from('dm_groups').select('*').in('id', ids).order('created_at', { ascending: false });
    if (groupError) { setError(groupError.message); return; }
    setGroups(data || []);
    setActiveGroup((data || []).find((group) => group.id === chooseId) || data?.[0] || null);
  };

  const loadMembers = async (group = activeGroup) => {
    if (!group) return;
    const { data, error: memberError } = await supabase.from('dm_group_members').select('user_id, role, joined_at').eq('group_id', group.id).order('joined_at');
    if (memberError) { setError(memberError.message); return; }
    setMembers(data || []);
    const ids = (data || []).map((member) => member.user_id);
    if (ids.length) {
      const { data: memberProfiles } = await supabase.from('profiles').select('id, username, full_name, display_name, avatar_url').in('id', ids);
      setProfiles((old) => ({ ...old, ...Object.fromEntries((memberProfiles || []).map((profile) => [profile.id, profile])) }));
    }
  };

  const loadMessages = async (group = activeGroup) => {
    if (!group) { setMessages([]); return; }
    const { data, error: messageError } = await supabase.from('dm_group_messages').select('*').eq('group_id', group.id).order('created_at', { ascending: true }).limit(300);
    if (messageError) { setError(messageError.message); return; }
    setMessages(data || []);
    const ids = [...new Set((data || []).map((message) => message.sender_id))];
    if (ids.length) {
      const { data: authors } = await supabase.from('profiles').select('id, username, full_name, display_name, avatar_url').in('id', ids);
      setProfiles((old) => ({ ...old, ...Object.fromEntries((authors || []).map((profile) => [profile.id, profile])) }));
    }
  };

  useEffect(() => { loadGroups(null); }, [user?.id]);
  useEffect(() => { loadMembers(); loadMessages(); }, [activeGroup?.id]);
  useEffect(() => {
    if (!activeGroup) return undefined;
    const channel = supabase.channel(`dm-group:${activeGroup.id}`).on('postgres_changes', {
      event: 'INSERT', schema: 'public', table: 'dm_group_messages', filter: `group_id=eq.${activeGroup.id}`,
    }, ({ new: message }) => setMessages((current) => current.some((item) => item.id === message.id) ? current : [...current, message])).subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [activeGroup?.id]);

  useEffect(() => {
    const search = async () => {
      if (query.trim().length < 2) { setResults([]); return; }
      const { data } = await supabase.from('profiles').select('id, username, full_name, display_name, avatar_url').ilike('username', `%${query.trim()}%`).neq('id', user.id).limit(12);
      const mapped = data || [];
      setResults(mapped);
      setProfiles((old) => ({ ...old, ...Object.fromEntries(mapped.map((profile) => [profile.id, profile])) }));
    };
    const timer = window.setTimeout(search, 180);
    return () => window.clearTimeout(timer);
  }, [query, user?.id]);

  const memberIds = useMemo(() => new Set(members.map((member) => member.user_id)), [members]);
  const displayName = (profile) => profile?.display_name || profile?.full_name || profile?.username || 'HangIn member';

  const createGroup = async (event) => {
    event.preventDefault();
    if (!groupName.trim() || busy) return;
    setBusy(true); setError('');
    try {
      let avatarUrl = null;
      if (groupImage) avatarUrl = await uploadToTelegram(groupImage);
      const { data: group, error: createError } = await supabase.from('dm_groups').insert({ name: groupName.trim(), avatar_url: avatarUrl, owner_id: user.id }).select('*').single();
      if (createError) throw createError;
      const { error: ownerError } = await supabase.from('dm_group_members').insert([{ group_id: group.id, user_id: user.id, role: 'owner' }]);
      if (ownerError) throw ownerError;
      if (selectedIds.length) {
        let rejectedInvites = 0;
        for (const id of selectedIds) {
          const { error: inviteError } = await supabase.from('dm_group_members').insert({ group_id: group.id, user_id: id, role: 'member' });
          if (inviteError) rejectedInvites += 1;
        }
        if (rejectedInvites) setError(`${rejectedInvites} invite${rejectedInvites === 1 ? '' : 's'} could not be sent because of the recipient’s group privacy settings.`);
      }
      setGroupName(''); setGroupImage(null); setSelectedIds([]); setQuery(''); setShowCreate(false);
      await loadGroups(group.id);
    } catch (createError) { setError(createError.message || 'Could not create the group.'); }
    finally { setBusy(false); }
  };

  const addMember = async (profile) => {
    if (!activeGroup || memberIds.has(profile.id)) return;
    const { error: insertError } = await supabase.from('dm_group_members').insert({ group_id: activeGroup.id, user_id: profile.id, role: 'member' });
    if (insertError) { setError(insertError.code === '42501' ? 'This person’s privacy settings do not allow a group invite from you.' : insertError.message); return; }
    setQuery(''); setResults([]); await loadMembers();
  };

  const removeMember = async (memberId) => {
    if (!activeGroup || (isOwner && memberId === user.id) || (!isOwner && memberId !== user.id)) return;
    const label = memberId === user.id ? 'leave this group' : 'remove this member';
    if (!window.confirm(`Are you sure you want to ${label}?`)) return;
    const { error: deleteError } = await supabase.from('dm_group_members').delete().eq('group_id', activeGroup.id).eq('user_id', memberId);
    if (deleteError) { setError(deleteError.message); return; }
    if (memberId === user.id) { setActiveGroup(null); await loadGroups(null); }
    else await loadMembers();
  };

  const deleteGroup = async () => {
    if (!isOwner || !activeGroup || !window.confirm(`Delete ${activeGroup.name} and its messages for all members?`)) return;
    const { error: deleteError } = await supabase.from('dm_groups').delete().eq('id', activeGroup.id).eq('owner_id', user.id);
    if (deleteError) { setError(deleteError.message); return; }
    setActiveGroup(null); await loadGroups(null);
  };

  const sendMessage = async (event) => {
    event.preventDefault();
    if (!draft.trim() || !activeGroup) return;
    const content = draft.trim(); setDraft('');
    const { error: sendError } = await supabase.from('dm_group_messages').insert({ group_id: activeGroup.id, sender_id: user.id, content });
    if (sendError) { setDraft(content); setError(sendError.message); }
  };

  return <div className="fixed inset-0 z-[180] flex items-center justify-center bg-black/80 p-2 backdrop-blur-md sm:p-6" role="dialog" aria-modal="true" aria-label={t('group_direct_messages')}>
    <section className="flex h-[min(850px,94vh)] max-h-[94vh] w-full max-w-6xl overflow-hidden rounded-2xl border border-white/10 bg-[#10121a] text-white shadow-2xl sm:rounded-3xl">
      <aside className="flex w-72 shrink-0 flex-col border-r border-white/10 bg-[#151720] max-sm:w-20">
        <div className="flex items-center gap-2 border-b border-white/10 p-4"><div className="min-w-0 flex-1 max-sm:hidden"><p className="text-[10px] font-black uppercase tracking-[.18em] text-indigo-200">Messages</p><h2 className="truncate text-lg font-black">Your groups</h2></div><button type="button" onClick={() => setShowCreate(true)} title="Create group" className="rounded-xl bg-indigo-500 p-2.5 text-white hover:bg-indigo-400"><Plus className="h-4 w-4" /></button><button type="button" onClick={onClose} title="Close" className="rounded-xl p-2 text-slate-400 hover:bg-white/10"><X className="h-4 w-4" /></button></div>
        <div className="flex-1 space-y-1 overflow-y-auto p-2">{groups.map((group) => <button key={group.id} type="button" onClick={() => setActiveGroup(group)} className={`flex w-full items-center gap-3 rounded-xl p-2.5 text-left transition ${activeGroup?.id === group.id ? 'bg-indigo-400/15' : 'hover:bg-white/[0.05]'}`}><span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-indigo-400/15 text-indigo-100">{group.avatar_url ? <img src={group.avatar_url} alt="" className="h-full w-full object-cover" /> : <Users className="h-5 w-5" />}</span><span className="min-w-0 max-sm:hidden"><span className="block truncate text-xs font-bold">{group.name}</span><span className="text-[10px] text-slate-500">Group conversation</span></span></button>)}{!groups.length && <p className="p-3 text-center text-[10px] text-slate-500 max-sm:hidden">Create your first group.</p>}</div>
      </aside>
      <main className="flex min-w-0 flex-1 flex-col">
        {error && <div role="alert" className="m-3 rounded-xl border border-rose-400/20 bg-rose-400/10 px-3 py-2 text-xs text-rose-200">{error}<button type="button" onClick={() => setError('')} className="float-right"><X className="h-4 w-4" /></button></div>}
        {activeGroup ? <>
          <header className="flex items-center gap-3 border-b border-white/10 p-4"><span className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-indigo-400/15">{activeGroup.avatar_url ? <img src={activeGroup.avatar_url} alt="" className="h-full w-full object-cover" /> : <Users className="h-5 w-5" />}</span><div className="min-w-0 flex-1"><h3 className="truncate text-sm font-black">{activeGroup.name}</h3><p className="text-[10px] text-slate-500">{members.length} members</p></div>{isOwner && <div className="relative hidden min-w-56 sm:block"><Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Add member by username" className="w-full rounded-xl border border-white/10 bg-black/20 py-2 pl-9 pr-3 text-[10px] text-white" />{results.length > 0 && <div className="absolute right-0 top-full z-20 mt-1 w-full rounded-xl border border-white/10 bg-[#1a1d28] p-1 shadow-xl">{results.map((profile) => <button key={profile.id} type="button" onClick={() => addMember(profile)} disabled={memberIds.has(profile.id)} className="flex w-full items-center gap-2 rounded-lg p-2 text-left text-xs hover:bg-white/10 disabled:opacity-40"><UserPlus className="h-3.5 w-3.5" />@{profile.username}</button>)}</div>}</div>}</header>
          <div className="flex min-h-0 flex-1"><div className="flex min-w-0 flex-1 flex-col"><div className="flex-1 space-y-3 overflow-y-auto p-5">{messages.map((message) => { const author = profiles[message.sender_id]; return <article key={message.id} className="flex gap-3"><img src={author?.avatar_url || appAsset('hangin-icon.png')} alt="" className="h-9 w-9 rounded-full object-cover" /><div className="min-w-0"><p className="text-[11px] font-bold">{displayName(author)} <time className="ml-2 text-[9px] font-normal text-slate-500">{new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time></p><p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-200">{message.content}</p></div></article>; })}{!messages.length && <div className="grid h-full place-content-center text-center text-slate-500"><MessageSquare className="mx-auto mb-3 h-8 w-8" /><p className="text-xs">Start the conversation.</p></div>}</div><form onSubmit={sendMessage} className="flex gap-2 border-t border-white/10 p-3"><input value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={6000} placeholder={`Message ${activeGroup.name}`} className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white outline-none focus:border-indigo-300/40" /><button type="submit" disabled={!draft.trim()} className="rounded-xl bg-indigo-500 px-4 text-white disabled:opacity-40"><Send className="h-4 w-4" /></button></form></div><aside className="hidden w-60 shrink-0 space-y-2 overflow-y-auto border-l border-white/10 p-3 md:block"><p className="px-2 py-2 text-[10px] font-black uppercase tracking-wider text-slate-500">Members</p>{members.map((member) => <div key={member.user_id} className="flex items-center gap-2 rounded-xl p-2 hover:bg-white/[0.04]"><img src={profiles[member.user_id]?.avatar_url || appAsset('hangin-icon.png')} alt="" className="h-8 w-8 rounded-full object-cover" /><span className="min-w-0 flex-1 truncate text-[10px] font-bold">{displayName(profiles[member.user_id])}{member.role === 'owner' && <span className="ml-1 text-indigo-200">Owner</span>}</span>{(isOwner && member.user_id !== user.id) && <button type="button" onClick={() => removeMember(member.user_id)} title="Remove member" className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-400/10 hover:text-rose-300"><UserMinus className="h-3.5 w-3.5" /></button>}</div>)}{isOwner ? <button type="button" onClick={deleteGroup} className="mt-4 w-full rounded-xl border border-rose-300/15 py-2 text-[10px] font-bold text-rose-200 hover:bg-rose-400/10">Delete group for everyone</button> : <button type="button" onClick={() => removeMember(user.id)} className="mt-4 w-full rounded-xl border border-white/10 py-2 text-[10px] font-bold text-slate-400 hover:bg-white/5">Leave group</button>}</aside></div>
        </> : <div className="grid flex-1 place-content-center p-6 text-center"><Users className="mx-auto mb-4 h-10 w-10 text-indigo-200" /><h3 className="text-lg font-black">Group conversations</h3><p className="mt-2 max-w-sm text-xs leading-5 text-slate-400">Create a private group, add friends, and keep your conversation in one place.</p><button type="button" onClick={() => setShowCreate(true)} className="mx-auto mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-4 py-3 text-xs font-black"><Plus className="h-4 w-4" />Create group</button></div>}
      </main>
    </section>
    {showCreate && (
      <div className="fixed inset-0 z-[190] grid max-h-[100dvh] place-items-center overflow-y-auto bg-black/70 p-3">
        <form onSubmit={createGroup} className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-white/10 bg-[#171922] p-5 shadow-2xl">
          <header className="flex items-center">
            <div className="flex-1">
              <p className="text-[10px] font-black uppercase tracking-wider text-indigo-200">{t('new_conversation')}</p>
              <h3 className="mt-1 text-xl font-black">{t('create_group')}</h3>
            </div>
            <button type="button" onClick={() => setShowCreate(false)} className="rounded-lg p-2 text-slate-400 hover:bg-white/10" aria-label={t('close')}><X className="h-4 w-4" /></button>
          </header>
          <div className="mt-4 space-y-4">
            <label className="block text-xs font-bold text-slate-300">
              {t('group_name')}
              <input required maxLength={80} value={groupName} onChange={(event) => setGroupName(event.target.value)} placeholder="Weekend friends" className="mt-2 w-full rounded-xl border border-white/10 bg-black/20 px-3 py-3 text-sm text-white" />
            </label>
            <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-white/15 p-3 text-xs text-slate-300">
              <ImagePlus className="h-5 w-5 text-indigo-200" />
              {groupImage?.name || t('add_group_picture')}
              <input type="file" accept="image/*" onChange={(event) => setGroupImage(event.target.files?.[0] || null)} className="sr-only" />
            </label>
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-slate-500" />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('find_people_by_username')} className="w-full rounded-xl border border-white/10 bg-black/20 py-3 pl-10 pr-3 text-xs text-white" />
              {results.length > 0 && (
                <div className="mt-1 max-h-36 overflow-y-auto rounded-xl border border-white/10 bg-[#10121a] p-1">
                  {results.map((profile) => (
                    <button key={profile.id} type="button" onClick={() => setSelectedIds((ids) => ids.includes(profile.id) ? ids.filter((id) => id !== profile.id) : [...ids, profile.id])} className={`flex w-full items-center gap-2 rounded-lg p-2 text-left text-xs ${selectedIds.includes(profile.id) ? 'bg-indigo-400/15' : 'hover:bg-white/5'}`}>
                      <img src={profile.avatar_url || appAsset('hangin-icon.png')} alt="" className="h-7 w-7 rounded-full object-cover" />
                      <span className="min-w-0 flex-1 truncate">{displayName(profile)} <span className="text-slate-500">@{profile.username}</span></span>
                      <span>{selectedIds.includes(profile.id) ? '✓ Added' : <UserPlus className="h-4 w-4" />}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            {selectedIds.length > 0 && <p className="text-[10px] text-slate-400">{t('people_selected', { count: selectedIds.length })}</p>}
            {error && <p className="text-xs text-rose-300">{error}</p>}
            <footer className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowCreate(false)} className="rounded-xl px-4 py-2.5 text-xs text-slate-400">{t('cancel')}</button>
              <button type="submit" disabled={busy || !groupName.trim()} className="inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-4 py-2.5 text-xs font-black disabled:opacity-50">{busy && <Loader2 className="h-4 w-4 animate-spin" />}{t('create_group')}</button>
            </footer>
          </div>
        </form>
      </div>
    )}
  </div>;
}
