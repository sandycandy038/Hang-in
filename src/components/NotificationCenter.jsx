import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Bell, CheckCheck, X } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { appAsset } from '../lib/appAsset';

export default function NotificationCenter({ userId }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [penaltyNotice, setPenaltyNotice] = useState(null);
  const unreadCount = useMemo(() => notifications.filter((item) => !item.read_at).length, [notifications]);

  useEffect(() => {
    if (!userId) {
      setNotifications([]);
      return undefined;
    }

    let active = true;
    setLoading(true);
    supabase.from('site_notifications')
      .select('id, actor_id, kind, title, body, href, metadata, read_at, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(50)
      .then(({ data, error }) => {
        if (!active) return;
        if (!error) {
          const rows = data || [];
          setNotifications(rows);
          setPenaltyNotice(rows.find((item) => item.kind === 'penalty' && !item.read_at) || null);
        }
        setLoading(false);
      });

    const channel = supabase.channel('site-notifications:' + userId)
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'site_notifications', filter: 'user_id=eq.' + userId,
      }, ({ new: notification }) => {
        setNotifications((current) => [notification, ...current.filter((item) => item.id !== notification.id)].slice(0, 50));
        if (notification.kind === 'penalty') setPenaltyNotice(notification);
        if (document.visibilityState !== 'visible' && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          try {
            new Notification(notification.title, {
              body: notification.body,
              icon: appAsset('hangin-icon.png'),
              tag: notification.id,
            });
          } catch (error) {
            console.warn('Could not show browser notification:', error);
          }
        }
      })
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [userId]);

  const markAllRead = async () => {
    const unreadIds = notifications.filter((item) => !item.read_at).map((item) => item.id);
    if (!unreadIds.length) return;
    const now = new Date().toISOString();
    const { error } = await supabase.from('site_notifications').update({ read_at: now }).in('id', unreadIds).eq('user_id', userId);
    if (!error) setNotifications((current) => current.map((item) => item.read_at ? item : { ...item, read_at: now }));
  };

  const openNotification = async (notification) => {
    if (!notification.read_at) {
      const now = new Date().toISOString();
      await supabase.from('site_notifications').update({ read_at: now }).eq('id', notification.id).eq('user_id', userId);
      setNotifications((current) => current.map((item) => item.id === notification.id ? { ...item, read_at: now } : item));
    }
    setOpen(false);
    if (notification.kind === 'penalty') { setPenaltyNotice(notification); return; }
    navigate(notification.href || '/');
  };

  const dismissPenaltyNotice = async () => {
    if (penaltyNotice && !penaltyNotice.read_at) {
      const now = new Date().toISOString();
      await supabase.from('site_notifications').update({ read_at: now }).eq('id', penaltyNotice.id).eq('user_id', userId);
      setNotifications((current) => current.map((item) => item.id === penaltyNotice.id ? { ...item, read_at: now } : item));
    }
    setPenaltyNotice(null);
  };

  if (!userId) return null;

  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen((value) => !value)} aria-label={t('notifications')} title={t('notifications')} className="relative rounded-xl border border-white/10 bg-white/[0.05] p-2.5 text-slate-200 transition hover:bg-white/10">
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-rose-500 px-1 text-center text-[9px] font-black leading-5 text-white">{unreadCount > 99 ? '99+' : unreadCount}</span>}
      </button>
      {open && <section className="site-notification-panel absolute right-0 top-[calc(100%+0.65rem)] z-[100] flex max-h-[min(75vh,540px)] w-[min(380px,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#14151d] shadow-2xl" aria-label={t('notifications')}>
        <header className="flex items-center justify-between gap-2 border-b border-white/[0.08] px-4 py-3">
          <div><h2 className="text-sm font-black text-white">{t('notifications')}</h2><p className="text-[10px] text-slate-500">{unreadCount ? t('unread_count', { count: unreadCount }) : t('all_caught_up')}</p></div>
          <div className="flex items-center gap-1"><button type="button" onClick={markAllRead} disabled={!unreadCount} title={t('mark_all_read')} className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white disabled:opacity-40"><CheckCheck className="h-4 w-4" /></button><button type="button" onClick={() => setOpen(false)} aria-label={t('close')} className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white"><X className="h-4 w-4" /></button></div>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          {loading && <p className="p-5 text-center text-xs text-slate-500">{t('loading')}</p>}
          {!loading && !notifications.length && <p className="p-8 text-center text-xs text-slate-500">{t('no_notifications')}</p>}
          {notifications.map((item) => <button key={item.id} type="button" onClick={() => openNotification(item)} className={`flex w-full gap-3 rounded-xl p-3 text-left transition hover:bg-white/[0.06] ${!item.read_at ? 'bg-indigo-400/[0.07]' : ''}`}>
            <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${item.read_at ? 'bg-transparent' : 'bg-indigo-300'}`} />
            <span className="min-w-0 flex-1"><span className="block text-xs font-bold text-slate-100">{item.title}</span>{item.body && <span className="mt-1 block line-clamp-2 break-words text-[11px] text-slate-400">{item.body}</span>}<time className="mt-1 block text-[9px] text-slate-600">{new Date(item.created_at).toLocaleString()}</time></span>
          </button>)}
        </div>
      </section>}
      {penaltyNotice && <div className="fixed inset-0 z-[250] grid place-items-center bg-black/75 p-4 backdrop-blur-md" role="alertdialog" aria-modal="true" aria-labelledby="penalty-notice-title"><section className="w-full max-w-md overflow-hidden rounded-3xl border border-rose-300/20 bg-[#171820] shadow-2xl"><header className="border-b border-white/10 bg-gradient-to-r from-rose-500/20 to-transparent p-5"><p className="text-[10px] font-black uppercase tracking-[.18em] text-rose-200">Account moderation</p><h2 id="penalty-notice-title" className="mt-2 text-lg font-black text-white">{penaltyNotice.title}</h2></header><div className="space-y-4 p-5"><div><p className="text-[10px] font-bold uppercase text-slate-500">Action</p><p className="mt-1 text-sm font-bold text-slate-100">{penaltyNotice.metadata?.penalty_type?.replaceAll('_', ' ') || penaltyNotice.body}</p></div><div><p className="text-[10px] font-bold uppercase text-slate-500">Reason</p><p className="mt-1 whitespace-pre-wrap text-sm text-slate-200">{penaltyNotice.metadata?.reason || 'Policy violation'}</p></div><div className="rounded-xl border border-white/10 bg-white/[0.035] p-3"><p className="text-[10px] font-bold uppercase text-slate-500">Message from moderation</p><p className="mt-1 whitespace-pre-wrap text-sm text-slate-200">{penaltyNotice.metadata?.admin_message || 'No additional message'}</p><p className="mt-2 text-[10px] text-slate-500">{penaltyNotice.metadata?.admin_name ? `From ${penaltyNotice.metadata.admin_name}` : ''}{penaltyNotice.metadata?.expires_at ? ` · Until ${new Date(penaltyNotice.metadata.expires_at).toLocaleString()}` : penaltyNotice.metadata?.penalty_type === 'perm_ban' ? ' · Permanent' : ''}</p></div><button type="button" onClick={dismissPenaltyNotice} className="w-full rounded-xl bg-rose-500 px-4 py-3 text-xs font-black text-white hover:bg-rose-400">I understand</button></div></section></div>}
    </div>
  );
}
