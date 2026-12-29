import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Link, NavLink, useNavigate, useParams, useLocation } from 'react-router-dom';
import { Compass, MessageSquare, ShieldAlert, PlusCircle, LogIn, Settings, Link2, ShoppingBag, Coins, X, Check, Sparkles, Heart, BookOpen, Bot, Users, Bell, UserRound } from 'lucide-react';
import { supabase } from './supabaseClient';
import { ThemeProvider, useTheme } from './context/ThemeContext';

// الاستدعاءات الخاصة بالصفحات والمكونات
import Explore from './pages/Explore';
import HangView from './pages/HangView';
import DirectMessages from './pages/DirectMessages';
import ClassifiedAdmin from './pages/ClassifiedAdmin';
import Auth from './pages/Auth';
import Profile from './pages/Profile';
import InviteLanding from './pages/InviteLanding';
import CreateHangModal from './components/CreateHangModal';
import JoinHangModal from './components/JoinHangModal'; 
import SettingsModal from './components/SettingsModal';
import { AVATAR_SHOP } from './data/avatarShop';
import StoryCenter from './components/StoryCenter';
import ServerBotsPanel from './components/ServerBotsPanel';
import SiteAdminConsole from './components/SiteAdminConsole';
import DirectCall from './components/DirectCall';
import { isPenaltyActive } from './utils/penaltyUtils';
import { useTranslation } from 'react-i18next';
import NotificationCenter from './components/NotificationCenter';
import VerifiedBadge from './components/VerifiedBadge';
import GroupDMCenter from './components/GroupDMCenter';
import WhatsNewModal from './components/WhatsNewModal';
import { isWebsiteOwner } from './utils/roles';

const WHATS_NEW_VERSION = '2026-11-profile-music-group-privacy';

