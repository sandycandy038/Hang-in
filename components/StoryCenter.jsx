import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Camera, Check, ChevronLeft, ChevronRight, Heart, Loader2, MessageCircle, Send, Trash2, Upload, X } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { uploadToTelegram } from '../lib/telegramMedia';
import { createStoryReplyText } from '../src/utils/storyReply';

const STORY_AUDIENCES = [
  { id: 'everyone', label: 'Everyone' },
  { id: 'friends', label: 'Friends' },
  { id: 'servers', label: 'People in my servers' },
  { id: 'private', label: 'Only me' },
];
const STORY_EMOJIS = ['❤️', '😍', '🔥', '😂', '👏', '🥰', '😮', '✨'];

export default function StoryCenter({ user, initialAudience = 'everyone', initialUserId = null, onClose }) {
  const [stories, setStories] = useState([]);
  const [likedStories, setLikedStories] = useState(new Set());
  const [audience, setAudience] = useState(initialAudience);
  const [caption, setCaption] = useState('');
  const [mediaFile, setMediaFile] = useState(null);
  const [activeStoryIndex, setActiveStoryIndex] = useState(-1);
  const [reply, setReply] = useState('');
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [friendIds, setFriendIds] = useState(new Set());
  const fileRef = useRef(null);

  const loadStories = useCallback(async () => {
    setLoading(true);
    setError('');
    const { data: friendships } = await supabase.from('friendships').select('user_id, friend_id').eq('status', 'accepted').or(`user_id.eq.${user.id},friend_id.eq.${user.id}`);
    const acceptedFriendIds = new Set((friendships || []).map((friendship) => friendship.user_id === user.id ? friendship.friend_id : friendship.user_id));
    setFriendIds(acceptedFriendIds);
    const { data: rows, error: queryError } = await supabase.from('user_stories').select('*').gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false }).limit(100);
    if (queryError) {
      const missingStoriesTable = queryError.code === 'PGRST205' || /user_stories|schema cache/i.test(queryError.message || '');
      setError(missingStoriesTable
        ? 'Stories database is not set up yet. In Supabase SQL Editor, run supabase/migrations/20261129110000_stories_reactions.sql, then refresh this page.'
        : `Could not load stories: ${queryError.message}`);
      setStories([]);
      setLoading(false);
      return;
    }
    const authorIds = [...new Set((rows || []).map((story) => story.user_id))];
    const { data: profiles } = authorIds.length ? await supabase.from('profiles').select('id, username, avatar_url').in('id', authorIds) : { data: [] };
    const profileById = new Map((profiles || []).map((profile) => [profile.id, profile]));
    const withAuthors = (rows || []).map((story) => ({ ...story, author: profileById.get(story.user_id) || {} }));
    setStories(withAuthors);
    if (initialUserId) {
      const targetIndex = withAuthors.findIndex((story) => story.user_id === initialUserId);
      setActiveStoryIndex(targetIndex);
    }
    if (withAuthors.length) {
      const { data: reactions } = await supabase.from('story_reactions').select('story_id, user_id').in('story_id', withAuthors.map((story) => story.id));
      setLikedStories(new Set((reactions || []).filter((reaction) => reaction.user_id === user.id).map((reaction) => reaction.story_id)));
      setStories(withAuthors.map((story) => ({ ...story, reactions: (reactions || []).filter((reaction) => reaction.story_id === story.id) })));
    } else {
      setLikedStories(new Set());
    }
    setLoading(false);
  }, [user?.id, initialUserId]);

  useEffect(() => { loadStories(); }, [loadStories]);

  const mine = useMemo(() => stories.filter((story) => story.user_id === user?.id), [stories, user?.id]);
  const activeStory = activeStoryIndex >= 0 ? stories[activeStoryIndex] : null;
  const recentStories = stories.filter((story) => story.user_id !== user?.id && friendIds.has(story.user_id));

  const postStory = async (event) => {
    event.preventDefault();
    if (!mediaFile || !user?.id || uploading) return;
    setUploading(true); setError(''); setNotice('');
    try {
      const mediaUrl = await uploadToTelegram(mediaFile);
      const mediaType = mediaFile.type.startsWith('video/') ? 'video' : 'image';
      const { error: insertError } = await supabase.from('user_stories').insert({
        user_id: user.id,
        media_url: mediaUrl,
        media_type: mediaType,
        caption: caption.trim(),
        audience,
      });
      if (insertError) throw insertError;
      setMediaFile(null); setCaption('');
      if (fileRef.current) fileRef.current.value = '';
      setNotice('Your story is live for 24 hours.');
      await loadStories();
    } catch (uploadError) {
      setError(uploadError.message || 'Could not publish this story.');
    } finally {
      setUploading(false);
    }
  };

  const toggleLike = async (story) => {
    setError('');
    const liked = likedStories.has(story.id);
    const result = liked
      ? await supabase.from('story_reactions').delete().eq('story_id', story.id).eq('user_id', user.id)
      : await supabase.from('story_reactions').insert({ story_id: story.id, user_id: user.id, emoji: '❤️' });
    if (result.error) { setError(`Could not react: ${result.error.message}`); return; }
    setLikedStories((current) => { const next = new Set(current); liked ? next.delete(story.id) : next.add(story.id); return next; });
    setStories((current) => current.map((item) => item.id === story.id ? { ...item, reactions: liked ? (item.reactions || []).filter((reaction) => reaction.user_id !== user.id) : [...(item.reactions || []), { user_id: user.id, emoji: '❤️' }] } : item));
  };

  const sendReply = async (event) => {
    event.preventDefault();
    if (!activeStory || !reply.trim() || activeStory.user_id === user.id) return;
    const storyDescription = activeStory.caption?.trim() || (activeStory.media_type === 'video' ? 'Video story' : 'Photo story');
    const text = createStoryReplyText({ storyId: activeStory.id, author: activeStory.author?.username || 'Member', mediaUrl: activeStory.media_url, mediaType: activeStory.media_type, caption: storyDescription, reply: reply.trim() });
    const { error: replyError } = await supabase.from('direct_messages').insert({ sender_id: user.id, receiver_id: activeStory.user_id, text });
    if (replyError) setError(`Could not send the story reply: ${replyError.message}`);
    else { setReply(''); setNotice('Story reply sent in DMs.'); }
  };

  const deleteStory = async (story) => {
    const { error: deleteError } = await supabase.from('user_stories').delete().eq('id', story.id).eq('user_id', user.id);
    if (deleteError) setError(`Could not delete story: ${deleteError.message}`);
    else { setActiveStoryIndex(-1); await loadStories(); }
  };

  const moveStory = (step) => setActiveStoryIndex((index) => Math.max(0, Math.min(stories.length - 1, index + step)));

  return <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/80 p-3 backdrop-blur-md sm:p-6" role="dialog" aria-modal="true" aria-labelledby="story-center-title">
    <section className="flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-white/10 bg-[#11131d] shadow-2xl">
      <header className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4 sm:px-7"><div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-fuchsia-400/15 text-fuchsia-200"><BookOpen className="h-5 w-5" /></span><div><h2 id="story-center-title" className="text-lg font-black text-white">Stories</h2><p className="text-xs text-slate-400">Photos and videos disappear after 24 hours.</p></div></div><button type="button" onClick={onClose} aria-label="Close stories" className="rounded-xl p-2 text-slate-400 hover:bg-white/10 hover:text-white"><X className="h-5 w-5" /></button></header>
      <div className="grid min-h-0 flex-1 gap-0 overflow-y-auto lg:grid-cols-[minmax(0,1fr)_340px] lg:overflow-hidden">
        <div className="min-h-0 overflow-y-auto p-5 sm:p-7 lg:border-r lg:border-white/10">
          <form onSubmit={postStory} className="rounded-2xl border border-fuchsia-300/15 bg-gradient-to-br from-fuchsia-400/[0.09] to-indigo-400/[0.04] p-4"><div className="flex items-center gap-2"><Camera className="h-4 w-4 text-fuchsia-200" /><h3 className="text-sm font-extrabold text-white">Share a story</h3></div><div className="mt-3 grid gap-2 sm:grid-cols-[1fr_180px]"><label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-white/15 bg-black/15 px-3 py-3 text-xs font-bold text-slate-300 hover:border-fuchsia-300/40"><Upload className="h-4 w-4 text-fuchsia-200" /><span className="min-w-0 truncate">{mediaFile?.name || 'Choose photo or video'}</span><input ref={fileRef} type="file" accept="image/*,video/*" onChange={(event) => setMediaFile(event.target.files?.[0] || null)} className="sr-only" /></label><select value={audience} onChange={(event) => setAudience(event.target.value)} className="rounded-xl border border-white/10 bg-[#0c0d13] px-3 py-3 text-xs font-bold text-white">{STORY_AUDIENCES.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}</select></div><div className="mt-2 flex gap-2"><input value={caption} onChange={(event) => setCaption(event.target.value)} maxLength={240} placeholder="Add a caption (optional)" className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/15 px-3 py-2.5 text-xs text-white placeholder:text-slate-500" /><button type="submit" disabled={!mediaFile || uploading} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-fuchsia-500 to-indigo-500 px-4 py-2.5 text-xs font-black text-white disabled:opacity-40">{uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}Post</button></div><p className="mt-2 text-[10px] text-slate-500">Supported photos and videos are limited to Telegram’s 20 MB display limit.</p></form>
          {notice && <p role="status" className="mt-3 rounded-xl border border-emerald-300/15 bg-emerald-300/[0.07] px-3 py-2.5 text-xs text-emerald-100">{notice}</p>}
          {error && <p role="alert" className="mt-3 rounded-xl border border-rose-300/15 bg-rose-300/[0.07] px-3 py-2.5 text-xs text-rose-100">{error}</p>}
          <div className="mt-6"><div className="mb-3 flex items-center justify-between"><h3 className="text-xs font-black uppercase tracking-wider text-slate-400">Your stories</h3><span className="text-[10px] text-slate-500">{mine.length}</span></div>{mine.length ? <div className="flex gap-3 overflow-x-auto pb-2">{mine.map((story) => <button key={story.id} type="button" onClick={() => setActiveStoryIndex(stories.findIndex((item) => item.id === story.id))} className="group w-24 shrink-0 text-left"><span className="block rounded-2xl bg-gradient-to-br from-fuchsia-500 via-indigo-500 to-cyan-400 p-[2px]"><span className="block h-32 overflow-hidden rounded-[14px] bg-[#090a10]">{story.media_type === 'video' ? <video src={story.media_url} muted className="h-full w-full object-cover" /> : <img src={story.media_url} alt="" className="h-full w-full object-cover transition group-hover:scale-105" />}</span></span><span className="mt-1 block truncate text-[10px] text-slate-400">{new Date(story.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span></button>)}</div> : <p className="rounded-xl border border-dashed border-white/10 px-4 py-6 text-center text-xs text-slate-500">You haven’t posted a story yet.</p>}</div>
          <div className="mt-7"><div className="mb-3 flex items-center justify-between"><h3 className="text-xs font-black uppercase tracking-wider text-slate-400">Recent stories · friends</h3><button type="button" onClick={loadStories} className="text-[10px] font-bold text-indigo-300 hover:text-white">Refresh</button></div>{loading ? <div className="flex justify-center py-10"><Loader2 className="h-5 w-5 animate-spin text-indigo-300" /></div> : recentStories.length ? <div className="flex gap-3 overflow-x-auto pb-2">{recentStories.map((story) => <button key={story.id} type="button" onClick={() => setActiveStoryIndex(stories.findIndex((item) => item.id === story.id))} className="group w-24 shrink-0 text-left"><span className="block rounded-2xl bg-gradient-to-br from-amber-300 via-fuchsia-500 to-indigo-500 p-[2px]"><span className="block h-32 overflow-hidden rounded-[14px] bg-[#090a10]">{story.media_type === 'video' ? <video src={story.media_url} muted className="h-full w-full object-cover" /> : <img src={story.media_url} alt="" className="h-full w-full object-cover transition group-hover:scale-105" />}</span></span><span className="mt-1 block truncate text-[10px] font-bold text-slate-300">{story.author?.username || 'Member'}</span></button>)}</div> : !error && <p className="rounded-xl border border-dashed border-white/10 px-4 py-8 text-center text-xs text-slate-500">No friend stories to show yet.</p>}</div>
        </div>
        <aside className="min-h-0 overflow-y-auto border-t border-white/10 bg-black/10 p-5 sm:p-6 lg:border-l-0 lg:border-t-0"><h3 className="text-xs font-black uppercase tracking-wider text-slate-400">Story privacy</h3><p className="mt-2 text-xs leading-5 text-slate-500">Choose who can see each story before you post it. Private stories are visible only to you.</p><div className="mt-4 space-y-2">{STORY_AUDIENCES.map((option, index) => <div key={option.id} className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.025] p-3"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/[0.05] text-[10px] font-black text-slate-400">{index + 1}</span><span className="text-xs font-bold text-slate-200">{option.label}</span></div>)}</div><div className="mt-5 rounded-xl border border-indigo-300/10 bg-indigo-300/[0.04] p-3 text-[10px] leading-5 text-slate-400"><Check className="mr-1 inline h-3 w-3 text-emerald-300" />Stories expire automatically from the feed after 24 hours.</div></aside>
      </div>
    </section>
    {activeStory && <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/90 p-3 backdrop-blur-sm sm:p-6"><section className="relative grid max-h-[92vh] w-full max-w-4xl overflow-hidden rounded-2xl border border-white/10 bg-[#11131d] shadow-2xl md:grid-cols-[minmax(0,1fr)_300px]"><button type="button" onClick={() => setActiveStoryIndex(-1)} className="absolute right-3 top-3 z-10 rounded-lg bg-black/50 p-2 text-white hover:bg-black/75" aria-label="Close story"><X className="h-5 w-5" /></button><div className="relative flex min-h-[45vh] items-center justify-center bg-black md:min-h-[70vh]">{activeStory.media_type === 'video' ? <video src={activeStory.media_url} controls autoPlay playsInline className="max-h-[82vh] max-w-full object-contain" /> : <img src={activeStory.media_url} alt="Story" className="max-h-[82vh] max-w-full object-contain" />}<button type="button" onClick={() => moveStory(-1)} disabled={activeStoryIndex === 0} className="absolute left-3 rounded-full bg-black/45 p-2 text-white disabled:opacity-20"><ChevronLeft className="h-5 w-5" /></button><button type="button" onClick={() => moveStory(1)} disabled={activeStoryIndex >= stories.length - 1} className="absolute right-3 rounded-full bg-black/45 p-2 text-white disabled:opacity-20"><ChevronRight className="h-5 w-5" /></button></div><div className="flex min-h-0 flex-col p-5"><div className="flex items-center gap-3 border-b border-white/10 pb-4"><img src={activeStory.author?.avatar_url || '/hangin-icon.png'} alt="" className="h-10 w-10 rounded-full object-cover" /><div className="min-w-0 flex-1"><p className="truncate text-sm font-extrabold text-white">{activeStory.author?.username || 'Member'}</p><p className="text-[10px] text-slate-500">{new Date(activeStory.created_at).toLocaleString()}</p></div>{activeStory.user_id === user.id && <button type="button" onClick={() => deleteStory(activeStory)} className="rounded-lg p-2 text-slate-500 hover:bg-rose-400/10 hover:text-rose-300" title="Delete story"><Trash2 className="h-4 w-4" /></button>}</div><p className="mt-4 min-h-10 whitespace-pre-wrap text-sm leading-6 text-slate-200">{activeStory.caption}</p><div className="mt-auto border-t border-white/10 pt-4"><div className="flex items-center justify-between"><span className="text-xs font-bold text-slate-400">{activeStory.reactions?.length || 0} reactions</span><button type="button" onClick={() => toggleLike(activeStory)} className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-extrabold ${likedStories.has(activeStory.id) ? 'border-rose-300/30 bg-rose-300/10 text-rose-200' : 'border-white/10 bg-white/[0.04] text-slate-200'}`}><Heart className="h-4 w-4" fill={likedStories.has(activeStory.id) ? 'currentColor' : 'none'} />{likedStories.has(activeStory.id) ? 'Liked' : 'Like'}</button></div>{activeStory.user_id !== user.id && <form onSubmit={sendReply} className="mt-3 flex gap-2"><input value={reply} onChange={(event) => setReply(event.target.value)} maxLength={500} placeholder="Reply in a private message…" className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/20 px-3 py-2.5 text-xs text-white placeholder:text-slate-500" /><button type="submit" disabled={!reply.trim()} title="Send private reply" className="rounded-xl bg-indigo-500 p-2.5 text-white disabled:opacity-40"><MessageCircle className="h-4 w-4" /></button></form>}{notice && <p className="mt-2 text-[10px] text-emerald-300">{notice}</p>}{error && <p className="mt-2 text-[10px] text-rose-300">{error}</p>}</div></div></section></div>}
  </div>;
}
