import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import { appAsset } from '../lib/appAsset';
import { uploadToTelegram } from '../lib/telegramMedia';
import { isPenaltyActive } from '../utils/penaltyUtils';
import { GIPHY_API_KEY } from '../utils/giphy';
import ProfileAvatar from '../components/ProfileAvatar';
import VerifiedBadge from '../components/VerifiedBadge';
import EmojiText from '../components/EmojiText';
import EmojiPicker from '../components/EmojiPicker';
import VoiceMessagePlayer from '../components/VoiceMessagePlayer';
import { getMessageDateTime, getMessageDayKey, getMessageDayLabel } from '../lib/messageDates';
import { AVATAR_SHOP } from '../data/avatarShop';
import { parseStoryReplyText } from '../utils/storyReply';

import {
  MessageSquare,
  Users,
  Search,
  Phone,
  Video,
  UserPlus,
  Send,
  Paperclip,
  Smile,
  MoreVertical,
  X,
  Award,
  Calendar,
  StickyNote,
  UserCheck,
  UserX,
  Ban,
  ExternalLink,
  Check,
  Copy,
  Loader2,
  Camera,
  Sticker,
  Plus,
  RefreshCw,
  Edit2,
  Trash2,
  Flag,
  CheckSquare,
  Paperclip as LinkIcon,
  Star,
  ArrowDown,
  ArrowLeft,
  Mic,
  Square
} from 'lucide-react';

// ==========================================
// قائمة إيموجيز iOS
// ==========================================

// مفتاح GIPHY API

// ==========================================
// قائمة أسباب الإبلاغ التفصيلية
// ==========================================
const REPORT_REASONS = [
  'Harassment or Bullying',
  'Hate Speech',
  'Threats or Violence',
  'Self-Harm or Suicide',
  'Sexual Content',
  'Child Safety',
  'Gore or Graphic Violence',
  'Spam',
  'Scam or Fraud',
  'Phishing',
  'Impersonation',
  'Doxxing / Personal Information',
  'Privacy Violation',
  'Illegal Activity',
  'Dangerous or Harmful Content',
  'Malware or Malicious Content',
  'Hacking / Unauthorized Access',
  'Ban Evasion',
  'Raid / Mass Disruption',
  'Advertising / Unwanted Promotion',
  'Copyright Violation',
  'Inappropriate Username or Profile',
  'Inappropriate Voice Chat',
  'Bot or Automation Abuse',
  'Platform Abuse / Exploit',
  'False or Manipulated Information',
  'Moderator Misconduct',
  'Other'
];