function AvatarShop({ userId, userProfile, onClose, onUpdated }) {
  const [category, setCategory] = useState('All');
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');
  const [savingWishlistId, setSavingWishlistId] = useState('');
  const isOwner = isWebsiteOwner(userProfile?.role);
  const points = Number(userProfile?.hangin_points || 0);
  const inventory = userProfile?.social_links?.profile_inventory || [];
  const owned = new Set(isOwner ? AVATAR_SHOP.map((item) => item.id) : inventory);
  const wishlist = Array.isArray(userProfile?.social_links?.profile_wishlist) ? userProfile.social_links.profile_wishlist.map((entry) => typeof entry === 'string' ? entry : entry?.id).filter(Boolean) : [];
  const tabs = ['All', ...new Set(AVATAR_SHOP.map((item) => item.category))];
  const visible = category === 'All' ? AVATAR_SHOP : AVATAR_SHOP.filter((item) => item.category === category);

  const buy = async (item) => {
    if (!userId || busy) return;
    setBusy(item.id); setNotice('');
    const { data, error } = await supabase.rpc('purchase_avatar_decoration', { p_decoration_id: item.id });
    if (error) setNotice(error.message.includes('insufficient') ? 'You need more points for this decoration.' : `Purchase failed: ${error.message}`);
    else {
      const result = Array.isArray(data) ? data[0] : data;
      setNotice(`${item.name} added to your collection!`);
      onUpdated({ hangin_points: result?.points, social_links: { ...(userProfile?.social_links || {}), profile_inventory: result?.inventory || [...inventory, item.id] } });
    }
    setBusy('');
  };

  const equip = async (item) => {
    const social_links = { ...(userProfile?.social_links || {}), avatar_decoration: item.id, profile_inventory: inventory };
    setBusy(item.id); setNotice('');
    const { error } = await supabase.from('profiles').update({ social_links }).eq('id', userId);
    if (error) setNotice(`Could not equip decoration: ${error.message}`);
    else { setNotice(`${item.name} equipped!`); onUpdated({ social_links }); }
    setBusy('');
  };

  const toggleWishlist = async (item) => {
    const nextWishlist = wishlist.includes(item.id) ? wishlist.filter((id) => id !== item.id) : [...wishlist, item.id];
    setSavingWishlistId(item.id);
    const social_links = { ...(userProfile?.social_links || {}), profile_wishlist: nextWishlist };
    const { error } = await supabase.from('profiles').update({ social_links }).eq('id', userId);
    if (error) setNotice(`Could not update wishlist: ${error.message}`);
    else {
      onUpdated({ social_links });
      setNotice(wishlist.includes(item.id) ? 'Removed from wishlist.' : 'Added to wishlist.');
    }
    setSavingWishlistId('');
  };

  return <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-3 backdrop-blur-md sm:p-6" role="dialog" aria-modal="true" aria-labelledby="avatar-shop-title">
    <section className="max-h-[92vh] w-full max-w-5xl overflow-hidden rounded-3xl border border-white/10 bg-[#11131d] shadow-2xl">
      <header className="flex items-center justify-between gap-4 border-b border-white/10 bg-gradient-to-r from-indigo-500/15 via-fuchsia-500/10 to-transparent px-5 py-4 sm:px-7">
        <div className="flex items-center gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-400/15 text-indigo-200"><ShoppingBag className="h-5 w-5" /></span><div><h2 id="avatar-shop-title" className="text-lg font-black text-white">Avatar Decoration Shop</h2><p className="text-xs text-slate-400">Collect a frame, then equip it on your profile.</p></div></div>
        <div className="flex items-center gap-3"><span className="inline-flex items-center gap-2 rounded-xl border border-amber-300/20 bg-amber-300/10 px-3 py-2 text-xs font-extrabold text-amber-100"><Coins className="h-4 w-4" />{isOwner ? '∞ points' : `${points.toLocaleString()} pts`}</span><button type="button" onClick={onClose} aria-label="Close shop" className="rounded-xl p-2 text-slate-400 hover:bg-white/10 hover:text-white"><X className="h-5 w-5" /></button></div>
      </header>
      <div className="max-h-[calc(92vh-76px)] overflow-y-auto p-5 sm:p-7">
        <div className="mb-5 flex flex-wrap gap-2">{tabs.map((tab) => <button key={tab} type="button" onClick={() => setCategory(tab)} className={`rounded-full border px-4 py-2 text-xs font-bold transition ${category === tab ? 'border-indigo-300/50 bg-indigo-400/20 text-white' : 'border-white/10 bg-white/[0.03] text-slate-400 hover:text-white'}`}>{tab}</button>)}</div>
        {notice && <p role="status" className="mb-4 rounded-xl border border-indigo-300/20 bg-indigo-400/10 px-4 py-3 text-sm text-indigo-100">{notice}</p>}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{visible.map((item) => <article key={item.id} className="group overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.055] to-white/[0.015] p-4 transition hover:-translate-y-0.5 hover:border-indigo-300/30">
          <div className="flex h-32 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-400/10 via-fuchsia-300/5 to-slate-900/40"><img src={item.src} alt="" className="h-28 w-28 object-contain drop-shadow-xl transition-transform group-hover:scale-110" /></div>
          <div className="mt-3 flex items-start justify-between gap-2"><div><h3 className="text-sm font-extrabold text-white">{item.name}</h3><p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">{item.category}</p></div><div className="flex items-center gap-2">{owned.has(item.id) && <span className="rounded-full bg-emerald-300/10 px-2 py-1 text-[9px] font-black text-emerald-200">OWNED</span>}<button type="button" onClick={() => toggleWishlist(item)} disabled={savingWishlistId === item.id} aria-label={wishlist.includes(item.id) ? 'Remove from wishlist' : 'Add to wishlist'} title={wishlist.includes(item.id) ? 'Remove from wishlist' : 'Add to wishlist'} className={`rounded-lg p-2 transition ${wishlist.includes(item.id) ? 'bg-rose-400/15 text-rose-300' : 'bg-white/[0.04] text-slate-400 hover:bg-rose-400/10 hover:text-rose-200'}`}><Heart className="h-4 w-4" fill={wishlist.includes(item.id) ? 'currentColor' : 'none'} /></button></div></div>
          {owned.has(item.id) ? <button type="button" onClick={() => equip(item)} disabled={busy === item.id || userProfile?.social_links?.avatar_decoration === item.id} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.05] py-2.5 text-xs font-bold text-slate-100 hover:bg-white/10 disabled:opacity-50">{userProfile?.social_links?.avatar_decoration === item.id ? <><Check className="h-4 w-4" />Equipped</> : <><Sparkles className="h-4 w-4" />Equip</>}</button> : <button type="button" onClick={() => buy(item)} disabled={!!busy || (!isOwner && points < item.price)} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-fuchsia-500 py-2.5 text-xs font-extrabold text-white shadow-lg shadow-indigo-950/40 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"><Coins className="h-4 w-4" />{busy === item.id ? 'Buying…' : item.price.toLocaleString()}</button>}
        </article>)}</div>
        <p className="mt-5 text-center text-xs text-slate-500">Earn 10 points for every 100 messages you send in servers.</p>
      </div>
    </section>
  </div>;
}

