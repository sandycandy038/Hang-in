import { useState, useEffect, useCallback, useRef } from 'react';
import { 
  Camera, Image as ImageIcon, Save, LogOut, Loader2,
  Edit3, Sparkles, Palette, X as CloseIcon, Gamepad2, CalendarDays, Check, Activity,
  ArrowUpRight, AtSign, CircleUserRound, WandSparkles,
  Heart, Plus, Trash2, ListChecks, ImagePlus, GripVertical, Music2, Play, Pause, Volume2
} from 'lucide-react';
import { supabase } from '../supabaseClient';
import { playSound } from '../lib/soundEffects';
import { appAsset } from '../lib/appAsset';
import { uploadToTelegram } from '../lib/telegramMedia';
import { AVATAR_SHOP } from '../data/avatarShop';
import EmojiPicker from '../components/EmojiPicker';
import ProfileBio from '../components/ProfileBio';
import VerifiedBadge from '../components/VerifiedBadge';

const PROFILE_DECORATIONS = [
  { id: 'none', name: 'No frame', src: null, tone: 'from-slate-400/20 to-slate-200/10' },
  { id: 'starpurpel', name: 'Starlight', src: appAsset('profile-decorations/starpurpel.png'), tone: 'from-indigo-400/20 to-amber-200/10' },
  { id: 'bunny', name: 'Sweet Bunny', src: appAsset('profile-decorations/bunny.png'), tone: 'from-pink-400/20 to-rose-200/10' },
  { id: 'kitty', name: 'Lovely Kitty', src: appAsset('profile-decorations/kitty.png'), tone: 'from-rose-400/20 to-pink-200/10' },
  { id: 'panda', name: 'Panda Garden', src: appAsset('profile-decorations/panda.png'), tone: 'from-fuchsia-400/20 to-emerald-200/10' },
  { id: 'medic', name: 'Helper', src: appAsset('profile-decorations/medic.png'), tone: 'from-rose-400/20 to-white/10' },
  { id: 'black-kitty', name: 'Midnight Kitty', src: appAsset('profile-decorations/black-kitty.png'), tone: 'from-slate-400/20 to-pink-200/10' },
  { id: 'burger', name: 'Burger Bite', src: appAsset('profile-decorations/burger.png'), tone: 'from-amber-400/20 to-orange-200/10' },
  { id: 'cookie', name: 'Cookie Crumb', src: appAsset('profile-decorations/cookie.png'), tone: 'from-orange-300/20 to-amber-100/10' },
  { id: 'cherry-pie', name: 'Cherry Pie', src: appAsset('profile-decorations/cherry-pie.png'), tone: 'from-rose-400/20 to-orange-200/10' },
  { id: 'pumpkin-pie', name: 'Pumpkin Pie', src: appAsset('profile-decorations/pumpkin-pie.png'), tone: 'from-orange-400/20 to-amber-200/10' },
  { id: 'nerd', name: 'Little Genius', src: appAsset('profile-decorations/nerd.png'), tone: 'from-indigo-400/20 to-cyan-200/10' },
  { id: 'little-chick', name: 'Tiny Chick', src: appAsset('profile-decorations/little-chick.png'), tone: 'from-yellow-300/20 to-amber-100/10' },
];

const PROFILE_WIDGETS = [
  { id: 'decorations', name: 'Decoration collection' },
  { id: 'status', name: 'Current status' },
  { id: 'game', name: 'Favorite game' },
  { id: 'music', name: 'Music player' },
];
const DEFAULT_PROFILE_WIDGETS = PROFILE_WIDGETS.map((widget) => widget.id);
const DEFAULT_PROFILE_VISIBILITY = { socials: 'everyone', status: 'everyone', favorite_game: 'everyone', collection: 'everyone', mood: 'everyone' };
const PROFILE_PRIVACY_ITEMS = [
  { id: 'socials', label: 'Connected accounts' },
  { id: 'status', label: 'Online / offline status' },
  { id: 'favorite_game', label: 'Favorite game' },
  { id: 'collection', label: 'Decoration collection' },
  { id: 'mood', label: 'Mood and status text' },
];

const DEFAULT_SOCIALS = {
  twitch: '',
  twitter: '',
  youtube: '',
  tiktok: '',
  roblox: '',
  spotify: '',
};

const Icons = {
  Youtube: () => (
    <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-16.2 0A2 2 0 0 1 2.5 17" />
      <polygon points="10 15 15 12 10 9 10 15" />
    </svg>
  ),
  Tiktok: () => (
    <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5" />
    </svg>
  ),
  Roblox: () => (
    <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
      <path d="M5.164 0L0 18.836 18.836 24 24 5.164 5.164 0zm8.672 13.914l-3.75-1.023 1.023-3.75 3.75 1.023-1.023 3.75z"/>
    </svg>
  ),
  Spotify: () => (
    <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <path d="M8 11.5c2.5-1 6-1 8.5 0" />
      <path d="M9 15c2-.7 4.5-.7 6.5 0" />
      <path d="M7 8.5c3.5-1.2 8.5-1.2 12 0" />
    </svg>
  ),
  Twitch: () => (
    <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 2H3v16h5v4l4-4h5l4-4V2zm-10 9V7m5 4V7" />
    </svg>
  ),
  Twitter: () => (
    <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z" />
    </svg>
  )
};

