import { Sparkles, Users, Music2, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const UPDATES = [
  { icon: Users, title: 'group_invites_update', description: 'group_invites_update_help', color: 'text-indigo-200 bg-indigo-300/10' },
  { icon: Music2, title: 'profile_music_update', description: 'profile_music_update_help', color: 'text-fuchsia-200 bg-fuchsia-300/10' },
  { icon: Music2, title: 'music_widget_update', description: 'music_widget_update_help', color: 'text-amber-200 bg-amber-300/10' },
];

export default function WhatsNewModal({ onClose }) {
  const { t } = useTranslation();
  return <div className="fixed inset-0 z-[160] grid place-items-center bg-black/75 p-4 backdrop-blur-md" role="dialog" aria-modal="true" aria-labelledby="whats-new-title">
    <section className="w-full max-w-xl overflow-hidden rounded-3xl border border-white/10 bg-[#11131d] text-white shadow-2xl">
      <header className="relative overflow-hidden border-b border-white/10 bg-gradient-to-br from-indigo-500/20 via-fuchsia-400/10 to-transparent p-6 pr-16">
        <button type="button" onClick={onClose} aria-label={t('close')} className="absolute right-4 top-4 rounded-xl p-2 text-slate-400 transition hover:bg-white/10 hover:text-white"><X className="h-5 w-5" /></button>
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-indigo-200/20 bg-indigo-300/10 text-indigo-100"><Sparkles className="h-5 w-5" /></span>
        <p className="mt-4 text-[10px] font-black uppercase tracking-[.2em] text-indigo-200">HangIn update</p>
        <h2 id="whats-new-title" className="mt-1 text-2xl font-black">{t('whats_new')}</h2>
        <p className="mt-1 text-sm text-slate-400">{t('whats_new_help')}</p>
      </header>
      <div className="space-y-3 p-5">
        {UPDATES.map(({ icon: Icon, title, description, color }, index) => <article key={title} className="flex gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4"><span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${color}`}><Icon className="h-5 w-5" /></span><div className="min-w-0 flex-1"><div className="flex items-center gap-2"><h3 className="text-sm font-extrabold">{t(title)}</h3><span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[9px] font-black text-slate-500">0{index + 1}</span></div><p className="mt-1 text-xs leading-5 text-slate-400">{t(description)}</p></div></article>)}
      </div>
      <footer className="flex justify-end border-t border-white/10 p-4"><button type="button" onClick={onClose} className="rounded-xl bg-indigo-500 px-5 py-2.5 text-xs font-extrabold text-white transition hover:bg-indigo-400">{t('close')}</button></footer>
    </section>
  </div>;
}