// ==========================================
// 1. المكون الفرعي: UserProfileModal
// ==========================================
function UserProfileModal({ isOpen, onClose, targetUser, currentUser, onOpenDM, onReportUser }) {
  const navigate = useNavigate();
  const [friendshipData, setFriendshipData] = useState(null);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [showDropdownMenu, setShowDropdownMenu] = useState(false);

  useEffect(() => {
    if (isOpen && targetUser && currentUser) {
      checkFriendshipStatus();
    }
  }, [isOpen, targetUser, currentUser]);

  const checkFriendshipStatus = async () => {
    try {
      setLoadingStatus(true);
      const { data, error } = await supabase
        .from('friendships')
        .select('*')
        .or(
          `and(user_id.eq.${currentUser.id},friend_id.eq.${targetUser.id}),and(user_id.eq.${targetUser.id},friend_id.eq.${currentUser.id})`
        )
        .maybeSingle();

      if (!error) setFriendshipData(data);
    } catch (err) {
      console.error('Error checking friendship status:', err);
    } finally {
      setLoadingStatus(false);
    }
  };

  const handleAddFriend = async () => {
    if (!currentUser || !targetUser) return;
    try {
      setLoadingStatus(true);
      const { data, error } = await supabase
        .from('friendships')
        .insert([{ user_id: currentUser.id, friend_id: targetUser.id, status: 'pending' }])
        .select()
        .single();

      if (!error && data) setFriendshipData(data);
    } catch (err) {
      console.error('Error adding friend:', err);
    } finally {
      setLoadingStatus(false);
    }
  };

  const handleAcceptFriend = async () => {
    if (!friendshipData) return;
    try {
      setLoadingStatus(true);
      const { data, error } = await supabase
        .from('friendships')
        .update({ status: 'accepted' })
        .eq('id', friendshipData.id)
        .select()
        .single();

      if (!error && data) setFriendshipData(data);
    } catch (err) {
      console.error('Error accepting friend request:', err);
    } finally {
      setLoadingStatus(false);
    }
  };

  const handleDeclineOrRemoveFriend = async () => {
    if (!friendshipData) return;
    try {
      setLoadingStatus(true);
      const { error } = await supabase
        .from('friendships')
        .delete()
        .eq('id', friendshipData.id);

      if (!error) setFriendshipData(null);
    } catch (err) {
      console.error('Error removing friend:', err);
    } finally {
      setLoadingStatus(false);
    }
  };

  if (!isOpen || !targetUser) return null;

  const isSelf = currentUser?.id === targetUser.id;
  const username = targetUser.username || targetUser.full_name || targetUser.display_name || 'Gamer';
  const pronouns = targetUser.pronouns || '';
  const profileVisibility = targetUser.social_links?.profile_visibility || {};
  const canSeeProfileField = (field) => isSelf || profileVisibility[field] === 'everyone' || (profileVisibility[field] === 'friends' && friendshipData?.status === 'accepted');
  const statusNote = canSeeProfileField('mood') ? targetUser.status_note || targetUser.status || '' : '';
  const customTitle = targetUser.custom_title || 'MEMBER';
  const accentColor = targetUser.accent_color || '#6366f1';
  const bannerUrl = targetUser.banner_url || null;
  const joinedDate = targetUser.created_at
    ? new Date(targetUser.created_at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
    : 'Recently';

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-[#16161e] border border-white/10 rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl relative animate-in fade-in zoom-in duration-200">
        <div className="h-28 w-full relative bg-gradient-to-r from-indigo-900 to-purple-900 overflow-hidden">
          {bannerUrl && <img src={bannerUrl} alt="Banner" className="w-full h-full object-cover" />}
          <div className="absolute top-3 right-3 flex items-center gap-2 z-10">
            {!isSelf && (
              <div className="relative">
                <button
                  onClick={() => setShowDropdownMenu(!showDropdownMenu)}
                  className="p-2 rounded-full bg-black/50 hover:bg-black/80 text-white backdrop-blur-md transition-all shadow-md"
                >
                  <MoreVertical className="w-4 h-4" />
                </button>
                {showDropdownMenu && (
                  <div className="absolute right-0 mt-2 w-40 bg-[#1f1f2e] border border-white/10 rounded-2xl shadow-xl overflow-hidden text-xs z-20 space-y-0.5 p-1">
                    <button
                      onClick={() => {
                        setShowDropdownMenu(false);
                        if (onReportUser) onReportUser(targetUser);
                      }}
                      className="w-full px-3 py-2 hover:bg-white/10 flex items-center gap-2 text-amber-400 rounded-xl transition-colors"
                    >
                      <Flag className="w-4 h-4" />
                      <span>إبلاغ عن المستخدم</span>
                    </button>
                    <button
                      onClick={() => {
                        setShowDropdownMenu(false);
                        alert(`Blocked ${username}`);
                      }}
                      className="w-full px-3 py-2 hover:bg-white/10 flex items-center gap-2 text-rose-400 rounded-xl transition-colors"
                    >
                      <Ban className="w-4 h-4" />
                      <span>Block User</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            <button
              onClick={onClose}
              className="p-2 rounded-full bg-black/50 hover:bg-black/80 text-white backdrop-blur-md transition-all shadow-md"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="px-6 pb-6 pt-0 relative">
          <div className="-mt-14 mb-3 flex items-end justify-between">
            <div className="w-24 h-24 rounded-2xl border-4 border-[#16161e] overflow-hidden shadow-2xl bg-slate-800 relative group">
              {targetUser.avatar_url ? (
                <img src={targetUser.avatar_url} alt={username} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-4xl">⚔️</div>
              )}
              
              {!isSelf && (
                <button
                  onClick={() => {
                    if (onReportUser) onReportUser(targetUser);
                  }}
                  className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center gap-1 text-amber-400 text-[10px] font-bold transition-all backdrop-blur-[2px]"
                  title="إبلاغ عن هذا الملف الشخصي"
                >
                  <Flag className="w-5 h-5 text-amber-400 animate-bounce" />
                  <span>إبلاغ</span>
                </button>
              )}

              {canSeeProfileField('status') && <div className="absolute bottom-1 right-1 w-4 h-4 rounded-full border-2 border-slate-900 pointer-events-none" style={{ backgroundColor: ({ online: '#43b581', idle: '#faa61a', dnd: '#f04747', offline: '#747f8d' })[targetUser.social_links?.presence_status || 'online'] }} />}
            </div>

            <div
              className="px-3 py-1 rounded-full text-[10px] font-black tracking-wider uppercase flex items-center gap-1 border shadow-sm"
              style={{
                backgroundColor: `${accentColor}25`,
                borderColor: accentColor,
                color: accentColor
              }}
            >
              <Award className="w-3 h-3" />
              <span>{customTitle}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-xl font-extrabold truncate text-white">{username}</h3>
            {pronouns && (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 text-white/80 font-medium">
                {pronouns}
              </span>
            )}
          </div>
          <p className="text-xs text-white/60 font-semibold">@{username.toLowerCase().replace(/\s+/g, '')}</p>

          {statusNote && (
            <div className="mt-3 p-2.5 rounded-xl bg-white/5 border border-white/10 flex items-start gap-2">
              <StickyNote className="w-4 h-4 text-amber-400 mt-0.5 flex-shrink-0" />
              <p className="text-xs italic text-white/90">{statusNote}</p>
            </div>
          )}

          <div className="mt-3 p-3 rounded-2xl bg-white/5 border border-white/5 space-y-1">
            <span className="text-[10px] uppercase font-extrabold text-white/40 tracking-wider">About Me</span>
            <p className="text-xs text-white/80 leading-relaxed">
              {targetUser.bio || 'No bio provided yet.'}
            </p>
          </div>

          <div className="mt-3 flex items-center gap-2 text-xs text-white/50 font-medium">
            <Calendar className="w-3.5 h-3.5" />
            <span>Joined {joinedDate}</span>
          </div>

          {!isSelf && (
            <div className="flex items-center gap-2 mt-5">
              {friendshipData?.status === 'accepted' ? (
                <button
                  onClick={handleDeclineOrRemoveFriend}
                  disabled={loadingStatus}
                  className="flex-1 py-3 px-3 rounded-2xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 hover:bg-rose-500/20 hover:text-rose-400 hover:border-rose-500/30 shadow-sm"
                >
                  <UserCheck className="w-4 h-4" />
                  <span>Friends</span>
                </button>
              ) : friendshipData?.status === 'pending' ? (
                friendshipData.user_id === currentUser?.id ? (
                  <button
                    onClick={handleDeclineOrRemoveFriend}
                    disabled={loadingStatus}
                    className="flex-1 py-3 px-3 rounded-2xl font-bold text-xs border border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-rose-500/20 hover:text-rose-400 transition-all shadow-sm"
                  >
                    <UserCheck className="w-4 h-4" />
                    <span>Pending (Cancel)</span>
                  </button>
                ) : (
                  <div className="flex-1 flex items-center gap-1.5">
                    <button
                      onClick={handleAcceptFriend}
                      disabled={loadingStatus}
                      className="flex-1 py-2.5 px-2 rounded-xl font-bold text-xs bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center gap-1 shadow-md transition-all"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Accept</span>
                    </button>
                    <button
                      onClick={handleDeclineOrRemoveFriend}
                      disabled={loadingStatus}
                      className="flex-1 py-2.5 px-2 rounded-xl font-bold text-xs bg-rose-600/20 hover:bg-rose-600/40 text-rose-300 flex items-center justify-center gap-1 border border-rose-500/30 transition-all"
                    >
                      <UserX className="w-3.5 h-3.5" />
                      <span>Decline</span>
                    </button>
                  </div>
                )
              ) : (
                <button
                  onClick={handleAddFriend}
                  disabled={loadingStatus}
                  className="flex-1 py-3 px-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all shadow-md active:scale-95 border border-indigo-400/20"
                >
                  <UserPlus className="w-4 h-4 text-white" />
                  <span className="text-white font-bold">Add Friend</span>
                </button>
              )}

              <button
                onClick={() => {
                  if (onOpenDM) onOpenDM(targetUser);
                  onClose();
                }}
                className="flex-1 py-3 px-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all shadow-lg active:scale-95 border border-indigo-400/20"
              >
                <MessageSquare className="w-4 h-4 text-white" />
                <span className="text-white font-bold">Message</span>
              </button>
            </div>
          )}

          <button
            onClick={() => {
              navigate(`/user/${targetUser?.id}`);
              onClose();
            }}
            className="mt-3 w-full py-3 px-3 bg-white/5 hover:bg-white/10 border border-white/10 text-white rounded-2xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all shadow-sm active:scale-95"
          >
            <ExternalLink className="w-4 h-4" />
            <span className="text-white font-bold">View Full Profile</span>
          </button>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// 2. المكون الرئيسي: DirectMessages
// ==========================================
export default function DirectMessages({ user, onOpenStories, onOpenGroups }) {
  const navigate = useNavigate();
  const [usersList, setUsersList] = useState([]);
  const [activePartner, setActivePartner] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputMsg, setInputMsg] = useState('');
  const [dmMentionQuery, setDmMentionQuery] = useState(null);
  const [dmMentionResults, setDmMentionResults] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [uploadingImage, setUploadingImage] = useState(false);

  // حالة البروفايل الخاص بالمستخدم الحالي لفحص العقوبات
  const [currentUserProfile, setCurrentUserProfile] = useState(null);

  // Popups & Pickers States
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showStickerPicker, setShowStickerPicker] = useState(false);
  const [showGifPicker, setShowGifPicker] = useState(false);
  const [gifSearchQuery, setGifSearchQuery] = useState('');
  const [gifResults, setGifResults] = useState([]);
  const [loadingGifs, setLoadingGifs] = useState(false);

  // Sticker State
  const [userStickers, setUserStickers] = useState([]);
  const [uploadingSticker, setUploadingSticker] = useState(false);
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [uploadingVoice, setUploadingVoice] = useState(false);
  const [voiceDuration, setVoiceDuration] = useState(0);
  const voiceRecorderRef = useRef(null);
  const voiceStreamRef = useRef(null);
  const voiceStartedAtRef = useRef(0);
  const voiceTimerRef = useRef(null);

  // Camera Webcam Modal State
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [capturedPhoto, setCapturedPhoto] = useState(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  // Message Actions (Edit)
  const [editingMsgId, setEditingMsgId] = useState(null);
  const [editText, setEditText] = useState('');

  // 🚩 حالات الإبلاغ المحدثة (Report States)
  const [reportingMsgId, setReportingMsgId] = useState(null);
  const [reportingTargetUser, setReportingTargetUser] = useState(null);
  const [selectedReportReason, setSelectedReportReason] = useState(REPORT_REASONS[0]);
  const [reportDetails, setReportDetails] = useState('');
  const [reportEvidenceUrl, setReportEvidenceUrl] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);

  // Controls
  const [selectedUserForModal, setSelectedUserForModal] = useState(null);
  const [isAddFriendOpen, setIsAddFriendOpen] = useState(false);
  const [friendSearchQuery, setFriendSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);

  const chatBottomRef = useRef(null);
  const messagesViewportRef = useRef(null);
  const nearMessagesBottomRef = useRef(true);
  const [isAtMessagesBottom, setIsAtMessagesBottom] = useState(true);
  const [newMessagesCount, setNewMessagesCount] = useState(0);
  const [copiedMessageId, setCopiedMessageId] = useState(null);
  const imageInputRef = useRef(null);
  const stickerInputRef = useRef(null);

  const handleMessagesScroll = () => {
    const viewport = messagesViewportRef.current;
    if (!viewport) return;
    const atBottom = viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight < 90;
    nearMessagesBottomRef.current = atBottom;
    setIsAtMessagesBottom(atBottom);
    if (atBottom) setNewMessagesCount(0);
  };

  const jumpToLatestMessage = () => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    nearMessagesBottomRef.current = true;
    setIsAtMessagesBottom(true);
    setNewMessagesCount(0);
  };

  const copyMessage = async (message) => {
    try {
      await navigator.clipboard.writeText(message.text || '');
      setCopiedMessageId(message.id);
      window.setTimeout(() => setCopiedMessageId((current) => current === message.id ? null : current), 1600);
    } catch (error) {
      console.warn('Could not copy message:', error);
    }
  };

  useEffect(() => {
    if (!user?.id) return;
    const fetchMyProfile = async () => {
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();

      if (data) setCurrentUserProfile(data);
    };

    fetchMyProfile();
  }, [user]);

  const getDisplayName = (profile) => {
    if (!profile) return 'User';
    return profile.full_name || profile.display_name || profile.username || 'Gamer';
  };

  const renderDirectText = (text) => String(text || '').split(/(@[A-Za-z0-9_.-]{2,32})/g).map((part, index) => part.startsWith('@')
    ? <span key={index} className="rounded bg-indigo-400/10 px-1 font-bold text-indigo-200">{part}</span>
    : <EmojiText key={index} text={part} />);

  const isMediaUrl = (text) => {
    return !!getMediaKind(text);
  };

  const getMediaKind = (text) => {
    if (typeof text !== 'string') return false;
    try {
      const url = new URL(text);
      if (url.pathname.endsWith('/telegram-media')) {
        const mediaType = url.searchParams.get('type') || '';
        if (mediaType.startsWith('image/')) return 'image';
        if (mediaType.startsWith('video/')) return 'video';
        if (mediaType.startsWith('audio/')) return 'audio';
      }
    } catch { /* Continue with regular media URL checks. */ }
    if (/^https?:\/\/.*\.(mp3|m4a|ogg|wav|aac|flac|webm)(\?.*)?$/i.test(text)) return 'audio';
    if (/^https?:\/\/.*\.(mp4|webm|mov)(\?.*)?$/i.test(text)) return 'video';
    if (text.match(/^https?:\/\/.*\.(png|jpg|jpeg|gif|webp)(\?.*)?$/i) || text.includes('/storage/v1/object/public/') || text.includes('giphy.com') || text.includes('tenor.com') || text.includes('flaticon.com')) return 'image';
    return null;
  };

  useEffect(() => {
    if (!user) return;
    fetchConversations();
    fetchUserStickers();
  }, [user]);

  const checkMediaPenalties = () => {
    if (currentUserProfile?.is_permanently_banned || isPenaltyActive(currentUserProfile?.banned_until)) {
      alert("❌ حسابك محظور من استخدام المنصة.");
      return true;
    }

    if (isPenaltyActive(currentUserProfile?.media_muted_until)) {
      const unblockDate = new Date(currentUserProfile.media_muted_until).toLocaleString('ar-EG', {
        dateStyle: 'medium',
        timeStyle: 'short'
      });
      alert(`⚠️ أنت ممنوع من إرسال الصور والوسائط حتى: ${unblockDate}`);
      return true;
    }

    return false;
  };

  const fetchGifs = async (query = '') => {
    setLoadingGifs(true);
    try {
      const endpoint = query.trim()
        ? `https://api.giphy.com/v1/gifs/search?api_key=${GIPHY_API_KEY}&q=${encodeURIComponent(query)}&limit=20&rating=g`
        : `https://api.giphy.com/v1/gifs/trending?api_key=${GIPHY_API_KEY}&limit=20&rating=g`;

      const res = await fetch(endpoint);
      const data = await res.json();

      if (data && data.data && data.data.length > 0) {
        const gifs = data.data.map((item) => 
          item.images?.fixed_height?.url || 
          item.images?.downsized_medium?.url || 
          item.images?.original?.url
        );
        setGifResults(gifs);
      } else {
        setGifResults([]);
      }
    } catch (err) {
      console.error('Error fetching GIFs from Giphy:', err);
      setGifResults([]);
    } finally {
      setLoadingGifs(false);
    }
  };

  useEffect(() => {
    if (showGifPicker) {
      fetchGifs(gifSearchQuery);
    }
  }, [showGifPicker]);

  useEffect(() => {
    if (!showGifPicker) return;
    const timer = setTimeout(() => {
      fetchGifs(gifSearchQuery);
    }, 400);

    return () => clearTimeout(timer);
  }, [gifSearchQuery]);

  const fetchUserStickers = async () => {
    try {
      const { data, error } = await supabase
        .from('user_stickers')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (!error && data) {
        setUserStickers(data.map((s) => s.sticker_url));
      }
    } catch (err) {
      console.error('Error fetching user stickers:', err);
    }
  };

  const handleCreateSticker = async (e) => {
    if (checkMediaPenalties()) return;

    const file = e.target.files?.[0];
    if (!file || !user) return;

    try {
      setUploadingSticker(true);
      const stickerUrl = await uploadToTelegram(file, { name: 'sticker_upload' });

      await supabase.from('user_stickers').insert([
        {
          user_id: user.id,
          sticker_url: stickerUrl
        }
      ]);

      setUserStickers((prev) => [stickerUrl, ...prev]);
    } catch (err) {
      console.error('Error creating sticker:', err);
      alert('فشل إنشاء الاستيكر: ' + err.message);
    } finally {
      setUploadingSticker(false);
      if (stickerInputRef.current) stickerInputRef.current.value = '';
    }
  };

  const startCamera = async () => {
    if (checkMediaPenalties()) return;

    setIsCameraOpen(true);
    setCapturedPhoto(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user' },
        audio: false
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      console.error('Error accessing camera:', err);
      alert('تعذر فتح الكاميرا، يُرجى التأكد من سماح المتصفح بالوصول للكاميرا.');
      setIsCameraOpen(false);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setIsCameraOpen(false);
    setCapturedPhoto(null);
  };

  const takePhoto = () => {
    if (!videoRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth || 640;
    canvas.height = videoRef.current.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg');
    setCapturedPhoto(dataUrl);
  };

  const sendCapturedPhoto = async () => {
    if (checkMediaPenalties()) return;
    if (!capturedPhoto || !user || !activePartner) return;

    try {
      setUploadingImage(true);
      const res = await fetch(capturedPhoto);
      const blob = await res.blob();
      const imageUrl = await uploadToTelegram(new File([blob], 'camera_upload.jpg', { type: 'image/jpeg' }));

      await supabase.from('direct_messages').insert([
        {
          sender_id: user.id,
          receiver_id: activePartner.id,
          text: imageUrl
        }
      ]);

      stopCamera();
    } catch (err) {
      console.error('Error sending camera photo:', err);
      alert('فشل إرسال صورة الكاميرا.');
    } finally {
      setUploadingImage(false);
    }
  };

  const fetchConversations = async () => {
    try {
      setLoading(true);
      const { data: dmData, error: dmError } = await supabase
        .from('direct_messages')
        .select('sender_id, receiver_id')
        .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`);

      if (dmError) throw dmError;

      const partnerIds = new Set();
      dmData?.forEach((msg) => {
        if (msg.sender_id !== user.id) partnerIds.add(msg.sender_id);
        if (msg.receiver_id !== user.id) partnerIds.add(msg.receiver_id);
      });

      if (partnerIds.size === 0) {
        setUsersList([]);
        setActivePartner(null);
        return;
      }

      const { data: profiles, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .in('id', Array.from(partnerIds));

      if (!profileError && profiles) {
        setUsersList(profiles);
        if (profiles.length > 0 && !activePartner && !window.matchMedia('(max-width: 767px)').matches) {
          setActivePartner(profiles[0]);
        }
      }
    } catch (err) {
      console.error('Error fetching conversations:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!user) return;

    const globalDMChannel = supabase
      .channel(`global_dms_${user.id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'direct_messages' },
        async (payload) => {
          const newMsg = payload.new;
          if (newMsg.receiver_id === user.id || newMsg.sender_id === user.id) {
            if (
              activePartner &&
              (newMsg.sender_id === activePartner.id || newMsg.receiver_id === activePartner.id)
            ) {
              setMessages((prev) => [...prev, newMsg]);
              if (newMsg.sender_id === user.id) {
                nearMessagesBottomRef.current = true;
                setIsAtMessagesBottom(true);
              } else if (!nearMessagesBottomRef.current) {
                setNewMessagesCount((count) => count + 1);
              }
            }

            const partnerId = newMsg.sender_id === user.id ? newMsg.receiver_id : newMsg.sender_id;
            setUsersList((prev) => {
              const exists = prev.some((u) => u.id === partnerId);
              if (!exists) {
                supabase
                  .from('profiles')
                  .select('*')
                  .eq('id', partnerId)
                  .single()
                  .then(({ data }) => {
                    if (data) setUsersList((old) => [data, ...old]);
                  });
              }
              return prev;
            });
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'direct_messages' },
        (payload) => {
          const updatedMsg = payload.new;
          setMessages((prev) =>
            prev.map((m) => (m.id === updatedMsg.id ? updatedMsg : m))
          );
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'direct_messages' },
        (payload) => {
          const deletedId = payload.old.id;
          setMessages((prev) => prev.filter((m) => m.id !== deletedId));
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(globalDMChannel);
    };
  }, [user, activePartner]);

  useEffect(() => {
    if (!user || !activePartner) return;
    nearMessagesBottomRef.current = true;
    setIsAtMessagesBottom(true);
    setNewMessagesCount(0);
    fetchDirectMessages();
  }, [user, activePartner]);

  useEffect(() => {
    if (nearMessagesBottomRef.current) requestAnimationFrame(() => chatBottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }));
  }, [messages]);

  const fetchDirectMessages = async () => {
    try {
      const { data, error } = await supabase
        .from('direct_messages')
        .select('*')
        .or(
          `and(sender_id.eq.${user.id},receiver_id.eq.${activePartner.id}),and(sender_id.eq.${activePartner.id},receiver_id.eq.${user.id})`
        )
        .order('created_at', { ascending: true });

      if (!error && data) setMessages(data);
    } catch (err) {
      console.error('Error fetching messages:', err);
    }
  };

  const handleDeleteMessage = async (msgId) => {
    if (!window.confirm('هل أنت متاكد من حذف هذه الرسالة؟')) return;

    try {
      const { error } = await supabase
        .from('direct_messages')
        .delete()
        .eq('id', msgId);

      if (error) throw error;
      setMessages((prev) => prev.filter((m) => m.id !== msgId));
    } catch (err) {
      console.error('Error deleting message:', err);
      alert('فشل حذف الرسالة: ' + err.message);
    }
  };

  const handleStartEdit = (msg) => {
    setEditingMsgId(msg.id);
    setEditText(msg.text);
  };

  const handleSaveEdit = async (msgId) => {
    if (!editText.trim()) return;

    try {
      const { error } = await supabase
        .from('direct_messages')
        .update({ text: editText.trim(), is_edited: true })
        .eq('id', msgId);

      if (error) throw error;

      setMessages((prev) =>
        prev.map((m) => (m.id === msgId ? { ...m, text: editText.trim(), is_edited: true } : m))
      );
      setEditingMsgId(null);
      setEditText('');
    } catch (err) {
      console.error('Error updating message:', err);
      alert('فشل تعديل الرسالة: ' + err.message);
    }
  };

  // 🚩 إرسال البلاغ المحدث مع اختيار السبب والتفاصيل والدليل
  const handleSendReport = async (e) => {
    e.preventDefault();

    try {
      setSubmittingReport(true);

      const targetUserId = reportingTargetUser?.id || selectedUserForModal?.id || activePartner?.id || null;
      const validMessageId = (reportingMsgId && reportingMsgId !== 'PROFILE_REPORT') ? reportingMsgId : null;

      // دمج السبب والتفاصيل والدليل معاً لإرسالها في حقل reason أو إرسالها بشكل منفصل حسب الجدول
      const fullReasonText = `[${selectedReportReason}] ${reportDetails.trim()}${reportEvidenceUrl.trim() ? ` | Evidence: ${reportEvidenceUrl.trim()}` : ''}`;

      const { error } = await supabase.from('classified_reports').insert([
        {
          reporter_id: user.id,
          reported_user_id: targetUserId,
          message_id: validMessageId,
          reason: fullReasonText,
          status: 'pending'
        }
      ]);

      if (error) throw error;

      alert('تم إرسال البلاغ بنجاح للادارة.');
      setReportingMsgId(null);
      setReportingTargetUser(null);
      setSelectedReportReason(REPORT_REASONS[0]);
      setReportDetails('');
      setReportEvidenceUrl('');
      setSelectedUserForModal(null);
    } catch (err) {
      console.error('Error sending report:', err);
      alert('حدث خطأ أثناء إرسال البلاغ: ' + err.message);
    } finally {
      setSubmittingReport(false);
    }
  };

  const handleStartNewChat = async (targetUser) => {
    if (!targetUser?.id) return;

    let fullProfile = targetUser;

    if (!targetUser.banner_url && !targetUser.bio) {
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', targetUser.id)
          .single();

        if (!error && data) fullProfile = data;
      } catch (err) {
        console.error('Error fetching full user profile:', err);
      }
    }

    setUsersList((prev) => {
      const exists = prev.some((u) => u.id === fullProfile.id);
      if (!exists) return [fullProfile, ...prev];
      return prev.map((u) => (u.id === fullProfile.id ? { ...u, ...fullProfile } : u));
    });

    setActivePartner(fullProfile);
    setIsAddFriendOpen(false);
  };

  useEffect(() => {
    if (dmMentionQuery === null) { setDmMentionResults([]); return undefined; }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      let request = supabase.from('profiles').select('id, username, full_name, avatar_url').not('username', 'is', null).order('username').limit(6);
      if (dmMentionQuery) request = request.ilike('username', `%${dmMentionQuery}%`);
      const { data, error } = await request;
      if (!cancelled) setDmMentionResults(error ? [] : (data || []).filter((profile) => profile.id !== user?.id));
    }, 160);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [dmMentionQuery, user?.id]);

  const handleDMComposerChange = (value) => {
    setInputMsg(value);
    const match = value.match(/(?:^|\s)@([A-Za-z0-9_.-]*)$/);
    setDmMentionQuery(match ? match[1].toLowerCase() : null);
  };

  const insertDMMention = (profile) => {
    setInputMsg((value) => value.replace(/(^|\s)@[A-Za-z0-9_.-]*$/, (match, prefix) => `${prefix}@${profile.username} `));
    setDmMentionQuery(null);
  };

  const handleSendMessage = async (e) => {
    e?.preventDefault();

    if (currentUserProfile?.is_permanently_banned || isPenaltyActive(currentUserProfile?.banned_until)) {
      alert("❌ حسابك محظور من استخدام المنصة.");
      return;
    }

    if (isPenaltyActive(currentUserProfile?.chat_muted_until)) {
      const unblockDate = new Date(currentUserProfile.chat_muted_until).toLocaleString('ar-EG', {
        dateStyle: 'medium',
        timeStyle: 'short'
      });
      alert(`⚠️ أنت ممنوع من إرسال الرسائل النصية حتى: ${unblockDate}`);
      return;
    }

    if (!inputMsg.trim() || !user || !activePartner) return;

    const textToSend = inputMsg.trim();
    setInputMsg('');
    setDmMentionQuery(null);
    setShowEmojiPicker(false);

    try {
      await supabase.from('direct_messages').insert([
        {
          sender_id: user.id,
          receiver_id: activePartner.id,
          text: textToSend
        }
      ]);
    } catch (err) {
      console.error('Failed to send message:', err);
    }
  };

  const handleUploadAndSend = async (e) => {
    if (checkMediaPenalties()) return;

    const file = e.target.files?.[0];
    if (!file || !user || !activePartner) return;

    try {
      setUploadingImage(true);
      const imageUrl = await uploadToTelegram(file, { name: 'dm_upload' });

      await supabase.from('direct_messages').insert([
        {
          sender_id: user.id,
          receiver_id: activePartner.id,
          text: imageUrl
        }
      ]);
    } catch (err) {
      console.error('Error sending media:', err);
      alert('فشل رفع الصورة: ' + err.message);
    } finally {
      setUploadingImage(false);
      if (imageInputRef.current) imageInputRef.current.value = '';
    }
  };

  const handleSendDirectMedia = async (mediaUrl) => {
    if (checkMediaPenalties()) return;
    if (!user || !activePartner) return;

    setShowStickerPicker(false);
    setShowGifPicker(false);

    try {
      await supabase.from('direct_messages').insert([
        {
          sender_id: user.id,
          receiver_id: activePartner.id,
          text: mediaUrl
        }
      ]);
    } catch (err) {
      console.error('Error sending media message:', err);
    }
  };

  const stopVoiceCapture = () => {
    const recorder = voiceRecorderRef.current;
    if (recorder?.state === 'recording') recorder.stop();
  };

  const cancelVoiceCapture = () => {
    if (voiceRecorderRef.current) voiceRecorderRef.current.cancelRecording = true;
    stopVoiceCapture();
    voiceStreamRef.current?.getTracks().forEach((track) => track.stop());
    voiceStreamRef.current = null;
    setIsRecordingVoice(false);
    setVoiceDuration(0);
  };

  const startVoiceCapture = async () => {
    if (checkMediaPenalties() || !user || !activePartner) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      alert('Voice messages are not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      voiceStreamRef.current = stream;
      const isAppleWebKit = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      const isSafari = isAppleWebKit || (/Safari/i.test(navigator.userAgent) && !/Chrome|Chromium|CriOS|Edg/i.test(navigator.userAgent));
      const supportedTypes = isSafari
        ? ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm']
        : ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];
      const mimeType = supportedTypes.find((type) => MediaRecorder.isTypeSupported?.(type));
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      const chunks = [];
      const receiverId = activePartner.id;
      recorder.cancelRecording = false;
      recorder.ondataavailable = (event) => { if (event.data?.size) chunks.push(event.data); };
      recorder.onstop = async () => {
        const duration = Math.round((Date.now() - voiceStartedAtRef.current) / 1000);
        stream.getTracks().forEach((track) => track.stop());
        if (voiceStreamRef.current === stream) voiceStreamRef.current = null;
        voiceRecorderRef.current = null;
        window.clearInterval(voiceTimerRef.current);
        voiceTimerRef.current = null;
        setIsRecordingVoice(false);
        setVoiceDuration(0);
        if (recorder.cancelRecording || !chunks.length) return;
        try {
          setUploadingVoice(true);
          const recordedType = recorder.mimeType || 'audio/webm';
          const uploadType = recordedType.includes('mp4') ? 'audio/mp4' : recordedType.includes('ogg') ? 'audio/ogg' : 'audio/webm';
          const blob = new Blob(chunks, { type: uploadType });
          const extension = uploadType === 'audio/mp4' ? 'm4a' : uploadType === 'audio/ogg' ? 'ogg' : 'webm';
          const audioUrl = await uploadToTelegram(new File([blob], `voice_message.${extension}`, { type: blob.type }));
          const { error } = await supabase.from('direct_messages').insert([{ sender_id: user.id, receiver_id: receiverId, text: audioUrl }]);
          if (error) throw error;
        } catch (error) {
          console.error('Could not send voice message:', error);
          alert(`Could not send voice message: ${error.message}`);
        } finally {
          setUploadingVoice(false);
        }
      };
      voiceRecorderRef.current = recorder;
      voiceStartedAtRef.current = Date.now();
      recorder.start(250);
      setVoiceDuration(0);
      setIsRecordingVoice(true);
      voiceTimerRef.current = window.setInterval(() => {
        const seconds = Math.floor((Date.now() - voiceStartedAtRef.current) / 1000);
        setVoiceDuration(seconds);
        if (seconds >= 120) stopVoiceCapture();
      }, 500);
    } catch (error) {
      voiceStreamRef.current?.getTracks().forEach((track) => track.stop());
      voiceStreamRef.current = null;
      alert(`Could not access your microphone: ${error.message}`);
    }
  };

  useEffect(() => () => {
    window.clearInterval(voiceTimerRef.current);
    if (voiceRecorderRef.current?.state === 'recording') {
      voiceRecorderRef.current.cancelRecording = true;
      voiceRecorderRef.current.stop();
    }
    voiceStreamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  const handleSearchFriends = async (e) => {
    e.preventDefault();
    if (!friendSearchQuery.trim()) return;

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .neq('id', user.id)
        .ilike('username', `%${friendSearchQuery}%`);

      if (!error && data) setSearchResults(data);
    } catch (err) {
      console.error('Search error:', err);
    }
  };

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center h-[calc(100vh-4rem)] bg-[#0f0f15] text-white">
        <MessageSquare className="w-16 h-16 mb-4 opacity-40" />
        <h2 className="text-xl font-bold">Sign In Required</h2>
        <p className="text-sm opacity-60 mt-1">Please log in to access your direct messages.</p>
      </div>
    );
  }

  const filteredUsers = usersList.filter((u) =>
    getDisplayName(u).toLowerCase().includes(searchQuery.toLowerCase())
  ).sort((a, b) => Number((currentUserProfile?.social_links?.best_friends || []).includes(b.id)) - Number((currentUserProfile?.social_links?.best_friends || []).includes(a.id)));

  const isBestFriend = !!activePartner && (currentUserProfile?.social_links?.best_friends || []).includes(activePartner.id);
  const toggleBestFriend = async () => {
    if (!user?.id || !activePartner) return;
    const social_links = { ...(currentUserProfile?.social_links || {}) };
    const bestFriends = social_links.best_friends || [];
    social_links.best_friends = isBestFriend ? bestFriends.filter((id) => id !== activePartner.id) : [...bestFriends, activePartner.id];
    const { error } = await supabase.from('profiles').update({ social_links }).eq('id', user.id);
    if (error) { alert(`Could not update Best Friend: ${error.message}`); return; }
    setCurrentUserProfile((profile) => ({ ...profile, social_links }));
  };

  const isMediaDisabled = isPenaltyActive(currentUserProfile?.media_muted_until) || currentUserProfile?.is_permanently_banned || isPenaltyActive(currentUserProfile?.banned_until);

  return (
    <div
      className={`dm-mobile-shell flex h-[calc(100vh-4rem)] overflow-hidden relative bg-[#0f0f15] text-white ${activePartner ? 'dm-has-active-chat' : 'dm-showing-list'}`}
      style={{ fontFamily: `'Apple Color Emoji', 'Segoe UI Emoji', sans-serif` }}
    >
      {/* Sidebar */}
        <aside className="dm-mobile-list w-80 border-r border-white/10 flex flex-col justify-between flex-shrink-0 bg-[#16161e]">
        <div className="flex-1 flex flex-col min-h-0">
          <div className="p-4 border-b border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold">Direct Messages</h2>
              <div className="flex items-center gap-2"><button type="button" onClick={onOpenGroups} title="Group conversations" className="p-2.5 rounded-2xl border border-fuchsia-300/15 bg-fuchsia-300/[0.07] transition-all flex items-center justify-center hover:bg-fuchsia-300/15 shadow-sm"><Users className="w-4 h-4 text-fuchsia-200" /></button><button
                onClick={() => setIsAddFriendOpen(true)}
                title="Add friend"
                className="p-2.5 rounded-2xl border border-white/10 bg-white/5 transition-all flex items-center justify-center hover:bg-white/10 shadow-sm"
              >
                <UserPlus className="w-4 h-4 text-indigo-400" />
              </button></div>
            </div>

            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 opacity-50" />
              <input
                type="text"
                placeholder="Search conversations..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-3 py-2.5 border border-white/10 bg-[#0f0f15] rounded-2xl text-xs focus:outline-none transition-all text-white"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {loading ? (
              <p className="text-xs text-center opacity-50 py-4">Loading chats...</p>
            ) : filteredUsers.length === 0 ? (
              <div className="text-center py-8 px-4 opacity-50">
                <p className="text-xs font-semibold">No active conversations</p>
                <p className="text-[10px] mt-1">Search for users to start chatting!</p>
              </div>
            ) : (
              filteredUsers.map((partner) => {
                const isActive = activePartner?.id === partner.id;
                const name = getDisplayName(partner);

                return (
                  <div
                    key={partner.id}
                    onClick={() => setActivePartner(partner)}
                    className={`w-full flex items-center gap-3 p-3 rounded-2xl transition-all border cursor-pointer ${
                      isActive ? 'bg-indigo-600/20 border-indigo-500' : 'border-transparent hover:bg-white/5'
                    }`}
                  >
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/user/${partner?.id}`);
                      }}
                      className="hidden"
                    >
                      <div className="relative w-12 h-12 rounded-2xl border border-white/10 bg-[#0f0f15] flex items-center justify-center text-xl shadow-md overflow-hidden transition-transform group-hover:scale-105">
                        {partner.avatar_url ? (
                          <img src={partner.avatar_url} alt={name} className="w-full h-full object-cover" />
                        ) : (
                          '⚔️'
                        )}
                        {AVATAR_SHOP.find((item) => item.id === partner.social_links?.avatar_decoration) && <img src={AVATAR_SHOP.find((item) => item.id === partner.social_links?.avatar_decoration).src} alt="" className="pointer-events-none absolute inset-[-16%] h-[132%] w-[132%] object-contain" />}
                      </div>
                    </button>
                    <ProfileAvatar profile={partner} size={48} storyBadge viewerId={user?.id} onOpenStories={onOpenStories} onClick={() => navigate(`/user/${partner.id}`)} rounded="rounded-2xl" />

                    <div className="flex-1 text-left min-w-0">
                      <span className="flex items-center gap-1.5 font-bold text-sm truncate">{name}{(currentUserProfile?.social_links?.best_friends || []).includes(partner.id) && <Star className="h-3.5 w-3.5 shrink-0 fill-amber-300 text-amber-300" />}</span>
                      <p className="text-xs opacity-50 truncate mt-0.5">@{name.toLowerCase().replace(/\s+/g, '')}</p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </aside>

      {/* Main Chat Area */}
      <main className="flex-1 flex flex-col bg-[#0f0f15] relative">
        {activePartner ? (
          <>
            <header className="dm-mobile-chat-header h-16 px-6 border-b border-white/10 bg-[#16161e] flex items-center justify-between">
              <div className="flex items-center gap-3">
                <button type="button" onClick={() => setActivePartner(null)} className="dm-mobile-back hidden rounded-xl p-2 text-slate-300 hover:bg-white/10" aria-label="Back to conversations"><ArrowLeft className="h-5 w-5" /></button>
                <button
                  onClick={() => navigate(`/user/${activePartner?.id}`)}
                  className="hidden"
                >
                  {activePartner.avatar_url ? (
                    <img src={activePartner.avatar_url} alt="" className="w-full h-full object-cover" />
                  ) : (
                    '⚔️'
                  )}
                  {AVATAR_SHOP.find((item) => item.id === activePartner.social_links?.avatar_decoration) && <img src={AVATAR_SHOP.find((item) => item.id === activePartner.social_links?.avatar_decoration).src} alt="" className="pointer-events-none absolute inset-[-16%] h-[132%] w-[132%] object-contain" />}
                </button>
                <ProfileAvatar profile={activePartner} size={40} storyBadge viewerId={user?.id} onOpenStories={onOpenStories} onClick={() => navigate(`/user/${activePartner.id}`)} rounded="rounded-xl" />
                <div>
                  <h3
                    onClick={() => navigate(`/user/${activePartner?.id}`)}
                    className="inline-block font-bold text-base leading-none cursor-pointer hover:underline"
                  >
                    {getDisplayName(activePartner)}
                  </h3>
                  <VerifiedBadge profile={activePartner} size="h-4 w-4" className="ml-1 align-middle" />
                  <span className="text-xs opacity-60 font-medium">
                    @{getDisplayName(activePartner).toLowerCase().replace(/\s+/g, '')}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 opacity-70">
                <button type="button" onClick={toggleBestFriend} className={`rounded-xl p-2.5 transition-all ${isBestFriend ? 'text-amber-300 opacity-100' : 'text-slate-400 hover:text-amber-200'}`} title={isBestFriend ? 'Remove Best Friend' : 'Mark as Best Friend'} aria-label={isBestFriend ? 'Remove Best Friend' : 'Mark as Best Friend'}><Star className="h-5 w-5" fill={isBestFriend ? 'currentColor' : 'none'} /></button>
                <button type="button" onClick={() => window.dispatchEvent(new CustomEvent('hangin:start-dm-call', { detail: { kind: 'audio', partner: activePartner } }))} disabled={isMediaDisabled} title="Start voice call" aria-label="Start voice call" className="rounded-xl p-2.5 text-slate-300 transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"><Phone className="h-5 w-5" /></button>
                <button type="button" onClick={() => window.dispatchEvent(new CustomEvent('hangin:start-dm-call', { detail: { kind: 'video', partner: activePartner } }))} disabled={isMediaDisabled} title="Start video call" aria-label="Start video call" className="rounded-xl p-2.5 text-slate-300 transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"><Video className="h-5 w-5" /></button>
                <div className="h-6 w-px bg-white/20 mx-1" />
                <button
                  onClick={() => setSelectedUserForModal(activePartner)}
                  className="p-2.5 rounded-xl hover:opacity-100 transition-all"
                >
                  <MoreVertical className="w-5 h-5" />
                </button>
              </div>
            </header>

            {/* Messages Area */}
            <div ref={messagesViewportRef} onScroll={handleMessagesScroll} className="dm-message-list relative min-h-0 flex-1 space-y-1 overflow-y-auto p-6">
              {messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full opacity-50">
                  <p className="text-sm">No messages yet. Say hi to start chatting!</p>
                </div>
              ) : (
                messages.map((msg, index) => {
                  const isMe = msg.sender_id === user.id;
                  const timeFormatted = new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                  const showDateDivider = index === 0 || getMessageDayKey(messages[index - 1]?.created_at) !== getMessageDayKey(msg.created_at);
                  const isMedia = isMediaUrl(msg.text);
                  const mediaKind = getMediaKind(msg.text);
                  const storyReply = parseStoryReplyText(msg.text);
                  const isEditing = editingMsgId === msg.id;

                  return (
                    <React.Fragment key={msg.id}>
                    {showDateDivider && <div className="flex items-center gap-3 py-3" role="separator" aria-label={getMessageDayLabel(msg.created_at)}><span className="h-px flex-1 bg-white/[0.08]" /><span className="rounded-full border border-white/[0.08] bg-[#1a1c25] px-3 py-1 text-[10px] font-bold text-slate-400 shadow-sm">{getMessageDayLabel(msg.created_at)}</span><span className="h-px flex-1 bg-white/[0.08]" /></div>}
                    <div className="dm-message-row group flex items-start gap-3 rounded-xl px-2 py-2 hover:bg-white/[0.025]">
                      <ProfileAvatar profile={isMe ? currentUserProfile : activePartner} size={68} onOpenStories={onOpenStories} storyBadge={!isMe} viewerId={user?.id} rounded="rounded-full" />
                      <div className="min-w-0 flex-1">
                      <div className="mb-2 flex items-center gap-2"><span className="text-lg font-extrabold text-slate-100">{isMe ? getDisplayName(currentUserProfile) : getDisplayName(activePartner)}</span><VerifiedBadge profile={isMe ? currentUserProfile : activePartner} size="h-4 w-4" /><time dateTime={msg.created_at} title={getMessageDateTime(msg.created_at)} className="text-xs text-slate-500">{timeFormatted}</time></div>
                      <div className={`dm-message-body relative flex items-start gap-2 max-w-2xl ${isMe ? 'dm-message-mine' : 'dm-message-theirs'}`}>
                        {/* أزرار الإجراءات */}
                        <div
                          className={`opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 bg-[#16161e] border border-white/10 rounded-xl p-1 shadow-lg ${
                            isMe ? 'order-first' : 'order-last'
                          }`}
                        >
                          <button type="button" onClick={() => copyMessage(msg)} className="p-1 rounded text-slate-300 hover:bg-white/10 hover:text-white" title={copiedMessageId === msg.id ? 'Copied' : 'Copy message'} aria-label="Copy message">
                            {copiedMessageId === msg.id ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
                          </button>
                          {isMe ? (
                            <>
                              {!isMedia && !storyReply && (
                                <button
                                  onClick={() => handleStartEdit(msg)}
                                  className="p-1 hover:bg-white/10 rounded text-indigo-400"
                                  title="Edit"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button
                                onClick={() => handleDeleteMessage(msg.id)}
                                className="p-1 hover:bg-white/10 rounded text-rose-400"
                                title="Delete"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          ) : storyReply ? (
                            <div className="max-w-sm overflow-hidden rounded-2xl border border-indigo-300/20 bg-gradient-to-br from-indigo-400/[0.10] to-fuchsia-400/[0.05] p-3">
                              <div className="flex items-center gap-2.5">
                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-300/15 text-indigo-200"><MessageSquare className="h-4 w-4" /></span>
                                <div className="min-w-0"><p className="text-[9px] font-black tracking-[0.12em] text-indigo-200">REPLIED TO A STORY</p><p className="truncate text-xs font-extrabold text-white">{storyReply.author}</p></div>
                              </div>
                              <div className="mt-2.5 flex items-center gap-2 rounded-xl bg-black/20 p-2">
                                {storyReply.mediaUrl && storyReply.mediaType !== 'video' ? <img src={storyReply.mediaUrl} alt="Story preview" className="h-14 w-12 shrink-0 rounded-lg object-cover" /> : <span className="flex h-14 w-12 shrink-0 items-center justify-center rounded-lg bg-white/[0.06] text-xs text-slate-300">{storyReply.mediaType === 'video' ? '▶' : 'STORY'}</span>}
                                <div className="min-w-0"><p className="line-clamp-2 text-[11px] font-bold text-slate-200">{storyReply.caption || (storyReply.mediaType === 'video' ? 'Video story' : 'Photo story')}</p><p className="mt-1 text-[9px] text-slate-500">Story</p></div>
                              </div>
                              <div className="my-2 h-0.5 w-6 rounded-full bg-indigo-300/70" />
                              <div className="whitespace-pre-wrap break-words text-sm leading-6 text-[#dbdee1]">{renderDirectText(storyReply.reply)}</div>
                              {msg.is_edited && <span className="ml-2 text-[10px] italic opacity-60">(edited)</span>}
                            </div>
                          ) : (
                            <button
                              onClick={() => {
                                setReportingMsgId(msg.id);
                                setReportingTargetUser(activePartner);
                              }}
                              className="p-1 hover:bg-white/10 rounded text-amber-400"
                              title="Report"
                            >
                              <Flag className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        {/* نص أو وسائط الرسالة */}
                        <div
                          className={isMedia ? 'p-0' : 'max-w-full whitespace-pre-wrap break-words px-0 py-0 text-base leading-7 text-[#dbdee1]'}
                        >
                          {isEditing ? (
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                value={editText}
                                onChange={(e) => setEditText(e.target.value)}
                                className="bg-black/30 text-white border border-white/20 rounded-lg px-2 py-1 text-xs focus:outline-none flex-1"
                                autoFocus
                              />
                              <button
                                onClick={() => handleSaveEdit(msg.id)}
                                className="p-1 text-emerald-400 hover:bg-white/10 rounded"
                              >
                                <CheckSquare className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => setEditingMsgId(null)}
                                className="p-1 text-rose-400 hover:bg-white/10 rounded"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          ) : isMedia ? (
                            <div className="max-w-xs overflow-hidden rounded-xl sm:max-w-sm">
                              {mediaKind === 'audio' ? <VoiceMessagePlayer src={msg.text} outgoing={msg.sender_id === user?.id} compact />
                                : mediaKind === 'video' ? <video src={msg.text} controls playsInline className="max-h-80 w-full rounded-xl" />
                                  : <img src={msg.text} alt="Media content" className="max-h-80 w-full cursor-pointer rounded-xl object-cover transition-opacity hover:opacity-95" onClick={() => window.open(msg.text, '_blank')} />}
                            </div>
                          ) : (
                            <div>
                              {renderDirectText(msg.text)}
                              {msg.is_edited && (
                                <span className="text-[10px] opacity-60 ml-2 italic">(edited)</span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                      </div>
                    </div>
                    </React.Fragment>
                  );
                })
              )}
              <div ref={chatBottomRef} />
            </div>
            {!isAtMessagesBottom && <button type="button" onClick={jumpToLatestMessage} className="absolute bottom-20 left-1/2 z-30 inline-flex -translate-x-1/2 items-center gap-2 rounded-full border border-indigo-300/20 bg-[#252735]/95 px-4 py-2 text-xs font-bold text-white shadow-xl backdrop-blur transition hover:bg-indigo-600"><ArrowDown className="h-4 w-4" />{newMessagesCount > 0 ? `New messages · ${newMessagesCount}` : 'Jump to latest'}</button>}

            {/* Popups (Emojis, Stickers, GIFs) */}
            {showEmojiPicker && (
              <div className="absolute bottom-20 right-6 bg-[#16161e] border border-white/10 rounded-2xl p-3 shadow-2xl z-30 w-72">
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/10 text-xs font-bold text-white/70">
                  <span>Emoji</span>
                  <button onClick={() => setShowEmojiPicker(false)}><X className="w-4 h-4" /></button>
                </div>
                <EmojiPicker onSelect={(emoji) => setInputMsg((prev) => prev + emoji)} />
              </div>
            )}

            {showStickerPicker && (
              <div className="absolute bottom-20 right-6 bg-[#16161e] border border-white/10 rounded-2xl p-3 shadow-2xl z-30 w-80">
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/10 text-xs font-bold text-white/70">
                  <span>My Stickers</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="file"
                      ref={stickerInputRef}
                      onChange={handleCreateSticker}
                      accept="image/*"
                      className="hidden"
                    />
                    <button
                      onClick={() => {
                        if (!checkMediaPenalties()) stickerInputRef.current?.click();
                      }}
                      disabled={uploadingSticker || isMediaDisabled}
                      className="px-2 py-1 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white rounded-lg flex items-center gap-1 text-[10px] font-bold transition-all shadow-sm"
                    >
                      {uploadingSticker ? <Loader2 className="w-3 h-3 animate-spin" /> : <Plus className="w-3 h-3" />}
                      <span>Add Sticker</span>
                    </button>
                    <button onClick={() => setShowStickerPicker(false)}><X className="w-4 h-4" /></button>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-3 max-h-52 overflow-y-auto p-1">
                  {userStickers.length === 0 ? (
                    <div className="col-span-4 text-center py-6 text-xs opacity-50">
                      No stickers yet. Click <b>Add Sticker</b> to create your first one!
                    </div>
                  ) : (
                    userStickers.map((stk, idx) => (
                      <img
                        key={idx}
                        src={stk}
                        alt="Sticker"
                        onClick={() => handleSendDirectMedia(stk)}
                        className="w-14 h-14 cursor-pointer hover:scale-110 transition-transform object-contain bg-white/5 rounded-xl p-1"
                      />
                    ))
                  )}
                </div>
              </div>
            )}

            {showGifPicker && (
              <div className="absolute bottom-20 right-6 bg-[#16161e] border border-white/10 rounded-2xl p-3 shadow-2xl z-30 w-80">
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/10 text-xs font-bold text-white/70">
                  <span>Giphy GIFs</span>
                  <button onClick={() => setShowGifPicker(false)}><X className="w-4 h-4" /></button>
                </div>
                <input
                  type="text"
                  placeholder="Search GIFs on Giphy..."
                  value={gifSearchQuery}
                  onChange={(e) => setGifSearchQuery(e.target.value)}
                  className="w-full bg-[#0f0f15] border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white mb-2 focus:outline-none"
                />
                <div className="grid grid-cols-2 gap-2 max-h-52 overflow-y-auto p-1">
                  {loadingGifs ? (
                    <div className="col-span-2 text-center py-6">
                      <Loader2 className="w-6 h-6 animate-spin mx-auto text-indigo-400" />
                    </div>
                  ) : gifResults.length === 0 ? (
                    <p className="col-span-2 text-center text-xs opacity-50 py-4">No GIFs found</p>
                  ) : (
                    gifResults.map((gif, idx) => (
                      <img
                        key={idx}
                        src={gif}
                        alt="GIF"
                        onClick={() => handleSendDirectMedia(gif)}
                        className="w-full h-24 object-cover rounded-xl cursor-pointer hover:scale-105 hover:opacity-90 transition-all border border-white/5"
                      />
                    ))
                  )}
                </div>
              </div>
            )}

            {/* Input Bar */}
            <div className="sticky bottom-0 z-20 relative border-t border-white/10 bg-[#16161e] p-4 shadow-[0_-12px_30px_rgba(0,0,0,0.18)]">
              {dmMentionQuery !== null && dmMentionResults.length > 0 && <div className="absolute bottom-[calc(100%-0.5rem)] left-5 z-50 w-64 overflow-hidden rounded-xl border border-white/10 bg-[#171922] p-1.5 shadow-2xl">{dmMentionResults.map((profile) => <button key={profile.id} type="button" onClick={() => insertDMMention(profile)} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left hover:bg-white/[0.07]"><img src={profile.avatar_url || appAsset('hangin-icon.png')} alt="" className="h-7 w-7 rounded-full object-cover" /><span className="min-w-0"><span className="block truncate text-xs font-bold text-white">{profile.full_name || profile.username}</span><span className="text-[10px] text-indigo-200">@{profile.username}</span></span></button>)}</div>}
              <form
                onSubmit={handleSendMessage}
                className="flex items-center gap-2 border border-white/10 bg-[#0f0f15] rounded-2xl px-3 py-2.5 shadow-inner"
              >
                <input
                  type="file"
                  ref={imageInputRef}
                  onChange={handleUploadAndSend}
                  accept="image/*"
                  className="hidden"
                />

                <button
                  type="button"
                  onClick={() => {
                    if (!checkMediaPenalties()) imageInputRef.current?.click();
                  }}
                  disabled={uploadingImage || isMediaDisabled}
                  className="p-1.5 opacity-60 hover:opacity-100 disabled:opacity-30 transition-opacity text-white"
                  title={isMediaDisabled ? "ممنوع من إرسال الوسائط" : "Upload Image"}
                >
                  <Paperclip className="w-5 h-5" />
                </button>

                <button
                  type="button"
                  onClick={startCamera}
                  disabled={uploadingImage || isMediaDisabled}
                  className="p-1.5 opacity-60 hover:opacity-100 disabled:opacity-30 transition-opacity text-indigo-400"
                  title={isMediaDisabled ? "ممنوع من إرسال الوسائط" : "Take Selfie Photo"}
                >
                  <Camera className="w-5 h-5" />
                </button>

                {isRecordingVoice ? <div className="flex shrink-0 items-center gap-1.5 rounded-xl border border-rose-400/20 bg-rose-400/10 px-2 py-1"><span className="h-2 w-2 animate-pulse rounded-full bg-rose-400" /><span className="min-w-8 font-mono text-[10px] text-rose-100">{String(Math.floor(voiceDuration / 60)).padStart(2, '0')}:{String(voiceDuration % 60).padStart(2, '0')}</span><button type="button" onClick={stopVoiceCapture} className="rounded-lg p-1.5 text-rose-200 hover:bg-rose-400/15" title="Stop and send voice message" aria-label="Stop and send voice message"><Square className="h-3.5 w-3.5 fill-current" /></button><button type="button" onClick={cancelVoiceCapture} className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white" title="Cancel recording" aria-label="Cancel recording"><X className="h-3.5 w-3.5" /></button></div>
                  : <button type="button" onClick={startVoiceCapture} disabled={uploadingVoice || isMediaDisabled || isPenaltyActive(currentUserProfile?.chat_muted_until)} className="p-1.5 text-rose-300 opacity-70 transition-opacity hover:opacity-100 disabled:opacity-30" title={uploadingVoice ? 'Uploading voice message…' : 'Record voice message'} aria-label="Record voice message">{uploadingVoice ? <Loader2 className="h-5 w-5 animate-spin" /> : <Mic className="h-5 w-5" />}</button>}

                <button
                  type="button"
                  onClick={() => {
                    if (checkMediaPenalties()) return;
                    setShowStickerPicker(!showStickerPicker);
                    setShowEmojiPicker(false);
                    setShowGifPicker(false);
                  }}
                  disabled={isMediaDisabled}
                  className="p-1.5 opacity-60 hover:opacity-100 disabled:opacity-30 transition-opacity text-amber-400"
                  title={isMediaDisabled ? "ممنوع من إرسال الوسائط" : "Stickers"}
                >
                  <Sticker className="w-5 h-5" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (checkMediaPenalties()) return;
                    setShowGifPicker(!showGifPicker);
                    setShowEmojiPicker(false);
                    setShowStickerPicker(false);
                  }}
                  disabled={isMediaDisabled}
                  className="px-2 py-1 bg-white/10 hover:bg-white/20 disabled:opacity-30 text-[10px] font-black rounded-lg transition-all text-emerald-400"
                  title={isMediaDisabled ? "ممنوع من إرسال الوسائط" : "Search Giphy"}
                >
                  GIF
                </button>

                <input
                  type="text"
                  value={inputMsg}
                  onChange={(e) => handleDMComposerChange(e.target.value)}
                  placeholder={
                    isPenaltyActive(currentUserProfile?.chat_muted_until)
                      ? "🔇 أنت ممنوع من إرسال الرسائل النصية حالياً..."
                      : uploadingImage
                        ? 'Uploading...'
                        : `Message @${getDisplayName(activePartner)}...`
                  }
                  disabled={uploadingImage || isPenaltyActive(currentUserProfile?.chat_muted_until)}
                  className="flex-1 bg-transparent text-sm focus:outline-none text-white disabled:opacity-50 px-2"
                />

                <button
                  type="button"
                  onClick={() => {
                    setShowEmojiPicker(!showEmojiPicker);
                    setShowStickerPicker(false);
                    setShowGifPicker(false);
                  }}
                  className="p-1.5 opacity-60 hover:opacity-100 transition-opacity text-yellow-400"
                  title="iOS Emojis"
                >
                  <Smile className="w-5 h-5" />
                </button>

                <button
                  type="submit"
                  disabled={uploadingImage || !inputMsg.trim() || isPenaltyActive(currentUserProfile?.chat_muted_until)}
                  className="p-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold transition-all shadow-md active:scale-95 disabled:opacity-40"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </>
        ) : (
          <div className="flex items-center justify-center flex-1 opacity-50">
            Select a conversation to start messaging
          </div>
        )}
      </main>

      {/* 🚩 Report Modal (نافذة الإبلاغ المحسّنة مع جميع الأسباب المطلوبة) */}
      {reportingMsgId && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-[#16161e] border border-white/10 rounded-3xl w-full max-w-lg p-6 shadow-2xl space-y-4 text-white relative animate-in fade-in zoom-in duration-200">
            <button
              onClick={() => {
                setReportingMsgId(null);
                setReportingTargetUser(null);
              }}
              className="absolute top-4 right-4 p-2 bg-white/10 rounded-full hover:bg-white/20 transition-all"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-lg font-bold flex items-center gap-2 text-rose-400">
              <Flag className="w-5 h-5" /> الإبلاغ عن مخالطة أو محتوى
            </h3>

            <form onSubmit={handleSendReport} className="space-y-4">
              {/* 1. قائمة تحديد سبب الإبلاغ */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-white/80 block">
                  Why are you reporting this?
                </label>
                <select
                  value={selectedReportReason}
                  onChange={(e) => setSelectedReportReason(e.target.value)}
                  className="w-full bg-[#0f0f15] border border-white/10 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-rose-500 cursor-pointer"
                >
                  {REPORT_REASONS.map((reason, idx) => (
                    <option key={idx} value={reason} className="bg-[#16161e] text-white">
                      {reason}
                    </option>
                  ))}
                </select>
              </div>

              {/* 2. حقل التفاصيل الإضافية (Optional) */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-white/80 block">
                  Please provide additional details <span className="text-white/40 font-normal">(optional)</span>
                </label>
                <textarea
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder="اكتب أية تفاصيل إضافية قد تساعد فريق الإدارة في فحص البلاغ..."
                  className="w-full h-20 bg-[#0f0f15] border border-white/10 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-rose-500 resize-none"
                />
              </div>

              {/* 3. حقل إرفاق رابط دليل للبلاغات الخطيرة (Optional Evidence) */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-white/80 flex items-center justify-between">
                  <span>Evidence Link / Image Screenshot</span>
                  <span className="text-white/40 font-normal">(optional for serious reports)</span>
                </label>
                <div className="relative">
                  <LinkIcon className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
                  <input
                    type="url"
                    value={reportEvidenceUrl}
                    onChange={(e) => setReportEvidenceUrl(e.target.value)}
                    placeholder="https://example.com/screenshot.png"
                    className="w-full bg-[#0f0f15] border border-white/10 rounded-xl pl-9 pr-3 py-2.5 text-xs text-white focus:outline-none focus:border-rose-500"
                  />
                </div>
              </div>

              {/* الأزرار */}
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setReportingMsgId(null);
                    setReportingTargetUser(null);
                  }}
                  className="px-4 py-2.5 bg-white/10 rounded-xl text-xs font-bold hover:bg-white/20 transition-all"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={submittingReport}
                  className="px-5 py-2.5 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-1.5"
                >
                  {submittingReport && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  إرسال البلاغ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Live Camera Modal */}
      {isCameraOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-[#16161e] border border-white/10 rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4 text-white text-center relative">
            <button
              onClick={stopCamera}
              className="absolute top-4 right-4 p-2 bg-white/10 rounded-full hover:bg-white/20 transition-all"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-lg font-bold flex items-center justify-center gap-2">
              <Camera className="w-5 h-5 text-indigo-400" /> Live Selfie Camera
            </h3>

            <div className="w-full h-64 bg-black rounded-2xl overflow-hidden relative flex items-center justify-center border border-white/10">
              {capturedPhoto ? (
                <img src={capturedPhoto} alt="Captured" className="w-full h-full object-cover" />
              ) : (
                <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
              )}
            </div>

            <div className="flex items-center justify-center gap-3">
              {capturedPhoto ? (
                <>
                  <button
                    onClick={() => setCapturedPhoto(null)}
                    className="px-4 py-2.5 bg-white/10 hover:bg-white/20 rounded-xl font-bold text-xs flex items-center gap-2"
                  >
                    <RefreshCw className="w-4 h-4" /> Retake
                  </button>
                  <button
                    onClick={sendCapturedPhoto}
                    disabled={uploadingImage}
                    className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold text-xs flex items-center gap-2 shadow-lg"
                  >
                    {uploadingImage ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} Send Photo
                  </button>
                </>
              ) : (
                <button
                  onClick={takePhoto}
                  className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl font-bold text-sm shadow-xl active:scale-95 transition-all flex items-center gap-2"
                >
                  <Camera className="w-5 h-5" /> Take Picture
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add Friend Modal */}
      {isAddFriendOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-[#16161e] border border-white/10 rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4 text-white">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-lg font-bold flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-indigo-400" /> Add New Friend
              </h3>
              <button onClick={() => setIsAddFriendOpen(false)} className="opacity-60 hover:opacity-100">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSearchFriends} className="flex gap-2">
              <input
                type="text"
                placeholder="Enter username..."
                value={friendSearchQuery}
                onChange={(e) => setFriendSearchQuery(e.target.value)}
                className="flex-1 border border-white/10 bg-[#0f0f15] rounded-xl px-3.5 py-2 text-sm focus:outline-none text-white"
              />
              <button
                type="submit"
                className="px-4 py-2 font-bold text-sm bg-indigo-600 text-white rounded-xl transition-all shadow-md hover:bg-indigo-500"
              >
                Search
              </button>
            </form>

            <div className="max-h-60 overflow-y-auto space-y-2 mt-2">
              {searchResults.length === 0 ? (
                <p className="text-xs opacity-50 text-center py-4">Search for gamers by username.</p>
              ) : (
                searchResults.map((fUser) => (
                  <div key={fUser.id} className="flex items-center justify-between p-3 rounded-2xl border border-white/10 bg-white/5">
                    <div className="flex items-center gap-3 cursor-pointer" onClick={() => setSelectedUserForModal(fUser)}>
                      <div className="w-10 h-10 rounded-xl flex items-center justify-center text-lg overflow-hidden border border-white/10">
                        {fUser.avatar_url ? <img src={fUser.avatar_url} alt="" className="w-full h-full object-cover" /> : '🎮'}
                      </div>
                      <div>
                        <p className="font-bold text-sm">{getDisplayName(fUser)}</p>
                        <p className="text-xs opacity-50">@{getDisplayName(fUser).toLowerCase().replace(/\s+/g, '')}</p>
                      </div>
                    </div>
                    <button
                      onClick={() => handleStartNewChat(fUser)}
                      className="p-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-all"
                    >
                      Chat
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* User Profile Modal */}
      {selectedUserForModal && (
        <UserProfileModal
          isOpen={!!selectedUserForModal}
          onClose={() => setSelectedUserForModal(null)}
          targetUser={selectedUserForModal}
          currentUser={user}
          onOpenDM={handleStartNewChat}
          onReportUser={(u) => {
            setReportingMsgId('PROFILE_REPORT');
            setReportingTargetUser(u);
          }}
        />
      )}
    </div>
  );
}