export default function Profile({ user, onLogout, viewUserId, viewHangId }) {
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isEditChoiceOpen, setIsEditChoiceOpen] = useState(false);
  const [isChoosingServer, setIsChoosingServer] = useState(false);
  const [availableHangs, setAvailableHangs] = useState([]);
  const [selectedHangId, setSelectedHangId] = useState('');
  const [editingServerId, setEditingServerId] = useState('');
  const [loadError, setLoadError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [saveSuccess, setSaveSuccess] = useState('');

  // Profile States
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [pronouns, setPronouns] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [bannerUrl, setBannerUrl] = useState('');
  const [accountCreatedAt, setAccountCreatedAt] = useState('');
  const [bio, setBio] = useState('');
  const [isVerified, setIsVerified] = useState(false);
  const [profileRole, setProfileRole] = useState('Member');
  const [verificationBadgeColor, setVerificationBadgeColor] = useState('#60A5FA');
  const [badgeColorDraft, setBadgeColorDraft] = useState('#60A5FA');
  const [mentionPickerOpen, setMentionPickerOpen] = useState(false);
  const [mentionSearch, setMentionSearch] = useState('');
  const [mentionResults, setMentionResults] = useState([]);
  const [primaryColor, setPrimaryColor] = useState('#2b2d42'); // لون أرضية البروفايل
  const [accentColor, setAccentColor] = useState('#8d99ae');   // لون أسفل البروفايل لتدرج ممتاز
  const [customBadge, setCustomBadge] = useState('Pro Gamer');
  const [avatarDecoration, setAvatarDecoration] = useState('starpurpel');
  const [profileInventory, setProfileInventory] = useState(['starpurpel']);
  const [selectedDecorations, setSelectedDecorations] = useState(['starpurpel', 'bunny', 'medic']);
  const [profileStatus, setProfileStatus] = useState('');
  const [favoriteGame, setFavoriteGame] = useState('');
  const [profileWidgets, setProfileWidgets] = useState(DEFAULT_PROFILE_WIDGETS);
  const [showWidgetPicker, setShowWidgetPicker] = useState(false);
  const [wishlist, setWishlist] = useState([]);
  const [activeSection, setActiveSection] = useState('main');
  const [socials, setSocials] = useState(DEFAULT_SOCIALS);
  const [profileEmoji, setProfileEmoji] = useState('✨');
  const [showProfileEmojiPicker, setShowProfileEmojiPicker] = useState(false);
  const [thoughtText, setThoughtText] = useState('');
  const [thoughtEmoji, setThoughtEmoji] = useState('💭');
  const [showThoughtEmojiPicker, setShowThoughtEmojiPicker] = useState(false);
  const [thoughtEmojiUrl, setThoughtEmojiUrl] = useState('');
  const [thoughtServerId, setThoughtServerId] = useState('');
  const [serverEmojiChoices, setServerEmojiChoices] = useState([]);
  const [presenceStatus, setPresenceStatus] = useState('online');
  const [profileStickers, setProfileStickers] = useState([]);
  const [customWidgets, setCustomWidgets] = useState([]);
  const [openProfileMusic, setOpenProfileMusic] = useState('');
  const [musicWidget, setMusicWidget] = useState({ audioUrl: '', coverUrl: '', title: '', artist: '', duration: '' });
  const [widgetMusicPlaying, setWidgetMusicPlaying] = useState(false);
  const [openMusicBlocked, setOpenMusicBlocked] = useState(false);
  const [openMusicError, setOpenMusicError] = useState('');
  const openMusicRef = useRef(null);
  const widgetMusicRef = useRef(null);
  const [widgetImage, setWidgetImage] = useState('');
  const [widgetTitle, setWidgetTitle] = useState('');
  const [widgetDescription, setWidgetDescription] = useState('');
  const [widgetLayout, setWidgetLayout] = useState('side');
  const [stickerUploading, setStickerUploading] = useState(false);
  const [serverProfiles, setServerProfiles] = useState({});
  const [baseSocialLinks, setBaseSocialLinks] = useState({});
  const [profileVisibility, setProfileVisibility] = useState(DEFAULT_PROFILE_VISIBILITY);
  const [storyAudienceDefault, setStoryAudienceDefault] = useState('everyone');
  const [viewerIsFriend, setViewerIsFriend] = useState(false);
  const [serverMembership, setServerMembership] = useState(null);
  const profileCanvasRef = useRef(null);
  const profilePreviewRef = useRef(null);
  const stickerDragRef = useRef(null);
  const stickerDraftRef = useRef(profileStickers);
  const wishlistItems = wishlist.map((entry) => typeof entry === 'string' ? entry : entry?.id).map((id) => AVATAR_SHOP.find((item) => item.id === id)).filter(Boolean);

  const userId = user?.id;
  const userMetadata = user?.user_metadata;
  const userEmail = user?.email;
  const isViewingOther = !!viewUserId && viewUserId !== user?.id;
  const profileSurfaceStyle = {
    background: `linear-gradient(135deg, color-mix(in srgb, ${primaryColor} 42%, #11131d), color-mix(in srgb, ${accentColor} 30%, #11131d) 58%, color-mix(in srgb, ${primaryColor} 24%, #11131d))`,
    borderColor: `color-mix(in srgb, ${accentColor} 68%, transparent)`,
    boxShadow: `0 12px 38px -26px ${primaryColor}cc, inset 0 1px 0 color-mix(in srgb, ${accentColor} 25%, transparent)`,
  };
  const canViewField = (field) => !isViewingOther || profileVisibility[field] === 'everyone' || (profileVisibility[field] === 'friends' && viewerIsFriend);

  const saveWishlist = async (nextWishlist) => {
    if (!userId || isViewingOther) return;
    const social_links = { ...baseSocialLinks, profile_wishlist: nextWishlist };
    const { error } = await supabase.from('profiles').update({ social_links }).eq('id', userId);
    if (error) return alert(`Could not save wishlist: ${error.message}`);
    setBaseSocialLinks(social_links);
    setWishlist(nextWishlist);
  };

  const handleStickerUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      setStickerUploading(true);
      const url = await uploadToTelegram(file);
      const next = [...profileStickers, { id: `${Date.now()}`, url, x: 0.82, y: 0.55 }];
      stickerDraftRef.current = next;
      setProfileStickers(next);
    } catch (error) {
      setSaveError(`Sticker upload failed: ${error.message}`);
    } finally {
      setStickerUploading(false);
      event.target.value = '';
    }
  };

  const handleWidgetImageUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      setUploading(true);
      setWidgetImage(await uploadToTelegram(file));
    } catch (error) {
      setSaveError(`Widget image upload failed: ${error.message}`);
    } finally {
      setUploading(false);
      event.target.value = '';
    }
  };

  const handleMusicCoverUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      setUploading(true);
      const coverUrl = await uploadToTelegram(file);
      setMusicWidget((current) => ({ ...current, coverUrl }));
    } catch (error) {
      setSaveError(`Music cover upload failed: ${error.message}`);
    } finally {
      setUploading(false);
      event.target.value = '';
    }
  };

  const handleAudioUpload = async (event, destination) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      setUploading(true);
      const audioUrl = await uploadToTelegram(file, { name: `profile_audio_${file.name}` });
      if (destination === 'open') setOpenProfileMusic(audioUrl);
      else setMusicWidget((current) => ({ ...current, audioUrl }));
    } catch (error) {
      setSaveError(`Audio upload failed: ${error.message}`);
    } finally {
      setUploading(false);
      event.target.value = '';
    }
  };

  const toggleWidgetMusic = async () => {
    const audio = widgetMusicRef.current;
    if (!audio || !musicWidget.audioUrl) return;
    if (widgetMusicPlaying) {
      audio.pause();
      setWidgetMusicPlaying(false);
      return;
    }
    try {
      audio.src = musicWidget.audioUrl;
      await audio.play();
      setWidgetMusicPlaying(true);
    } catch (error) {
      setSaveError(`Could not play this track: ${error.message || 'check the audio URL'}`);
    }
  };

  const addCustomWidget = () => {
    if (!widgetTitle.trim() || !widgetImage) return;
    setCustomWidgets((current) => [...current, { id: `${Date.now()}`, image: widgetImage, title: widgetTitle.trim(), description: widgetDescription.trim(), layout: widgetLayout }]);
    setWidgetImage(''); setWidgetTitle(''); setWidgetDescription('');
  };

  const handleStickerPointerDown = (event, stickerId) => {
    if (!profileCanvasRef.current) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    stickerDragRef.current = { id: stickerId, canvas: profileCanvasRef.current };
  };

  const handleStickerPointerMove = (event) => {
    if (!stickerDragRef.current?.canvas) return;
    const rect = stickerDragRef.current.canvas.getBoundingClientRect();
    const x = Math.max(0.04, Math.min(0.96, (event.clientX - rect.left) / rect.width));
    const y = Math.max(0.03, Math.min(0.97, (event.clientY - rect.top) / rect.height));
    const nextStickers = profileStickers.map((item) => item.id === stickerDragRef.current.id ? { ...item, x, y } : item);
    stickerDraftRef.current = nextStickers;
    setProfileStickers(nextStickers);
  };

  const handleStickerPointerUp = () => {
    if (!stickerDragRef.current) return;
    stickerDragRef.current = null;
  };

  const getProfile = useCallback(async () => {
    try {
      setLoading(true);
      const profileId = viewUserId || userId;
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', profileId)
        .maybeSingle();

      if (error) throw error;

      const profile = data || {};
      setIsVerified(!!profile.is_verified);
      setProfileRole(profile.role || 'Member');
      setVerificationBadgeColor(profile.verification_badge_color || '#60A5FA');
      setBadgeColorDraft(profile.verification_badge_color || '#60A5FA');
      const metadata = userMetadata || {};
      const socialLinks = profile.social_links || {};
      setBaseSocialLinks(socialLinks);
      const { avatar_decoration, profile_badges, profile_status, favorite_game, profile_widgets, primary_color, accent_color, profile_wishlist, profile_inventory, presence_status, profile_emoji, profile_stickers, custom_profile_widgets, profile_open_music, profile_music_widget, server_profiles, profile_visibility, story_audience_default, thought_text, thought_emoji, thought_emoji_url, thought_server_id, ...profileSocials } = socialLinks;
      const serverProfileMap = server_profiles && typeof server_profiles === 'object' ? server_profiles : {};
      const activeServerProfile = viewHangId ? serverProfileMap[viewHangId] || {} : {};
      setProfileVisibility({ ...DEFAULT_PROFILE_VISIBILITY, ...(activeServerProfile.profile_visibility || profile_visibility || {}) });
      setStoryAudienceDefault(story_audience_default || 'everyone');
      setThoughtText(activeServerProfile.thought_text ?? thought_text ?? '');
      setThoughtEmoji(activeServerProfile.thought_emoji || thought_emoji || '💭');
      setThoughtEmojiUrl(activeServerProfile.thought_emoji_url || thought_emoji_url || '');
      setThoughtServerId(activeServerProfile.thought_server_id || thought_server_id || '');

      setLoadError('');
      setIsEditing(false);
      setUsername(profile.username || metadata.username || userEmail?.split('@')[0] || '');
      setFullName(activeServerProfile.full_name || profile.full_name || metadata.full_name || '');
      setPronouns(activeServerProfile.pronouns || profile.pronouns || '');
      setAccountCreatedAt(profile.created_at || (profileId === userId ? user?.created_at : '') || '');
      setAvatarUrl(activeServerProfile.avatar_url || profile.avatar_url || '');
      setBannerUrl(activeServerProfile.banner_url || profile.banner_url || '');
      setBio(activeServerProfile.bio ?? profile.bio ?? '');
      setPrimaryColor(activeServerProfile.primary_color || primary_color || profile.primary_color || '#2b2d42');
      setAccentColor(activeServerProfile.accent_color || accent_color || profile.accent_color || '#8d99ae');
      setCustomBadge(activeServerProfile.custom_badge || profile.custom_badge || profile.role || 'Member');
      setSocials({ ...DEFAULT_SOCIALS, ...profileSocials, ...(activeServerProfile.socials || {}) });
      setAvatarDecoration(avatar_decoration || 'starpurpel');
      setProfileInventory(profile.role === 'Owner'
        ? PROFILE_DECORATIONS.filter((decoration) => decoration.src).map((decoration) => decoration.id)
        : Array.isArray(profile_inventory) ? profile_inventory : [avatar_decoration || 'starpurpel']);
      setSelectedDecorations(profile_badges || ['starpurpel', 'bunny', 'medic']);
      setProfileStatus(activeServerProfile.profile_status ?? profile_status ?? '');
      setAvatarDecoration(activeServerProfile.avatar_decoration || avatar_decoration || 'starpurpel');
      setSelectedDecorations(Array.isArray(activeServerProfile.profile_badges) ? activeServerProfile.profile_badges : profile_badges || ['starpurpel', 'bunny', 'medic']);
      setFavoriteGame(activeServerProfile.favorite_game ?? favorite_game ?? '');
      setProfileWidgets(Array.isArray(activeServerProfile.profile_widgets) ? activeServerProfile.profile_widgets : Array.isArray(profile_widgets) ? profile_widgets : DEFAULT_PROFILE_WIDGETS);
      setWishlist(Array.isArray(profile_wishlist) ? profile_wishlist : []);
      setProfileEmoji(activeServerProfile.profile_emoji || profile_emoji || '✨');
      setPresenceStatus(presence_status || 'online');
      const loadedStickers = Array.isArray(activeServerProfile.profile_stickers) ? activeServerProfile.profile_stickers : Array.isArray(profile_stickers) ? profile_stickers : [];
      stickerDraftRef.current = loadedStickers;
      setProfileStickers(loadedStickers);
      setCustomWidgets(Array.isArray(activeServerProfile.custom_profile_widgets) ? activeServerProfile.custom_profile_widgets : Array.isArray(custom_profile_widgets) ? custom_profile_widgets : []);
      setOpenProfileMusic(profile_open_music || '');
      setMusicWidget({ audioUrl: '', coverUrl: '', title: '', artist: '', duration: '', ...(profile_music_widget && typeof profile_music_widget === 'object' ? profile_music_widget : {}) });
      setServerProfiles(serverProfileMap);
    } catch (err) {
      console.error('Error loading profile:', err);
      setLoadError(err.message || 'Could not load your profile.');
    } finally {
      setLoading(false);
    }
  }, [user?.created_at, userEmail, userId, userMetadata, viewHangId, viewUserId]);

  useEffect(() => {
    // Loading remote profile data here is the effect's intended state synchronization.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (userId) getProfile();
  }, [getProfile, userId]);

  useEffect(() => {
    const audio = openMusicRef.current;
    if (!isViewingOther || !openProfileMusic || !audio || loading) {
      if (audio) {
        audio.pause();
        audio.currentTime = 0;
        audio.removeAttribute('src');
        audio.load();
      }
      setOpenMusicBlocked(false);
      setOpenMusicError('');
      return undefined;
    }
    audio.pause();
    audio.currentTime = 0;
    audio.src = openProfileMusic;
    audio.load();
    setOpenMusicError('');
    audio.play().then(() => setOpenMusicBlocked(false)).catch((error) => {
      setOpenMusicBlocked(true);
      setOpenMusicError(error?.name === 'NotAllowedError' ? 'Press play to allow profile music.' : 'The profile music could not be played.');
    });
    return () => {
      audio.pause();
      audio.currentTime = 0;
      audio.removeAttribute('src');
      audio.load();
    };
  }, [isViewingOther, openProfileMusic, loading, viewUserId, viewHangId]);

  useEffect(() => {
    if (!mentionPickerOpen) return undefined;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      let request = supabase.from('profiles').select('id, username, full_name, avatar_url').not('username', 'is', null).order('username').limit(8);
      if (mentionSearch.trim()) request = request.ilike('username', `%${mentionSearch.trim()}%`);
      const { data, error } = await request;
      if (!cancelled) setMentionResults(error ? [] : data || []);
    }, 180);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [mentionPickerOpen, mentionSearch]);

  const insertProfileMention = (profile) => {
    const prefix = bio && !/\s$/.test(bio) ? ' ' : '';
    setBio(`${bio}${prefix}@${profile.username} `);
    setMentionPickerOpen(false);
    setMentionSearch('');
  };

  useEffect(() => {
    const refreshProfile = () => getProfile();
    window.addEventListener('hangin-profile-updated', refreshProfile);
    return () => window.removeEventListener('hangin-profile-updated', refreshProfile);
  }, [getProfile]);

  useEffect(() => {
    if (!viewHangId || !viewUserId) { setServerMembership(null); return; }
    let cancelled = false;
    (async () => {
      const { data: membership } = await supabase.from('hang_members').select('role, joined_at').eq('hang_id', viewHangId).eq('user_id', viewUserId).maybeSingle();
      if (!membership || cancelled) { if (!cancelled) setServerMembership(null); return; }
      const { data: roleData } = await supabase.from('hang_roles').select('name, color, emoji').eq('hang_id', viewHangId).eq('name', membership.role).maybeSingle();
      if (!cancelled) setServerMembership({ ...membership, roleData });
    })();
    return () => { cancelled = true; };
  }, [viewHangId, viewUserId]);

  useEffect(() => {
    if (!isViewingOther || !userId || !viewUserId) { setViewerIsFriend(false); return; }
    let cancelled = false;
    supabase.from('friendships').select('id').eq('status', 'accepted')
      .or(`and(user_id.eq.${userId},friend_id.eq.${viewUserId}),and(user_id.eq.${viewUserId},friend_id.eq.${userId})`)
      .limit(1)
      .maybeSingle()
      .then(({ data }) => { if (!cancelled) setViewerIsFriend(!!data); });
    return () => { cancelled = true; };
  }, [isViewingOther, userId, viewUserId]);

  const openEditChooser = async () => {
    if (!userId || isViewingOther) return;
    const [{ data: owned }, { data: memberships }] = await Promise.all([
      supabase.from('hangs').select('id, name').eq('owner_id', userId),
      supabase.from('hang_members').select('hangs(id, name)').eq('user_id', userId),
    ]);
    const hangs = [...(owned || []), ...(memberships || []).map((entry) => Array.isArray(entry.hangs) ? entry.hangs[0] : entry.hangs).filter(Boolean)];
    const uniqueHangs = Array.from(new Map(hangs.map((hang) => [hang.id, hang])).values());
    setAvailableHangs(uniqueHangs);
    const hangIds = uniqueHangs.map((hang) => hang.id);
    if (hangIds.length) {
      const { data: expressions } = await supabase.from('hang_expressions').select('id, name, url, hang_id').eq('kind', 'emoji').in('hang_id', hangIds);
      setServerEmojiChoices(expressions || []);
    } else setServerEmojiChoices([]);
    setSelectedHangId(hangs[0]?.id || '');
    setIsChoosingServer(false);
    setIsEditChoiceOpen(true);
  };

  const beginEditing = (hangId = '') => {
    setEditingServerId(hangId);
    setBadgeColorDraft(verificationBadgeColor);
    const override = hangId ? serverProfiles[hangId] || {} : {};
    setBannerUrl(override.banner_url || bannerUrl);
    setBio(override.bio ?? bio);
    setPrimaryColor(override.primary_color || primaryColor);
    setAccentColor(override.accent_color || accentColor);
    setProfileStatus(override.profile_status ?? profileStatus);
    setProfileEmoji(override.profile_emoji || profileEmoji);
    setFavoriteGame(override.favorite_game ?? favoriteGame);
    setUsername(override.username || username);
    setFullName(override.full_name || fullName);
    setPronouns(override.pronouns || pronouns);
    setAvatarUrl(override.avatar_url || avatarUrl);
    setCustomBadge(override.custom_badge || customBadge);
    setSocials({ ...socials, ...(override.socials || {}) });
    setAvatarDecoration(override.avatar_decoration || avatarDecoration);
    setSelectedDecorations(Array.isArray(override.profile_badges) ? override.profile_badges : selectedDecorations);
    setProfileVisibility({ ...profileVisibility, ...(override.profile_visibility || {}) });
    setThoughtText(override.thought_text ?? thoughtText);
    setThoughtEmoji(override.thought_emoji || thoughtEmoji);
    setThoughtEmojiUrl(override.thought_emoji_url || thoughtEmojiUrl);
    setThoughtServerId(override.thought_server_id || thoughtServerId);
    setProfileWidgets(Array.isArray(override.profile_widgets) ? override.profile_widgets : profileWidgets);
    setCustomWidgets(Array.isArray(override.custom_profile_widgets) ? override.custom_profile_widgets : customWidgets);
    setProfileStickers(Array.isArray(override.profile_stickers) ? override.profile_stickers : profileStickers);
    setIsEditChoiceOpen(false);
    setIsEditing(true);
  };

  const uploadImage = async (event, type) => {
    try {
      setUploading(true);
      if (!event.target.files || event.target.files.length === 0) return;

      const file = event.target.files[0];
      const mediaUrl = await uploadToTelegram(file);
      if (type === 'avatar') setAvatarUrl(mediaUrl);
      if (type === 'banner') setBannerUrl(mediaUrl);

    } catch (error) {
      alert('Upload error: ' + error.message);
    } finally {
      setUploading(false);
      event.target.value = '';
    }
  };

  const cancelEditing = () => {
    setIsEditing(false);
    setSaveError('');
    getProfile();
      setEditingServerId('');
  };

  const saveProfile = async (e) => {
    e.preventDefault();
    if (!userId || isViewingOther) return;
    try {
      setLoading(true);
      setSaveError('');
      setSaveSuccess('');
      const updates = {
        id: userId,
        username,
        full_name: fullName,
        pronouns,
        avatar_url: avatarUrl,
        banner_url: bannerUrl,
        bio,
        custom_badge: customBadge,
        social_links: {
          ...baseSocialLinks,
          ...socials,
          avatar_decoration: avatarDecoration,
          profile_inventory: profileInventory,
          profile_badges: selectedDecorations,
          profile_status: profileStatus,
          favorite_game: favoriteGame,
          profile_widgets: profileWidgets,
          profile_open_music: openProfileMusic,
          profile_music_widget: musicWidget,
          primary_color: primaryColor,
          accent_color: accentColor,
          profile_wishlist: wishlist,
          profile_emoji: profileEmoji,
          presence_status: presenceStatus,
          profile_visibility: profileVisibility,
          story_audience_default: storyAudienceDefault,
          thought_text: thoughtText,
          thought_emoji: thoughtEmoji,
          thought_emoji_url: thoughtEmojiUrl,
          thought_server_id: thoughtServerId,
          profile_stickers: profileStickers,
          custom_profile_widgets: customWidgets,
          server_profiles: serverProfiles,
        },
        updated_at: new Date().toISOString(),
      };

      if (editingServerId) {
        const nextServerProfiles = {
          ...serverProfiles,
          [editingServerId]: {
            ...(serverProfiles[editingServerId] || {}),
            banner_url: bannerUrl,
            bio,
            primary_color: primaryColor,
            accent_color: accentColor,
            profile_status: profileStatus,
            profile_emoji: profileEmoji,
            favorite_game: favoriteGame,
            profile_widgets: profileWidgets,
            custom_profile_widgets: customWidgets,
            profile_stickers: profileStickers,
            profile_badges: selectedDecorations,
            avatar_decoration: avatarDecoration,
            avatar_url: avatarUrl,
            username,
            full_name: fullName,
            pronouns,
            custom_badge: customBadge,
            socials,
            profile_visibility: profileVisibility,
            thought_text: thoughtText,
            thought_emoji: thoughtEmoji,
            thought_emoji_url: thoughtEmojiUrl,
            thought_server_id: thoughtServerId,
          },
        };
        const serverSocialLinks = { ...baseSocialLinks, story_audience_default: storyAudienceDefault, server_profiles: nextServerProfiles };
        const { error } = await supabase.from('profiles').update({ social_links: serverSocialLinks }).eq('id', userId);
        if (error) throw error;
        setServerProfiles(nextServerProfiles);
        setBaseSocialLinks(serverSocialLinks);
        setIsEditing(false);
        setSaveSuccess('Your server profile has been updated.');
        playSound('done');
        await getProfile();
        return;
      }

      const { error } = await supabase.from('profiles').upsert(updates);

      if (error) throw error;
      if (profileRole === 'Owner' && isVerified && badgeColorDraft !== verificationBadgeColor) {
        const { error: badgeError } = await supabase.rpc('site_admin_set_user_verified', {
          p_username: username,
          p_is_verified: true,
          p_badge_color: badgeColorDraft,
        });
        if (badgeError) throw badgeError;
        setVerificationBadgeColor(badgeColorDraft);
        window.dispatchEvent(new Event('hangin-profile-updated'));
      }
      setBaseSocialLinks(updates.social_links);
      setIsEditing(false);
      setSaveSuccess('Your profile has been updated.');
      playSound('done');
    } catch (error) {
      console.error('Error updating profile:', error);
      setSaveError(error.message || 'Could not save your profile. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (!user) return null;

  return (
    <div className="relative mx-auto max-w-7xl space-y-6 p-4 text-white sm:p-6 lg:p-8" style={{ '--profile-primary': primaryColor, '--profile-accent': accentColor }}>
      <audio ref={openMusicRef} loop preload="none" onError={() => { setOpenMusicBlocked(true); setOpenMusicError('The profile music file could not be loaded.'); }} />
      <audio ref={widgetMusicRef} preload="metadata" onEnded={() => setWidgetMusicPlaying(false)} onPause={() => setWidgetMusicPlaying(false)} />
      {isViewingOther && openMusicBlocked && openProfileMusic && <div className="fixed bottom-5 right-5 z-30 flex max-w-[min(360px,calc(100vw-40px))] flex-col items-end gap-1"><button type="button" onClick={() => { const audio = openMusicRef.current; if (!audio) return; audio.src = openProfileMusic; audio.load(); audio.play().then(() => { setOpenMusicBlocked(false); setOpenMusicError(''); }).catch((error) => { setOpenMusicBlocked(true); setOpenMusicError(error?.name === 'NotAllowedError' ? 'Press play to allow profile music.' : 'The profile music could not be played.'); }); }} className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#171923]/95 px-4 py-3 text-xs font-bold text-white shadow-2xl backdrop-blur"><Play className="h-4 w-4" />Play profile music</button>{openMusicError && <span role="status" className="rounded-lg bg-[#171923]/95 px-3 py-1.5 text-[10px] text-slate-300 shadow-lg">{openMusicError}</span>}</div>}
      <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden" aria-label="Profile stickers">
        {profileStickers.map((sticker) => <img key={sticker.id} src={sticker.url} alt="Profile sticker" draggable="false" className="absolute h-16 w-16 select-none object-contain drop-shadow-xl sm:h-20 sm:w-20" style={{ left: `${(sticker.x ?? 0.8) * 100}%`, top: `${(sticker.y ?? 0.55) * 100}%`, transform: 'translate(-50%, -50%)' }} />)}
      </div>
      {loadError && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-400/20 bg-rose-400/[0.07] px-4 py-3 text-sm text-rose-100">
          <span>We couldn’t load your profile: {loadError}</span>
          <button type="button" onClick={getProfile} className="font-bold underline underline-offset-4">Try again</button>
        </div>
      )}
      {saveSuccess && <p role="status" className="rounded-2xl border px-4 py-3 text-sm text-white" style={profileSurfaceStyle}>{saveSuccess}</p>}

      <section className="overflow-hidden rounded-[30px] border shadow-[0_28px_90px_-50px_rgba(0,0,0,.9)]" style={{ ...profileSurfaceStyle }}>
        <div
          className="relative h-40 overflow-hidden sm:h-52 lg:h-60"
          style={{
            backgroundColor: primaryColor,
            backgroundImage: bannerUrl ? `linear-gradient(120deg, ${primaryColor}88, ${accentColor}66), url(${bannerUrl})` : `radial-gradient(ellipse at 78% 18%, ${accentColor} 0, transparent 48%), linear-gradient(120deg, ${primaryColor}, color-mix(in srgb, ${accentColor} 55%, #171827) 72%)`,
            backgroundPosition: 'center',
            backgroundSize: 'cover',
          }}
        >
          <div className="absolute inset-0 bg-gradient-to-r from-black/5 via-transparent to-transparent" />
          <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#11131d]/45 to-transparent" />
        </div>

        <div className="relative px-5 pb-6 sm:px-8">
          <div className="-mt-12 flex flex-col gap-5 sm:-mt-14 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex min-w-0 items-end gap-4 sm:gap-5">
              <div className="relative h-[100px] w-[100px] shrink-0 sm:h-32 sm:w-32">
                <div className={`absolute ${avatarDecoration === 'none' ? 'inset-1' : 'inset-[14%]'} overflow-hidden rounded-full border-[3px] border-[#11131d] bg-[#222432] shadow-2xl`}>
                  {avatarUrl ? <img src={avatarUrl} alt={`${username || 'User'} avatar`} className="h-full w-full rounded-full object-cover" /> : <div className="flex h-full w-full items-center justify-center rounded-full text-3xl">🎮</div>}
                </div>
                {PROFILE_DECORATIONS.find((item) => item.id === avatarDecoration)?.src && (
                  <img src={PROFILE_DECORATIONS.find((item) => item.id === avatarDecoration).src} alt={`${PROFILE_DECORATIONS.find((item) => item.id === avatarDecoration).name} avatar frame`} className="pointer-events-none absolute inset-0 z-[2] h-full w-full object-contain drop-shadow-xl" />
                )}
                {canViewField('status') && <span className="absolute bottom-1 right-0 z-[3] h-4 w-4 rounded-full border-[3px] border-[#11131d]" style={{ backgroundColor: ({ online: '#43b581', idle: '#faa61a', dnd: '#f04747', offline: '#747f8d' })[presenceStatus] || '#43b581' }} title={presenceStatus} />}
              </div>

              <div className="min-w-0 pb-1 sm:pb-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="max-w-full truncate text-2xl font-black tracking-tight text-white sm:text-3xl">{fullName || username || 'Gamer'}</h1>
                  <VerifiedBadge profile={{ is_verified: isVerified, verification_badge_color: verificationBadgeColor }} size="h-5 w-5" />
                  {pronouns && <span className="rounded-full border border-white/10 bg-white/[0.07] px-2.5 py-1 text-[10px] font-bold text-white/70">{pronouns}</span>}
                  {canViewField('mood') && <span className="text-lg" title="Profile emoji">{profileEmoji}</span>}
                </div>
                <p className="mt-1 flex items-center gap-1 text-sm font-medium text-slate-400"><AtSign className="h-3.5 w-3.5" />{username || 'username'}</p>
                {thoughtText && <span className="mt-2 inline-flex max-w-[min(440px,75vw)] items-center gap-2 rounded-2xl rounded-tl-md border border-white/10 bg-black/30 px-3 py-2 text-xs font-semibold text-slate-100 shadow-lg"><span className="shrink-0">{thoughtEmojiUrl ? <img src={thoughtEmojiUrl} alt="" className="inline h-5 w-5 object-contain" /> : thoughtEmoji || '💭'}</span><span className="truncate">{thoughtText}</span></span>}
                <span className="mt-2 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white" style={{ backgroundColor: `color-mix(in srgb, ${accentColor} 42%, #11131d)`, borderColor: `${accentColor}bb` }}>
                  <WandSparkles className="h-3 w-3" style={{ color: accentColor }} />{customBadge}
                </span>
              </div>
            </div>

            {!isViewingOther && (
              <div className="flex items-center gap-2 sm:pb-2">
                <button type="button" onClick={() => { setSaveError(''); setSaveSuccess(''); openEditChooser(); }} className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-black text-white shadow-lg transition hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2" style={{ backgroundColor: primaryColor }}>
                  <Edit3 className="h-4 w-4" />Edit profile
                </button>
                <button type="button" onClick={onLogout} aria-label="Log out" className="rounded-xl border border-white/10 bg-white/[0.06] p-2.5 text-slate-300 transition hover:border-rose-300/30 hover:bg-rose-400/10 hover:text-rose-100">
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>

        </div>
      </section>

      <nav className="flex flex-wrap gap-2 rounded-2xl border border-white/10 bg-[#11131d] p-2" aria-label="Profile sections">
        <button type="button" onClick={() => setActiveSection('main')} className={`rounded-xl px-4 py-2.5 text-xs font-extrabold transition ${activeSection === 'main' ? 'text-white shadow-lg' : 'text-slate-400 hover:bg-white/[0.05] hover:text-white'}`} style={activeSection === 'main' ? { background: `linear-gradient(115deg, ${primaryColor}, ${accentColor})`, boxShadow: `0 6px 22px -8px ${primaryColor}` } : undefined}><CircleUserRound className="mr-2 inline h-4 w-4" />Main</button>
        <button type="button" onClick={() => setActiveSection('board')} className={`rounded-xl px-4 py-2.5 text-xs font-extrabold transition ${activeSection === 'board' ? 'text-white shadow-lg' : 'text-slate-400 hover:bg-white/[0.05] hover:text-white'}`} style={activeSection === 'board' ? { background: `linear-gradient(115deg, ${primaryColor}, ${accentColor})`, boxShadow: `0 6px 22px -8px ${primaryColor}` } : undefined}><Sparkles className="mr-2 inline h-4 w-4" />Board</button>
        <button type="button" onClick={() => setActiveSection('wishlist')} className={`rounded-xl px-4 py-2.5 text-xs font-extrabold transition ${activeSection === 'wishlist' ? 'text-white shadow-lg' : 'text-slate-400 hover:bg-white/[0.05] hover:text-white'}`} style={activeSection === 'wishlist' ? { backgroundColor: primaryColor } : undefined}><Heart className="mr-2 inline h-4 w-4" />Wishlist <span className="ml-1 opacity-70">{wishlist.length}</span></button>
      </nav>

      {activeSection === 'main' && <div className="grid gap-4 lg:grid-cols-12">
        <section className="rounded-[26px] border p-5 sm:p-6 lg:col-span-8" style={profileSurfaceStyle}>
          <div className="flex items-center justify-between">
            <div><p className="text-[9px] font-black uppercase tracking-[0.2em] text-indigo-300">A LITTLE ABOUT YOU</p><h3 className="mt-1 text-lg font-black">About me</h3></div>
            <Sparkles className="h-5 w-5 text-indigo-200" />
          </div>
          <ProfileBio text={bio || 'Your story goes here. Add a few words to introduce yourself to the community.'} className="mt-5 block min-h-16 whitespace-pre-line text-sm leading-7 text-slate-300" />
          {canViewField('socials') && <div className="mt-5 flex flex-wrap gap-2 border-t border-white/[0.08] pt-4">
            {socials.youtube && <span className="inline-flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.035] px-3 py-2 text-[11px] font-semibold text-slate-200"><Icons.Youtube />{socials.youtube}</span>}
            {socials.tiktok && <span className="inline-flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.035] px-3 py-2 text-[11px] font-semibold text-slate-200"><Icons.Tiktok />{socials.tiktok}</span>}
            {socials.roblox && <span className="inline-flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.035] px-3 py-2 text-[11px] font-semibold text-slate-200"><Icons.Roblox />{socials.roblox}</span>}
            {socials.spotify && <span className="inline-flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.035] px-3 py-2 text-[11px] font-semibold text-slate-200"><Icons.Spotify />{socials.spotify}</span>}
            {socials.twitch && <span className="inline-flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.035] px-3 py-2 text-[11px] font-semibold text-slate-200"><Icons.Twitch />{socials.twitch}</span>}
            {socials.twitter && <span className="inline-flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.035] px-3 py-2 text-[11px] font-semibold text-slate-200"><Icons.Twitter />@{socials.twitter}</span>}
            {!Object.values(socials).some(Boolean) && <span className="text-[11px] text-slate-500">Your connected socials will show up here.</span>}
          </div>}
        </section>

        <section className="flex items-center gap-4 rounded-[26px] border p-5 sm:p-6 lg:col-span-4" style={profileSurfaceStyle}>
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl" style={{ background: `linear-gradient(135deg, ${primaryColor}, ${accentColor})` }}><CalendarDays className="h-5 w-5 text-white" /></span>
          <div><p className="text-[9px] font-black uppercase tracking-[0.16em]" style={{ color: accentColor }}>MEMBER SINCE</p><p className="mt-1 text-sm font-extrabold text-white">{accountCreatedAt ? new Date(accountCreatedAt).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : 'HangIn member'}</p><p className="mt-1 text-xs text-slate-400">Part of the community</p>{canViewField('status') && <p className="mt-2 text-[10px] font-bold uppercase tracking-wider" style={{ color: ({ online: '#43b581', idle: '#faa61a', dnd: '#f04747', offline: '#94a3b8' })[presenceStatus] }}>{presenceStatus === 'dnd' ? 'Do not disturb' : presenceStatus}</p>}</div>
        </section>
      </div>}

      {activeSection === 'board' && <div className="grid gap-4 lg:grid-cols-12">
        {profileWidgets.includes('decorations') && canViewField('collection') && <section className="rounded-[26px] border p-5 sm:p-6 lg:col-span-5" style={profileSurfaceStyle}>
          <div className="flex items-center justify-between gap-3">
            <div><p className="text-[9px] font-black uppercase tracking-[0.2em] text-fuchsia-200">YOUR PROFILE STYLE</p><h3 className="mt-1 text-lg font-black">Decoration collection</h3></div>
            <span className="rounded-full bg-white/[0.06] px-2.5 py-1 text-[10px] font-bold text-slate-400">{selectedDecorations.filter((id) => PROFILE_DECORATIONS.some((item) => item.id === id && item.src)).length} equipped</span>
          </div>
          <div className="mt-5 flex flex-wrap gap-3">
            {PROFILE_DECORATIONS.filter((item) => item.src && selectedDecorations.includes(item.id)).map((item) => (
              <div key={item.id} className={`flex min-w-[92px] flex-1 flex-col items-center rounded-2xl border border-white/[0.08] bg-gradient-to-br ${item.tone} px-3 py-3`}>
                <img src={item.src} alt="" className="h-12 w-12 object-contain drop-shadow-lg" />
                <span className="mt-2 text-center text-[10px] font-bold text-slate-200">{item.name}</span>
              </div>
            ))}
            {!selectedDecorations.some((id) => PROFILE_DECORATIONS.some((item) => item.id === id && item.src)) && <p className="w-full rounded-xl border border-dashed border-white/10 p-5 text-center text-xs text-slate-500">No profile decorations selected yet.</p>}
          </div>
          {PROFILE_DECORATIONS.find((item) => item.id === avatarDecoration)?.src && (
            <div className="mt-4 flex items-center gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.035] p-3">
              <img src={PROFILE_DECORATIONS.find((item) => item.id === avatarDecoration).src} alt="" className="h-10 w-10 object-contain" />
              <div><p className="text-[9px] font-black uppercase tracking-[0.16em] text-slate-500">Avatar frame</p><p className="mt-0.5 text-xs font-bold text-slate-200">{PROFILE_DECORATIONS.find((item) => item.id === avatarDecoration).name}</p></div>
            </div>
          )}
        </section>}

        {profileWidgets.includes('status') && canViewField('mood') && <section className="rounded-[26px] border p-5 sm:p-6 lg:col-span-4" style={profileSurfaceStyle}>
          <p className="text-[9px] font-black uppercase tracking-[0.2em] text-indigo-200">CURRENT MOOD</p>
          <p className="mt-4 text-xl font-black"><span className="mr-2">{profileEmoji}</span>{profileStatus || 'Taking it easy'}</p>
          <p className="mt-2 text-xs leading-5 text-slate-400">A quick snapshot of what you’re up to.</p>
        </section>}
        {profileWidgets.includes('game') && canViewField('favorite_game') && <section className="rounded-[26px] border p-5 sm:p-6 lg:col-span-4" style={profileSurfaceStyle}>
          <p className="text-[9px] font-black uppercase tracking-[0.2em] text-amber-200">IN YOUR ROTATION</p>
          <p className="mt-4 truncate text-xl font-black">{favoriteGame || 'Pick your favorite'}</p>
          <p className="mt-2 text-xs leading-5 text-slate-400">Your favorite game, right on your profile.</p>
        </section>}
        {profileWidgets.includes('music') && musicWidget.audioUrl && <section className="rounded-[26px] border p-5 sm:p-6 lg:col-span-6" style={profileSurfaceStyle}>
          <div className="flex items-center gap-4">
            {musicWidget.coverUrl ? <img src={musicWidget.coverUrl} alt={`${musicWidget.title || 'Track'} cover`} className="h-20 w-20 shrink-0 rounded-2xl object-cover shadow-lg" /> : <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-black/20"><Music2 className="h-8 w-8" style={{ color: accentColor }} /></span>}
            <div className="min-w-0 flex-1"><p className="text-[9px] font-black uppercase tracking-[0.18em]" style={{ color: accentColor }}>ON REPEAT</p><h3 className="mt-1 truncate text-lg font-black text-white">{musicWidget.title || 'Untitled track'}</h3><p className="mt-1 truncate text-sm text-slate-300">{musicWidget.artist || 'Unknown artist'}</p><p className="mt-1 text-xs text-slate-500">{musicWidget.duration || 'Duration not set'}</p></div>
            <button type="button" onClick={toggleWidgetMusic} disabled={!musicWidget.audioUrl} aria-label={widgetMusicPlaying ? 'Pause track' : 'Play track'} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-white shadow-lg transition hover:scale-105" style={{ background: `linear-gradient(135deg, ${primaryColor}, ${accentColor})` }}>{widgetMusicPlaying ? <Pause className="h-5 w-5" /> : <Play className="ml-0.5 h-5 w-5" />}</button>
          </div>
          <p className="mt-4 flex items-center gap-2 border-t border-white/10 pt-3 text-[10px] text-slate-500"><Volume2 className="h-3.5 w-3.5" />This player is separate from music that plays when opening the profile.</p>
        </section>}
        {customWidgets.map((widget) => <section key={widget.id} className="rounded-[26px] border p-5 sm:p-6 lg:col-span-6" style={profileSurfaceStyle}><div className={`flex gap-4 ${widget.layout === 'top' ? 'flex-col' : 'items-center'}`}>{widget.image && <img src={widget.image} alt="" className={`rounded-2xl object-cover ${widget.layout === 'top' ? 'h-44 w-full' : 'h-24 w-24 shrink-0'}`} />}<div className="min-w-0"><h3 className="text-lg font-black text-white">{widget.title}</h3><p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-300">{widget.description}</p></div></div></section>)}
      </div>}

      {activeSection === 'wishlist' && <section className="rounded-[26px] border p-5 sm:p-7" style={profileSurfaceStyle}>
        <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-[10px] font-black uppercase tracking-[0.2em]" style={{ color: accentColor }}>YOUR WISHLIST</p><h2 className="mt-2 text-2xl font-black text-white">Store wishlist</h2><p className="mt-1 text-sm text-slate-400">Items you saved from the avatar shop.</p></div><span className="rounded-full border border-white/10 bg-black/10 px-3 py-1.5 text-xs font-bold text-slate-200">{wishlistItems.length} items</span></div>
        {wishlistItems.length ? <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{wishlistItems.map((item) => { const isOwned = profileInventory.includes(item.id); return <article key={item.id} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/10 p-3"><div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-white/[0.04]"><img src={item.src} alt="" className="h-14 w-14 object-contain" /></div><div className="min-w-0 flex-1"><p className="truncate text-sm font-extrabold text-white">{item.name}</p><p className="mt-0.5 text-[10px] uppercase tracking-wider text-slate-500">{item.category}</p><p className={`mt-1 inline-flex items-center gap-1 text-[10px] font-bold ${isOwned ? 'text-emerald-300' : 'text-amber-200'}`}>{isOwned && <Check className="h-3 w-3" />}{isOwned ? 'You own this item' : `${item.price.toLocaleString()} points`}</p></div>{!isViewingOther && <button type="button" title="Remove from wishlist" aria-label={`Remove ${item.name} from wishlist`} onClick={() => saveWishlist(wishlist.filter((entry) => (typeof entry === 'string' ? entry : entry?.id) !== item.id))} className="rounded-lg p-2 text-rose-300 hover:bg-rose-400/10"><Heart className="h-4 w-4" fill="currentColor" /></button>}</article>; })}</div> : <div className="mt-5 rounded-2xl border border-dashed border-white/15 px-5 py-14 text-center"><ListChecks className="mx-auto h-8 w-8" style={{ color: accentColor }} /><p className="mt-3 text-sm font-bold text-white">Your wishlist is empty</p><p className="mt-1 text-xs text-slate-500">Tap the heart on any item in the shop to save it here.</p></div>}
      </section>}

      {viewHangId && serverMembership && <section className="rounded-[26px] border p-5 sm:p-6" style={profileSurfaceStyle}><div className="flex items-center justify-between gap-3"><div><p className="text-[10px] font-black uppercase tracking-[0.18em]" style={{ color: accentColor }}>SERVER PROFILE</p><h3 className="mt-1 text-lg font-black text-white">Membership details</h3></div><span className="text-2xl">{serverMembership.roleData?.emoji || '🎭'}</span></div><div className="mt-4 flex flex-wrap gap-3"><span className="rounded-xl border border-white/10 bg-black/10 px-3 py-2 text-xs font-bold" style={{ color: serverMembership.roleData?.color || '#e2e8f0' }}>Role: {serverMembership.role || 'Member'}</span><span className="rounded-xl border border-white/10 bg-black/10 px-3 py-2 text-xs font-bold text-slate-300">Joined: {serverMembership.joined_at ? new Date(serverMembership.joined_at).toLocaleDateString() : 'Date unavailable for older memberships'}</span></div></section>}

      {isEditChoiceOpen && <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md" role="dialog" aria-modal="true" aria-labelledby="profile-edit-choice-title"><section className="w-full max-w-lg rounded-3xl border border-white/10 bg-[#11131d] p-6 shadow-2xl"><div className="flex items-start justify-between gap-4"><div><h2 id="profile-edit-choice-title" className="text-xl font-black text-white">Choose what to edit</h2><p className="mt-1 text-sm text-slate-400">Keep one profile everywhere or customize your profile for a server.</p></div><button type="button" onClick={() => setIsEditChoiceOpen(false)} className="rounded-lg p-2 text-slate-400 hover:bg-white/10"><CloseIcon className="h-5 w-5" /></button></div><div className="mt-5 grid gap-3"><button type="button" onClick={() => beginEditing()} className="rounded-2xl border border-indigo-300/20 bg-indigo-400/[0.08] p-4 text-left hover:bg-indigo-400/[0.14]"><span className="text-sm font-extrabold text-white">Edit regular profile</span><span className="mt-1 block text-xs text-slate-400">Changes apply everywhere.</span></button><button type="button" onClick={() => setIsChoosingServer(true)} className="rounded-2xl border border-white/10 bg-white/[0.035] p-4 text-left hover:bg-white/[0.07]"><span className="text-sm font-extrabold text-white">Edit profile for a server</span><span className="mt-1 block text-xs text-slate-400">Use a different banner, about text, colors and board for one server.</span></button>{isChoosingServer && <div className="rounded-2xl border border-white/10 bg-black/20 p-4"><label className="block text-xs font-bold text-slate-300">Choose a server<select value={selectedHangId} onChange={(event) => setSelectedHangId(event.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-[#0c0d12] px-3 py-3 text-sm text-white"><option value="">Select a server…</option>{availableHangs.map((hang) => <option key={hang.id} value={hang.id}>{hang.name}</option>)}</select></label>{!availableHangs.length && <p className="mt-2 text-xs text-slate-500">Join or create a server first.</p>}<button type="button" disabled={!selectedHangId} onClick={() => beginEditing(selectedHangId)} className="mt-3 w-full rounded-xl px-4 py-3 text-xs font-black text-white disabled:opacity-40" style={{ background: `linear-gradient(110deg, ${primaryColor}, ${accentColor})` }}>Continue to server profile</button></div>}</div></section></div>}

      {isEditing && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#080910]/80 p-3 backdrop-blur-md sm:p-6" role="dialog" aria-modal="true" aria-labelledby="profile-editor-title">
        <form
          onSubmit={saveProfile} 
          className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-white/10 bg-[#11131d] shadow-2xl shadow-black/60"
        >
          <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] bg-[#11131d]/95 px-5 py-4 backdrop-blur-xl sm:px-7">
            <div>
              <h3 id="profile-editor-title" className="flex items-center gap-2 text-lg font-black text-white">
                <Sparkles className="h-5 w-5 text-indigo-300" />
                Edit your profile
              </h3>
              <p className="mt-1 text-xs text-slate-400">{editingServerId ? `Editing for ${availableHangs.find((hang) => hang.id === editingServerId)?.name || 'selected server'} — changes stay on that server.` : 'Update your details, avatar frame, and profile decorations.'}</p>
            </div>
            <button type="button" onClick={() => profilePreviewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })} className="inline-flex items-center gap-2 rounded-xl border border-indigo-300/20 bg-indigo-400/10 px-4 py-2.5 text-xs font-extrabold text-indigo-100 transition hover:bg-indigo-400/20"><CircleUserRound className="h-4 w-4" />Display</button>
            <button type="button" onClick={cancelEditing} aria-label="Close profile editor" className="rounded-xl border border-white/10 bg-white/[0.05] p-2 text-slate-300 transition hover:bg-white/10 hover:text-white">
              <CloseIcon className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-6 p-5 sm:p-7">
          <section className="grid gap-3 sm:grid-cols-2">
            <label className="flex cursor-pointer items-center gap-4 rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4 transition hover:border-indigo-300/30 hover:bg-white/[0.05]">
              {avatarUrl ? <img src={avatarUrl} alt="" className="h-14 w-14 rounded-2xl object-cover" /> : <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/[0.06]"><Camera className="h-5 w-5 text-indigo-200" /></span>}
              <span><span className="block text-xs font-black text-white">Change avatar</span><span className="mt-1 block text-[10px] text-slate-500">Choose an image from your device</span></span>
              <input type="file" accept="image/*" onChange={(event) => uploadImage(event, 'avatar')} disabled={uploading} className="sr-only" />
            </label>
            <label className="flex cursor-pointer items-center gap-4 rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4 transition hover:border-indigo-300/30 hover:bg-white/[0.05]">
              {bannerUrl ? <img src={bannerUrl} alt="" className="h-14 w-20 rounded-xl object-cover" /> : <span className="flex h-14 w-20 items-center justify-center rounded-xl bg-white/[0.06]"><ImageIcon className="h-5 w-5 text-fuchsia-200" /></span>}
              <span><span className="block text-xs font-black text-white">Change cover</span><span className="mt-1 block text-[10px] text-slate-500">Add a wide profile image</span></span>
              <input type="file" accept="image/*" onChange={(event) => uploadImage(event, 'banner')} disabled={uploading} className="sr-only" />
            </label>
          </section>

          <section className="space-y-3">
            <div>
              <h4 className="text-sm font-black text-white">Avatar frame</h4>
              <p className="mt-1 text-xs text-slate-500">Pick the decoration that sits around your avatar.</p>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {PROFILE_DECORATIONS.filter((decoration) => decoration.id === 'none' || profileInventory.includes(decoration.id) || decoration.id === avatarDecoration).map((decoration) => (
                <button key={decoration.id} type="button" aria-pressed={avatarDecoration === decoration.id} onClick={() => setAvatarDecoration(decoration.id)} className={`flex items-center gap-3 rounded-xl border p-2.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300 ${avatarDecoration === decoration.id ? 'border-indigo-400 bg-indigo-500/10 ring-1 ring-indigo-400/30' : 'border-white/[0.08] bg-white/[0.025] hover:bg-white/[0.06]'}`}>
                  {decoration.src ? <img src={decoration.src} alt="" className="h-12 w-12 object-contain" /> : <span className="flex h-12 w-12 items-center justify-center rounded-full border border-dashed border-white/25 text-lg text-slate-400">×</span>}
                  <span className="min-w-0 flex-1 truncate text-xs font-bold text-slate-200">{decoration.name}</span>
                  {avatarDecoration === decoration.id && <Check className="h-4 w-4 shrink-0 text-indigo-300" />}
                </button>
              ))}
            </div>
          </section>

          {profileRole === 'Owner' && isVerified && !editingServerId && <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4"><div><h4 className="text-sm font-black text-white">Verification badge color</h4><p className="mt-1 text-xs text-slate-500">Choose the color displayed next to your verified name.</p></div><label className="flex items-center gap-3 rounded-xl border border-white/10 bg-black/20 px-3 py-2"><VerifiedBadge profile={{ is_verified: true, verification_badge_color: badgeColorDraft }} /><input type="color" value={badgeColorDraft} onChange={(event) => setBadgeColorDraft(event.target.value.toUpperCase())} aria-label="Verification badge color" className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent p-0" /><span className="font-mono text-xs text-slate-300">{badgeColorDraft}</span></label></section>}

          {!editingServerId && <section className="space-y-4 rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4">
            <div><h4 className="flex items-center gap-2 text-sm font-black text-white"><Music2 className="h-4 w-4 text-indigo-300" />Profile music</h4><p className="mt-1 text-xs text-slate-500">Set music that starts when someone opens your profile. Browsers may ask them to press play first.</p></div>
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-white/15 bg-black/15 px-4 py-3 text-xs font-bold text-slate-200 hover:border-indigo-300/40"><Music2 className="h-4 w-4 text-indigo-200" />{uploading ? 'Uploading audio…' : openProfileMusic ? 'Replace audio from device' : 'Choose audio from device'}<input type="file" accept="audio/*" onChange={(event) => handleAudioUpload(event, 'open')} disabled={uploading} className="sr-only" /></label>
            <label className="block text-xs font-bold text-slate-300">Or paste an audio URL<input type="url" value={openProfileMusic.startsWith('http') ? openProfileMusic : ''} onChange={(event) => setOpenProfileMusic(event.target.value)} placeholder="https://example.com/track.mp3" className="mt-2 w-full rounded-xl border border-white/10 bg-[#0d0d12] px-3 py-2.5 text-sm font-normal text-white" /></label>
            <p className="text-[10px] text-slate-500">Audio uploads are limited to 20 MB and stored through your Telegram media setup.</p>
            {openProfileMusic && <button type="button" onClick={() => setOpenProfileMusic('')} className="text-xs font-bold text-rose-300 hover:text-rose-200">Remove profile open music</button>}
          </section>}

          <section className="space-y-3">
            <div><h4 className="text-sm font-black text-white">Featured profile decorations</h4><p className="mt-1 text-xs text-slate-500">Choose up to six designs to feature on your profile.</p></div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {PROFILE_DECORATIONS.filter((decoration) => decoration.src).map((decoration) => {
                const selected = selectedDecorations.includes(decoration.id);
                return <button key={decoration.id} type="button" aria-pressed={selected} onClick={() => setSelectedDecorations((current) => selected ? current.filter((id) => id !== decoration.id) : current.length < 6 ? [...current, decoration.id] : current)} className={`flex items-center gap-3 rounded-xl border p-2.5 text-left transition ${selected ? 'border-fuchsia-200/40 bg-fuchsia-100/[0.06]' : 'border-white/[0.08] bg-white/[0.025] hover:bg-white/[0.06]'}`}><img src={decoration.src} alt="" className="h-12 w-12 object-contain" /><span className="min-w-0 flex-1 truncate text-xs font-bold text-slate-200">{decoration.name}</span>{selected && <Check className="h-4 w-4 shrink-0 text-fuchsia-200" />}</button>;
              })}
            </div>
          </section>

          <section className="space-y-3 rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3"><div><h4 className="text-sm font-black text-white">Profile widgets</h4><p className="mt-1 text-xs text-slate-500">Add or remove sections shown on your profile.</p></div><button type="button" onClick={() => setShowWidgetPicker((open) => !open)} className="rounded-xl bg-indigo-500 px-3 py-2 text-xs font-extrabold text-white hover:bg-indigo-400">{showWidgetPicker ? 'Done' : '+ Add widget'}</button></div>
            {showWidgetPicker && <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">{PROFILE_WIDGETS.filter((widget) => !profileWidgets.includes(widget.id)).map((widget) => <button key={widget.id} type="button" onClick={() => setProfileWidgets((current) => [...current, widget.id])} className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-black/20 px-3 py-3 text-left text-xs font-bold text-slate-200 hover:border-indigo-300/40 hover:bg-indigo-400/10"><span className="flex h-6 w-6 items-center justify-center rounded-lg bg-indigo-400/15 text-indigo-200">+</span>{widget.name}</button>)}</div>}
            <div className="flex flex-wrap gap-2">{profileWidgets.map((id) => { const widget = PROFILE_WIDGETS.find((item) => item.id === id); if (!widget) return null; return <button key={id} type="button" title={`Remove ${widget.name}`} onClick={() => setProfileWidgets((current) => current.filter((item) => item !== id))} className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-[10px] font-bold text-slate-300 hover:border-rose-300/30 hover:text-rose-200">{widget.name}<span aria-hidden="true">×</span></button>; })}</div>
            {showWidgetPicker && !PROFILE_WIDGETS.some((widget) => !profileWidgets.includes(widget.id)) && <p className="text-xs text-slate-500">All available widgets are already on your profile.</p>}
          </section>

          {!editingServerId && <section className="space-y-4 rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4">
            <div><h4 className="flex items-center gap-2 text-sm font-black text-white"><Music2 className="h-4 w-4 text-fuchsia-200" />Music widget settings</h4><p className="mt-1 text-xs text-slate-500">A separate song card people can play from your Board. Add it from “Profile widgets”.</p></div>
              <div className="grid gap-3 sm:grid-cols-[100px_1fr]">
              <label className="flex h-24 cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border border-dashed border-white/15 bg-black/15 text-[10px] font-bold text-slate-400 hover:border-fuchsia-300/40">{musicWidget.coverUrl ? <img src={musicWidget.coverUrl} alt="Cover preview" className="h-full w-full object-cover" /> : <ImagePlus className="h-6 w-6" />}{!musicWidget.coverUrl && 'Cover'}<input type="file" accept="image/*" onChange={handleMusicCoverUpload} className="sr-only" /></label>
              <div className="grid gap-2 sm:grid-cols-2"><input value={musicWidget.title} onChange={(event) => setMusicWidget((current) => ({ ...current, title: event.target.value }))} maxLength={70} placeholder="Song title" className="rounded-xl border border-white/10 bg-[#0d0d12] px-3 py-2.5 text-sm text-white" /><input value={musicWidget.artist} onChange={(event) => setMusicWidget((current) => ({ ...current, artist: event.target.value }))} maxLength={60} placeholder="Artist" className="rounded-xl border border-white/10 bg-[#0d0d12] px-3 py-2.5 text-sm text-white" /><input value={musicWidget.duration} onChange={(event) => setMusicWidget((current) => ({ ...current, duration: event.target.value }))} maxLength={12} placeholder="Duration (e.g. 3:42)" className="rounded-xl border border-white/10 bg-[#0d0d12] px-3 py-2.5 text-sm text-white" /><label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-white/15 px-3 py-2.5 text-xs font-bold text-slate-200 hover:border-fuchsia-300/40 sm:col-span-2"><Music2 className="h-4 w-4 text-fuchsia-200" />{uploading ? 'Uploading audio…' : musicWidget.audioUrl ? 'Replace song from device' : 'Choose song from device'}<input type="file" accept="audio/*" onChange={(event) => handleAudioUpload(event, 'widget')} disabled={uploading} className="sr-only" /></label><input type="url" value={musicWidget.audioUrl.startsWith('http') ? musicWidget.audioUrl : ''} onChange={(event) => setMusicWidget((current) => ({ ...current, audioUrl: event.target.value }))} placeholder="Or paste a direct audio URL" className="rounded-xl border border-white/10 bg-[#0d0d12] px-3 py-2.5 text-sm text-white sm:col-span-2" /></div>
            </div>
          </section>}

          <section className="space-y-4 rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4">
            <div><h4 className="text-sm font-black text-white">Custom board widget</h4><p className="mt-1 text-xs text-slate-500">Add an image with a title and description to your Board.</p></div>
            <div className="grid gap-3 md:grid-cols-[130px_1fr]"><label className="flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-white/15 bg-black/15 text-xs font-bold text-slate-400 hover:border-indigo-300/40">{widgetImage ? <img src={widgetImage} alt="Widget preview" className="h-20 w-20 rounded-lg object-cover" /> : <ImagePlus className="h-6 w-6" />}{widgetImage ? 'Change image' : 'Choose image'}<input type="file" accept="image/*" onChange={handleWidgetImageUpload} className="sr-only" /></label><div className="space-y-2"><input value={widgetTitle} onChange={(event) => setWidgetTitle(event.target.value)} maxLength={50} placeholder="Widget title" className="w-full rounded-xl border border-white/10 bg-[#0d0d12] px-3 py-2.5 text-sm text-white" /><textarea value={widgetDescription} onChange={(event) => setWidgetDescription(event.target.value)} maxLength={220} rows={2} placeholder="A short description" className="w-full resize-none rounded-xl border border-white/10 bg-[#0d0d12] px-3 py-2.5 text-sm text-white" /><div className="flex flex-wrap items-center gap-2"><select value={widgetLayout} onChange={(event) => setWidgetLayout(event.target.value)} className="rounded-xl border border-white/10 bg-[#0d0d12] px-3 py-2.5 text-xs text-white"><option value="side">Image beside text</option><option value="top">Image above text</option></select><button type="button" onClick={addCustomWidget} disabled={!widgetTitle.trim() || !widgetImage} className="rounded-xl bg-indigo-500 px-4 py-2.5 text-xs font-extrabold text-white disabled:opacity-40">Add widget</button></div></div></div>
            {customWidgets.map((widget) => <div key={widget.id} className="flex items-center gap-3 rounded-xl border border-white/10 bg-black/15 p-3"><span className="flex-1 truncate text-xs font-bold text-slate-200">{widget.title}</span><button type="button" onClick={() => setCustomWidgets((items) => items.filter((entry) => entry.id !== widget.id))} className="rounded-lg p-2 text-rose-300 hover:bg-rose-400/10" aria-label={`Remove ${widget.title}`}><Trash2 className="h-4 w-4" /></button></div>)}
          </section>

          <section className="space-y-3 rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4">
            <div className="flex items-center justify-between gap-3"><div><h4 className="text-sm font-black text-white">Free placeable stickers</h4><p className="mt-1 text-xs text-slate-500">Add or remove stickers here; drag them only in the Display preview below.</p></div><label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-fuchsia-500/15 px-3 py-2 text-xs font-extrabold text-fuchsia-100 hover:bg-fuchsia-500/25"><ImagePlus className="h-4 w-4" />{stickerUploading ? 'Uploading…' : 'Add sticker'}<input type="file" accept="image/*" onChange={handleStickerUpload} disabled={stickerUploading} className="sr-only" /></label></div>
            <div className="flex flex-wrap gap-2">{profileStickers.map((sticker) => <div key={sticker.id} className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/15 p-2"><img src={sticker.url} alt="" className="h-10 w-10 object-contain" /><button type="button" onClick={() => setProfileStickers((items) => items.filter((item) => item.id !== sticker.id))} className="rounded-lg p-1.5 text-rose-300 hover:bg-rose-400/10" aria-label="Remove sticker"><Trash2 className="h-3.5 w-3.5" /></button></div>)}{!profileStickers.length && <p className="text-xs text-slate-500">No stickers yet.</p>}</div>
          </section>

          {/* Color Selection (Main + Accent) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-400 flex items-center gap-2">
                <Palette className="w-4 h-4" /> Top Profile Color
              </label>
              <div className="flex items-center gap-3 bg-[#0d0d12] p-3 rounded-2xl border border-[#262633]">
                <input 
                  type="color" 
                  value={primaryColor} 
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  className="w-10 h-10 rounded-xl cursor-pointer bg-transparent border-0 p-0"
                />
                <span className="text-xs font-bold uppercase">{primaryColor}</span>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-400 flex items-center gap-2">
                <Palette className="w-4 h-4" /> Bottom Gradient Color
              </label>
              <div className="flex items-center gap-3 bg-[#0d0d12] p-3 rounded-2xl border border-[#262633]">
                <input 
                  type="color" 
                  value={accentColor} 
                  onChange={(e) => setAccentColor(e.target.value)}
                  className="w-10 h-10 rounded-xl cursor-pointer bg-transparent border-0 p-0"
                />
                <span className="text-xs font-bold uppercase">{accentColor}</span>
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border p-4" style={{ ...profileSurfaceStyle }}><div className="flex items-center justify-between gap-3"><div><p className="text-[9px] font-black uppercase tracking-[0.18em]" style={{ color: accentColor }}>LIVE PREVIEW</p><p className="mt-1 text-sm font-black text-white">Your profile palette</p></div><span className="rounded-lg px-3 py-2 text-[10px] font-black text-white" style={{ backgroundColor: primaryColor }}>Primary</span></div><div className="mt-3 h-3 rounded-full" style={{ background: `linear-gradient(90deg, ${primaryColor}, ${accentColor})` }} /><div className="mt-2 flex justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400"><span>{primaryColor}</span><span>{accentColor}</span></div></div>

          {/* Input Fields */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-400 mb-2">Username</label>
              <input 
                type="text" 
                value={username} 
                onChange={(e) => setUsername(e.target.value)}
                className="w-full bg-[#0d0d12] border border-[#262633] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-400 mb-2">Display Name</label>
              <input 
                type="text" 
                value={fullName} 
                onChange={(e) => setFullName(e.target.value)}
                className="w-full bg-[#0d0d12] border border-[#262633] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-400 mb-2">Pronouns</label>
              <input 
                type="text" 
                value={pronouns} 
                onChange={(e) => setPronouns(e.target.value)}
                placeholder="e.g. he/him"
                className="w-full bg-[#0d0d12] border border-[#262633] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-400 mb-2">Profile title</label>
            <input 
              type="text" 
              value={customBadge} 
              onChange={(e) => setCustomBadge(e.target.value)}
              placeholder="e.g. Speedrunner"
              className="w-full bg-[#0d0d12] border border-[#262633] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-[120px_1fr_1fr]"><label className="block text-xs font-bold text-slate-400">Status emoji<input type="text" value={profileEmoji} onChange={(event) => setProfileEmoji(event.target.value)} maxLength={20} placeholder="✨" className="mt-2 w-full rounded-xl border border-[#262633] bg-[#0d0d12] px-4 py-2.5 text-xl text-white focus:outline-none" /><div className="relative mt-2"><button type="button" onClick={() => setShowProfileEmojiPicker((open) => !open)} className="rounded-lg border border-white/10 bg-white/[0.05] px-3 py-2 text-xs font-bold text-slate-200">Choose emoji <span className="ml-2 text-xl">{profileEmoji}</span></button>{showProfileEmojiPicker && <div className="absolute left-0 top-full z-50 mt-2 w-[min(360px,80vw)] rounded-xl border border-white/10 bg-[#1e1f26] p-3 shadow-2xl"><EmojiPicker onSelect={(emoji) => { setProfileEmoji(emoji); setShowProfileEmojiPicker(false); }} /></div>}</div></label><label className="block text-xs font-bold text-slate-400">Profile status<input type="text" value={profileStatus} onChange={(event) => setProfileStatus(event.target.value)} maxLength={50} placeholder="What are you up to?" className="mt-2 w-full rounded-xl border border-[#262633] bg-[#0d0d12] px-4 py-2.5 text-sm text-white focus:outline-none" /></label><label className="block text-xs font-bold text-slate-400">Favorite game<input type="text" value={favoriteGame} onChange={(event) => setFavoriteGame(event.target.value)} maxLength={40} placeholder="e.g. Minecraft" className="mt-2 w-full rounded-xl border border-[#262633] bg-[#0d0d12] px-4 py-2.5 text-sm text-white focus:outline-none" /></label></div>

          <div>
            <div className="mb-2 flex items-center justify-between gap-3"><label className="block text-xs font-bold text-slate-400">About Me / Bio</label><button type="button" onClick={() => setMentionPickerOpen((open) => !open)} className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-300/15 bg-indigo-300/[0.06] px-2.5 py-1.5 text-[10px] font-bold text-indigo-100 hover:bg-indigo-300/10"><AtSign className="h-3 w-3" />Mention someone</button></div>
            <textarea 
              rows="3" 
              value={bio} 
              onChange={(e) => setBio(e.target.value)}
              className="w-full bg-[#0d0d12] border border-[#262633] rounded-xl p-4 text-sm text-white focus:outline-none resize-none"
            />
            {mentionPickerOpen && <div className="mt-2 rounded-xl border border-white/10 bg-black/20 p-3"><input value={mentionSearch} onChange={(event) => setMentionSearch(event.target.value)} placeholder="Search username..." className="w-full rounded-lg border border-white/10 bg-[#0d0d12] px-3 py-2 text-xs text-white outline-none focus:border-indigo-300/40" /><div className="mt-2 max-h-40 space-y-1 overflow-y-auto">{mentionResults.map((profile) => <button key={profile.id} type="button" onClick={() => insertProfileMention(profile)} className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left hover:bg-white/[0.06]"><img src={profile.avatar_url || appAsset('hangin-icon.png')} alt="" className="h-7 w-7 rounded-full object-cover" /><span className="min-w-0"><span className="block truncate text-xs font-bold text-white">{profile.full_name || profile.username}</span><span className="text-[10px] text-slate-500">@{profile.username}</span></span></button>)}{!mentionResults.length && <p className="py-3 text-center text-[10px] text-slate-500">No users found.</p>}</div></div>}
          </div>

          {/* Social Links */}
          <div className="space-y-3 pt-2">
            <label className="block text-xs font-bold text-slate-400">Social Connections</label>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input 
                type="text" 
                placeholder="YouTube Channel Name"
                value={socials.youtube || ''}
                onChange={(e) => setSocials({...socials, youtube: e.target.value})}
                className="bg-[#0d0d12] border border-[#262633] rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
              />
              <input 
                type="text" 
                placeholder="TikTok Username"
                value={socials.tiktok || ''}
                onChange={(e) => setSocials({...socials, tiktok: e.target.value})}
                className="bg-[#0d0d12] border border-[#262633] rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
              />
              <input 
                type="text" 
                placeholder="Roblox Username"
                value={socials.roblox || ''}
                onChange={(e) => setSocials({...socials, roblox: e.target.value})}
                className="bg-[#0d0d12] border border-[#262633] rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
              />
              <input 
                type="text" 
                placeholder="Spotify Username"
                value={socials.spotify || ''}
                onChange={(e) => setSocials({...socials, spotify: e.target.value})}
                className="bg-[#0d0d12] border border-[#262633] rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
              />
              <input 
                type="text" 
                placeholder="Twitch Channel"
                value={socials.twitch || ''}
                onChange={(e) => setSocials({...socials, twitch: e.target.value})}
                className="bg-[#0d0d12] border border-[#262633] rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
              />
              <input 
                type="text" 
                placeholder="Twitter / X Handle"
                value={socials.twitter || ''}
                onChange={(e) => setSocials({...socials, twitter: e.target.value})}
                className="bg-[#0d0d12] border border-[#262633] rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
              />
            </div>
          </div>
          <section className="space-y-3 rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4">
            <div><h4 className="text-sm font-black text-white">Thought bubble</h4><p className="mt-1 text-xs text-slate-500">A short thought shown next to your name in profiles and server chat.</p></div>
            <input value={thoughtText} onChange={(event) => setThoughtText(event.target.value)} maxLength={80} placeholder="What’s on your mind?" className="w-full rounded-xl border border-white/10 bg-[#0d0d12] px-3 py-3 text-sm text-white placeholder:text-slate-500" />
            <div><p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">Emoji</p><button type="button" onClick={() => setShowThoughtEmojiPicker((open) => !open)} className="rounded-lg border border-white/10 bg-white/[0.05] px-3 py-2 text-xs font-bold text-slate-200">Choose emoji <span className="ml-2 text-lg">{thoughtEmojiUrl ? '✨' : thoughtEmoji}</span></button>{showThoughtEmojiPicker && <div className="mt-2 rounded-xl border border-white/10 bg-[#1e1f26] p-2"><EmojiPicker onSelect={(emoji) => { setThoughtEmoji(emoji); setThoughtEmojiUrl(''); setThoughtServerId(''); setShowThoughtEmojiPicker(false); }} expressions={serverEmojiChoices} onSelectExpression={(emoji) => { setThoughtEmoji(`:${emoji.name}:`); setThoughtEmojiUrl(emoji.url); setThoughtServerId(emoji.hang_id); setShowThoughtEmojiPicker(false); }} /></div>}</div>
            {!!serverEmojiChoices.length && <div><p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">Server emoji</p><div className="flex max-h-24 flex-wrap gap-1 overflow-y-auto">{serverEmojiChoices.map((emoji) => <button key={emoji.id} type="button" title={`${availableHangs.find((hang) => hang.id === emoji.hang_id)?.name || 'Server'} · :${emoji.name}:`} onClick={() => { setThoughtEmoji(`:${emoji.name}:`); setThoughtEmojiUrl(emoji.url); setThoughtServerId(emoji.hang_id); }} className={`rounded-lg p-1.5 hover:bg-white/10 ${thoughtEmojiUrl === emoji.url ? 'bg-indigo-400/20 ring-1 ring-indigo-300/30' : ''}`}><img src={emoji.url} alt={emoji.name} className="h-7 w-7 object-contain" /></button>)}</div></div>}
          </section>

          <section ref={profilePreviewRef} className="scroll-mt-5 space-y-3 rounded-2xl border border-indigo-300/20 bg-indigo-400/[0.04] p-4">
            <div><h4 className="text-sm font-black text-white">Display preview</h4><p className="mt-1 text-xs text-slate-400">Drag profile stickers around inside this preview. They cannot be moved elsewhere.</p></div>
            <div ref={profileCanvasRef} className="relative isolate min-h-[390px] overflow-hidden rounded-2xl border border-white/10 bg-[#151722] shadow-inner" onPointerMove={handleStickerPointerMove} onPointerUp={handleStickerPointerUp} onPointerCancel={handleStickerPointerUp}>
              <div className="absolute inset-x-0 top-0 h-32 sm:h-40" style={{ backgroundColor: primaryColor, backgroundImage: bannerUrl ? `linear-gradient(120deg, ${primaryColor}88, ${accentColor}66), url(${bannerUrl})` : `radial-gradient(ellipse at 78% 18%, ${accentColor} 0, transparent 48%), linear-gradient(120deg, ${primaryColor}, color-mix(in srgb, ${accentColor} 55%, #171827) 72%)`, backgroundPosition: 'center', backgroundSize: 'cover' }} />
              <div className="relative z-10 px-5 pb-5 pt-20 sm:pt-28">
                <div className="flex items-end gap-4">
                  <div className="relative h-[82px] w-[82px] shrink-0 sm:h-24 sm:w-24">
                    <div className={`absolute ${avatarDecoration === 'none' ? 'inset-1' : 'inset-[14%]'} overflow-hidden rounded-full border-[3px] border-[#151722] bg-[#222432] shadow-xl`}>
                      {avatarUrl ? <img src={avatarUrl} alt="Avatar preview" className="h-full w-full rounded-full object-cover" /> : <div className="flex h-full w-full items-center justify-center rounded-full text-2xl">🎮</div>}
                    </div>
                    {PROFILE_DECORATIONS.find((item) => item.id === avatarDecoration)?.src && <img src={PROFILE_DECORATIONS.find((item) => item.id === avatarDecoration).src} alt="" className="pointer-events-none absolute inset-0 z-[2] h-full w-full object-contain drop-shadow-xl" />}
                  </div>
                  <div className="min-w-0 pb-1">
                    <div className="flex flex-wrap items-center gap-2"><h5 className="truncate text-xl font-black text-white">{fullName || username || 'Display name'}</h5>{pronouns && <span className="rounded-full border border-white/10 bg-white/[0.07] px-2 py-1 text-[10px] text-white/70">{pronouns}</span>}<span>{profileEmoji}</span></div>
                    <p className="mt-1 truncate text-xs text-slate-400">@{username || 'username'}</p>
                    {thoughtText && <p className="mt-2 inline-flex max-w-full items-center gap-2 rounded-xl border border-white/10 bg-black/35 px-3 py-2 text-xs text-white"><span>{thoughtEmojiUrl ? <img src={thoughtEmojiUrl} alt="" className="h-5 w-5 object-contain" /> : thoughtEmoji}</span><span className="truncate">{thoughtText}</span></p>}
                  </div>
                </div>
                <div className="mt-5 rounded-xl border border-white/10 bg-black/20 p-4"><p className="text-[10px] font-black uppercase tracking-[.18em]" style={{ color: accentColor }}>About me</p><ProfileBio text={bio || 'Your introduction will appear here.'} className="mt-2 block whitespace-pre-line text-sm leading-6 text-slate-200" /></div>
              </div>
              {profileStickers.map((sticker) => <img key={sticker.id} src={sticker.url} alt="Draggable profile sticker" draggable="false" onPointerDown={(event) => handleStickerPointerDown(event, sticker.id)} onLostPointerCapture={handleStickerPointerUp} className="absolute z-20 h-14 w-14 cursor-grab touch-none select-none object-contain drop-shadow-xl active:cursor-grabbing sm:h-16 sm:w-16" style={{ left: `${(sticker.x ?? 0.8) * 100}%`, top: `${(sticker.y ?? 0.55) * 100}%`, transform: 'translate(-50%, -50%)' }} />)}
              {!profileStickers.length && <p className="absolute bottom-3 right-3 z-20 rounded-lg bg-black/50 px-2 py-1 text-[10px] text-slate-300">Add stickers above to place them here</p>}
            </div>
          </section>

          {saveError && <p role="alert" className="rounded-xl border border-rose-400/20 bg-rose-400/[0.07] px-4 py-3 text-xs font-medium text-rose-200">{saveError}</p>}
          </div>

          <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] bg-[#11131d]/95 px-5 py-4 backdrop-blur-xl sm:px-7">
            <button type="button" onClick={cancelEditing} className="rounded-xl px-4 py-3 text-xs font-bold text-slate-400 transition hover:bg-white/[0.05] hover:text-white">Cancel</button>
            <button
              type="submit"
              disabled={loading || uploading || stickerUploading}
              className="flex items-center gap-2 rounded-xl bg-indigo-500 px-6 py-3 text-xs font-extrabold text-white shadow-lg shadow-indigo-950/40 transition-all hover:-translate-y-0.5 hover:bg-indigo-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-200 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>{uploading ? 'Uploading…' : loading ? 'Saving…' : 'Save profile'}</span>
            </button>
          </div>
        </form>
        </div>
      )}

    </div>
  );
}
