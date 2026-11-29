import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import { useTheme } from '../context/ThemeContext';
import { useTranslation } from 'react-i18next';
import { Search, Compass, Users, Lock, Globe, Sparkles, ArrowRight, BadgeCheck } from 'lucide-react';

export default function Explore({ logo }) {
  const navigate = useNavigate();
  const { theme } = useTheme();
  const { t } = useTranslation();

  const [hangs, setHangs] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchHangs();
  }, []);

  const fetchHangs = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('hangs')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setHangs(data || []);
    } catch (err) {
      console.error('Error fetching hangs:', err.message);
    } finally {
      setLoading(false);
    }
  };

  // Filter hangs by search term and selected category tab
  const filteredHangs = hangs.filter((hang) => {
    const matchesSearch =
      hang.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (hang.description && hang.description.toLowerCase().includes(searchTerm.toLowerCase()));

    if (activeTab === 'all') return matchesSearch;
    return matchesSearch && hang.category === activeTab;
  });

  // دالة لمساعدة معرفة ما إذا كان الحقل رابط صورة أم مجرد إيموجي/نص
  const isImageUrl = (url) => {
    return typeof url === 'string' && (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:image/'));
  };

  return (
    <div
      className="p-6 md:p-10 max-w-7xl mx-auto space-y-10 min-h-full transition-colors duration-150"
      style={{ backgroundColor: theme.bgPrimary, color: theme.textColor }}
    >
      {/* Hero Header */}
      <div
        className="relative border rounded-3xl p-8 md:p-12 shadow-2xl overflow-hidden flex flex-col md:flex-row items-center justify-between gap-8 transition-colors duration-150"
        style={{
          backgroundColor: theme.bgSecondary,
          borderColor: theme.borderColor || 'rgba(255, 255, 255, 0.1)',
        }}
      >
        {/* Glow Effects */}
        <div
          className="absolute top-0 right-0 w-96 h-96 rounded-full blur-3xl -z-0 opacity-20"
          style={{ backgroundColor: theme.accentColor }}
        />
        <div
          className="absolute bottom-0 left-0 w-64 h-64 rounded-full blur-2xl -z-0 opacity-10"
          style={{ backgroundColor: theme.accentColor }}
        />

        <div className="relative z-10 space-y-4 max-w-2xl text-center md:text-left">
          <div
            className="inline-flex items-center gap-2 px-3 me-auto py-1.5 rounded-full border text-xs font-bold"
            style={{
              backgroundColor: theme.cardBg,
              borderColor: theme.borderColor || 'rgba(255, 255, 255, 0.1)',
              color: theme.textColor,
            }}
          >
            <Sparkles className="w-3.5 h-3.5" style={{ color: theme.accentColor }} />
            <span>{t('discover_title')}</span>
          </div>

          <h1 className="text-4xl md:text-5xl font-black tracking-tight leading-tight">
            {t('find_favorite')}{' '}
            <span
              className="underline decoration-2"
              style={{ color: theme.accentColor, stroke: theme.accentColor }}
            >
              Hang
            </span>
            .
          </h1>

          <p className="text-sm md:text-base leading-relaxed opacity-80">{t('explore_description')}</p>
        </div>

        {/* Hero Raccoon Avatar */}
        <div className="relative z-10 flex-shrink-0">
          <div
            className="w-32 h-32 md:w-40 md:h-40 rounded-3xl border-4 p-2 shadow-2xl transform rotate-3 hover:rotate-0 transition-all duration-300 overflow-hidden"
            style={{
              backgroundColor: theme.bgPrimary,
              borderColor: theme.borderColor || 'rgba(255, 255, 255, 0.1)',
            }}
          >
            <img
              src={logo || '/hangin-icon.png'}
              alt="HangIn Raccoon"
              className="w-full h-full object-cover rounded-2xl"
            />
          </div>
        </div>
      </div>

      {/* Search & Categories Bar */}
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          {/* Search Bar */}
          <div className="relative w-full md:w-96">
            <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 opacity-50" />
            <input
              type="text"
              placeholder={t('search_placeholder')}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full border rounded-2xl pl-11 pr-4 py-3 text-sm placeholder-gray-400 focus:outline-none transition-all shadow-md"
              style={{
                backgroundColor: theme.bgSecondary,
                borderColor: theme.borderColor || 'rgba(255, 255, 255, 0.1)',
                color: theme.textColor,
              }}
            />
          </div>

          {/* Category Filter Tabs */}
          <div
            className="flex items-center gap-2 border p-1.5 rounded-2xl overflow-x-auto w-full md:w-auto"
            style={{
              backgroundColor: theme.bgSecondary,
              borderColor: theme.borderColor || 'rgba(255, 255, 255, 0.1)',
            }}
          >
            {['all', 'gaming', 'news', 'art'].map((tab) => {
              const isActive = activeTab === tab;
              return (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold capitalize transition-all whitespace-nowrap border ${
                    isActive ? 'shadow-sm' : 'opacity-70 hover:opacity-100'
                  }`}
                  style={{
                    backgroundColor: isActive ? theme.accentColor : 'transparent',
                    borderColor: isActive ? theme.accentColor : 'transparent',
                    color: isActive ? '#ffffff' : theme.textColor,
                  }}
                >
                  {tab === 'all'
                    ? '🌐 All Hangs'
                    : tab === 'gaming'
                    ? '🎮 Gaming'
                    : tab === 'news'
                    ? '📰 News'
                    : '🎨 Art'}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Hangs Grid List */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-bold flex items-center gap-2">
            <Compass className="w-5 h-5" style={{ color: theme.accentColor }} />
            <span>{t('active_hangs', { count: filteredHangs.length })}</span>
          </h3>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-64 border rounded-3xl animate-pulse"
                style={{
                  backgroundColor: theme.bgSecondary,
                  borderColor: theme.borderColor || 'rgba(255, 255, 255, 0.1)',
                }}
              />
            ))}
          </div>
        ) : filteredHangs.length === 0 ? (
          <div
            className="border rounded-3xl p-12 text-center space-y-3 opacity-70"
            style={{
              backgroundColor: theme.bgSecondary,
              borderColor: theme.borderColor || 'rgba(255, 255, 255, 0.1)',
            }}
          >
            <Users className="w-12 h-12 mx-auto stroke-1" />
            <p className="text-base font-bold">{t('no_hangs')}</p>
            <p className="text-xs">{t('create_first_hang')}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredHangs.map((hang) => {
              const iconSource = hang.icon_url || hang.icon;
              const bannerSource = hang.banner_url || hang.banner;

              return (
                <div
                  key={hang.id}
                  onClick={() => navigate(`/hang/${hang.id}`)}
                  className="group border hover:scale-[1.02] rounded-3xl shadow-lg hover:shadow-2xl transition-all cursor-pointer flex flex-col justify-between relative overflow-hidden"
                  style={{
                    backgroundColor: theme.cardBg,
                    borderColor: theme.borderColor || 'rgba(255, 255, 255, 0.1)',
                    color: theme.textColor,
                  }}
                >
                  {/* Banner Section (z-0 عشان يفضل ورا) */}
                  <div className="h-28 w-full relative overflow-hidden bg-black/20 z-0">
                    {bannerSource && isImageUrl(bannerSource) ? (
                      <img
                        src={bannerSource}
                        alt={`${hang.name} banner`}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    ) : (
                      <div
                        className="w-full h-full opacity-30"
                        style={{
                          background: `linear-gradient(135deg, ${theme.accentColor || '#10b981'} 0%, ${theme.bgSecondary || '#0f172a'} 100%)`,
                        }}
                      />
                    )}

                    {/* Badge: Public / Private */}
                    <div className="absolute top-3 right-3 z-10">
                      {hang.is_private ? (
                        <span className="flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-full bg-red-950/80 text-red-400 border border-red-800/50 backdrop-blur-md">
                          <Lock className="w-3 h-3" />
                          Private
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-full bg-emerald-950/80 text-emerald-400 border border-emerald-800/50 backdrop-blur-md">
                          <Globe className="w-3 h-3" />
                          Public
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Details Container (relative z-10) */}
                  <div className="p-6 pt-0 space-y-4 flex-1 flex flex-col justify-between relative z-10">
                    <div className="space-y-3">
                      {/* Icon Avatar Container (relative z-20 لتثبيت الأيقونة في المقدمة) */}
                      <div className="-mt-8 flex justify-between items-end relative z-20">
                        <div
                          className="w-16 h-16 rounded-2xl border-4 shadow-md flex items-center justify-center text-3xl overflow-hidden group-hover:scale-105 transition-transform"
                          style={{
                            backgroundColor: theme.bgPrimary,
                            borderColor: theme.cardBg,
                          }}
                        >
                          {iconSource && isImageUrl(iconSource) ? (
                            <img
                              src={iconSource}
                              alt={hang.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span>{iconSource || '🦝'}</span>
                          )}
                        </div>
                      </div>

                      {/* Name & Description */}
                      <div>
                        <h4 className="text-lg font-extrabold flex items-center gap-2 group-hover:opacity-80 transition-opacity">
                          <span>{hang.name}</span>{hang.is_verified && <BadgeCheck className={`h-4 w-4 shrink-0 ${hang.is_official ? 'text-amber-300' : 'text-sky-300'}`} aria-label={hang.is_official ? 'Official HangIn server' : 'Verified server'} title={hang.is_official ? 'Official HangIn server' : 'Verified server'} />}
                        </h4>
                        <p className="text-xs mt-1 line-clamp-2 leading-relaxed opacity-70">
                          {hang.description || 'No description provided.'}
                        </p>
                      </div>
                    </div>

                    {/* Bottom Action */}
                    <div
                      className="pt-4 border-t flex items-center justify-between text-xs mt-auto"
                      style={{ borderColor: theme.borderColor || 'rgba(255, 255, 255, 0.1)' }}
                    >
                      <span
                        className="capitalize font-semibold px-2 py-0.5 rounded border"
                        style={{
                          backgroundColor: theme.bgPrimary,
                          borderColor: theme.borderColor || 'rgba(255, 255, 255, 0.1)',
                        }}
                      >
                        {hang.category || 'general'}
                      </span>

                      <span
                        className="font-bold group-hover:translate-x-1 transition-transform flex items-center gap-1 text-xs"
                        style={{ color: theme.accentColor }}
                      >
                        <span>Enter Hang</span>
                        <ArrowRight className="w-4 h-4" />
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