function UserProfileRoute({ user, onLogout }) {
  const { userId, hangId } = useParams();
  return <Profile user={user} onLogout={onLogout} viewUserId={userId} viewHangId={hangId} />;
}

function MainLayout() {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const isHangChatRoute = /^\/hang\/[^/]+$/.test(location.pathname);

  const [session, setSession] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [hangsList, setHangsList] = useState([]);
  const [unreadDmsCount, setUnreadDmsCount] = useState(0);

  // حالات فتح النوافذ المنبثقة
  const [isAddChoiceOpen, setIsAddChoiceOpen] = useState(false);
  const [isCreateHangOpen, setIsCreateHangOpen] = useState(false);
  const [isJoinHangOpen, setIsJoinHangOpen] = useState(false);
  const [isBotCreatorOpen, setIsBotCreatorOpen] = useState(false);
  const [isGroupDMOpen, setIsGroupDMOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isWhatsNewOpen, setIsWhatsNewOpen] = useState(false);
  const [isAvatarShopOpen, setIsAvatarShopOpen] = useState(false);
  const [isPresenceMenuOpen, setIsPresenceMenuOpen] = useState(false);
  const [isStoriesOpen, setIsStoriesOpen] = useState(false);
  const [storyTargetUserId, setStoryTargetUserId] = useState(null);
  const openStoriesFor = (targetUserId) => { setStoryTargetUserId(targetUserId || null); setIsStoriesOpen(true); };

  useEffect(() => {
    const userId = session?.user?.id;
    if (!userId || userProfile?.id !== userId) return;
    const seenKey = `hangin_whats_new:${userId}:${WHATS_NEW_VERSION}`;
    if (window.localStorage.getItem(seenKey) !== 'seen') setIsWhatsNewOpen(true);
  }, [session?.user?.id, userProfile?.id]);

  const closeWhatsNew = () => {
    const userId = session?.user?.id;
    if (userId) window.localStorage.setItem(`hangin_whats_new:${userId}:${WHATS_NEW_VERSION}`, 'seen');
    setIsWhatsNewOpen(false);
  };

  const logoUrl = `${import.meta.env.BASE_URL}${theme.mode === 'dark' ? 'whitelogo.png' : 'hangin-icon.png'}`;

  useEffect(() => {
    // 1️⃣ جلب ألسيشن الحالي وقائمته
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session?.user) {
        fetchUserProfile(session.user.id);
        fetchUserHangs(session.user.id);
        fetchUnreadDms(session.user.id);
      }
    });

    // 2️⃣ الاستماع لتغيرات حالة التسجيل
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setSession(session);
      if (session?.user) {
        fetchUserProfile(session.user.id);
        fetchUserHangs(session.user.id);
        fetchUnreadDms(session.user.id);
        // Supabase may emit SIGNED_IN again when a background tab resumes.
        // Only leave the auth screen after an actual sign-in; keep the current
        // server, DM, profile, or settings route when returning to the tab.
        if (event === 'SIGNED_IN' && location.pathname === '/auth') navigate('/');
      } else {
        setUserProfile(null);
        setHangsList([]);
        setUnreadDmsCount(0);
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate, location.pathname]);

  // 📡 الاشتراك في التحديثات اللحظية (Realtime) لجدول الأعضاء والسيرفرات والرسائل
  useEffect(() => {
    if (!session?.user?.id) return;

    const userId = session.user.id;

    // استماع لتغيرات الانضمام أو المغادرة للسيرفرات
    const hangsChannel = supabase
      .channel('public:hang_members_changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'hang_members', filter: `user_id=eq.${userId}` },
        () => fetchUserHangs(userId)
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'hangs' },
        () => fetchUserHangs(userId)
      )
      .subscribe();

    // استماع للرسائل المباشرة الجديدة وحساب التنبيهات
    const dmsChannel = supabase
      .channel('public:direct_messages_changes')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'direct_messages', filter: `receiver_id=eq.${userId}` },
        () => fetchUnreadDms(userId)
      )
      .subscribe();

    const profileChannel = supabase
      .channel(`public:profile_points:${userId}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'profiles', filter: `id=eq.${userId}` }, () => fetchUserProfile(userId))
      .subscribe();

    return () => {
      supabase.removeChannel(hangsChannel);
      supabase.removeChannel(dmsChannel);
      supabase.removeChannel(profileChannel);
    };
  }, [session?.user?.id]);

  // 🚀 جلب الهانجات التي تملكها + الهانجات المنضم إليها
  const fetchUserHangs = async (userId) => {
    if (!userId) {
      setHangsList([]);
      return;
    }
    try {
      // 1️⃣ جلب الهانجات التي أنشأتها وتملكها مباشرة
      const { data: ownedData, error: ownedError } = await supabase
        .from('hangs')
        .select('*')
        .eq('owner_id', userId);

      if (ownedError) console.error("Error fetching owned hangs:", ownedError);

      // 2️⃣ جلب الهانجات التي أنت عضو فيها من جدول الأعضاء
      const { data: memberData, error: memberError } = await supabase
        .from('hang_members')
        .select('hangs(*)')
        .eq('user_id', userId);

      if (memberError) console.error("Error fetching member hangs:", memberError);

      let joinedHangs = [];
      if (memberData) {
        joinedHangs = memberData.map(item => item.hangs).filter(Boolean);
      }

      // 3️⃣ دمج القائمتين وحذف أي تكرار بناءً على الـ ID
      const hangsMap = new Map();
      [...(ownedData || []), ...joinedHangs].forEach(hang => {
        if (hang && hang.id) {
          hangsMap.set(hang.id, hang);
        }
      });

      setHangsList(Array.from(hangsMap.values()));

    } catch (err) {
      console.error("Error fetching user hangs:", err);
    }
  };

  // 📩 جلب عدد الرسائل غير المقروءة
  const fetchUnreadDms = async (userId) => {
    try {
      const { count, error } = await supabase
        .from('direct_messages')
        .select('*', { count: 'exact', head: true })
        .eq('receiver_id', userId)
        .eq('is_read', false);

      if (!error && count !== null) {
        setUnreadDmsCount(count);
      }
    } catch (err) {
      console.error("Error fetching unread DMs count:", err);
    }
  };

  const fetchUserProfile = async (userId) => {
    try {
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();
      if (data) setUserProfile(data);
    } catch (err) {
      console.error("Error fetching profile:", err);
    }
  };

  const handleHangAdded = () => {
    if (session?.user) {
      fetchUserHangs(session.user.id);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setIsSettingsOpen(false);
    setIsGroupDMOpen(false);
    setSession(null);
    setUserProfile(null);
    setHangsList([]);
    setUnreadDmsCount(0);
    navigate('/auth');
  };

  const updatePresence = async (presence) => {
    if (!session?.user?.id) return;
    const social_links = { ...(userProfile?.social_links || {}), presence_status: presence };
    const { error } = await supabase.from('profiles').update({ social_links }).eq('id', session.user.id);
    if (error) return alert(`Could not update status: ${error.message}`);
    setUserProfile((current) => ({ ...current, social_links }));
    window.dispatchEvent(new Event('hangin-profile-updated'));
    setIsPresenceMenuOpen(false);
  };

  return (
    <div 
      className="h-dvh min-h-0 flex flex-col overflow-hidden font-sans transition-colors duration-300"
      style={{ backgroundColor: theme.bgPrimary, color: theme.textColor }}
    >
      
      {/* Header */}
      <header 
        className="site-header h-16 shrink-0 border-b px-6 flex items-center justify-between sticky top-0 z-40 shadow-md backdrop-blur-md transition-colors duration-300"
        style={{ 
          backgroundColor: `${theme.bgSecondary}e6`, 
          borderColor: 'rgba(255, 255, 255, 0.1)' 
        }}
      >
        <Link to="/" className="flex items-center gap-3 group">
          <div className="w-10 h-10 rounded-full border-2 border-slate-600 bg-black/20 overflow-hidden flex items-center justify-center p-0.5 group-hover:border-slate-300 transition-all shadow-md">
            <img src={logoUrl} alt="HangIn Logo" className={`h-full w-full rounded-full object-contain ${theme.mode === 'dark' ? 'brightness-0 invert' : ''}`} />
          </div>
          <div className="flex flex-col">
            <span className="text-xl font-extrabold tracking-wide text-white group-hover:opacity-80 transition-opacity">
              HangIn
            </span>
            <span className="text-[9px] text-slate-400 font-bold -mt-1 tracking-widest uppercase">
              Raccoon Network
            </span>
          </div>
        </Link>

        {/* Navigation Links */}
        <nav className="site-nav flex items-center gap-2">
          <NavLink 
            to="/" 
            className={({ isActive }) => `flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
              isActive ? 'bg-white/10 text-white border border-white/20' : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <Compass className="w-4 h-4" />
            <span>{t('explore')}</span>
          </NavLink>

          <NavLink 
            to="/dms" 
            className={({ isActive }) => `flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all relative ${
              isActive ? 'bg-white/10 text-white border border-white/20' : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            <span>{t('dms')}</span>
            {unreadDmsCount > 0 && (
              <span className="ml-1 bg-red-500 text-white text-[10px] font-black px-1.5 py-0.5 rounded-full animate-pulse">
                {unreadDmsCount > 99 ? '99+' : unreadDmsCount}
              </span>
            )}
          </NavLink>

          {['Admin', 'Owner'].includes(userProfile?.role) && <NavLink 
            to="/classified-admin" 
            className={({ isActive }) => `flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold transition-all ${
              isActive ? 'bg-red-950/60 text-red-400 border border-red-800' : 'text-slate-500 hover:text-red-400 hover:bg-red-950/30'
            }`}
          >
            <ShieldAlert className="w-4 h-4 text-red-500" />
            <span>{t('classified')}</span>
          </NavLink>}
          {['Admin', 'Owner'].includes(userProfile?.role) && <NavLink
            to="/site-admin"
            className={({ isActive }) => `flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold transition-all ${isActive ? 'bg-indigo-400/15 text-indigo-100 border border-indigo-300/20' : 'text-slate-400 hover:text-white hover:bg-white/5'}`}
          ><ShieldAlert className="h-4 w-4" /><span>{t('site_admin')}</span></NavLink>}
        </nav>

        {/* Controls */}
        <div className="site-controls flex items-center gap-3">
          {session && <NotificationCenter userId={session.user.id} />}
          {session && <button type="button" onClick={() => { fetchUserProfile(session.user.id); setIsStoriesOpen(true); }} className="inline-flex items-center gap-2 rounded-xl border border-fuchsia-300/15 bg-fuchsia-300/[0.07] px-3 py-2.5 text-xs font-extrabold text-fuchsia-100 transition hover:border-fuchsia-200/30 hover:bg-fuchsia-300/15" title="Stories"><BookOpen className="h-4 w-4" /><span className="hidden sm:inline">Stories</span></button>}
          {session && <button type="button" onClick={() => { fetchUserProfile(session.user.id); setIsAvatarShopOpen(true); }} className="inline-flex items-center gap-2 rounded-xl border border-amber-300/15 bg-amber-300/[0.07] px-3 py-2.5 text-xs font-extrabold text-amber-100 transition hover:border-amber-200/30 hover:bg-amber-300/15" title="Avatar decoration shop"><ShoppingBag className="h-4 w-4" /><span className="hidden sm:inline">Shop</span><span className="rounded-md bg-black/20 px-1.5 py-0.5 tabular-nums">{isWebsiteOwner(userProfile?.role) ? '∞' : Number(userProfile?.hangin_points || 0).toLocaleString()}</span></button>}
          <button 
            onClick={() => setIsSettingsOpen(true)}
            className="p-2.5 rounded-xl bg-white/5 border border-white/10 hover:bg-white/15 transition-all text-slate-300 hover:text-white"
            title="إعدادات التطبيق"
          >
            <Settings className="w-5 h-5" />
          </button>

          {session ? (
            <div className="relative flex items-center gap-2 border-l border-white/10 pl-4">
              <Link to="/profile" className="flex items-center gap-3 group">
              <div className="text-right hidden md:block">
                <p className="text-sm font-bold text-slate-200 group-hover:text-slate-400 transition-colors">
                  {userProfile?.full_name || userProfile?.display_name || userProfile?.username || session.user?.email?.split('@')[0] || 'User'} <VerifiedBadge profile={userProfile} size="h-3.5 w-3.5" />
                </p>
                <p className="text-xs text-slate-400 font-semibold">{userProfile?.role || 'Member'}</p>
              </div>
              <div 
                className="relative w-10 h-10 rounded-full border-2 flex items-center justify-center overflow-hidden transition-all"
                style={{ borderColor: theme.accentColor }}
              >
                <img src={userProfile?.avatar_url || logoUrl} alt="Avatar" className="w-full h-full object-cover" />
                <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-[#15151c]" style={{ backgroundColor: ({ online: '#43b581', idle: '#faa61a', dnd: '#f04747', offline: '#747f8d' })[userProfile?.social_links?.presence_status || 'online'] }} />
              </div>
              </Link>
              <button type="button" onClick={() => setIsPresenceMenuOpen((open) => !open)} className="absolute bottom-0 right-0 z-10 h-5 w-5 rounded-full" title="Change your status" aria-label="Change your status" />
              {isPresenceMenuOpen && <div className="absolute right-0 top-12 z-[70] w-48 rounded-2xl border border-white/10 bg-[#171922] p-2 shadow-2xl">{[{ id: 'online', label: 'Online', color: '#43b581' }, { id: 'idle', label: 'Idle', color: '#faa61a' }, { id: 'dnd', label: 'Do not disturb', color: '#f04747' }, { id: 'offline', label: 'Offline', color: '#747f8d' }].map((item) => <button key={item.id} type="button" onClick={() => updatePresence(item.id)} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs font-bold text-slate-200 hover:bg-white/[0.06]"><span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />{item.label}</button>)}</div>}
            </div>
          ) : (
            <Link 
              to="/auth" 
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-white font-extrabold text-xs transition-all shadow-md hover:opacity-90"
              style={{ backgroundColor: theme.accentColor }}
            >
              <LogIn className="w-4 h-4" />
              <span>{t('sign_in')}</span>
            </Link>
          )}
        </div>
      </header>

      {/* Main Layout */}
      <div className="site-main-layout flex min-h-0 flex-1 overflow-hidden">
        
        {/* Sidebar (الشريط الجانبي للـ Hangs - يظهر فقط إذا كان هناك session للمستخدم) */}
        {session && (
          <aside 
            className="site-hangs-sidebar w-20 shrink-0 border-r flex flex-col items-center py-4 gap-4 overflow-y-auto transition-colors duration-300"
            style={{ 
              backgroundColor: theme.bgSecondary, 
              borderColor: 'rgba(255, 255, 255, 0.08)' 
            }}
          >
            {hangsList.map((h) => (
              <Link 
                key={h.id}
                to={`/hang/${h.id}`} 
                className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center font-bold text-xl hover:rounded-xl hover:bg-white/15 transition-all group relative flex-shrink-0 overflow-hidden"
              >
                {h.icon_url || h.icon ? (
                  <img src={h.icon_url || h.icon} alt={h.name} className="w-full h-full object-cover rounded-2xl" />
                ) : (
                  <span>{h.name?.substring(0, 2).toUpperCase() || '🦝'}</span>
                )}
                <span className="absolute left-20 bg-slate-900 border border-slate-700 text-white text-xs px-2.5 py-1 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-50 shadow-xl pointer-events-none">
                  {h.name}
                </span>
              </Link>
            ))}

            {/* زر الخيارات + (New Hang or Join Hang) */}
            <button 
              onClick={() => setIsAddChoiceOpen(true)}
              className="w-12 h-12 rounded-2xl border-2 border-dashed border-slate-700 text-slate-500 hover:border-white/50 hover:text-white flex items-center justify-center transition-all mt-auto flex-shrink-0"
              title="Create or Join a Hang"
            >
              <PlusCircle className="w-6 h-6" />
            </button>
          </aside>
        )}

        {/* Content Area */}
        <main className={`site-content min-h-0 flex-1 ${isHangChatRoute ? 'overflow-hidden' : 'overflow-y-auto'}`}>
          <Routes>
            <Route path="/" element={<Explore logo={logoUrl} onHangJoined={handleHangAdded} />} />
            <Route path="/hang/:hangId" element={<HangView user={session?.user} userProfile={userProfile} onLeave={handleHangAdded} onOpenStories={openStoriesFor} />} />
            <Route path="/dms" element={<DirectMessages user={session?.user} onOpenStories={openStoriesFor} onOpenGroups={() => setIsGroupDMOpen(true)} />} />
            <Route path="/classified-admin" element={<ClassifiedAdmin userProfile={userProfile} />} />
            <Route path="/site-admin" element={<SiteAdminConsole userProfile={userProfile} />} />
            <Route path="/auth" element={<Auth />} />
<Route path="/profile" element={<Profile user={session?.user} onLogout={handleLogout} />} />
            <Route path="/user/:userId" element={<UserProfileRoute user={session?.user} onLogout={handleLogout} />} />
            <Route path="/hang/:hangId/user/:userId" element={<UserProfileRoute user={session?.user} onLogout={handleLogout} />} />
            <Route path="/invite/:inviteCode" element={<InviteLanding user={session?.user} onJoined={handleHangAdded} />} />
          </Routes>
        </main>
      </div>

      <nav className="mobile-bottom-nav" aria-label="Main navigation">
        <NavLink to="/" end className={({ isActive }) => `mobile-bottom-nav-item ${isActive ? 'is-active' : ''}`}>
          <Compass aria-hidden="true" /><span>{t('explore')}</span>
        </NavLink>
        <NavLink to="/dms" className={({ isActive }) => `mobile-bottom-nav-item ${isActive ? 'is-active' : ''}`}>
          <span className="mobile-bottom-nav-icon"><MessageSquare aria-hidden="true" />{unreadDmsCount > 0 && <i>{unreadDmsCount > 99 ? '99+' : unreadDmsCount}</i>}</span><span>{t('dms')}</span>
        </NavLink>
        {session && <button type="button" className="mobile-bottom-nav-item" onClick={() => window.dispatchEvent(new Event('hangin:open-notifications'))}>
          <Bell aria-hidden="true" /><span>{t('notifications')}</span>
        </button>}
        {session ? <NavLink to="/profile" className={({ isActive }) => `mobile-bottom-nav-item mobile-bottom-nav-you ${isActive ? 'is-active' : ''}`}>
          <span className="mobile-bottom-nav-avatar"><img src={userProfile?.avatar_url || logoUrl} alt="" /><i /></span><span>You</span>
        </NavLink> : <NavLink to="/auth" className={({ isActive }) => `mobile-bottom-nav-item ${isActive ? 'is-active' : ''}`}><UserRound aria-hidden="true" /><span>Sign in</span></NavLink>}
      </nav>

      {session?.user && <DirectCall user={session.user} currentProfile={userProfile} mediaDisabled={!!userProfile?.is_permanently_banned || isPenaltyActive(userProfile?.media_muted_until) || isPenaltyActive(userProfile?.banned_until)} />}

      {/* نافذة الاختيار (Create vs Join) */}
      {isAddChoiceOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#16161e] border border-[#262633] p-6 rounded-3xl w-full max-w-sm text-center relative shadow-2xl">
            <button 
              onClick={() => setIsAddChoiceOpen(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white"
            >
              ✕
            </button>

            <h3 className="text-xl font-black text-white mb-1">Add a Server</h3>
            <p className="text-xs text-slate-400 mb-6">Create your own space or join an existing community.</p>

            <div className="flex flex-col gap-3">
              <button
                onClick={() => {
                  setIsAddChoiceOpen(false);
                  setIsCreateHangOpen(true);
                }}
                className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-2xl flex items-center justify-center gap-2 transition-all shadow-lg text-sm"
              >
                <PlusCircle className="w-5 h-5" />
                <span>Create My Own Hang</span>
              </button>

              <button
                onClick={() => {
                  setIsAddChoiceOpen(false);
                  setIsJoinHangOpen(true);
                }}
                className="w-full py-3 px-4 bg-white/5 hover:bg-white/10 text-white font-bold rounded-2xl border border-white/10 flex items-center justify-center gap-2 transition-all text-sm"
              >
                <Link2 className="w-5 h-5" />
                <span>Join a Hang</span>
              </button>
              {session?.user && <button
                onClick={() => { setIsAddChoiceOpen(false); setIsGroupDMOpen(true); }}
                className="w-full py-3 px-4 bg-fuchsia-500/15 hover:bg-fuchsia-500/25 text-fuchsia-100 font-bold rounded-2xl border border-fuchsia-300/15 flex items-center justify-center gap-2 transition-all text-sm"
              >
                <Users className="w-5 h-5" />
                <span>Create a Group DM</span>
              </button>}
              {isWebsiteOwner(userProfile?.role) && <button
                onClick={() => {
                  setIsAddChoiceOpen(false);
                  setIsBotCreatorOpen(true);
                }}
                className="w-full py-3 px-4 bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-100 font-bold rounded-2xl border border-indigo-300/15 flex items-center justify-center gap-2 transition-all text-sm"
              >
                <Bot className="w-5 h-5" />
                <span>Create a Bot</span>
              </button>}
            </div>
          </div>
        </div>
      )}

      {/* مودالات الإنشاء والانضمام والإعدادات */}
      <CreateHangModal 
        isOpen={isCreateHangOpen} 
        onClose={() => setIsCreateHangOpen(false)} 
        onHangCreated={handleHangAdded}
        user={session?.user} 
      />

      <JoinHangModal 
        isOpen={isJoinHangOpen} 
        onClose={() => setIsJoinHangOpen(false)} 
        onJoined={handleHangAdded}
      />

      {isBotCreatorOpen && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-6"><div className="max-h-[94vh] w-full max-w-5xl overflow-y-auto rounded-3xl border border-white/10 bg-[#0d0e14] p-3 shadow-2xl sm:p-5"><ServerBotsPanel standalone onClose={() => setIsBotCreatorOpen(false)} hangId={null} hangName="Bot Library" channels={[]} roles={[]} currentUserId={session?.user?.id} isAppOwner={isWebsiteOwner(userProfile?.role)} canManageBots={false} /></div></div>}

      <SettingsModal 
        isOpen={isSettingsOpen} 
        onClose={() => setIsSettingsOpen(false)} 
        user={session?.user} 
        userProfile={userProfile}
        onLogout={handleLogout}
        onProfileUpdated={() => session?.user?.id && fetchUserProfile(session.user.id)}
      />

      {isWhatsNewOpen && session?.user && <WhatsNewModal onClose={closeWhatsNew} />}

      {isGroupDMOpen && session?.user && <GroupDMCenter user={session.user} onClose={() => setIsGroupDMOpen(false)} />}

      {isAvatarShopOpen && session?.user && <AvatarShop
        userId={session.user.id}
        userProfile={userProfile}
        onClose={() => setIsAvatarShopOpen(false)}
        onUpdated={(changes) => {
          setUserProfile((current) => ({ ...current, ...changes }));
          window.dispatchEvent(new Event('hangin-profile-updated'));
        }}
      />}
      {isStoriesOpen && session?.user && <StoryCenter user={session.user} initialUserId={storyTargetUserId} initialAudience={userProfile?.social_links?.story_audience_default || 'everyone'} onClose={() => { setIsStoriesOpen(false); setStoryTargetUserId(null); }} />}

    </div>
  );
}

export default function App() {
  useEffect(() => {
    const splash = document.getElementById('app-loading');
    if (!splash) return undefined;
    requestAnimationFrame(() => splash.classList.add('app-loading-hidden'));
    const timer = window.setTimeout(() => splash.remove(), 360);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
      <ThemeProvider>
        <MainLayout />
      </ThemeProvider>
    </BrowserRouter>
  );
}
