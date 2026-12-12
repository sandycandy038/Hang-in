import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import i18n from '../i18n';
import { getLanguageName, LANGUAGE_CODES } from '../languages';
import { useTheme } from '../context/ThemeContext';
import { supabase } from '../supabaseClient';
import { appAsset } from '../lib/appAsset';
import { 
  X, User, Palette, Volume2, ShieldAlert, ShieldCheck, Globe2, BellRing,
  CheckCircle2, Type, LogOut, Users, Sparkles, Trash2
} from 'lucide-react';

const PRIVACY_ITEMS = [
  { id: 'socials', label: 'privacy_socials', description: 'privacy_socials_help' },
  { id: 'status', label: 'privacy_status', description: 'privacy_status_help' },
  { id: 'favorite_game', label: 'privacy_game', description: 'privacy_game_help' },
  { id: 'collection', label: 'privacy_collection', description: 'privacy_collection_help' },
  { id: 'mood', label: 'privacy_mood', description: 'privacy_mood_help' },
];
const DEFAULT_PRIVACY = { socials: 'everyone', status: 'everyone', favorite_game: 'everyone', collection: 'everyone', mood: 'everyone' };

export default function SettingsModal({ isOpen, onClose, user, userProfile, onLogout, onProfileUpdated }) {
  const { theme, changeTheme, fontSize, changeFontSize, soundEnabled, toggleSound, PRESET_THEMES } = useTheme();
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState('theme');
  const [languageQuery, setLanguageQuery] = useState('');
  const [profileVisibility, setProfileVisibility] = useState(DEFAULT_PRIVACY);
  const [storyAudience, setStoryAudience] = useState('everyone');
  const [groupInvitePrivacy, setGroupInvitePrivacy] = useState('everyone');
  const [privacySaving, setPrivacySaving] = useState(false);
  const [privacyMessage, setPrivacyMessage] = useState('');
  const [privacyError, setPrivacyError] = useState(false);
  const [notificationPermission, setNotificationPermission] = useState(() => typeof Notification === 'undefined' ? 'unsupported' : Notification.permission);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [deleteAccountLoading, setDeleteAccountLoading] = useState(false);
  const [deleteAccountError, setDeleteAccountError] = useState('');

  useEffect(() => {
    setProfileVisibility({ ...DEFAULT_PRIVACY, ...(userProfile?.social_links?.profile_visibility || {}) });
    setStoryAudience(userProfile?.social_links?.story_audience_default || 'everyone');
    setGroupInvitePrivacy(userProfile?.social_links?.group_invite_privacy || 'everyone');
  }, [userProfile?.social_links]);

  const savePrivacy = async () => {
    if (!user?.id || privacySaving) return;
    setPrivacySaving(true); setPrivacyMessage(''); setPrivacyError(false);
    const social_links = { ...(userProfile?.social_links || {}), profile_visibility: profileVisibility, story_audience_default: storyAudience, group_invite_privacy: groupInvitePrivacy };
    const { error } = await supabase.from('profiles').update({ social_links }).eq('id', user.id);
    if (error) { setPrivacyError(true); setPrivacyMessage(t('privacy_save_error', { error: error.message })); }
    else {
      setPrivacyMessage(t('privacy_saved'));
      window.dispatchEvent(new Event('hangin-profile-updated'));
      onProfileUpdated?.();
    }
    setPrivacySaving(false);
  };

  const requestBrowserNotifications = async () => {
    if (typeof Notification === 'undefined') { setNotificationPermission('unsupported'); return; }
    const permission = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
    setNotificationPermission(permission);
  };

  const deleteAccount = async () => {
    if (!user?.id || deleteConfirmation !== 'DELETE' || deleteAccountLoading) return;
    setDeleteAccountLoading(true);
    setDeleteAccountError('');
    try {
      const { data, error } = await supabase.functions.invoke('delete-account');
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      setDeleteDialogOpen(false);
      onClose?.();
      await onLogout?.();
    } catch (error) {
      const response = error?.context;
      const details = response && typeof response.json === 'function' ? await response.json().catch(() => null) : null;
      setDeleteAccountError(details?.error || error.message || 'Could not delete your account.');
    } finally {
      setDeleteAccountLoading(false);
    }
  };

  const violations = userProfile?.violations || [];
  const language = i18n.resolvedLanguage || i18n.language || 'en';
  const languages = useMemo(() => LANGUAGE_CODES
    .map((code) => ({ code, name: getLanguageName(code, language) }))
    .filter((item) => item.code !== 'he' && !item.code.startsWith('he-'))
    .filter((item) => !languageQuery.trim() || `${item.name} ${item.code}`.toLowerCase().includes(languageQuery.trim().toLowerCase())), [language, languageQuery]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
      <div 
        className="w-full max-w-3xl rounded-3xl border border-white/10 shadow-2xl overflow-hidden flex flex-col md:flex-row h-[560px] transition-all duration-300"
        style={{ backgroundColor: theme.bgSecondary, color: theme.textColor }}
      >
        {/* Sidebar التنقل داخل الإعدادات */}
        <div className="w-full md:w-60 p-4 border-b md:border-b-0 md:border-r border-white/10 bg-black/20 flex flex-col justify-between">
          <div>
            <h2 className="text-lg font-black px-3 mb-4 flex items-center gap-2">
              ⚙️ {t('settings')}
            </h2>
            <nav className="space-y-1">
              <button
                onClick={() => setActiveTab('theme')}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-bold transition-all ${
                  activeTab === 'theme' ? 'bg-white/15 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Palette className="w-4 h-4" /> {t('appearance')}
              </button>

              <button
                onClick={() => setActiveTab('account')}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-bold transition-all ${
                  activeTab === 'account' ? 'bg-white/15 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <User className="w-4 h-4" /> {t('account_data')}
              </button>

              <button
                onClick={() => setActiveTab('language')}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-bold transition-all ${activeTab === 'language' ? 'bg-white/15 text-white' : 'text-slate-400 hover:text-white'}`}
              >
                <Globe2 className="w-4 h-4" /> {t('language')}
              </button>

              <button
                onClick={() => setActiveTab('notifications')}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-bold transition-all ${activeTab === 'notifications' ? 'bg-white/15 text-white' : 'text-slate-400 hover:text-white'}`}
              >
                <BellRing className="w-4 h-4" /> {t('notifications')}
              </button>

              <button
                onClick={() => setActiveTab('sound')}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-bold transition-all ${
                  activeTab === 'sound' ? 'bg-white/15 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Volume2 className="w-4 h-4" /> {t('sound_font')}
              </button>

              <button
                onClick={() => setActiveTab('privacy')}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-bold transition-all ${
                  activeTab === 'privacy' ? 'bg-white/15 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <ShieldCheck className="w-4 h-4" /> {t('privacy')}
              </button>

              <button
                onClick={() => setActiveTab('whats_new')}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-bold transition-all ${activeTab === 'whats_new' ? 'bg-white/15 text-white' : 'text-slate-400 hover:text-white'}`}
              >
                <Sparkles className="w-4 h-4" /> {t('whats_new')}
              </button>

              <button
                onClick={() => setActiveTab('safety')}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-bold transition-all ${
                  activeTab === 'safety' ? 'bg-red-500/20 text-red-400' : 'text-slate-400 hover:text-red-400'
                }`}
              >
                <ShieldAlert className="w-4 h-4" /> {t('account_safety')}
              </button>
            </nav>
          </div>

          {user && (
            <button
              onClick={onLogout}
              className="flex items-center gap-2 px-3 py-2 rounded-xl text-red-400 hover:bg-red-500/10 font-bold transition-all"
            >
              <LogOut className="w-4 h-4" /> {t('log_out')}
            </button>
          )}
        </div>

        {/* محتوى الإعدادات */}
        <div className="flex-1 p-6 overflow-y-auto relative">
          <button
            onClick={onClose}
            type="button"
            aria-label={t('close_settings')}
            title={t('close_settings')}
            style={{ insetInlineEnd: '1rem' }}
            className="absolute top-4 z-10 p-2 rounded-full hover:bg-white/10 transition-all text-slate-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>

          {/* Tab 1: الثيم والمظهر بالكامل */}
          {activeTab === 'theme' && (
            <div className="space-y-5">
              <div>
                <h3 className="text-xl font-bold">{t('appearance_title')}</h3>
                <p className="text-xs text-slate-400 mt-1">{t('appearance_help')}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {Object.entries(PRESET_THEMES).map(([key, preset]) => {
                  const isSelected = theme.accentColor === preset.accentColor;
                  return (
                    <button
                      key={key}
                      onClick={() => changeTheme(preset)}
                      className={`p-3.5 rounded-2xl border text-right transition-all flex flex-col gap-2 ${
                        isSelected ? 'border-white ring-2 ring-white/30 scale-[1.02]' : 'border-white/10 opacity-70 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: preset.bgSecondary }}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className="font-bold text-sm text-white">{t(`theme_${key}`, { defaultValue: preset.name })}</span>
                        <div 
                          className="w-4 h-4 rounded-full border border-white/40"
                          style={{ backgroundColor: preset.accentColor }} 
                        />
                      </div>

                      {/* شريط المعاينة للثيم */}
                      <div className="flex gap-1.5 h-3 rounded-lg overflow-hidden border border-white/10 w-full p-0.5" style={{ backgroundColor: preset.bgPrimary }}>
                        <div className="w-1/3 rounded-sm" style={{ backgroundColor: preset.bgSecondary }} />
                        <div className="w-1/3 rounded-sm" style={{ backgroundColor: preset.cardBg }} />
                        <div className="w-1/3 rounded-sm" style={{ backgroundColor: preset.accentColor }} />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'language' && (
            <section className="space-y-5">
              <div>
                <h3 className="text-xl font-black">{t('choose_language')}</h3>
                <p className="mt-1 text-xs text-slate-400">{t('language_help')}</p>
                <p className="mt-2 text-[11px] text-slate-500">{t('language_default')}</p>
              </div>
              <label className="block">
                <span className="sr-only">{t('search_languages')}</span>
                <input value={languageQuery} onChange={(event) => setLanguageQuery(event.target.value)} placeholder={t('search_languages')} className="w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white outline-none focus:border-indigo-400/50" />
              </label>
              <div className="grid max-h-[350px] grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                {languages.map((item) => <button key={item.code} type="button" onClick={() => i18n.changeLanguage(item.code)} aria-pressed={language === item.code} className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-3 text-left transition ${language === item.code ? 'border-indigo-300/50 bg-indigo-400/15 text-white' : 'border-white/[0.08] bg-white/[0.025] text-slate-300 hover:bg-white/[0.07]'}`}><span className="truncate text-sm font-bold">{item.name}</span><span className="flex shrink-0 items-center gap-2 text-[10px] uppercase text-slate-500">{item.code}{language === item.code && <CheckCircle2 className="h-4 w-4 text-indigo-200" />}</span></button>)}
              </div>
              {!languages.length && <p className="py-5 text-center text-xs text-slate-500">{t('no_matching_languages')}</p>}
            </section>
          )}

          {activeTab === 'notifications' && (
            <section className="space-y-5">
              <div><h3 className="text-xl font-black">{t('notifications')}</h3><p className="mt-1 text-xs text-slate-400">{t('notification_settings_help')}</p></div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-5">
                <div className="flex items-start gap-3"><BellRing className="mt-0.5 h-5 w-5 shrink-0 text-indigo-200" /><div className="min-w-0 flex-1"><p className="text-sm font-bold text-white">{t('browser_notifications')}</p><p className="mt-1 text-xs leading-5 text-slate-400">{t('browser_notifications_help')}</p><p className="mt-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">{t('permission_status')}: {t(`permission_${notificationPermission}`)}</p></div></div>
                <button type="button" onClick={requestBrowserNotifications} disabled={notificationPermission === 'granted' || notificationPermission === 'unsupported'} className="mt-4 rounded-xl bg-indigo-500 px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-50">{notificationPermission === 'granted' ? t('browser_notifications_enabled') : t('enable_browser_notifications')}</button>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-5"><p className="text-sm font-bold text-white">{t('in_app_notifications')}</p><p className="mt-1 text-xs leading-5 text-slate-400">{t('in_app_notifications_help')}</p></div>
            </section>
          )}

          {/* Tab 2: {t('account_data')} */}
          {activeTab === 'account' && (
            <div className="space-y-6">
              <h3 className="text-xl font-bold">{t('account_data')}</h3>
              <div className="flex items-center gap-4 p-4 rounded-2xl bg-white/5 border border-white/10">
                <div 
                  className="w-16 h-16 rounded-full border-2 overflow-hidden"
                  style={{ borderColor: theme.accentColor }}
                >
                  <img src={userProfile?.avatar_url || appAsset('hangin-icon.png')} alt="Avatar" className="w-full h-full object-cover" />
                </div>
                <div>
                  <h4 className="font-bold text-lg">{userProfile?.username || user?.email?.split('@')[0]}</h4>
                  <p className="text-xs text-slate-400">{user?.email}</p>
                  <span className="inline-block mt-2 px-2.5 py-0.5 rounded-full bg-white/10 text-xs font-bold">
                    {userProfile?.role || t('member')}
                  </span>
                </div>
              </div>
              <button type="button" onClick={onLogout} className="flex w-full items-center justify-between rounded-2xl border border-indigo-300/15 bg-indigo-300/[0.06] p-4 text-left transition hover:bg-indigo-300/[0.11]"><span><span className="block text-sm font-bold text-white">Switch account</span><span className="mt-1 block text-xs text-slate-400">Sign out and return to the sign-in screen to use another account.</span></span><LogOut className="h-4 w-4 shrink-0 text-indigo-200" /></button>
              <section className="rounded-2xl border border-rose-400/20 bg-rose-500/[0.045] p-4">
                <div className="flex items-start gap-3"><Trash2 className="mt-0.5 h-5 w-5 shrink-0 text-rose-300" /><div><h4 className="text-sm font-black text-rose-200">Delete account</h4><p className="mt-1 text-xs leading-5 text-slate-400">Permanently delete your account and associated profile data. Server ownership must be transferred first.</p></div></div>
                {!deleteDialogOpen ? <button type="button" onClick={() => { setDeleteAccountError(''); setDeleteConfirmation(''); setDeleteDialogOpen(true); }} className="mt-4 rounded-xl border border-rose-300/30 bg-rose-500/10 px-4 py-2.5 text-xs font-extrabold text-rose-200 transition hover:bg-rose-500/20">Delete my account</button> : <div className="mt-4 space-y-3">
                  <p className="text-xs font-bold text-rose-100">This action is permanent. Type DELETE to confirm.</p>
                  <input value={deleteConfirmation} onChange={(event) => setDeleteConfirmation(event.target.value)} autoComplete="off" className="w-full rounded-xl border border-rose-300/20 bg-black/30 px-3 py-2.5 text-sm text-white outline-none focus:border-rose-300/50" aria-label="Type DELETE to confirm account deletion" />
                  {deleteAccountError && <p role="alert" className="text-xs text-rose-200">{deleteAccountError}</p>}
                  <div className="flex flex-wrap gap-2"><button type="button" onClick={deleteAccount} disabled={deleteConfirmation !== 'DELETE' || deleteAccountLoading} className="rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-black text-white transition hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-40">{deleteAccountLoading ? 'Deleting…' : 'Permanently delete account'}</button><button type="button" onClick={() => { setDeleteDialogOpen(false); setDeleteConfirmation(''); setDeleteAccountError(''); }} disabled={deleteAccountLoading} className="rounded-xl border border-white/10 px-4 py-2.5 text-xs font-bold text-slate-300 hover:bg-white/[0.06]">Cancel</button></div>
                </div>}
              </section>
            </div>
          )}

          {activeTab === 'privacy' && (
            <div className="space-y-5">
              <div>
                <h3 className="text-xl font-bold">{t('privacy')}</h3>
                <p className="mt-1 text-xs text-slate-400">{t('privacy_help')}</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {PRIVACY_ITEMS.map((item) => (
                  <label key={item.id} className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                    <span className="block text-sm font-bold">{t(item.label)}</span>
                    <span className="mt-1 block text-xs text-slate-400">{t(item.description)}</span>
                    <select value={profileVisibility[item.id] || 'everyone'} onChange={(event) => setProfileVisibility((current) => ({ ...current, [item.id]: event.target.value }))} className="mt-3 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white">
                      <option value="everyone">{t('everyone')}</option><option value="friends">{t('friends')}</option><option value="private">{t('only_me')}</option>
                    </select>
                  </label>
                ))}
              </div>
              <label className="block rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                <span className="block text-sm font-bold">{t('story_audience')}</span>
                <span className="mt-1 block text-xs text-slate-400">{t('story_audience_help')}</span>
                <select value={storyAudience} onChange={(event) => setStoryAudience(event.target.value)} className="mt-3 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white">
                  <option value="everyone">{t('everyone')}</option><option value="friends">{t('friends')}</option><option value="servers">{t('my_servers')}</option><option value="private">{t('only_me')}</option>
                </select>
              </label>
              <label className="block rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                <span className="flex items-center gap-2 text-sm font-bold"><Users className="h-4 w-4 text-indigo-200" />{t('group_invites')}</span>
                <span className="mt-1 block text-xs text-slate-400">{t('group_invites_help')}</span>
                <select value={groupInvitePrivacy} onChange={(event) => setGroupInvitePrivacy(event.target.value)} className="mt-3 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white">
                  <option value="everyone">{t('everyone')}</option><option value="friends">{t('friends')}</option><option value="no_one">{t('no_one')}</option>
                </select>
              </label>
              {privacyMessage && <p role="status" className={`text-sm ${privacyError ? 'text-rose-300' : 'text-emerald-300'}`}>{privacyMessage}</p>}
              <button onClick={savePrivacy} disabled={privacySaving || !user?.id} className="rounded-xl bg-indigo-500 px-5 py-3 text-sm font-bold text-white transition hover:bg-indigo-400 disabled:opacity-50">
                {privacySaving ? t('saving') : t('save_privacy')}
              </button>
            </div>
          )}

          {activeTab === 'whats_new' && <section className="space-y-5">
            <div><h3 className="flex items-center gap-2 text-xl font-black"><Sparkles className="h-5 w-5 text-indigo-200" />{t('whats_new')}</h3><p className="mt-1 text-xs text-slate-400">{t('whats_new_help')}</p></div>
            <div className="space-y-3">
              {[
                ['group_invites_update', 'group_invites_update_help'],
                ['profile_music_update', 'profile_music_update_help'],
                ['music_widget_update', 'music_widget_update_help'],
              ].map(([title, description], index) => <article key={title} className="flex gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-4"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-300/10 text-xs font-black text-indigo-100">0{index + 1}</span><div><h4 className="text-sm font-bold">{t(title)}</h4><p className="mt-1 text-xs leading-5 text-slate-400">{t(description)}</p></div></article>)}
            </div>
          </section>}

          {/* Sound and font settings */}
          {activeTab === 'sound' && (
            <div className="space-y-6">
              <h3 className="text-xl font-bold">{t('sound_font')}</h3>

              <div className="flex items-center justify-between p-4 rounded-2xl bg-white/5 border border-white/10">
                <div className="flex items-center gap-3">
                  <Volume2 className="w-5 h-5 text-slate-400" />
                  <div>
                    <p className="font-bold">{t('notification_sounds')}</p>
                    <p className="text-xs text-slate-400">{t('notification_sounds_help')}</p>
                  </div>
                </div>
                <button
                  onClick={toggleSound}
                  className={`px-4 py-1.5 rounded-full font-bold text-xs transition-all ${
                    soundEnabled ? 'bg-green-500 text-black' : 'bg-white/10 text-slate-400'
                  }`}
                >
                  {soundEnabled ? t('enabled') : t('disabled')}
                </button>
              </div>

              <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-3">
                <div className="flex items-center gap-2 font-bold">
                  <Type className="w-5 h-5 text-slate-400" /> {t('font_size')}
                </div>
                <div className="flex gap-2">
                  {['small', 'medium', 'large'].map((size) => (
                    <button
                      key={size}
                      onClick={() => changeFontSize(size)}
                      className={`flex-1 py-2 rounded-xl border text-xs font-bold transition-all ${
                        fontSize === size ? 'border-white bg-white/15' : 'border-white/10 text-slate-400'
                      }`}
                    >
                      {t(size)}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Tab 4: {t('account_safety')} */}
          {activeTab === 'safety' && (
            <div className="space-y-6">
              <h3 className="text-xl font-bold">{t('account_safety')}</h3>

              <div className="p-4 rounded-2xl bg-green-500/10 border border-green-500/20 flex items-center gap-3">
                <CheckCircle2 className="w-6 h-6 text-green-400" />
                <div>
                  <p className="font-bold text-green-400">{t('account_good')}</p>
                  <p className="text-xs text-slate-400">{t('no_violations')}</p>
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="font-bold text-sm text-slate-400">{t('violation_history')}</h4>
                {violations.length === 0 ? (
                  <div className="p-4 rounded-2xl bg-white/5 border border-white/10 text-center text-xs text-slate-400">
                    🎉 {t('no_violations_recorded')}
                  </div>
                ) : (
                  violations.map((v, idx) => (
                    <div key={idx} className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-xs">
                      <p className="font-bold text-red-400">{v.reason}</p>
                      <p className="text-slate-400 text-[10px]">{v.date}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
