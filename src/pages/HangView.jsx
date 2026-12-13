import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import { playSound } from '../lib/soundEffects';
import ChatMediaPicker from '../components/ChatMediaPicker';
import ProfileAvatar from '../components/ProfileAvatar';
import EmojiText from '../components/EmojiText';
import EmojiPicker from '../components/EmojiPicker';
import VoiceMessagePlayer from '../components/VoiceMessagePlayer';
import { getMessageDateTime, getMessageDayKey, getMessageDayLabel } from '../lib/messageDates';
import ServerBotsPanel from '../components/ServerBotsPanel';
import { isWebsiteOwner } from '../utils/roles';
import VerifiedBadge from '../components/VerifiedBadge';
import { uploadToTelegram } from '../lib/telegramMedia';
import { 
  Send, Hash, Volume2, Megaphone, ShieldCheck, Camera, MonitorUp, HeadphoneOff, Video, VideoOff,
  Users, Mic, MicOff, Plus, X, Settings, 
  Trash2, Edit2, Check, Shield, Image as ImageIcon, Minimize2, Maximize2, PhoneOff, Square,
  Upload, ChevronDown, ChevronRight, Lock, UserPlus, Link as LinkIcon, Copy, ArrowDown,
  Flag, Loader2, Clock, UserMinus, Ban, Reply, ArrowLeftRight, MoreHorizontal, Paperclip, Smile, Film, Search, Pin, ExternalLink, Bot, BadgeCheck
} from 'lucide-react';

// 📋 1. هيكل الصلاحيات الافتراضية
export const DEFAULT_PERMISSIONS = {
  // General Permissions
  VIEW_CHANNELS: true,
  MANAGE_CHANNELS: false,
  MANAGE_ROLES: false,
  MANAGE_EXPRESSIONS: false,
  VIEW_AUDIT_LOG: false,
  VIEW_SERVER_INSIGHTS: false,
  MANAGE_WEBHOOKS: false,
  MANAGE_SERVER: false,
  
  // Membership Permissions
  CREATE_INVITE: true,
  ADD_BOTS: false,
  CHANGE_NICKNAME: true,
  MANAGE_NICKNAMES: false,
  KICK_MEMBERS: false,
  BAN_MEMBERS: false,
  TIMEOUT_MEMBERS: false,

  // Text Channel Permissions
  SEND_MESSAGES: true,
  SEND_MESSAGES_IN_THREADS: true,
  CREATE_PUBLIC_THREADS: true,
  CREATE_PRIVATE_THREADS: false,
  EMBED_LINKS: true,
  ATTACH_FILES: true,
  ADD_REACTIONS: true,
  USE_EXTERNAL_EMOJIS: true,
  USE_EXTERNAL_STICKERS: true,
  MENTION_EVERYONE: false,
  MANAGE_MESSAGES: false,
  MANAGE_THREADS: false,
  READ_MESSAGE_HISTORY: true,
  SEND_TTS_MESSAGES: false,
  USE_APPLICATION_COMMANDS: true,

  // Voice Channel Permissions
  CONNECT: true,
  SPEAK: true,
  VIDEO: true,
  USE_SOUNDBOARD: true,
  USE_EXTERNAL_SOUNDS: false,
  USE_VOICE_ACTIVITY: true,
  PRIORITY_SPEAKER: false,
  MUTE_MEMBERS: false,
  DEAFEN_MEMBERS: false,
  MOVE_MEMBERS: false,

  // Stage & Events Permissions
  REQUEST_TO_SPEAK: true,
  CREATE_EVENTS: false,
  MANAGE_EVENTS: false,

  // Advanced Permissions
  ADMINISTRATOR: false,
  USE_EMBEDDED_ACTIVITIES: true,
};

const PERMISSION_SECTIONS = [
  { title: 'General server', keys: ['VIEW_CHANNELS', 'MANAGE_CHANNELS', 'MANAGE_ROLES', 'MANAGE_EXPRESSIONS', 'VIEW_AUDIT_LOG', 'VIEW_SERVER_INSIGHTS', 'MANAGE_WEBHOOKS', 'MANAGE_SERVER'] },
  { title: 'Members', keys: ['CREATE_INVITE', 'ADD_BOTS', 'CHANGE_NICKNAME', 'MANAGE_NICKNAMES', 'KICK_MEMBERS', 'BAN_MEMBERS', 'TIMEOUT_MEMBERS'] },
  { title: 'Text channels', keys: ['SEND_MESSAGES', 'SEND_MESSAGES_IN_THREADS', 'CREATE_PUBLIC_THREADS', 'CREATE_PRIVATE_THREADS', 'EMBED_LINKS', 'ATTACH_FILES', 'ADD_REACTIONS', 'USE_EXTERNAL_EMOJIS', 'USE_EXTERNAL_STICKERS', 'MENTION_EVERYONE', 'MANAGE_MESSAGES', 'MANAGE_THREADS', 'READ_MESSAGE_HISTORY', 'SEND_TTS_MESSAGES', 'USE_APPLICATION_COMMANDS'] },
  { title: 'Voice channels', keys: ['CONNECT', 'SPEAK', 'VIDEO', 'USE_SOUNDBOARD', 'USE_EXTERNAL_SOUNDS', 'USE_VOICE_ACTIVITY', 'PRIORITY_SPEAKER', 'MUTE_MEMBERS', 'DEAFEN_MEMBERS', 'MOVE_MEMBERS'] },
  { title: 'Events & advanced', keys: ['REQUEST_TO_SPEAK', 'CREATE_EVENTS', 'MANAGE_EVENTS', 'ADMINISTRATOR', 'USE_EMBEDDED_ACTIVITIES'] },
];

export default function HangView({ user, userProfile, onHangJoined, onLeave, onOpenStories }) {
  const { hangId } = useParams();
  const navigate = useNavigate();
  const [hang, setHang] = useState(null);
  const [channels, setChannels] = useState([]);
  const [activeChannel, setActiveChannel] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [isRecordingVoiceMessage, setIsRecordingVoiceMessage] = useState(false);
  const [uploadingVoiceMessage, setUploadingVoiceMessage] = useState(false);
  const [voiceMessageSeconds, setVoiceMessageSeconds] = useState(0);
  const voiceMessageRecorderRef = useRef(null);
  const voiceMessageStreamRef = useRef(null);
  const voiceMessageStartRef = useRef(0);
  const voiceMessageTimerRef = useRef(null);
  const [mentionSearch, setMentionSearch] = useState(null);
  const [roles, setRoles] = useState([]);
  const [memberRole, setMemberRole] = useState(null);
  const [voiceMembers, setVoiceMembers] = useState([]);
  const [remoteVoiceStreams, setRemoteVoiceStreams] = useState({});
  const [serverInfoOpen, setServerInfoOpen] = useState(false);
  const [serverSearchOpen, setServerSearchOpen] = useState(false);
  const [serverSearchTab, setServerSearchTab] = useState('messages');
  const [serverSearchQuery, setServerSearchQuery] = useState('');
  const [serverSearchResults, setServerSearchResults] = useState([]);
  const [serverSearchLoading, setServerSearchLoading] = useState(false);
  const [serverSearchError, setServerSearchError] = useState('');

  // حالة العضوية في السيرفر
  const [isMember, setIsMember] = useState(true); // افتراضياً عضو حتى تنتهي عملية التحقق
  const [joining, setJoining] = useState(false);

  // تعديل الرسائل
  const [editingMessageId, setEditingMessageId] = useState(null);
  const [editingContent, setEditingContent] = useState('');
  const [messageMenuId, setMessageMenuId] = useState(null);
  const [reactionPickerId, setReactionPickerId] = useState(null);
  const [replyTarget, setReplyTarget] = useState(null);
  const [forwardOpen, setForwardOpen] = useState(false);
  const [forwardMessage, setForwardMessage] = useState(null);
  const [forwardTargets, setForwardTargets] = useState({ channels: [], people: [] });
  const [forwardType, setForwardType] = useState('channels');
  const [forwardTargetId, setForwardTargetId] = useState('');
  const [forwardLoading, setForwardLoading] = useState(false);
  const [attachmentBusy, setAttachmentBusy] = useState(false);
  const attachmentInputRef = useRef(null);
  const cameraInputRef = useRef(null);

  // النوافذ المنبثقة (Modals)
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showServerSettings, setShowServerSettings] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');

  // نموذج إنشاء قناة
  const [newChannelName, setNewChannelName] = useState('');
  const [newChannelType, setNewChannelType] = useState('text');
  const [newChannelRoles, setNewChannelRoles] = useState([]);
  const [newChannelCategory, setNewChannelCategory] = useState('General');
  const [newChannelTopic, setNewChannelTopic] = useState('');

  // نموذج إعدادات السيرفر والدعوة
  const [serverNameInput, setServerNameInput] = useState('');
  const [serverDescriptionInput, setServerDescriptionInput] = useState('');
  const [customInviteInput, setCustomInviteInput] = useState('');
  const [iconFile, setIconFile] = useState(null);
  const [bannerFile, setBannerFile] = useState(null);
  const [iconPreview, setIconPreview] = useState('');
  const [bannerPreview, setBannerPreview] = useState('');
  const [newOwnerId, setNewOwnerId] = useState('');
  const [uploading, setUploading] = useState(false);
  const [deletingServer, setDeletingServer] = useState(false);

  // نموذج إنشاء وتعديل الرولات
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleColor, setNewRoleColor] = useState('#3b82f6');
  const [newRoleEmoji, setNewRoleEmoji] = useState('🎭');
  const [showRoleEmojiPicker, setShowRoleEmojiPicker] = useState(false);
  const [roleEditorOpen, setRoleEditorOpen] = useState(false);
  const [selectedRolePermissions, setSelectedRolePermissions] = useState(DEFAULT_PERMISSIONS);
  const [editingRoleId, setEditingRoleId] = useState(null);
  const [editingRolePermissions, setEditingRolePermissions] = useState({});
  const [membersList, setMembersList] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [invitesList, setInvitesList] = useState([]);
  const [bannedMembersList, setBannedMembersList] = useState([]);
  const [expressions, setExpressions] = useState([]);
  const [expressionName, setExpressionName] = useState('');
  const [expressionKind, setExpressionKind] = useState('emoji');
  const [expressionFile, setExpressionFile] = useState(null);
  const [inviteExpiryHours, setInviteExpiryHours] = useState('168');
  const [inviteMaxUses, setInviteMaxUses] = useState('');

  // المحادثة الصوتية الحية (Voice Call)
  const [isInVoice, setIsInVoice] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isDeafened, setIsDeafened] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [isCameraEnabled, setIsCameraEnabled] = useState(false);
  const [voiceChannelId, setVoiceChannelId] = useState(null);
  const [voiceCallMinimized, setVoiceCallMinimized] = useState(false);
  const [activeSpeakerId, setActiveSpeakerId] = useState(null);
  const [voiceError, setVoiceError] = useState('');
  const localStreamRef = useRef(null);
  const screenStreamRef = useRef(null);
  const peerConnectionsRef = useRef(new Map());
  const remoteVoiceStreamsRef = useRef(new Map());
  const localVideoRef = useRef(null);
  const userProfileRef = useRef(userProfile);
  useEffect(() => { userProfileRef.current = userProfile; }, [userProfile]);

  const messagesEndRef = useRef(null);
  const messagesViewportRef = useRef(null);
  const nearMessagesBottomRef = useRef(true);
  const [isAtMessagesBottom, setIsAtMessagesBottom] = useState(true);
  const [newMessagesCount, setNewMessagesCount] = useState(0);
  const defaultLogo = `${import.meta.env.BASE_URL}hangin-icon.png`;
  const defaultBanner = "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=1000";

  const handleMessagesScroll = () => {
    const viewport = messagesViewportRef.current;
    if (!viewport) return;
    const atBottom = viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight < 90;
    nearMessagesBottomRef.current = atBottom;
    setIsAtMessagesBottom(atBottom);
    if (atBottom) setNewMessagesCount(0);
  };

  const jumpToLatestMessage = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    nearMessagesBottomRef.current = true;
    setIsAtMessagesBottom(true);
    setNewMessagesCount(0);
  };

  const isAdmin = ['Admin', 'Owner'].includes(userProfile?.role) || ['Owner', 'Admin'].includes(memberRole) || hang?.owner_id === user?.id;
  const activeRolePermissions = {
    ...DEFAULT_PERMISSIONS,
    ...(roles.find((role) => role.name === memberRole)?.permissions || {}),
  };
  const activeRolePermissionKey = JSON.stringify(activeRolePermissions);
  const hasPermission = (permission) => isAdmin || activeRolePermissions.ADMINISTRATOR || activeRolePermissions[permission] === true;
  const canManageServer = hasPermission('MANAGE_SERVER');
  const canManageChannels = canManageServer || hasPermission('MANAGE_CHANNELS');
  const canManageRoles = canManageServer || hasPermission('MANAGE_ROLES');
  const canManageExpressions = canManageServer || hasPermission('MANAGE_EXPRESSIONS');
  const canManageMembers = canManageServer || hasPermission('KICK_MEMBERS') || hasPermission('BAN_MEMBERS') || hasPermission('MANAGE_ROLES');
  const canViewChannels = hasPermission('VIEW_CHANNELS');
  const canSendMessages = hasPermission('SEND_MESSAGES');
  const canManageBots = hang?.owner_id === user?.id || memberRole === 'Admin' || activeRolePermissions.ADMINISTRATOR || activeRolePermissions.ADD_BOTS;
  const canAccessSettings = canManageServer || canManageChannels || canManageRoles || canManageExpressions || canManageMembers || hasPermission('CREATE_INVITE') || hasPermission('VIEW_AUDIT_LOG') || canManageBots || isWebsiteOwner(userProfile?.role);
  const canBypassChannelLock = isAdmin || activeRolePermissions.ADMINISTRATOR;
  const settingsTabs = [
    ...(canManageServer ? ['overview', 'safety'] : []),
    ...(canManageChannels ? ['channels'] : []),
    ...(canManageRoles ? ['roles'] : []),
    ...(canManageExpressions ? ['expressions'] : []),
    ...(canManageMembers ? ['members'] : []),
    ...(canManageBots || isWebsiteOwner(userProfile?.role) ? ['bots'] : []),
    ...(hasPermission('CREATE_INVITE') ? ['invites'] : []),
    ...(hasPermission('VIEW_AUDIT_LOG') || canManageServer ? ['audit'] : []),
  ];

  useEffect(() => {
    if (isAdmin) return;
    setSelectedRolePermissions((current) => Object.fromEntries(Object.keys(DEFAULT_PERMISSIONS).map((permission) => [permission, !!current[permission] && !!activeRolePermissions[permission]])));
    setEditingRolePermissions((current) => Object.fromEntries(Object.keys(DEFAULT_PERMISSIONS).map((permission) => [permission, !!current[permission] && !!activeRolePermissions[permission]])));
  }, [isAdmin, activeRolePermissionKey]);

  // 🔍 فحص حالة عضوية المستخدم في السيرفر
  const checkMembership = async () => {
    if (!user || !hangId) return;

    try {
      const { data, error } = await supabase
        .from('hang_members')
        .select('id, role')
        .eq('hang_id', hangId)
        .eq('user_id', user.id)
        .maybeSingle();

      if (!error) {
        setIsMember(!!data);
        setMemberRole(data?.role || null);
      }
    } catch (err) {
      console.error('Error checking membership:', err);
    }
  };

  // 🤝 دالة تنفيذ الانضمام إلى السيرفر
  const handleJoinHang = async () => {
    if (!user || !hangId) return;
    setJoining(true);

    try {
      const { data: ban } = await supabase.from('hang_bans').select('user_id').eq('hang_id', hangId).eq('user_id', user.id).maybeSingle();
      if (ban) throw new Error('You are banned from this server.');
      const level = hang?.settings?.verification_level || 'basic';
      const { data: authData } = await supabase.auth.getUser();
      if (level === 'verified' && !authData.user?.email_confirmed_at) throw new Error('Verify your email address before joining this server.');
      if (level === 'established' && Date.now() - new Date(authData.user?.created_at || user.created_at).getTime() < 7 * 86400000) throw new Error('Your account must be at least 7 days old to join this server.');
      if (hang?.settings?.require_rules_acknowledgement) {
        const rulesChannel = channels.find((channel) => channel.type === 'rules');
        if (rulesChannel) {
          const { data: rules } = await supabase.from('messages').select('content').eq('hang_id', hangId).eq('channel_id', rulesChannel.id).order('created_at', { ascending: true }).limit(8);
          const rulesText = (rules || []).map((item) => item.content).filter(Boolean).join('\n\n');
          if (!window.confirm(`Server rules${rulesText ? `:\n\n${rulesText}` : ': Please read the rules channel.'}\n\nDo you agree to follow these rules?`)) return;
        }
      }
      const { error } = await supabase
        .from('hang_members')
        .insert([{ hang_id: hangId, user_id: user.id, role: 'Member' }]);

      if (error) throw error;

      setIsMember(true);
      playSound('join');

      // تحديث قائمة السيرفرات بالسايد بار
      if (onHangJoined) {
        onHangJoined();
      }
    } catch (err) {
      alert('حدث خطأ أثناء الانضمام للسيرفر: ' + err.message);
    } finally {
      setJoining(false);
    }
  };

  useEffect(() => {
    if (hangId && user?.id) {
      setChannels([]);
      setMessages([]);
      setActiveChannel(null);
      setMemberRole(null);
      fetchHangDetails();
      fetchChannels();
      fetchServerMembers();
      fetchRoles();
      fetchInvites();
      fetchAuditLogs();
      fetchExpressions();
      checkMembership();
    }
    return () => stopVoiceCall();
  }, [hangId, user?.id]);

  useEffect(() => {
    if (activeChannel) {
      nearMessagesBottomRef.current = true;
      setIsAtMessagesBottom(true);
      setNewMessagesCount(0);
      fetchMessages(activeChannel.id);
      
      const channelSubscription = supabase
        .channel(`public:messages:${hangId}:${activeChannel.id}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'messages', filter: `channel_id=eq.${activeChannel.id}` },
          (payload) => {
            // Realtime channel_id filters are not globally unique across servers.
            // Ignore events for other server rooms before updating unread state.
            const eventMessage = payload.new || payload.old;
            if (eventMessage?.hang_id !== hangId || eventMessage?.channel_id !== activeChannel.id) return;
            if (payload.eventType === 'INSERT') {
              if (payload.new?.user_id === user?.id) {
                nearMessagesBottomRef.current = true;
                setIsAtMessagesBottom(true);
              } else if (!nearMessagesBottomRef.current) {
                setNewMessagesCount((count) => count + 1);
              }
            }
            fetchMessages(activeChannel.id);
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channelSubscription);
      };
    }
  }, [activeChannel]);


  useEffect(() => {
    if (!activeChannel) {
      const firstAllowed = canViewChannels ? channels.find((channel) => !channel.allowed_roles?.length || canBypassChannelLock || channel.allowed_roles.includes(memberRole)) : null;
      if (firstAllowed) setActiveChannel(firstAllowed);
      return;
    }
    if (canBypassChannelLock || !activeChannel.allowed_roles?.length || activeChannel.allowed_roles.includes(memberRole)) return;
    setActiveChannel(canViewChannels ? channels.find((channel) => !channel.allowed_roles?.length || channel.allowed_roles.includes(memberRole)) || null : null);
  }, [activeChannel, channels, memberRole, isAdmin, canViewChannels, canBypassChannelLock]);

  useEffect(() => {
    const userId = user?.id;
    if (!voiceChannelId || !isInVoice || !userId) { setVoiceMembers([]); return undefined; }

    let disposed = false;
    const pendingCandidates = new Map();
    const room = supabase.channel(`voice-room:${hangId}:${voiceChannelId}`, {
      config: { presence: { key: userId }, broadcast: { self: false } },
    });
    const signal = (to, signalData) => room.send({ type: 'broadcast', event: 'signal', payload: { from: userId, to, signal: signalData } });

    const createPeer = (peerId) => {
      if (disposed || !isInVoice || !localStreamRef.current) return null;
      const existing = peerConnectionsRef.current.get(peerId);
      if (existing) return existing;

      const turnUrl = import.meta.env.VITE_TURN_URL;
      const iceServers = [{ urls: 'stun:stun.l.google.com:19302' }];
      if (turnUrl && import.meta.env.VITE_TURN_USERNAME && import.meta.env.VITE_TURN_CREDENTIAL) {
        iceServers.push({ urls: turnUrl, username: import.meta.env.VITE_TURN_USERNAME, credential: import.meta.env.VITE_TURN_CREDENTIAL });
      }
      const connection = new RTCPeerConnection({ iceServers });
      peerConnectionsRef.current.set(peerId, connection);
      localStreamRef.current.getAudioTracks().forEach((track) => connection.addTrack(track, localStreamRef.current));
      const outgoingStream = screenStreamRef.current || localStreamRef.current;
      const outgoingVideoTrack = outgoingStream.getVideoTracks()[0];
      connection.addTransceiver(outgoingVideoTrack || 'video', {
        direction: 'sendrecv',
        streams: outgoingVideoTrack ? [outgoingStream] : [localStreamRef.current],
      });
      connection.onicecandidate = ({ candidate }) => { if (candidate) signal(peerId, { type: 'ice', candidate: candidate.toJSON() }).catch((error) => console.error('Could not send voice candidate:', error)); };
      connection.ontrack = ({ track, streams }) => {
        const remoteStream = streams[0] || remoteVoiceStreamsRef.current.get(peerId) || new MediaStream();
        if (!streams[0] && !remoteStream.getTracks().some((item) => item.id === track.id)) remoteStream.addTrack(track);
        remoteVoiceStreamsRef.current.set(peerId, remoteStream);
        setRemoteVoiceStreams((current) => ({ ...current, [peerId]: remoteStream }));
        track.onunmute = () => setRemoteVoiceStreams((current) => ({ ...current, [peerId]: remoteStream }));
        track.onmute = () => setRemoteVoiceStreams((current) => ({ ...current, [peerId]: remoteStream }));
      };
      connection.onconnectionstatechange = () => {
        if (connection.connectionState === 'connected') setVoiceError('');
        if (['failed', 'closed'].includes(connection.connectionState)) {
          if (connection.connectionState === 'failed') setVoiceError('A voice connection failed. Check your network and try rejoining the room.');
          connection.close();
          peerConnectionsRef.current.delete(peerId);
          remoteVoiceStreamsRef.current.delete(peerId);
          setRemoteVoiceStreams((current) => { const next = { ...current }; delete next[peerId]; return next; });
        }
      };
      return connection;
    };

    const syncPresence = () => {
      const state = room.presenceState() || {};
      const present = Object.entries(state).flatMap(([id, entries]) => (entries || []).map((entry) => ({ ...entry?.profile, id: entry?.profile?.id || id })));
      setVoiceMembers(present);
      if (isInVoice) present.filter((member) => member.id !== userId).forEach((member) => {
        if (member.id && userId.localeCompare(member.id) < 0) {
          const connection = createPeer(member.id);
          if (connection && connection.signalingState === 'stable') {
            connection.createOffer().then((offer) => connection.setLocalDescription(offer)).then(() => signal(member.id, { type: 'description', description: connection.localDescription })).catch((error) => console.error('Could not start voice connection:', error));
          }
        }
      });
    };

    room.on('presence', { event: 'sync' }, syncPresence);
    room.on('broadcast', { event: 'signal' }, async ({ payload }) => {
      if (!isInVoice || !payload || payload.to !== userId || !payload.from) return;
      try {
        const connection = createPeer(payload.from);
        if (!connection) return;
        if (payload.signal?.type === 'description') {
          await connection.setRemoteDescription(payload.signal.description);
          const queued = pendingCandidates.get(payload.from) || [];
          pendingCandidates.delete(payload.from);
          await Promise.all(queued.map((candidate) => connection.addIceCandidate(candidate)));
          if (payload.signal.description.type === 'offer') {
            const answer = await connection.createAnswer();
            await connection.setLocalDescription(answer);
            await signal(payload.from, { type: 'description', description: connection.localDescription });
          }
        } else if (payload.signal?.type === 'ice' && payload.signal.candidate) {
          if (connection.remoteDescription) await connection.addIceCandidate(payload.signal.candidate);
          else pendingCandidates.set(payload.from, [...(pendingCandidates.get(payload.from) || []), payload.signal.candidate]);
        }
      } catch (error) { console.error('Voice signaling error:', error); }
    });

    room.subscribe(async (status) => {
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        setVoiceError('Could not connect to the voice room. Check your connection and try again.');
        return;
      }
      if (status === 'SUBSCRIBED' && isInVoice && localStreamRef.current) {
        try {
          const profile = userProfileRef.current;
          await room.track({ profile: { id: userId, username: profile?.username || 'Member', display_name: profile?.full_name || profile?.display_name, avatar_url: profile?.avatar_url, social_links: profile?.social_links || {} } });
        }
        catch (error) { console.error('Voice presence could not be published:', error); }
      }
    });

    return () => {
      disposed = true;
      supabase.removeChannel(room);
      peerConnectionsRef.current.forEach((connection) => connection.close());
      peerConnectionsRef.current.clear();
      remoteVoiceStreamsRef.current.clear();
      setRemoteVoiceStreams({});
      setVoiceMembers([]);
    };
  }, [voiceChannelId, hangId, isInVoice, user?.id]);

  useEffect(() => {
    const outgoingStream = screenStreamRef.current || localStreamRef.current;
    const preview = localVideoRef.current;
    if (!preview || !outgoingStream || (!isCameraEnabled && !isScreenSharing)) return;
    if (preview.srcObject !== outgoingStream) preview.srcObject = outgoingStream;
    const playPreview = () => preview.play().catch((error) => console.debug('Local media preview is waiting for playback:', error));
    preview.addEventListener('loadedmetadata', playPreview);
    outgoingStream.getVideoTracks().forEach((track) => track.addEventListener('unmute', playPreview));
    if (preview.readyState >= HTMLMediaElement.HAVE_METADATA) playPreview();
    return () => {
      preview.removeEventListener('loadedmetadata', playPreview);
      outgoingStream.getVideoTracks().forEach((track) => track.removeEventListener('unmute', playPreview));
    };
  }, [isInVoice, isCameraEnabled, isScreenSharing, voiceCallMinimized, activeChannel?.type]);

  useEffect(() => {
    if (!isInVoice || !peerConnectionsRef.current.size) return undefined;
    let running = true;
    const inspectSpeakers = async () => {
      let speakerId = null;
      let highestLevel = 0.025;
      try {
        const localStats = await Promise.all([...peerConnectionsRef.current.entries()].map(async ([peerId, connection]) => ({ peerId, stats: await connection.getStats() })));
        for (const { peerId, stats } of localStats) {
          stats.forEach((report) => {
            if (report.type === 'inbound-rtp' && report.kind === 'audio' && Number(report.audioLevel) > highestLevel) {
              highestLevel = Number(report.audioLevel);
              speakerId = peerId;
            }
            if (report.type === 'outbound-rtp' && report.kind === 'audio' && Number(report.audioLevel) > highestLevel) {
              highestLevel = Number(report.audioLevel);
              speakerId = user?.id;
            }
          });
        }
        if (running && speakerId) setActiveSpeakerId(speakerId);
      } catch (error) { console.debug('Could not read voice activity levels:', error); }
    };
    const timer = window.setInterval(inspectSpeakers, 450);
    inspectSpeakers();
    return () => { running = false; window.clearInterval(timer); };
  }, [isInVoice, user?.id, voiceMembers.length]);

  useEffect(() => {
    if (!user?.id) return undefined;
    const kickChannel = supabase.channel(`site-voice-kicks:${user.id}`).on('postgres_changes', {
      event: 'INSERT', schema: 'public', table: 'site_voice_kicks', filter: `target_user_id=eq.${user.id}`,
    }, async () => {
      if (!localStreamRef.current) return;
      await stopVoiceCall();
      alert('You were disconnected from voice by a website administrator.');
    }).subscribe();
    return () => { supabase.removeChannel(kickChannel); };
  }, [user?.id]);

  useEffect(() => {
    if (showServerSettings && !settingsTabs.includes(activeTab)) setActiveTab(settingsTabs[0] || 'overview');
  }, [showServerSettings, activeTab, settingsTabs.join('|')]);

  useEffect(() => {
    if (nearMessagesBottomRef.current) requestAnimationFrame(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }));
  }, [messages]);

  // 1. جلب بيانات السيرفر والقنوات والأعضاء
  const fetchHangDetails = async () => {
    try {
      const { data } = await supabase.from('hangs').select('*').eq('id', hangId).maybeSingle();
      if (data) {
        setHang(data);
        setServerNameInput(data.name || hangId);
        setServerDescriptionInput(data.description || '');
        setCustomInviteInput(data.custom_invite_code || '');
        setIconPreview(data.icon_url || '');
        setBannerPreview(data.banner_url || '');
      } else {
        const fallback = { name: hangId, icon: '🎮', banner_url: defaultBanner, icon_url: defaultLogo };
        setHang(fallback);
        setServerNameInput(hangId);
      }
    } catch (err) {
      setHang({ name: hangId, icon: '🎮', banner_url: defaultBanner, icon_url: defaultLogo });
    }
  };

  const fetchChannels = async () => {
    try {
      let { data } = await supabase
        .from('channels')
        .select('*')
        .eq('hang_id', hangId)
        .order('created_at', { ascending: true });

      if (!data || data.length === 0) {
        const defaultChannels = [
          { hang_id: hangId, name: 'rules-and-info', type: 'rules' },
          { hang_id: hangId, name: 'announcements', type: 'announcement' },
          { hang_id: hangId, name: 'general-chat', type: 'text' },
          { hang_id: hangId, name: 'Voice Lounge', type: 'voice' },
        ];
        const { data: inserted } = await supabase.from('channels').insert(defaultChannels).select();
        data = inserted || defaultChannels;
      }

      setChannels(data);
      const firstVisibleChannel = canViewChannels ? data.find((channel) => !channel.allowed_roles?.length || canBypassChannelLock || channel.allowed_roles.includes(memberRole)) : null;
      setActiveChannel(firstVisibleChannel || null);
    } catch (err) {
      console.error('Error fetching channels:', err);
    }
  };

  const fetchServerMembers = async () => {
    try {
      const { data: memberships } = await supabase.from('hang_members').select('user_id, role').eq('hang_id', hangId);
      const { data: bans } = await supabase.from('hang_bans').select('user_id, reason, created_at').eq('hang_id', hangId);
      const bannedIds = (bans || []).map((item) => item.user_id);
      if (bannedIds.length) {
        const { data: bannedProfiles } = await supabase.from('profiles').select('*').in('id', bannedIds);
        setBannedMembersList((bannedProfiles || []).map((profile) => ({ ...profile, ...bans.find((item) => item.user_id === profile.id) })));
      } else setBannedMembersList([]);
      const ids = (memberships || []).map((item) => item.user_id);
      if (!ids.length) { setMembersList([]); return; }
      const { data } = await supabase.from('profiles').select('*').in('id', ids);
      setMembersList((data || []).map((profile) => ({ ...profile, role: memberships.find((item) => item.user_id === profile.id)?.role || 'Member' })));
    } catch (err) {
      console.error(err);
    }
  };

  const fetchRoles = async () => {
    try {
      const { data } = await supabase.from('hang_roles').select('*').eq('hang_id', hangId);
      setRoles(data || []);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchAuditLogs = async () => {
    const { data, error } = await supabase.from('hang_audit_logs').select('*, profiles:actor_id(username, avatar_url)').eq('hang_id', hangId).order('created_at', { ascending: false }).limit(100);
    if (error) { console.error('Could not load server audit log:', error); return; }
    setAuditLogs(data || []);
  };

  const fetchInvites = async () => {
    const { data, error } = await supabase.from('hang_invites').select('*').eq('hang_id', hangId).order('created_at', { ascending: false });
    if (error) { console.error('Could not load server invites:', error); return; }
    setInvitesList(data || []);
  };

  const fetchExpressions = async () => {
    if (!user?.id || !hangId) return;
    const { data: memberships, error: membershipError } = await supabase.from('hang_members').select('hang_id').eq('user_id', user?.id);
    if (membershipError) { console.error('Could not load joined servers:', membershipError); return; }
    const joinedHangIds = [...new Set([hangId, ...(memberships || []).map((membership) => membership.hang_id)])];
    const { data, error } = await supabase.from('hang_expressions').select('*').in('hang_id', joinedHangIds).order('created_at', { ascending: false });
    if (error) { console.error('Could not load server emoji and stickers:', error); return; }
    setExpressions(data || []);
  };

  const handleRevokeInvite = async (invite) => {
    if (!canManageServer && !hasPermission('CREATE_INVITE')) return alert('You do not have permission to manage invites.');
    if (!window.confirm(`Revoke invite ${invite.code}?`)) return;
    const { error } = await supabase.from('hang_invites').delete().eq('hang_id', hangId).eq('id', invite.id);
    if (error) return alert(`Could not revoke invite: ${error.message}`);
    setInvitesList((items) => items.filter((item) => item.id !== invite.id));
    await writeAuditLog('invite_revoked', 'invite', invite.code);
  };

  const writeAuditLog = async (action, targetType, targetId, details = {}) => {
    const { error } = await supabase.from('hang_audit_logs').insert([{ hang_id: hangId, actor_id: user?.id, action, target_type: targetType, target_id: String(targetId ?? ''), details }]);
    if (error) console.error('Could not write audit event:', error);
  };

  // 🔗2. دالة توليد كود دعوة (عشوائي أو مخصص)
  const handleCreateInviteCode = async (customCodeInput = '', options = {}) => {
    try {
      if (!hasPermission('CREATE_INVITE')) throw new Error('Your server role cannot create invites.');
      if (hang?.settings?.allow_member_invites === false && !canManageServer) throw new Error('Server invitations are currently restricted to managers.');
      let finalCode = customCodeInput.trim().toLowerCase().replace(/\s+/g, '-');

      if (!finalCode) {
        finalCode = Array.from(crypto.getRandomValues(new Uint8Array(24)), (byte) => byte.toString(16).padStart(2, '0')).join('');
        
        const expiryHours = Number(options.expiryHours ?? inviteExpiryHours);
        const maxUses = Number(options.maxUses ?? inviteMaxUses);
        const { error } = await supabase.from('hang_invites').insert([{
          hang_id: hangId,
          code: finalCode,
          created_by: user?.id,
          expires_at: expiryHours > 0 ? new Date(Date.now() + expiryHours * 3600000).toISOString() : null,
          max_uses: maxUses > 0 ? maxUses : null,
        }]);
        if (error) throw error;
        await writeAuditLog('invite_created', 'invite', finalCode, { expires_in_hours: expiryHours || null, max_uses: maxUses || null });
        fetchInvites();
      } else {
        const { error } = await supabase
          .from('hangs')
          .update({ custom_invite_code: finalCode })
          .eq('id', hangId);

        if (error) throw error;
        setHang((prev) => ({ ...prev, custom_invite_code: finalCode }));
      }

      const inviteUrl = `${window.location.origin}/invite/${finalCode}`;
      await navigator.clipboard.writeText(inviteUrl);
      alert(`تم نسخ رابط الدعوة بنجاح: ${inviteUrl}`);
      setShowInviteModal(false);
    } catch (err) {
      alert('حدث خطأ أثناء إنشاء الدعوة: ' + err.message);
    }
  };

  // 📁 رفع الملفات مباشرة من الجهاز إلى Supabase Storage
  const handleFileUpload = async (file, pathFolder) => {
    if (!file) return null;
    try {
      return await uploadToTelegram(file, { name: `${pathFolder.replace(/[^a-zA-Z0-9_-]/g, '_')}_${file.name || 'media'}` });
    } catch (error) {
      console.error('Upload Error:', error);
      alert(`Failed to upload media to Telegram: ${error.message}`);
      return null;
    }
  };

  // ⚙️ حفظ إعدادات السيرفر مع رفع الصور
  const handleSaveServerSettings = async (e) => {
    e.preventDefault();
    if (!canManageServer) return alert('You do not have permission to edit server settings.');
    setUploading(true);
    try {
      let finalIconUrl = hang?.icon_url;
      let finalBannerUrl = hang?.banner_url;

      if (iconFile) {
        const uploaded = await handleFileUpload(iconFile, 'icons');
        if (uploaded) finalIconUrl = uploaded;
      }

      if (bannerFile) {
        const uploaded = await handleFileUpload(bannerFile, 'banners');
        if (uploaded) finalBannerUrl = uploaded;
      }

      const updates = {
        name: serverNameInput,
        description: serverDescriptionInput,
        icon_url: finalIconUrl,
        banner_url: finalBannerUrl,
      };

      const { error } = await supabase.from('hangs').update(updates).eq('id', hangId);
      if (error) throw error;

      setHang((prev) => ({ ...prev, ...updates }));
      setShowServerSettings(false);
      playSound('done');
      alert('تم تحديث السيرفر والصور بنجاح! 🎉');
    } catch (err) {
      alert('حدث خطأ أثناء حفظ التعديلات: ' + err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleTransferOwnership = async () => {
    if (hang?.owner_id !== user?.id) return alert('Only the current server owner can transfer ownership.');
    const recipient = membersList.find((member) => member.id === newOwnerId);
    if (!recipient) return alert('Choose a current server member first.');
    if (!window.confirm(`Transfer server ownership to ${recipient.username || 'this member'}? You will become a regular member.`)) return;
    const { error } = await supabase.rpc('transfer_hang_ownership', { p_hang_id: hangId, p_new_owner_id: recipient.id });
    if (error) return alert(`Could not transfer ownership: ${error.message}`);
    setHang((current) => ({ ...current, owner_id: recipient.id }));
    setMemberRole('Member');
    await writeAuditLog('ownership_transferred', 'member', recipient.id, { username: recipient.username });
    alert('Server ownership transferred.');
  };

  const handleDeleteServer = async () => {
    if (hang?.owner_id !== user?.id || deletingServer) return;
    const confirmed = window.confirm(`Delete “${hang?.name || 'this server'}” permanently? Its channels and server content will be removed. This cannot be undone.`);
    if (!confirmed) return;
    setDeletingServer(true);
    const { error } = await supabase.rpc('delete_owned_hang', { p_hang_id: hangId });
    if (error) {
      setDeletingServer(false);
      alert(`Could not delete server: ${error.message}`);
      return;
    }
    setShowServerSettings(false);
    onLeave?.();
    navigate('/');
  };

  const handleExpressionUpload = async (event) => {
    event.preventDefault();
    if (!canManageExpressions) return alert('You do not have permission to manage server emoji and stickers.');
    if (!expressionName.trim() || !expressionFile) return alert('Add a name and choose an image file.');
    if (!['image/png', 'image/gif', 'image/webp'].includes(expressionFile.type) || expressionFile.size > 512 * 1024) return alert('Use a PNG, GIF, or WebP image up to 512 KB.');
    setUploading(true);
    try {
      const url = await handleFileUpload(expressionFile, `expressions/${hangId}`);
      if (!url) throw new Error('Image upload failed.');
      const { data, error } = await supabase.from('hang_expressions').insert([{ hang_id: hangId, name: expressionName.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_'), kind: expressionKind, url, created_by: user.id }]).select().single();
      if (error) throw error;
      setExpressions((items) => [data, ...items]);
      setExpressionName(''); setExpressionFile(null);
      await writeAuditLog(`${expressionKind}_added`, 'expression', data.id, { name: data.name });
    } catch (error) { alert(`Could not add ${expressionKind}: ${error.message}`); }
    finally { setUploading(false); }
  };

  const handleDeleteExpression = async (expression) => {
    if (!canManageExpressions) return alert('You do not have permission to manage server emoji and stickers.');
    const { error } = await supabase.from('hang_expressions').delete().eq('hang_id', hangId).eq('id', expression.id);
    if (error) return alert(`Could not remove expression: ${error.message}`);
    setExpressions((items) => items.filter((item) => item.id !== expression.id));
    await writeAuditLog(`${expression.kind}_removed`, 'expression', expression.id, { name: expression.name });
  };

  // 👑 إنشاء رولة جديدة
  const handleCreateRole = async (e) => {
    e.preventDefault();
    if (!canManageRoles) return alert('You do not have permission to manage server roles.');
    if (!newRoleName.trim()) return;
    if (['owner', 'admin', 'moderator', 'member'].includes(newRoleName.trim().toLowerCase())) return alert('That role name is reserved. Choose a custom name.');
    if (roles.some((role) => role.name.toLowerCase() === newRoleName.trim().toLowerCase())) return alert('A role with that name already exists.');
    const disallowed = Object.keys(selectedRolePermissions).filter((permission) => selectedRolePermissions[permission] && !isAdmin && !activeRolePermissions[permission]);
    if (disallowed.length) return alert('A role manager cannot grant permissions they do not have.');

    try {
      const { data: roleId, error } = await supabase.rpc('manage_hang_role', { p_action: 'create', p_hang_id: hangId, p_name: newRoleName.trim(), p_color: newRoleColor, p_emoji: newRoleEmoji, p_permissions: selectedRolePermissions });
      if (error) throw error;
      const { data, error: fetchError } = await supabase.from('hang_roles').select('*').eq('id', roleId).single();
      if (fetchError) throw fetchError;
      setRoles((prev) => [...prev, data]);
      await writeAuditLog('role_created', 'role', data.id, { name: data.name });
      setNewRoleName('');
      setNewRoleEmoji('🎭');
      setSelectedRolePermissions(DEFAULT_PERMISSIONS);
      setRoleEditorOpen(false);
      alert('تمت إضافة الرولة بنجاح! 🛡️');
    } catch (err) {
      alert('فشل إضافة الرولة: ' + err.message);
    }
  };

  const togglePermission = (key) => {
    setSelectedRolePermissions((prev) => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  const handleAssignRole = async (memberId, role) => {
    if (!canManageRoles) return alert('You do not have permission to assign roles.');
    if (role !== 'Member' && !roles.some((item) => item.name === role)) return alert('Choose a role that exists in this server.');
    if (!isAdmin && ['Owner', 'Admin', 'Moderator'].includes(role)) return alert('Only a server owner or administrator can assign a protected role.');
    const { error } = await supabase.rpc('manage_hang_role', { p_action: 'assign', p_hang_id: hangId, p_target_user_id: memberId, p_role_name: role });
    if (error) { alert(`تعذر تحديث الرتبة: ${error.message}`); return; }
    setMembersList((items) => items.map((item) => item.id === memberId ? { ...item, role } : item));
    await writeAuditLog('member_role_changed', 'member', memberId, { role });
  };

  const handleRoleColor = async (role, color) => {
    if (!canManageRoles) return alert('You do not have permission to edit roles.');
    const { error } = await supabase.rpc('manage_hang_role', { p_action: 'update', p_hang_id: hangId, p_role_id: role.id, p_name: role.name, p_color: color, p_emoji: role.emoji, p_permissions: role.permissions || {} });
    if (error) { alert(`تعذر تغيير لون الرتبة: ${error.message}`); return; }
    setRoles((items) => items.map((item) => item.id === role.id ? { ...item, color } : item));
    await writeAuditLog('role_color_changed', 'role', role.id, { color });
  };

  const handleSaveRolePermissions = async (role) => {
    if (!canManageRoles) return alert('You do not have permission to edit roles.');
    const permissions = { ...DEFAULT_PERMISSIONS, ...editingRolePermissions };
    const disallowed = Object.keys(permissions).filter((permission) => permissions[permission] && !isAdmin && !activeRolePermissions[permission]);
    if (disallowed.length) return alert('A role manager cannot grant permissions they do not have.');
    if (!newRoleName.trim()) return alert('Role name is required.');
    if (['owner', 'admin', 'moderator', 'member'].includes(newRoleName.trim().toLowerCase())) return alert('That role name is reserved.');
    if (roles.some((item) => item.id !== role.id && item.name.toLowerCase() === newRoleName.trim().toLowerCase())) return alert('A role with that name already exists.');
    const updates = { name: newRoleName.trim(), color: newRoleColor, emoji: newRoleEmoji || '🎭', permissions };
    const { error } = await supabase.rpc('manage_hang_role', { p_action: 'update', p_hang_id: hangId, p_role_id: role.id, p_name: updates.name, p_color: updates.color, p_emoji: updates.emoji, p_permissions: permissions });
    if (error) { alert(`تعذر حفظ الصلاحيات: ${error.message}`); return; }
    setRoles((items) => items.map((item) => item.id === role.id ? { ...item, ...updates } : item));
    await writeAuditLog('role_permissions_changed', 'role', role.id, { permissions });
    setEditingRoleId(null);
    setRoleEditorOpen(false);
  };

  const handleDeleteRole = async (role) => {
    if (!canManageRoles) return alert('You do not have permission to delete roles.');
    if (!window.confirm(`Delete the ${role.name} role? Members with this role will be reset to Member.`)) return;
    const { error } = await supabase.rpc('manage_hang_role', { p_action: 'delete', p_hang_id: hangId, p_role_id: role.id });
    if (error) return alert(`Could not delete role: ${error.message}`);
    setRoles((items) => items.filter((item) => item.id !== role.id));
    setMembersList((items) => items.map((item) => item.role === role.name ? { ...item, role: 'Member' } : item));
    await writeAuditLog('role_deleted', 'role', role.id, { name: role.name });
  };

  const handleMemberModeration = async (member, action) => {
    const allowed = action === 'ban' ? hasPermission('BAN_MEMBERS') : hasPermission('KICK_MEMBERS');
    if (!allowed) return alert(`Your role cannot ${action} members.`);
    if (member.id === hang?.owner_id) return alert('The server owner cannot be removed or banned.');
    if (!window.confirm(`${action === 'ban' ? 'Ban' : 'Kick'} ${member.username || 'this member'} from this server?`)) return;
    try {
      const { error } = await supabase.rpc('moderate_hang_member', { p_hang_id: hangId, p_target_user_id: member.id, p_action: action, p_reason: action === 'ban' ? 'Banned by server moderation' : null });
      if (error) throw error;
      setMembersList((items) => items.filter((item) => item.id !== member.id));
      if (action === 'ban') setBannedMembersList((items) => [...items, { ...member, reason: 'Banned by server moderation', created_at: new Date().toISOString() }]);
      await writeAuditLog(action === 'ban' ? 'member_banned' : 'member_kicked', 'member', member.id, { username: member.username });
    } catch (error) { alert(`Could not ${action} member: ${error.message}`); }
  };

  const handleUnbanMember = async (member) => {
    if (!hasPermission('BAN_MEMBERS')) return alert('Your role cannot unban members.');
    const { error } = await supabase.rpc('unban_hang_member', { p_hang_id: hangId, p_target_user_id: member.id });
    if (error) return alert(`Could not unban member: ${error.message}`);
    setBannedMembersList((items) => items.filter((item) => item.id !== member.id));
    await writeAuditLog('member_unbanned', 'member', member.id, { username: member.username });
  };

  const updateChannelSettings = async (channel, updates) => {
    if (!canManageChannels) return alert('You do not have permission to edit channels.');
    const { error } = await supabase.from('channels').update(updates).eq('id', channel.id).eq('hang_id', hangId);
    if (error) return alert(`Could not save channel settings: ${error.message}`);
    setChannels((items) => items.map((item) => item.id === channel.id ? { ...item, ...updates } : item));
    await writeAuditLog('channel_settings_changed', 'channel', channel.id, updates);
  };

  const updateSafetySetting = async (key, value) => {
    if (!canManageServer) return alert('You do not have permission to change server safety settings.');
    const settings = { ...(hang?.settings || {}), [key]: value };
    const { error } = await supabase.from('hangs').update({ settings }).eq('id', hangId);
    if (error) return alert(`Could not save safety settings: ${error.message}`);
    setHang((current) => ({ ...current, settings }));
    await writeAuditLog('safety_setting_changed', 'server', hangId, { [key]: value });
  };

  const handleChannelRoleAccess = async (channel, roleName, enabled) => {
    if (!canManageChannels) return alert('You do not have permission to manage channels.');
    const current = channel.allowed_roles || [];
    const allowed_roles = enabled ? [...new Set([...current, roleName])] : current.filter((name) => name !== roleName);
    const { error } = await supabase.rpc('set_hang_channel_roles', { p_hang_id: hangId, p_channel_id: String(channel.id), p_allowed_roles: allowed_roles });
    if (error) { alert(`تعذر حفظ صلاحيات القناة: ${error.message}`); return; }
    setChannels((items) => items.map((item) => item.id === channel.id ? { ...item, allowed_roles: allowed_roles.length ? allowed_roles : null } : item));
    await writeAuditLog('channel_access_changed', 'channel', channel.id, { allowed_roles });
  };

  const handleReact = async (msg, emoji) => {
    if (!hasPermission('ADD_REACTIONS')) return alert('Your server role cannot add reactions.');
    const { data: next, error } = await supabase.rpc('toggle_hang_message_reaction', { p_message_id: msg.id, p_emoji: emoji });
    if (error) { alert(`تعذر حفظ التفاعل: ${error.message}`); return; }
    setMessages((items) => items.map((item) => item.id === msg.id ? { ...item, reactions: next } : item));
  };

  // ➕ إنشاء وقنوات وحذفها
  const handleCreateChannel = async (e) => {
    e.preventDefault();
    if (!canManageChannels) return alert('You do not have permission to create channels.');
    if (!newChannelName.trim()) return;

    const formattedName = newChannelName.toLowerCase().replace(/\s+/g, '-');

    try {
      const { data, error } = await supabase
        .from('channels')
        .insert([{ hang_id: hangId, name: formattedName, type: newChannelType, category: newChannelCategory.trim() || 'General', topic: newChannelTopic.trim() || null, allowed_roles: newChannelRoles.length ? newChannelRoles : null, position: channels.length }])
        .select()
        .single();

      if (error) throw error;

      setChannels((prev) => [...prev, data]);
      await writeAuditLog('channel_created', 'channel', data.id, { name: data.name, type: data.type, category: data.category });
      setActiveChannel(data);
      setShowCreateModal(false);
      setNewChannelName('');
      setNewChannelTopic('');
    } catch (err) {
      alert('خطأ أثناء إنشاء القناة: ' + err.message);
    }
  };

  const handleDeleteChannel = async (channelId, e) => {
    e.stopPropagation();
    if (!canManageChannels) return alert('You do not have permission to delete channels.');
    if (!window.confirm('هل أنت تأكد من حذف هذه القناة؟')) return;

    try {
      const channel = channels.find((item) => item.id === channelId);
      const { error } = await supabase.from('channels').delete().eq('id', channelId).eq('hang_id', hangId);
      if (error) throw error;
      await writeAuditLog('channel_deleted', 'channel', channelId, { name: channel?.name });
      const remaining = channels.filter((c) => c.id !== channelId);
      setChannels(remaining);
      if (activeChannel?.id === channelId) setActiveChannel(remaining[0] || null);
    } catch (err) {
      alert('فشل حذف القناة');
    }
  };

  // 💬 إدارة الرسائل
  const fetchMessages = async (channelId) => {
    try {
      let result = await supabase
        .from('messages')
        .select(`id, content, created_at, edited_at, user_id, reactions, reply_to, is_pinned, pinned_at, pinned_by, bot_id, profiles ( username, full_name, role, avatar_url, social_links, is_verified, verification_badge_color ), bot:bot_id(username, display_name, avatar_url)`)
        .eq('hang_id', hangId)
        .eq('channel_id', channelId)
        .order('created_at', { ascending: true });
      const retryWithoutReply = () => supabase.from('messages').select(`id, content, created_at, edited_at, user_id, reactions, is_pinned, pinned_at, pinned_by, bot_id, profiles ( username, full_name, role, avatar_url, social_links, is_verified, verification_badge_color ), bot:bot_id(username, display_name, avatar_url)`).eq('hang_id', hangId).eq('channel_id', channelId).order('created_at', { ascending: true });
      const retryWithoutBot = () => supabase.from('messages').select(`id, content, created_at, edited_at, user_id, reactions, reply_to, is_pinned, pinned_at, pinned_by, profiles ( username, full_name, role, avatar_url, social_links, is_verified, verification_badge_color )`).eq('hang_id', hangId).eq('channel_id', channelId).order('created_at', { ascending: true });
      if (result.error && /reply_to/i.test(result.error.message || '')) result = await retryWithoutReply();
      if (result.error && /bot_id|messages_bot_id_fkey|hang_bots/i.test(result.error.message || '')) result = await retryWithoutBot();
      if (result.error && /reply_to/i.test(result.error.message || '')) result = await supabase.from('messages').select(`id, content, created_at, user_id, reactions, profiles ( username, full_name, role, avatar_url, social_links, is_verified, verification_badge_color )`).eq('hang_id', hangId).eq('channel_id', channelId).order('created_at', { ascending: true });
      if (result.error) throw result.error;

      const messageRows = result.data || [];
      const senderIds = [...new Set(messageRows.map((message) => message.user_id).filter(Boolean))];
      const replyUserIds = [...new Set(messageRows.map((message) => message.reply_to?.user_id).filter(Boolean))];
      const { data: serverRoles } = senderIds.length
        ? await supabase.from('hang_members').select('user_id, role').eq('hang_id', hangId).in('user_id', senderIds)
        : { data: [] };
      const { data: replyProfiles } = replyUserIds.length
        ? await supabase.from('profiles').select('id, avatar_url').in('id', replyUserIds)
        : { data: [] };
      const roleByUser = Object.fromEntries((serverRoles || []).map((membership) => [membership.user_id, membership.role]));
      const replyAvatarByUser = Object.fromEntries((replyProfiles || []).map((profile) => [profile.id, profile.avatar_url]));
      setMessages(messageRows.map((message) => ({ ...message, profiles: { ...message.profiles, role: roleByUser[message.user_id] || null }, reply_to: message.reply_to ? { ...message.reply_to, avatar_url: replyAvatarByUser[message.reply_to.user_id] || message.reply_to.avatar_url } : null })));
    } catch (err) {
      setMessages([]);
    }
  };

  const runServerSearch = async (event) => {
    event?.preventDefault();
    const query = serverSearchQuery.trim();
    if (!query && !['pinned', 'channels'].includes(serverSearchTab)) return;
    setServerSearchLoading(true);
    setServerSearchError('');
    setServerSearchResults([]);
    try {
      if (serverSearchTab === 'users') {
        const needle = query.toLowerCase();
        setServerSearchResults(membersList.filter((member) => `${member.full_name || ''} ${member.display_name || ''} ${member.username || ''}`.toLowerCase().includes(needle)).map((member) => ({ ...member, resultType: 'user' })));
      } else if (serverSearchTab === 'channels') {
        const needle = query.toLowerCase();
        setServerSearchResults((canViewChannels ? channels : []).filter((channel) => (!channel.allowed_roles?.length || canBypassChannelLock || channel.allowed_roles.includes(memberRole)) && (!needle || `${channel.name} ${channel.category || ''} ${channel.topic || ''}`.toLowerCase().includes(needle))).map((channel) => ({ ...channel, resultType: 'channel' })));
      } else {
        const searchableChannelIds = canViewChannels ? channels.filter((channel) => channel.type !== 'voice' && (!channel.allowed_roles?.length || canBypassChannelLock || channel.allowed_roles.includes(memberRole))).map((channel) => channel.id) : [];
        if (!searchableChannelIds.length) { setServerSearchResults([]); return; }
        let request = supabase.from('messages').select('id, hang_id, channel_id, user_id, content, created_at, is_pinned, profiles:user_id(username, full_name, avatar_url)').eq('hang_id', hangId).order('created_at', { ascending: false }).limit(100);
        request = request.in('channel_id', searchableChannelIds);
        if (serverSearchTab === 'pinned') request = request.eq('is_pinned', true);
        if (query) request = request.ilike('content', `%${query.replace(/[%_]/g, '\\$&')}%`);
        const { data, error } = await request;
        if (error) throw error;
        const urlPattern = /https?:\/\/[^\s<>()]+/gi;
        const isImage = (content) => /\.(png|jpe?g|gif|webp|bmp)(\?[^\s]*)?$/i.test(content.match(urlPattern)?.[0] || '');
        const isVideo = (content) => /\.(mp4|webm|mov|m4v)(\?[^\s]*)?$/i.test(content.match(urlPattern)?.[0] || '');
        const isLink = (content) => /https?:\/\//i.test(content || '');
        const rows = data || [];
        const filtered = serverSearchTab === 'files' ? rows.filter((message) => isImage(message.content) || isVideo(message.content) || /https?:\/\//i.test(message.content || ''))
          : serverSearchTab === 'images' ? rows.filter((message) => isImage(message.content))
            : serverSearchTab === 'videos' ? rows.filter((message) => isVideo(message.content))
              : serverSearchTab === 'links' ? rows.filter((message) => isLink(message.content)) : rows;
        setServerSearchResults(filtered.map((message) => ({ ...message, resultType: 'message' })));
      }
    } catch (error) {
      console.error('Could not search this server:', error);
      setServerSearchError(serverSearchTab === 'pinned' && /is_pinned|schema cache/i.test(error.message || '') ? 'Pinned message search needs the server-pins SQL migration to be applied.' : error.message || 'Search failed. Try again.');
    } finally {
      setServerSearchLoading(false);
    }
  };

  const openServerSearchResult = async (result) => {
    setServerSearchOpen(false);
    if (result.resultType === 'user') {
      navigate(`/hang/${hangId}/user/${result.id}`);
      return;
    }
    if (result.resultType === 'channel') {
      selectServerChannel(result);
      return;
    }
    const targetChannel = channels.find((channel) => channel.id === result.channel_id);
    if (!targetChannel) return;
    selectServerChannel(targetChannel);
    await fetchMessages(targetChannel.id);
    setMessages((current) => current.some((message) => message.id === result.id) ? current : [...current, { ...result, profiles: result.profiles || {} }]);
    setTimeout(() => document.getElementById(`server-message-${result.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80);
  };

  const openTicketFromPanel = async (botId) => {
    if (!botId) return;
    try {
      const { data: channelId, error } = await supabase.rpc('open_hang_ticket', { p_hang_id: hangId, p_bot_id: botId });
      if (error) throw error;
      let ticketChannel = channels.find((channel) => String(channel.id) === String(channelId));
      if (!ticketChannel) {
        const { data, error: channelError } = await supabase.from('channels').select('*').eq('id', channelId).eq('hang_id', hangId).single();
        if (channelError) throw channelError;
        ticketChannel = data;
        setChannels((items) => items.some((item) => item.id === data.id) ? items : [...items, data]);
      }
      setActiveChannel(ticketChannel);
    } catch (error) {
      alert(`Could not open ticket: ${error.message}`);
    }
  };

  const toggleMessagePin = async (message) => {
    if (!hasPermission('MANAGE_MESSAGES')) return alert('Your role cannot pin messages.');
    const isPinned = !message.is_pinned;
    const updates = { is_pinned: isPinned, pinned_at: isPinned ? new Date().toISOString() : null, pinned_by: isPinned ? user.id : null };
    const { error } = await supabase.from('messages').update(updates).eq('id', message.id).eq('hang_id', hangId).eq('channel_id', activeChannel.id);
    if (error) return alert(`Could not ${isPinned ? 'pin' : 'unpin'} message: ${error.message}`);
    setMessages((items) => items.map((item) => item.id === message.id ? { ...item, ...updates } : item));
  };

  const handleServerComposerChange = (value) => {
    setNewMessage(value);
    const match = value.match(/(?:^|\s)@([A-Za-z0-9_.-]*)$/);
    setMentionSearch(match ? match[1].toLowerCase() : null);
  };

  const insertServerMention = (member) => {
    setNewMessage((value) => value.replace(/(^|\s)@[A-Za-z0-9_.-]*$/, (match, prefix) => `${prefix}@${member.username} `));
    setMentionSearch(null);
  };

  const serverMentionSuggestions = mentionSearch === null ? [] : membersList
    .filter((member) => member.id !== user?.id && member.username && member.username.toLowerCase().includes(mentionSearch))
    .slice(0, 6);

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!newMessage.trim() || !user || !activeChannel) return;
    if (!hasPermission('SEND_MESSAGES')) return alert('Your server role cannot send messages in this server.');

    const content = newMessage.trim();
    try {
      if (hang?.settings?.filter_links && /https?:\/\//i.test(content)) throw new Error('Links are currently blocked by this server.');
      if (!hasPermission('MENTION_EVERYONE') && /@(everyone|here)\b/i.test(content)) throw new Error('Your role cannot mention everyone.');
      const slowmode = Number(activeChannel.slowmode_seconds || 0);
      if (slowmode > 0 && !hasPermission('MANAGE_MESSAGES')) {
        const { data: lastMessage, error: slowmodeError } = await supabase.from('messages').select('created_at').eq('hang_id', hangId).eq('channel_id', activeChannel.id).eq('user_id', user.id).order('created_at', { ascending: false }).limit(1).maybeSingle();
        if (slowmodeError) throw slowmodeError;
        const waitMs = lastMessage ? slowmode * 1000 - (Date.now() - new Date(lastMessage.created_at).getTime()) : 0;
        if (waitMs > 0) throw new Error(`Slow mode: wait ${Math.ceil(waitMs / 1000)} seconds before sending again.`);
      }
      const { data: profile, error: profileError } = await supabase.from('profiles').select('chat_muted_until, banned_until, is_permanently_banned').eq('id', user.id).single();
      if (profileError) throw profileError;
      if (profile?.is_permanently_banned || (profile?.banned_until && new Date(profile.banned_until) > new Date())) throw new Error('حسابك موقوف حاليًا ولا يمكنك إرسال رسائل.');
      if (profile?.chat_muted_until && new Date(profile.chat_muted_until) > new Date()) throw new Error(`تم كتمك حتى ${new Date(profile.chat_muted_until).toLocaleString()}.`);
      const messageRow = { hang_id: hangId, channel_id: activeChannel.id, user_id: user.id, content };
      if (replyTarget) messageRow.reply_to = { id: replyTarget.id, user_id: replyTarget.user_id, username: replyTarget.profiles?.username || 'Member', avatar_url: replyTarget.profiles?.avatar_url || null, content: replyTarget.content };
      let { error } = await supabase.from('messages').insert([messageRow]);
      if (error && replyTarget && /reply_to/i.test(error.message || '')) {
        const { reply_to, ...messageWithoutReply } = messageRow;
        const retry = await supabase.from('messages').insert([messageWithoutReply]);
        error = retry.error;
        if (!error) alert('تم إرسال الرسالة. لتفعيل شكل الرد المرتبط، شغّلي SQL إضافة reply_to في Supabase.');
      }
      if (error) throw error;
      setNewMessage('');
      setMentionSearch(null);
      setReplyTarget(null);
    } catch (err) {
      alert(`فشل إرسال الرسالة: ${err.message || 'خطأ غير معروف'}`);
    }
  };

  const handleAttachment = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!hasPermission('ATTACH_FILES')) return alert('Your role cannot upload files.');
    if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) return alert('Choose an image or video file.');
    if (file.size > 20 * 1024 * 1024) return alert('Files must be 20 MB or smaller.');
    setAttachmentBusy(true);
    try {
      const url = await handleFileUpload(file, `messages/${hangId}/${activeChannel.id}`);
      if (!url) throw new Error('Upload failed.');
      setNewMessage((content) => `${content}${content ? '\n' : ''}${url}`);
    } catch (error) { alert(`Could not upload attachment: ${error.message}`); }
    finally { setAttachmentBusy(false); }
  };

  const stopVoiceMessageRecording = () => {
    const recorder = voiceMessageRecorderRef.current;
    if (recorder?.state === 'recording') recorder.stop();
  };

  const cancelVoiceMessageRecording = () => {
    if (voiceMessageRecorderRef.current) voiceMessageRecorderRef.current.cancelRecording = true;
    stopVoiceMessageRecording();
    voiceMessageStreamRef.current?.getTracks().forEach((track) => track.stop());
    voiceMessageStreamRef.current = null;
    setIsRecordingVoiceMessage(false);
    setVoiceMessageSeconds(0);
  };

  const startVoiceMessageRecording = async () => {
    if (!user || !activeChannel || activeChannel.type === 'voice') return;
    if (!canSendMessages) return alert('Your server role cannot send messages in this channel.');
    if (!hasPermission('ATTACH_FILES')) return alert('Your server role cannot send voice messages.');
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') return alert('Voice messages are not supported in this browser.');
    const { data: profile, error: profileError } = await supabase.from('profiles').select('media_muted_until,banned_until,is_permanently_banned').eq('id', user.id).single();
    if (profileError) return alert(`Could not check your media permissions: ${profileError.message}`);
    if (profile?.is_permanently_banned || (profile?.banned_until && new Date(profile.banned_until) > new Date())) return alert('Your account is suspended and cannot send voice messages.');
    if (profile?.media_muted_until && new Date(profile.media_muted_until) > new Date()) return alert(`You cannot send media until ${new Date(profile.media_muted_until).toLocaleString()}.`);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      voiceMessageStreamRef.current = stream;
      const isAppleWebKit = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      const isSafari = isAppleWebKit || (/Safari/i.test(navigator.userAgent) && !/Chrome|Chromium|CriOS|Edg/i.test(navigator.userAgent));
      const types = isSafari
        ? ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm']
        : ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];
      const mimeType = types.find((type) => MediaRecorder.isTypeSupported?.(type));
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      const chunks = [];
      const targetHangId = hangId;
      const targetChannelId = activeChannel.id;
      const senderId = user.id;
      recorder.cancelRecording = false;
      recorder.ondataavailable = (event) => { if (event.data?.size) chunks.push(event.data); };
      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        if (voiceMessageStreamRef.current === stream) voiceMessageStreamRef.current = null;
        voiceMessageRecorderRef.current = null;
        window.clearInterval(voiceMessageTimerRef.current);
        voiceMessageTimerRef.current = null;
        setIsRecordingVoiceMessage(false);
        setVoiceMessageSeconds(0);
        if (recorder.cancelRecording || !chunks.length) return;
        setUploadingVoiceMessage(true);
        try {
          const recordedType = recorder.mimeType || 'audio/webm';
          const type = recordedType.includes('mp4') ? 'audio/mp4' : recordedType.includes('ogg') ? 'audio/ogg' : 'audio/webm';
          const extension = type === 'audio/mp4' ? 'm4a' : type === 'audio/ogg' ? 'ogg' : 'webm';
          const blob = new Blob(chunks, { type });
          const url = await handleFileUpload(new File([blob], `voice_message.${extension}`, { type }), `messages/${targetHangId}/${targetChannelId}`);
          if (!url) throw new Error('Could not upload the recording.');
          const { error } = await supabase.from('messages').insert([{ hang_id: targetHangId, channel_id: targetChannelId, user_id: senderId, content: url }]);
          if (error) throw error;
        } catch (error) {
          alert(`Could not send voice message: ${error.message}`);
        } finally {
          setUploadingVoiceMessage(false);
        }
      };
      voiceMessageRecorderRef.current = recorder;
      voiceMessageStartRef.current = Date.now();
      recorder.start(250);
      setVoiceMessageSeconds(0);
      setIsRecordingVoiceMessage(true);
      voiceMessageTimerRef.current = window.setInterval(() => {
        const seconds = Math.floor((Date.now() - voiceMessageStartRef.current) / 1000);
        setVoiceMessageSeconds(seconds);
        if (seconds >= 120) stopVoiceMessageRecording();
      }, 500);
    } catch (error) {
      voiceMessageStreamRef.current?.getTracks().forEach((track) => track.stop());
      voiceMessageStreamRef.current = null;
      alert(`Could not access your microphone: ${error.message}`);
    }
  };

  useEffect(() => () => {
    window.clearInterval(voiceMessageTimerRef.current);
    if (voiceMessageRecorderRef.current?.state === 'recording') {
      voiceMessageRecorderRef.current.cancelRecording = true;
      voiceMessageRecorderRef.current.stop();
    }
    voiceMessageStreamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  const handleForwardMessage = async (message) => {
    if (!user) return;
    setForwardMessage(message);
    setForwardLoading(true);
    setForwardOpen(true);
    setMessageMenuId(null);
    try {
      const { data: memberships, error: membershipError } = await supabase.from('hang_members').select('hang_id, user_id').eq('user_id', user.id);
      if (membershipError) throw membershipError;
      const hangIds = [...new Set([hangId, ...(memberships || []).map((item) => item.hang_id)])];
      const { data: serverMembers, error: membersError } = await supabase.from('hang_members').select('user_id').in('hang_id', hangIds);
      if (membersError) throw membersError;
      const memberIds = [...new Set((serverMembers || []).map((item) => item.user_id).filter((id) => id && id !== user.id))];
      const [{ data: servers, error: serversError }, { data: channelRows, error: channelsError }, { data: profiles, error: profilesError }] = await Promise.all([
        supabase.from('hangs').select('id, name').in('id', hangIds),
        supabase.from('channels').select('id, hang_id, name, type').in('hang_id', hangIds).neq('type', 'voice'),
        memberIds.length ? supabase.from('profiles').select('id, username, avatar_url').in('id', memberIds) : Promise.resolve({ data: [], error: null }),
      ]);
      if (serversError) throw serversError;
      if (channelsError) throw channelsError;
      if (profilesError) throw profilesError;
      const serverNames = Object.fromEntries((servers || []).map((server) => [server.id, server.name]));
      setForwardTargets({
        channels: (channelRows || []).map((channel) => ({ ...channel, server_name: serverNames[channel.hang_id] || 'Server' })),
        people: profiles || [],
      });
      setForwardTargetId('');
    } catch (error) { alert(`Could not load forwarding destinations: ${error.message}`); setForwardOpen(false); }
    finally { setForwardLoading(false); }
  };

  const sendForward = async () => {
    if (!forwardMessage || !forwardTargetId) return;
    const forwardedText = `Forwarded from ${forwardMessage.profiles?.username || 'member'}:\n${forwardMessage.content}`;
    let error;
    if (forwardType === 'channels') {
      const target = forwardTargets.channels.find((channel) => channel.id === forwardTargetId);
      if (!target) return;
      const result = await supabase.from('messages').insert([{ hang_id: target.hang_id, channel_id: target.id, user_id: user.id, content: forwardedText }]);
      error = result.error;
    } else {
      const result = await supabase.from('direct_messages').insert([{ sender_id: user.id, receiver_id: forwardTargetId, text: forwardedText }]);
      error = result.error;
    }
    if (error) return alert(`Could not forward message: ${error.message}`);
    setForwardOpen(false);
    setForwardMessage(null);
    alert('Message forwarded.');
  };

  const handleReportMessage = async (message) => {
    const reason = window.prompt('Why are you reporting this message?');
    if (!reason?.trim()) return;
    const { error } = await supabase.from('classified_reports').insert([{ reporter_id: user.id, reported_user_id: message.user_id, message_id: message.id, reason: `[Server message] ${reason.trim()}`, status: 'pending' }]);
    if (error) return alert(`Could not submit report: ${error.message}`);
    alert('Report sent to moderators for review.');
  };

  const renderMessageContent = (content) => content.split(/(https?:\/\/[^\s]+|@[A-Za-z0-9_.-]{2,32})/g).map((part, index) => {
    if (part.startsWith('@')) {
      const mentioned = membersList.find((member) => member.username?.toLowerCase() === part.slice(1).toLowerCase());
      return mentioned
        ? <button key={index} type="button" onClick={() => navigate(`/hang/${hangId}/user/${mentioned.id}`)} className="rounded bg-indigo-400/10 px-1 font-bold text-indigo-200 hover:bg-indigo-400/20">{part}</button>
        : <span key={index} className="rounded bg-indigo-400/10 px-1 font-bold text-indigo-200">{part}</span>;
    }
    if (!/^https?:\/\//i.test(part)) return <EmojiText key={index} text={part} />;
    const cleanUrl = part.replace(/[),.!?]+$/, '');
    const suffix = part.slice(cleanUrl.length);
    let telegramType = '';
    try { const parsedUrl = new URL(cleanUrl); if (parsedUrl.pathname.endsWith('/telegram-media')) telegramType = parsedUrl.searchParams.get('type') || ''; } catch { /* regular external URL */ }
    if (telegramType.startsWith('audio/') || /\.(mp3|m4a|ogg|wav|aac|flac)(\?.*)?$/i.test(cleanUrl)) return <React.Fragment key={index}><VoiceMessagePlayer src={cleanUrl} compact />{suffix}</React.Fragment>;
    if (telegramType.startsWith('video/') || /\.(mp4|webm|mov)(\?.*)?$/i.test(cleanUrl)) return <React.Fragment key={index}><video src={cleanUrl} controls playsInline className="mt-2 max-h-80 max-w-full rounded-xl" />{suffix}</React.Fragment>;
    if (telegramType.startsWith('image/') || /\.(png|jpe?g|gif|webp)(\?.*)?$/i.test(cleanUrl)) return <React.Fragment key={index}><img src={cleanUrl} alt="Shared media" className="mt-2 max-h-80 max-w-full rounded-xl object-contain" />{suffix}</React.Fragment>;
    return <React.Fragment key={index}><a href={cleanUrl} target="_blank" rel="noreferrer" className="text-indigo-300 underline underline-offset-2">{cleanUrl}</a>{suffix}</React.Fragment>;
  });

  const handleUpdateMessage = async (msgId) => {
    if (!editingContent.trim()) return;
    try {
      const { error } = await supabase.from('messages').update({ content: editingContent }).eq('id', msgId).eq('hang_id', hangId).eq('channel_id', activeChannel.id);
      if (error) throw error;
      setEditingMessageId(null);
      fetchMessages(activeChannel.id);
    } catch (err) {
      alert('فشل تعديل الرسالة');
    }
  };

  const handleDeleteMessage = async (msgId) => {
    if (!window.confirm('حذف هذه الرسالة؟')) return;
    try {
      const { error } = await supabase.from('messages').delete().eq('id', msgId).eq('hang_id', hangId).eq('channel_id', activeChannel.id);
      if (error) throw error;
      setMessages((prev) => prev.filter((m) => m.id !== msgId));
    } catch (err) {
      alert('فشل حذف الرسالة');
    }
  };

  // 🎙️ الصوت الحي
  const startVoiceCall = async (withVideo = false) => {
    if (activeChannel?.type !== 'voice') return;
    setVoiceError('');
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof RTCPeerConnection === 'undefined') throw new Error('المتصفح لا يدعم مكالمات الصوت هنا. افتح التطبيق عبر HTTPS بمتصفح حديث.');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: withVideo });
      localStreamRef.current = stream;
      setVoiceChannelId(activeChannel.id);
      setIsInVoice(true);
      playSound('join');
      setIsMuted(false);
      setIsDeafened(false);
      setIsCameraEnabled(stream.getVideoTracks().some((track) => track.enabled));
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;
    } catch (err) {
      try {
        const audioOnlyStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        localStreamRef.current = audioOnlyStream;
        setVoiceChannelId(activeChannel.id);
        setIsInVoice(true);
        playSound('join');
        setIsMuted(false);
        setIsDeafened(false);
        setIsCameraEnabled(false);
        if (localVideoRef.current) localVideoRef.current.srcObject = null;
      } catch (audioError) {
        setVoiceError(audioError.message || err.message || 'تعذر فتح الميكروفون. راجعي صلاحيات المتصفح واتصال HTTPS.');
      }
    }
  };

  const toggleDeafen = () => {
    const next = !isDeafened;
    setIsDeafened(next);
    if (next && !isMuted) {
      localStreamRef.current?.getAudioTracks().forEach((track) => { track.enabled = false; });
      setIsMuted(true);
    }
  };

  const toggleCamera = async () => {
    if (!localStreamRef.current) return;
    const currentTrack = localStreamRef.current.getVideoTracks()[0];
    if (currentTrack) {
      currentTrack.enabled = !currentTrack.enabled;
      setIsCameraEnabled(currentTrack.enabled);
      return;
    }
    try {
      const camera = await navigator.mediaDevices.getUserMedia({ video: true });
      const track = camera.getVideoTracks()[0];
      localStreamRef.current.addTrack(track);
      setIsCameraEnabled(true);
      await Promise.all([...peerConnectionsRef.current.values()].map((pc) => {
        const sender = pc.getSenders().find((item) => item.track?.kind === 'video' || pc.getTransceivers().some((transceiver) => transceiver.sender === item && transceiver.receiver.track.kind === 'video'));
        return sender?.replaceTrack(track);
      }));
      if (localVideoRef.current) localVideoRef.current.srcObject = localStreamRef.current;
      camera.getTracks().filter((item) => item !== track).forEach((item) => item.stop());
    } catch (error) {
      setVoiceError(error.message || 'تعذر فتح الكاميرا.');
    }
  };

  const toggleScreenShare = async () => {
    if (!localStreamRef.current) return;
    if (screenStreamRef.current) {
      const cameraTrack = localStreamRef.current.getVideoTracks()[0] || null;
      await Promise.all([...peerConnectionsRef.current.values()].map((pc) => pc.getSenders().find((sender) => sender.track?.kind === 'video' || pc.getTransceivers().some((transceiver) => transceiver.sender === sender && transceiver.receiver.track.kind === 'video'))?.replaceTrack(cameraTrack)));
      screenStreamRef.current.getTracks().forEach((track) => track.stop());
      screenStreamRef.current = null;
      setIsScreenSharing(false);
      if (localVideoRef.current) localVideoRef.current.srcObject = localStreamRef.current;
      return;
    }
    try {
      const display = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      const track = display.getVideoTracks()[0];
      if (!track || track.readyState !== 'live') throw new Error('The selected screen did not provide a live video track. Choose a screen or window and try again.');
      screenStreamRef.current = display;
      await Promise.all([...peerConnectionsRef.current.values()].map(async (pc) => {
        const sender = pc.getTransceivers().find((transceiver) => transceiver.receiver.track.kind === 'video')?.sender;
        if (!sender) throw new Error('The call has no negotiated video channel. Leave and rejoin the voice room, then share again.');
        await sender.replaceTrack(track);
      }));
      setIsScreenSharing(true);
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = display;
        await localVideoRef.current.play().catch(() => {});
      }
      track.onended = () => { if (screenStreamRef.current) toggleScreenShare(); };
    } catch (error) {
      if (error.name !== 'NotAllowedError') setVoiceError(error.message || 'تعذرت مشاركة الشاشة.');
    }
  };

  const toggleMute = () => {
    if (localStreamRef.current) {
      const audioTrack = localStreamRef.current.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setIsMuted(!audioTrack.enabled);
      }
    }
  };

  const stopVoiceCall = () => {
    playSound('done', { volume: 0.45 });
    screenStreamRef.current?.getTracks().forEach((track) => track.stop());
    screenStreamRef.current = null;
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }
    setIsScreenSharing(false);
    setIsDeafened(false);
    setIsCameraEnabled(false);
    setVoiceChannelId(null);
    setVoiceCallMinimized(false);
    setActiveSpeakerId(null);
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    setIsInVoice(false);
  };

  const getChannelIcon = (type) => {
    switch (type) {
      case 'rules': return <ShieldCheck className="w-4 h-4 text-indigo-300" />;
      case 'announcement': return <Megaphone className="w-4 h-4 text-amber-400" />;
      case 'voice': return <Volume2 className="w-4 h-4 text-purple-400" />;
      default: return <Hash className="w-4 h-4 text-slate-400" />;
    }
  };

  const selectServerChannel = (channel) => {
    setActiveChannel(channel);
    if (channel?.type === 'voice' && isInVoice && channel.id !== voiceChannelId) {
      setVoiceChannelId(channel.id);
      setVoiceCallMinimized(false);
    }
  };

  const connectedVoiceChannel = channels.find((channel) => channel.id === voiceChannelId);
  const activeSpeaker = voiceMembers.find((member) => member.id === activeSpeakerId)
    || voiceMembers.find((member) => member.id !== user?.id)
    || voiceMembers.find((member) => member.id === user?.id);
  const activeSpeakerStream = activeSpeaker?.id === user?.id
    ? (screenStreamRef.current || localStreamRef.current)
    : remoteVoiceStreams[activeSpeaker?.id];
  const activeSpeakerColors = activeSpeaker?.social_links || (activeSpeaker?.id === user?.id ? userProfile?.social_links : {}) || {};
  const activeSpeakerBackground = `linear-gradient(145deg, ${activeSpeakerColors.primary_color || '#24283b'}, ${activeSpeakerColors.accent_color || '#5967ce'})`;

  const roleDraftPermissions = editingRoleId ? editingRolePermissions : selectedRolePermissions;
  const setRoleDraftPermissions = (updater) => {
    if (editingRoleId) setEditingRolePermissions((current) => typeof updater === 'function' ? updater(current) : updater);
    else setSelectedRolePermissions((current) => typeof updater === 'function' ? updater(current) : updater);
  };

  const applyRolePreset = (preset) => {
    const permissions = { ...DEFAULT_PERMISSIONS };
    if (preset === 'Moderator') Object.assign(permissions, { VIEW_AUDIT_LOG: true, MANAGE_MESSAGES: true, KICK_MEMBERS: true, TIMEOUT_MEMBERS: true, MUTE_MEMBERS: true, MOVE_MEMBERS: true });
    if (preset === 'High access') Object.assign(permissions, { VIEW_AUDIT_LOG: true, MANAGE_CHANNELS: true, MANAGE_MESSAGES: true, MANAGE_THREADS: true, MANAGE_EXPRESSIONS: true, KICK_MEMBERS: true, BAN_MEMBERS: true, TIMEOUT_MEMBERS: true, MUTE_MEMBERS: true, MOVE_MEMBERS: true });
    if (preset === 'Administrator') permissions.ADMINISTRATOR = true;
    setRoleDraftPermissions(permissions);
  };

  const channelGroups = channels
    .filter((channel) => canViewChannels && (!channel.allowed_roles?.length || canBypassChannelLock || channel.allowed_roles.includes(memberRole)))
    .reduce((groups, channel) => {
      const category = channel.category?.trim() || 'General';
      groups[category] = [...(groups[category] || []), channel];
      return groups;
    }, {});
  const pinnedMessages = messages.filter((message) => message.is_pinned);

  return (
    <div className="hang-mobile-shell flex h-full bg-[#0d0d12] text-slate-100 overflow-hidden relative" style={{ fontFamily: "'Apple Color Emoji', 'Segoe UI Emoji', sans-serif" }}>
      <div className="hidden" aria-hidden="true">{Object.entries(remoteVoiceStreams).map(([peerId, stream]) => <audio key={`voice-audio-${peerId}`} autoPlay muted={isDeafened} playsInline ref={(element) => { if (element && element.srcObject !== stream) { element.srcObject = stream; element.play().catch((error) => console.info('Autoplay requires a user interaction:', error)); } }} />)}</div>
      
      {/* 🟢 Sub-Sidebar: Server Banner & Channels */}
      <div className="hang-channel-sidebar w-64 bg-[#121218] border-r border-[#262633] flex flex-col justify-between flex-shrink-0">
        <div className="overflow-y-auto">
          
          {/* Server Banner & Icon */}
          <div className="relative group">
            <div className="h-24 w-full bg-cover bg-center transition-all" style={{ backgroundImage: `url(${hang?.banner_url || defaultBanner})` }}>
              <div className="absolute inset-0 bg-gradient-to-t from-[#121218] to-transparent" />
            </div>

            {canAccessSettings && (
              <button 
                onClick={() => setShowServerSettings(true)}
                className="absolute top-2 right-2 p-2 bg-black/60 hover:bg-black text-white rounded-xl backdrop-blur-md transition-all shadow-lg"
                title="Server Settings"
              >
                <Settings className="w-4 h-4" />
              </button>
            )}

            <div className="px-4 -mt-8 flex items-end gap-3 relative z-10">
              <div className="w-14 h-14 rounded-2xl bg-[#16161e] border-2 border-[#262633] overflow-hidden flex items-center justify-center text-2xl shadow-xl">
                {hang?.icon_url ? <img src={hang.icon_url} alt="Icon" className="w-full h-full object-cover" /> : hang?.icon || '🎮'}
              </div>
              <div className="overflow-hidden pb-1">
                <h2 className="flex items-center gap-1.5 font-black text-white text-base truncate">{hang?.name || hangId}{hang?.is_verified && <BadgeCheck className={`h-4 w-4 shrink-0 ${hang?.is_official ? 'text-amber-300' : 'text-sky-300'}`} aria-label={hang?.is_official ? 'Official HangIn server' : 'Verified server'} title={hang?.is_official ? 'Official HangIn server' : 'Verified server'} />}</h2>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Community Server</p>
              </div>
            </div>
          </div>

          {/* Quick Invite Button */}
          {hasPermission('CREATE_INVITE') && <div className="p-3 pb-0">
            <button 
              onClick={() => setShowInviteModal(true)}
              className="w-full py-2 bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/30 hover:border-indigo-500/50 text-indigo-300 font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition-all"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Invite People</span>
            </button>
          </div>}
          <div className="px-3 pt-2"><button onClick={() => setServerInfoOpen(true)} className="w-full py-2 bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 rounded-xl text-xs font-bold flex items-center justify-center gap-2"><Users className="w-3.5 h-3.5" /> Server information</button></div>

          {/* Channels List */}
          <div className="p-4 space-y-2">
            <div className="flex items-center justify-between px-2 pt-2">
              <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest">Channels</p>
              {canManageChannels && (
                <button 
                  onClick={() => setShowCreateModal(true)} 
                  className="p-1 hover:bg-[#262633] text-slate-400 hover:text-white rounded-lg transition-all"
                  title="Create Channel"
                >
                  <Plus className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="space-y-4">
              {Object.entries(channelGroups).map(([category, categoryChannels]) => <section key={category} className="space-y-1"><div className="flex items-center justify-between px-2"><p className="text-[9px] font-black uppercase tracking-[0.16em] text-slate-500 truncate">{category}</p>{canManageChannels && <button onClick={() => { setNewChannelCategory(category); setShowCreateModal(true); }} className="text-slate-600 hover:text-white"><Plus className="w-3.5 h-3.5" /></button>}</div>{categoryChannels.map((ch) => (
                <div
                  key={ch.id || ch.name}
                  onClick={() => selectServerChannel(ch)}
                  className={`group/ch w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold cursor-pointer transition-all ${
                    activeChannel?.id === ch.id
                      ? 'bg-[#262633] text-white border border-slate-600'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-[#1a1a24]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 overflow-hidden">
                    {getChannelIcon(ch.type)}
                    <span className="truncate">{ch.name}</span>
                    {ch.allowed_roles?.length > 0 && <Lock className="w-3 h-3 text-amber-400" />}
                  </div>

                  {canManageChannels && channels.length > 1 && (
                    <button 
                      onClick={(e) => handleDeleteChannel(ch.id, e)}
                      className="opacity-0 group-hover/ch:opacity-100 p-1 hover:text-red-400 transition-all"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}</section>)}
            </div>
          </div>

        </div>

        {/* Voice Connected Bar */}
        {isInVoice && (
          <div className="p-3 bg-[#181824] border-t border-[#262633] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <div>
                <button type="button" onClick={() => { if (connectedVoiceChannel) setActiveChannel(connectedVoiceChannel); setVoiceCallMinimized(false); }} className="text-left"><p className="text-[11px] font-bold text-emerald-400">Voice Connected</p><p className="max-w-32 truncate text-[9px] text-slate-400">{connectedVoiceChannel?.name || activeChannel?.name || 'Voice room'}</p></button>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button onClick={toggleMute} className={`p-1.5 rounded-lg ${isMuted ? 'bg-red-500/20 text-red-400' : 'bg-slate-800 text-slate-300'}`}>
                {isMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              </button>
              <button onClick={stopVoiceCall} className="px-2 py-1 bg-red-950/60 border border-red-800 text-red-400 rounded-lg text-[10px] font-bold">
                Leave
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 💬 Main Content Area */}
      <div className="relative flex min-h-0 flex-1 flex-col h-full overflow-hidden bg-[#0d0d12]">
        
        {/* 🚀 floating Join Server Banner (يظهر للمستخدم الزائر فقط) */}
        {!isMember && user && (
          <div className="bg-indigo-600/90 text-white px-4 py-2.5 flex items-center justify-between backdrop-blur-md z-20 shadow-lg border-b border-indigo-500/30">
            <span className="text-xs md:text-sm font-bold flex items-center gap-2">
              👀 أنت تتصفح سيرفر "{hang?.name}" كزائر حالياً.
            </span>
            <button
              onClick={handleJoinHang}
              disabled={joining}
              className="px-4 py-1.5 bg-white text-indigo-600 font-extrabold text-xs rounded-xl hover:bg-slate-100 transition-all shadow-md active:scale-95 disabled:opacity-50"
            >
              {joining ? 'جاري الانضمام...' : 'انضمام للسيرفر 🚀'}
            </button>
          </div>
        )}

        {/* Header Bar */}
        <div className="h-16 border-b border-[#262633] px-6 flex items-center justify-between bg-[#16161e]/50 backdrop-blur-md">
          <div className="flex items-center gap-2.5">
            {activeChannel && getChannelIcon(activeChannel.type)}
            <div><h3 className="font-extrabold text-white text-base">{activeChannel?.name || 'Select Channel'}</h3>{activeChannel?.topic && <p className="text-[10px] text-slate-500 truncate max-w-[40vw]">{activeChannel.topic}</p>}</div>
          </div>
          
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => { setServerSearchOpen(true); setServerSearchResults([]); setServerSearchError(''); }} className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2 text-xs font-bold text-slate-200 transition hover:bg-white/10" title="Search this server"><Search className="h-4 w-4" /><span className="hidden sm:inline">Search</span></button>
            {hasPermission('CREATE_INVITE') && <button 
              onClick={() => setShowInviteModal(true)}
              className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white rounded-xl flex items-center gap-2 transition-all shadow-md"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Invite</span>
            </button>}

            {canAccessSettings && (
              <button 
                onClick={() => setShowServerSettings(true)}
                className="px-3 py-1.5 bg-[#262633] hover:bg-[#323244] border border-slate-700 text-xs font-bold text-white rounded-xl flex items-center gap-2 transition-all"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Server Settings</span>
              </button>
            )}
          </div>
        </div>

        {/* Voice Room / Messages View */}
        {activeChannel?.type === 'voice' ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-6">
            {voiceCallMinimized ? <div className="max-w-sm rounded-2xl border border-indigo-300/15 bg-indigo-300/[0.05] p-6"><p className="text-sm font-black text-white">Voice call minimized</p><p className="mt-1 text-xs text-slate-400">Your microphone and call stay active in {connectedVoiceChannel?.name || activeChannel.name}.</p><button type="button" onClick={() => setVoiceCallMinimized(false)} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-4 py-2.5 text-xs font-black text-white"><Maximize2 className="h-4 w-4" />Restore call</button></div> : <>
            <div className={`w-28 h-28 rounded-full border flex items-center justify-center shadow-2xl transition-all ${
              isInVoice ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-400 animate-pulse' : 'bg-purple-500/10 border-purple-500/30 text-purple-400'
            }`}>
              <Volume2 className="w-12 h-12" />
            </div>
            
            <div className="space-y-2">
              <h3 className="text-2xl font-black text-white">{activeChannel?.name}</h3>
              <p className="text-xs text-slate-400 max-w-sm">
                {isInVoice ? voiceChannelId === activeChannel.id ? 'You are live in this voice channel. You can keep chatting in other channels.' : `Connected to ${connectedVoiceChannel?.name || 'another voice room'}.` : 'Hop into the voice room to chat live via microphone.'}
              </p>
            </div>

            <div className="w-full max-w-3xl rounded-2xl border border-[#262633] bg-[#16161e] p-4 text-left">
              <h4 className="mb-3 text-xs font-black text-slate-300">In this voice room ({voiceMembers.length})</h4>
              {voiceMembers.length ? <div className="grid gap-2 sm:grid-cols-2">{voiceMembers.map((member) => <div key={member.id} className="flex items-center gap-2 rounded-xl bg-black/15 p-2 text-sm"><img src={member.avatar_url || defaultLogo} className="h-8 w-8 rounded-full object-cover" /><span className="truncate">{member.username || 'Member'}</span><span className="ml-auto shrink-0 text-[10px] text-emerald-400">Connected</span></div>)}</div> : <p className="text-xs text-slate-500">No one is connected right now.</p>}
              {(isCameraEnabled || isScreenSharing) && <div className="mt-3 overflow-hidden rounded-xl border border-white/10 bg-black"><video ref={localVideoRef} autoPlay muted playsInline className="max-h-64 w-full object-contain" /></div>}
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {Object.entries(remoteVoiceStreams).map(([peerId, stream]) => <div key={peerId} className="overflow-hidden rounded-xl border border-white/10 bg-black">{stream.getVideoTracks().some((track) => track.readyState === 'live' && !track.muted && track.enabled) && <video autoPlay muted playsInline className="max-h-64 w-full object-contain" ref={(element) => { if (element && element.srcObject !== stream) { element.srcObject = stream; element.play().catch(() => {}); } }} />}<span className="block px-3 py-2 text-[10px] text-slate-400">{voiceMembers.find((member) => member.id === peerId)?.display_name || voiceMembers.find((member) => member.id === peerId)?.username || 'Participant'}</span></div>)}
              </div>
            </div>

            {isInVoice && voiceChannelId === activeChannel.id ? (
              <div className="flex items-center gap-4 bg-[#16161e] border border-[#262633] p-4 rounded-2xl shadow-xl">
                <button onClick={toggleMute} className={`p-3 rounded-xl border ${isMuted ? 'bg-red-500/20 text-red-400 border-red-500/30' : 'bg-slate-800 text-slate-200 border-slate-700'}`}>
                  {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                </button>
                <button onClick={toggleDeafen} title={isDeafened ? 'Turn sound on' : 'Deafen'} className={`p-3 rounded-xl border ${isDeafened ? 'bg-red-500/20 text-red-300 border-red-500/30' : 'bg-slate-800 text-slate-200 border-slate-700'}`}><HeadphoneOff className="h-5 w-5" /></button>
                <button onClick={toggleCamera} title={isCameraEnabled ? 'Turn camera off' : 'Turn camera on'} className={`p-3 rounded-xl border ${isCameraEnabled ? 'bg-indigo-500/20 text-indigo-200 border-indigo-400/30' : 'bg-slate-800 text-slate-200 border-slate-700'}`}>{isCameraEnabled ? <Video className="h-5 w-5" /> : <VideoOff className="h-5 w-5" />}</button>
                <button onClick={toggleScreenShare} title={isScreenSharing ? 'Stop sharing' : 'Share screen'} className={`p-3 rounded-xl border ${isScreenSharing ? 'bg-indigo-500/20 text-indigo-200 border-indigo-400/30' : 'bg-slate-800 text-slate-200 border-slate-700'}`}><MonitorUp className="h-5 w-5" /></button>
                <button onClick={() => setVoiceCallMinimized(true)} title="Minimize call" className="p-3 rounded-xl border border-slate-700 bg-slate-800 text-slate-200"><Minimize2 className="h-5 w-5" /></button>
                <button onClick={stopVoiceCall} className="px-6 py-3 bg-red-600 hover:bg-red-500 text-white font-extrabold rounded-xl text-sm transition-all shadow-lg">
                  Disconnect Call
                </button>
              </div>
            ) : isInVoice ? (
              <div className="flex flex-wrap items-center justify-center gap-3 rounded-2xl border border-indigo-300/15 bg-[#16161e] p-4"><p className="w-full text-xs text-slate-400">Your call is connected to <b className="text-indigo-200">{connectedVoiceChannel?.name || 'a voice room'}</b>.</p><button type="button" onClick={() => setVoiceChannelId(activeChannel.id)} className="rounded-xl bg-indigo-500 px-5 py-3 text-xs font-black text-white">Switch call to this room</button><button type="button" onClick={() => setVoiceCallMinimized(true)} className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-xs font-bold text-slate-200"><Minimize2 className="h-4 w-4" />Minimize</button><button type="button" onClick={stopVoiceCall} className="rounded-xl bg-rose-600 px-5 py-3 text-xs font-black text-white">Disconnect</button></div>
            ) : canViewChannels && hasPermission('CONNECT') && hasPermission('SPEAK') ? (
              <div className="flex flex-wrap justify-center gap-3"><button onClick={() => startVoiceCall(false)} className="flex items-center gap-2 rounded-2xl bg-emerald-500 px-7 py-3.5 text-sm font-extrabold text-black shadow-xl transition-all hover:bg-emerald-400"><Mic className="h-5 w-5" />Join with audio</button><button onClick={() => startVoiceCall(true)} className="flex items-center gap-2 rounded-2xl border border-indigo-400/30 bg-indigo-500/20 px-7 py-3.5 text-sm font-extrabold text-indigo-100 shadow-xl transition-all hover:bg-indigo-500/30"><Video className="h-5 w-5" />Join with video</button></div>
            ) : <p className="text-xs text-amber-300">Your server role does not have permission to join and speak in voice channels.</p>}
            {voiceError && <p role="alert" className="max-w-lg rounded-xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-xs text-rose-200">{voiceError}</p>}
            </>}
          </div>
        ) : (
          <>
            {pinnedMessages.length > 0 && <div className="flex shrink-0 items-center gap-3 border-b border-amber-300/10 bg-amber-300/[0.045] px-4 py-2"><span className="inline-flex shrink-0 items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-amber-200"><Pin className="h-3.5 w-3.5" />Pinned · {pinnedMessages.length}</span><div className="flex min-w-0 flex-1 gap-2 overflow-x-auto">{pinnedMessages.slice(-5).map((message) => <button key={message.id} type="button" title={message.content} onClick={() => document.getElementById(`server-message-${message.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })} className="max-w-64 shrink-0 truncate rounded-lg border border-amber-200/10 bg-black/15 px-2.5 py-1.5 text-left text-[10px] text-slate-300 hover:bg-amber-300/10">{message.profiles?.full_name || message.profiles?.username || 'Member'}: {message.content}</button>)}</div></div>}
            <div ref={messagesViewportRef} onScroll={handleMessagesScroll} className="relative min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain p-6 space-y-4">
              {messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-center space-y-3 text-slate-500">
                  {getChannelIcon(activeChannel?.type)}
                  <p className="text-sm font-semibold">Welcome to #{activeChannel?.name}! Send the first message.</p>
                </div>
              ) : (
                messages.map((msg, index) => {
                  const sender = msg.profiles || {};
                  const senderDisplay = msg.bot?.display_name || sender.full_name || sender.username || 'User';
                  const senderProfile = msg.bot ? { ...sender, id: msg.user_id, username: msg.bot.display_name || msg.bot.username, avatar_url: msg.bot.avatar_url || sender.avatar_url } : { ...sender, id: msg.user_id };
                  const isMe = msg.user_id === user?.id;
                  const canManage = isMe || hasPermission('MANAGE_MESSAGES');
                  const senderRole = roles.find((role) => role.name === sender.role);
                  const serverThought = sender.social_links?.server_profiles?.[hangId];
                  const thought = serverThought && Object.prototype.hasOwnProperty.call(serverThought, 'thought_text') ? serverThought : sender.social_links || {};
                  const lastReaction = Object.entries(msg.reactions || {}).filter(([, ids]) => ids?.includes(user?.id)).map(([emoji]) => emoji).at(-1);
                  const showDateDivider = index === 0 || getMessageDayKey(messages[index - 1]?.created_at) !== getMessageDayKey(msg.created_at);

                  return (
                    <React.Fragment key={msg.id || `${msg.created_at}-${index}`}>
                    {showDateDivider && <div className="flex items-center gap-3 py-3" role="separator" aria-label={getMessageDayLabel(msg.created_at)}><span className="h-px flex-1 bg-white/[0.08]" /><span className="rounded-full border border-white/[0.08] bg-[#1a1c25] px-3 py-1 text-[10px] font-bold text-slate-400 shadow-sm">{getMessageDayLabel(msg.created_at)}</span><span className="h-px flex-1 bg-white/[0.08]" /></div>}
                    <div id={`server-message-${msg.id}`} className="flex items-start gap-4 group relative rounded-lg px-3 py-2 hover:bg-white/[0.025]">
                      <ProfileAvatar profile={senderProfile} size={64} storyBadge={!msg.bot} viewerId={user?.id} onOpenStories={onOpenStories} onClick={() => !msg.bot && navigate(`/hang/${hangId}/user/${msg.user_id}`)} rounded="rounded-full" />

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-2 text-base">
                          <button type="button" onClick={() => !msg.bot && navigate(`/hang/${hangId}/user/${msg.user_id}`)} className={`font-extrabold ${msg.bot ? 'cursor-default' : 'hover:underline'}`} style={{ color: senderRole?.color || '#f1f5f9' }}>{senderDisplay}{msg.bot && <span className="ml-1 rounded bg-indigo-500/20 px-1 py-0.5 text-[9px] font-black uppercase text-indigo-200">Bot</span>}</button>{!msg.bot && <VerifiedBadge profile={sender} size="h-4 w-4" />}
                          {senderRole?.emoji && <span title={senderRole.name} className="text-lg leading-none">{senderRole.emoji}</span>}
                          <time dateTime={msg.created_at} title={getMessageDateTime(msg.created_at)} className="text-xs text-slate-500">
                            {msg.created_at ? new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                          </time>
                          {msg.is_pinned && <span title="Pinned message" className="inline-flex items-center gap-1 rounded-md bg-amber-400/10 px-1.5 py-0.5 text-[9px] font-bold text-amber-200"><Pin className="h-3 w-3" />Pinned</span>}
                          {msg.edited_at && <span title={`Edited ${new Date(msg.edited_at).toLocaleString()}`} className="text-[9px] text-slate-500">(edited)</span>}
                          {thought.thought_text && <span className="inline-flex max-w-64 items-center gap-1.5 rounded-xl rounded-tl-sm border border-white/[0.08] bg-black/20 px-2 py-1 text-[10px] text-slate-300"><span className="shrink-0">{thought.thought_emoji_url ? <img src={thought.thought_emoji_url} alt="" className="h-4 w-4 object-contain" /> : thought.thought_emoji || '💭'}</span><span className="truncate">{thought.thought_text}</span></span>}
                        </div>

                        {editingMessageId === msg.id ? (
                          <div className="flex items-center gap-2 mt-1">
                            <input 
                              type="text"
                              value={editingContent}
                              onChange={(e) => setEditingContent(e.target.value)}
                              className="bg-[#0d0d12] border border-slate-600 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none"
                            />
                            <button onClick={() => handleUpdateMessage(msg.id)} className="p-1.5 bg-emerald-500 text-black rounded-lg">
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button onClick={() => setEditingMessageId(null)} className="p-1.5 bg-slate-800 text-slate-400 rounded-lg">
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <>
                          {msg.reply_to && <div className="mb-2 flex max-w-full items-center gap-2 border-l-2 border-[#4e5058] pl-3 text-xs text-[#b5bac1]"><Reply className="h-3 w-3 shrink-0 text-[#949ba4]" /><ProfileAvatar profile={{ id: msg.reply_to.user_id, username: msg.reply_to.username, avatar_url: msg.reply_to.avatar_url }} size={24} rounded="rounded-full" /><span className="shrink-0 font-semibold text-[#dbdee1]">{msg.reply_to.username}</span><span className="truncate">{msg.reply_to.content}</span></div>}
                          {msg.content?.startsWith('[[HANGIN_TICKET_PANEL:') ? <div className="max-w-xl rounded-2xl border border-indigo-400/20 bg-gradient-to-br from-indigo-500/10 to-[#171923] p-5 shadow-lg shadow-black/20"><div className="flex items-start gap-3"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-400/15 text-xl">🎫</span><div><h3 className="text-sm font-black text-white">Support tickets</h3><p className="mt-1 whitespace-pre-wrap text-xs leading-5 text-slate-300">{renderMessageContent(msg.content.split('\n').slice(1).join('\n') || 'Need help? Open a private support ticket below.')}</p></div></div><button type="button" onClick={() => openTicketFromPanel(msg.bot_id)} className="mt-4 rounded-xl bg-indigo-500 px-4 py-2.5 text-xs font-black text-white shadow-md shadow-indigo-950/40 transition hover:bg-indigo-400">Open Ticket</button></div> : <div className="text-sm leading-6 whitespace-pre-wrap break-words text-[#dbdee1]">{renderMessageContent(msg.content)}</div>}
                          </>
                        )}
                      </div>

                      {!editingMessageId && <div className="pointer-events-none absolute right-3 -top-4 z-20 flex translate-y-1 items-center gap-0.5 rounded-lg border border-[#30313a] bg-[#24252d] p-1 opacity-0 shadow-xl transition group-hover:pointer-events-auto group-hover:translate-y-0 group-hover:opacity-100">
                        <div className="relative"><button type="button" title={lastReaction ? `Repeat ${lastReaction}` : 'Add reaction'} onClick={() => lastReaction ? handleReact(msg, lastReaction) : setReactionPickerId(reactionPickerId === msg.id ? null : msg.id)} className="relative rounded-md p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"><Smile className="h-4 w-4" />{lastReaction && <span className="absolute -right-1 -top-1 text-[9px]">{lastReaction}</span>}</button>
                          {reactionPickerId === msg.id && <div className="absolute right-0 top-9 z-40 w-[min(360px,calc(100vw-32px))] rounded-xl border border-[#393b47] bg-[#1e1f26] p-3 shadow-2xl"><EmojiPicker onSelect={(emoji) => { handleReact(msg, emoji); setReactionPickerId(null); }} expressions={expressions.filter((item) => item.kind === 'emoji')} onSelectExpression={(item) => { handleReact(msg, `custom:${item.id}`); setReactionPickerId(null); }} /></div>}</div>
                        <button type="button" title="Reply" onClick={() => { setReplyTarget(msg); setMessageMenuId(null); }} className="rounded-md p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"><Reply className="h-4 w-4" /></button>
                        <button type="button" title="Forward" onClick={() => handleForwardMessage(msg)} className="rounded-md p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"><ArrowLeftRight className="h-4 w-4" /></button>
                        <div className="relative"><button type="button" title="More" onClick={() => setMessageMenuId(messageMenuId === msg.id ? null : msg.id)} className="rounded-md p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"><MoreHorizontal className="h-4 w-4" /></button>
                          {messageMenuId === msg.id && <div className="absolute right-0 top-9 w-44 rounded-xl border border-[#393b47] bg-[#1e1f26] p-1.5 shadow-2xl"><button type="button" onClick={async () => { try { await navigator.clipboard.writeText(msg.content || ''); } catch (error) { console.warn('Could not copy message:', error); } setMessageMenuId(null); }} className="w-full rounded-lg px-3 py-2 text-left text-xs text-slate-200 hover:bg-white/10">Copy message</button><button type="button" onClick={() => { setReactionPickerId(msg.id); setMessageMenuId(null); }} className="w-full rounded-lg px-3 py-2 text-left text-xs text-slate-200 hover:bg-white/10">Add reaction</button>{hasPermission('MANAGE_MESSAGES') && <button type="button" onClick={() => { toggleMessagePin(msg); setMessageMenuId(null); }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-slate-200 hover:bg-white/10"><Pin className="h-3.5 w-3.5" />{msg.is_pinned ? 'Unpin message' : 'Pin message'}</button>}{isMe && <button type="button" onClick={() => { setEditingMessageId(msg.id); setEditingContent(msg.content); setMessageMenuId(null); }} className="w-full rounded-lg px-3 py-2 text-left text-xs text-slate-200 hover:bg-white/10">Edit message</button>}{canManage && <button type="button" onClick={() => { handleDeleteMessage(msg.id); setMessageMenuId(null); }} className="w-full rounded-lg px-3 py-2 text-left text-xs text-rose-300 hover:bg-rose-500/10">Delete message</button>}<button type="button" onClick={() => { setMessageMenuId(null); handleReportMessage(msg); }} className="w-full rounded-lg px-3 py-2 text-left text-xs text-slate-200 hover:bg-white/10">Report message</button></div>}</div>
                      </div>}
                      {Object.entries(msg.reactions || {}).filter(([, ids]) => ids?.length).length > 0 && <div className="flex gap-1 mt-1">{Object.entries(msg.reactions).filter(([, ids]) => ids?.length).map(([emoji, ids]) => { const custom = emoji.startsWith('custom:') ? expressions.find((item) => item.id === emoji.slice(7)) : null; return <button key={emoji} onClick={() => handleReact(msg, emoji)} className={`flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs ${ids.includes(user?.id) ? 'border-indigo-400 bg-indigo-500/20' : 'border-slate-700'}`}>{custom ? <img src={custom.url} alt={custom.name} className="h-4 w-4 object-contain" /> : emoji} {ids.length}</button>; })}</div>}
                    </div>
                    </React.Fragment>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>
            {!isAtMessagesBottom && <button type="button" onClick={jumpToLatestMessage} className="absolute bottom-24 left-1/2 z-30 inline-flex -translate-x-1/2 items-center gap-2 rounded-full border border-indigo-300/20 bg-[#252735]/95 px-4 py-2 text-xs font-bold text-white shadow-xl backdrop-blur transition hover:bg-indigo-600"><ArrowDown className="h-4 w-4" />{newMessagesCount > 0 ? `New messages · ${newMessagesCount}` : 'Jump to latest'}</button>}

            {forwardOpen && <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 p-4"><div className="w-full max-w-md rounded-2xl border border-[#393b47] bg-[#1e1f26] p-5 shadow-2xl"><div className="flex items-center justify-between"><div><h3 className="text-lg font-black text-white">Forward message</h3><p className="mt-1 text-xs text-slate-400">Choose a server room or send it to someone privately.</p></div><button type="button" onClick={() => setForwardOpen(false)} className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white"><X className="h-4 w-4" /></button></div><div className="mt-4 rounded-xl bg-black/20 p-3"><p className="line-clamp-3 text-xs text-slate-300">{forwardMessage?.content}</p></div><div className="mt-4 flex gap-2"><button type="button" onClick={() => { setForwardType('channels'); setForwardTargetId(''); }} className={`rounded-lg px-3 py-2 text-xs font-bold ${forwardType === 'channels' ? 'bg-indigo-500 text-white' : 'bg-white/5 text-slate-400'}`}>Server room</button><button type="button" onClick={() => { setForwardType('people'); setForwardTargetId(''); }} className={`rounded-lg px-3 py-2 text-xs font-bold ${forwardType === 'people' ? 'bg-indigo-500 text-white' : 'bg-white/5 text-slate-400'}`}>Person</button></div><select value={forwardTargetId} onChange={(event) => setForwardTargetId(event.target.value)} disabled={forwardLoading} className="mt-3 w-full rounded-xl border border-white/10 bg-[#111218] px-3 py-3 text-sm text-white"><option value="">{forwardLoading ? 'Loading destinations…' : forwardType === 'channels' ? 'Select a server room' : 'Select a person'}</option>{forwardType === 'channels' ? forwardTargets.channels.map((channel) => <option key={channel.id} value={channel.id}>{channel.server_name} · #{channel.name}</option>) : forwardTargets.people.map((person) => <option key={person.id} value={person.id}>{person.username || 'Member'}</option>)}</select><div className="mt-4 flex justify-end gap-2"><button type="button" onClick={() => setForwardOpen(false)} className="rounded-lg px-4 py-2 text-xs font-bold text-slate-400 hover:bg-white/5">Cancel</button><button type="button" disabled={!forwardTargetId || forwardLoading} onClick={sendForward} className="rounded-lg bg-indigo-500 px-4 py-2 text-xs font-black text-white disabled:opacity-40">Forward</button></div></div></div>}

            {/* Input Field */}
            <div className="sticky bottom-0 z-20 shrink-0 border-t border-white/10 bg-[#16161e] p-4 shadow-[0_-12px_32px_rgba(0,0,0,0.22)]">
              {user && canSendMessages ? (
                <form onSubmit={handleSendMessage} className="relative space-y-2">
                  {mentionSearch !== null && serverMentionSuggestions.length > 0 && <div className="absolute bottom-full left-3 z-50 mb-2 w-64 overflow-hidden rounded-xl border border-white/10 bg-[#171922] p-1.5 shadow-2xl">{serverMentionSuggestions.map((member) => <button key={member.id} type="button" onClick={() => insertServerMention(member)} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left hover:bg-white/[0.07]"><ProfileAvatar profile={member} size={28} rounded="rounded-full" /><span className="min-w-0"><span className="block truncate text-xs font-bold text-white">{member.full_name || member.username}</span><span className="text-[10px] text-indigo-200">@{member.username}</span></span></button>)}</div>}
                  {replyTarget && <div className="flex items-center gap-2 rounded-lg border-l-2 border-indigo-400 bg-black/20 px-3 py-2 text-xs text-slate-300"><Reply className="h-3.5 w-3.5 text-indigo-300" /><ProfileAvatar profile={{ ...replyTarget.profiles, id: replyTarget.user_id }} size={28} rounded="rounded-full" /><span className="min-w-0 flex-1 truncate">Replying to {replyTarget.profiles?.username || 'member'}: {replyTarget.content}</span><button type="button" onClick={() => setReplyTarget(null)} className="rounded p-1 text-slate-500 hover:text-white"><X className="h-3.5 w-3.5" /></button></div>}
                  <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-[#0d0e13] px-3 py-2.5 shadow-inner transition focus-within:border-indigo-400/50">
                    <input ref={attachmentInputRef} type="file" accept="image/*,video/*" onChange={handleAttachment} className="hidden" />
                    <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" onChange={handleAttachment} className="hidden" />
                    <button type="button" title="Attach a file" disabled={attachmentBusy || !hasPermission('ATTACH_FILES')} onClick={() => attachmentInputRef.current?.click()} className="rounded-lg p-2 text-slate-400 transition hover:bg-white/10 hover:text-white disabled:opacity-40"><Paperclip className="h-5 w-5" /></button>
                    <button type="button" title="Take a photo" disabled={attachmentBusy || !hasPermission('ATTACH_FILES')} onClick={() => cameraInputRef.current?.click()} className="rounded-lg p-2 text-indigo-300 transition hover:bg-white/10 hover:text-white disabled:opacity-40"><Camera className="h-5 w-5" /></button>
                    {isRecordingVoiceMessage ? <div className="flex shrink-0 items-center gap-1 rounded-xl border border-rose-400/20 bg-rose-400/10 px-2 py-1"><span className="h-2 w-2 animate-pulse rounded-full bg-rose-400" /><span className="min-w-8 font-mono text-[10px] text-rose-100">{String(Math.floor(voiceMessageSeconds / 60)).padStart(2, '0')}:{String(voiceMessageSeconds % 60).padStart(2, '0')}</span><button type="button" onClick={stopVoiceMessageRecording} title="Stop and send voice message" aria-label="Stop and send voice message" className="rounded-lg p-1.5 text-rose-200 hover:bg-rose-400/15"><Square className="h-3.5 w-3.5 fill-current" /></button><button type="button" onClick={cancelVoiceMessageRecording} title="Cancel recording" aria-label="Cancel recording" className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"><X className="h-3.5 w-3.5" /></button></div> : <button type="button" onClick={startVoiceMessageRecording} disabled={uploadingVoiceMessage || attachmentBusy || !hasPermission('ATTACH_FILES')} title={uploadingVoiceMessage ? 'Uploading voice message…' : 'Record voice message'} aria-label="Record voice message" className="rounded-lg p-2 text-rose-300 transition hover:bg-white/10 hover:text-rose-200 disabled:opacity-40">{uploadingVoiceMessage ? <Loader2 className="h-5 w-5 animate-spin" /> : <Mic className="h-5 w-5" />}</button>}
                    <ChatMediaPicker expressions={expressions} onEmoji={(emoji) => setNewMessage((value) => `${value}${emoji.startsWith(':') && value ? ' ' : ''}${emoji}`)} onSticker={(url) => setNewMessage((value) => `${value}${value ? ' ' : ''}${url}`)} onGif={(url) => setNewMessage((value) => `${value}${value ? ' ' : ''}${url}`)} />
                    <input type="text" placeholder={`Message #${activeChannel?.name || 'channel'}...`} value={newMessage} onChange={(e) => handleServerComposerChange(e.target.value)} className="min-w-0 flex-1 bg-transparent px-2 py-2 text-sm text-white focus:outline-none" />
                    {attachmentBusy && <Loader2 className="mb-2 h-4 w-4 animate-spin text-indigo-300" />}
                    <button type="submit" disabled={!newMessage.trim()} title="Send message" className="rounded-lg bg-indigo-500 p-2 text-white hover:bg-indigo-400 disabled:opacity-40"><Send className="h-5 w-5" /></button>
                  </div>
                </form>
              ) : user ? <div className="text-center text-xs text-amber-300">Your server role cannot send messages in this channel.</div> : (
                <div className="text-center text-xs text-slate-400">
                  Please <Link to="/auth" className="text-white font-bold underline">Sign In</Link> to post messages.
                </div>
              )}
            </div>
          </>
        )}

      </div>

      {/* 🤝 Modal: Invite Friends */}
      {showInviteModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-[80] flex items-center justify-center p-4">
          <div className="bg-[#16161e] border border-[#262633] rounded-3xl w-full max-w-md p-6 space-y-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#262633] pb-4">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-indigo-400" />
                <h3 className="text-base font-black text-white">Invite Friends to {hang?.name}</h3>
              </div>
              <button onClick={() => setShowInviteModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <p className="text-xs text-slate-400 leading-relaxed">
                أنشئ رابط دعوة سيرفرك وشاركه مع أصدقائك. يمكنك إنشاء رابط عشوائي مؤقت أو تعيين رابط خاص (Custom Link).
              </p>

              <button 
                onClick={() => handleCreateInviteCode('')}
                className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold rounded-xl transition-all flex items-center justify-center gap-2 shadow-lg"
              >
                <LinkIcon className="w-4 h-4" />
                <span>توليد ونسخ رابط دعوة عشوائي</span>
              </button>

              {canManageServer && (
                <div className="pt-3 border-t border-[#262633] space-y-3">
                  <label className="text-xs font-bold text-slate-300">أو تعيين رابط مخصص (Custom Invite Link)</label>
                  <div className="flex items-center gap-2">
                    <input 
                      type="text"
                      placeholder="e.g. my-cool-server"
                      value={customInviteInput}
                      onChange={(e) => setCustomInviteInput(e.target.value)}
                      className="flex-1 bg-[#0d0d12] border border-[#262633] rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none"
                    />
                    <button 
                      onClick={() => handleCreateInviteCode(customInviteInput)}
                      className="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-xs rounded-xl transition-all"
                    >
                      حفظ ونسخ
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ➕ Modal: Create Channel */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-[80] flex items-center justify-center p-4">
          <div className="bg-[#16161e] border border-[#262633] rounded-3xl w-full max-w-md p-6 space-y-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#262633] pb-4">
              <h3 className="text-base font-black text-white">Create New Channel</h3>
              <button onClick={() => setShowCreateModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateChannel} className="space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-300">Channel Name</label>
                <input 
                  type="text"
                  placeholder="e.g. general-chat"
                  value={newChannelName}
                  onChange={(e) => setNewChannelName(e.target.value)}
                  className="w-full bg-[#0d0d12] border border-[#262633] rounded-xl px-4 py-3 text-xs text-white focus:outline-none"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-300">Channel Type</label>
                <select 
                  value={newChannelType} 
                  onChange={(e) => setNewChannelType(e.target.value)}
                  className="w-full bg-[#0d0d12] border border-[#262633] rounded-xl px-4 py-3 text-xs text-white focus:outline-none"
                >
                  <option value="text">Text Channel (💬)</option>
                  <option value="voice">Voice Channel (🎙️)</option>
                  <option value="announcement">Announcement Channel (📢)</option>
                  <option value="rules">Rules & Info Channel (🛡️)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3"><label className="space-y-2 text-xs font-bold text-slate-300">Category<input value={newChannelCategory} onChange={(e) => setNewChannelCategory(e.target.value)} maxLength={40} placeholder="General" className="mt-1 w-full bg-[#0d0d12] border border-[#262633] rounded-xl px-3 py-2.5 text-xs text-white" /></label><label className="space-y-2 text-xs font-bold text-slate-300">Topic<input value={newChannelTopic} onChange={(e) => setNewChannelTopic(e.target.value)} maxLength={120} placeholder="Channel purpose" className="mt-1 w-full bg-[#0d0d12] border border-[#262633] rounded-xl px-3 py-2.5 text-xs text-white" /></label></div>

              <div className="space-y-2"><label className="text-xs font-bold text-slate-300">Restrict visibility to roles (optional)</label><div className="grid grid-cols-2 gap-2">{roles.map((role) => <label key={role.id} className="flex items-center gap-2 text-xs text-slate-300"><input type="checkbox" checked={newChannelRoles.includes(role.name)} onChange={(e) => setNewChannelRoles((current) => e.target.checked ? [...current, role.name] : current.filter((name) => name !== role.name))} />{role.name}</label>)}</div><p className="text-[10px] text-slate-500">Admins and the server owner can always see the channel.</p></div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[#262633]">
                <button 
                  type="button" 
                  onClick={() => setShowCreateModal(false)}
                  className="px-5 py-2.5 bg-[#262633] text-slate-300 font-bold text-xs rounded-xl hover:bg-[#323244]"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  className="px-5 py-2.5 bg-indigo-600 text-white font-bold text-xs rounded-xl hover:bg-indigo-500 shadow-lg"
                >
                  Create Channel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ⚙️ Modal: Server Settings */}
      {serverSearchOpen && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-6" role="dialog" aria-modal="true" aria-labelledby="server-search-title" onMouseDown={(event) => { if (event.target === event.currentTarget) setServerSearchOpen(false); }}><section className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-white/10 bg-[#14151d] shadow-2xl"><header className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4"><div><h2 id="server-search-title" className="text-lg font-black text-white">Search {hang?.name || 'server'}</h2><p className="mt-1 text-xs text-slate-400">Find people, channels and content in this server.</p></div><button type="button" onClick={() => setServerSearchOpen(false)} className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white" aria-label="Close search"><X className="h-5 w-5" /></button></header>
        <form onSubmit={runServerSearch} className="flex gap-2 border-b border-white/[0.07] p-4"><input autoFocus value={serverSearchQuery} onChange={(event) => setServerSearchQuery(event.target.value)} placeholder={serverSearchTab === 'pinned' ? 'Optional: search pinned messages' : `Search ${serverSearchTab}...`} className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white outline-none focus:border-indigo-400/50" /><button type="submit" disabled={serverSearchLoading || (!serverSearchQuery.trim() && !['pinned', 'channels'].includes(serverSearchTab))} className="inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-4 py-3 text-xs font-black text-white disabled:opacity-40">{serverSearchLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}Search</button></form>
        <nav className="flex gap-1 overflow-x-auto border-b border-white/[0.07] px-3 py-2">{[{ id: 'users', label: 'Users' }, { id: 'messages', label: 'Messages' }, { id: 'channels', label: 'Channels' }, { id: 'files', label: 'Files' }, { id: 'pinned', label: 'Pinned' }, { id: 'images', label: 'Images' }, { id: 'videos', label: 'Videos' }, { id: 'links', label: 'Links' }].map((tab) => <button key={tab.id} type="button" onClick={() => { setServerSearchTab(tab.id); setServerSearchResults([]); setServerSearchError(''); }} className={`shrink-0 rounded-lg px-3 py-2 text-[11px] font-extrabold transition ${serverSearchTab === tab.id ? 'bg-indigo-500/20 text-indigo-100' : 'text-slate-400 hover:bg-white/[0.05] hover:text-white'}`}>{tab.label}</button>)}</nav>
        <div className="min-h-48 flex-1 overflow-y-auto p-3">{serverSearchError && <p role="alert" className="mb-3 rounded-xl border border-rose-400/20 bg-rose-400/10 px-3 py-2.5 text-xs text-rose-200">{serverSearchError}</p>}{serverSearchLoading ? <div className="flex justify-center py-12"><Loader2 className="h-5 w-5 animate-spin text-indigo-300" /></div> : serverSearchResults.length ? <div className="space-y-1">{serverSearchResults.map((result) => { const channel = result.resultType === 'message' ? channels.find((item) => item.id === result.channel_id) : null; const title = result.resultType === 'user' ? result.full_name || result.display_name || result.username || 'Member' : result.resultType === 'channel' ? `# ${result.name}` : result.profiles?.full_name || result.profiles?.username || membersList.find((member) => member.id === result.user_id)?.username || 'Server member'; const subtitle = result.resultType === 'user' ? `@${result.username || 'member'} · Server member` : result.resultType === 'channel' ? `${result.category || 'General'}${result.topic ? ` · ${result.topic}` : ''}` : `${channel ? `#${channel.name} · ` : ''}${result.content || ''}`; return <button key={`${result.resultType}-${result.id}`} type="button" onClick={() => openServerSearchResult(result)} className="flex w-full items-start gap-3 rounded-xl border border-transparent px-3 py-3 text-left transition hover:border-white/[0.07] hover:bg-white/[0.045]"><span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-400/10 text-indigo-200">{result.resultType === 'user' ? <Users className="h-4 w-4" /> : result.resultType === 'channel' ? <Hash className="h-4 w-4" /> : result.is_pinned ? <Pin className="h-4 w-4" /> : /https?:\/\//i.test(result.content || '') ? <ExternalLink className="h-4 w-4" /> : <Search className="h-4 w-4" />}</span><span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold text-slate-100">{title}</span><span className="mt-1 block line-clamp-2 break-words text-xs text-slate-400">{subtitle}</span>{result.created_at && <time className="mt-1 block text-[10px] text-slate-500">{new Date(result.created_at).toLocaleString()}</time>}</span></button>; })}</div> : <div className="py-12 text-center"><Search className="mx-auto h-7 w-7 text-slate-600" /><p className="mt-3 text-sm font-bold text-slate-300">{serverSearchQuery || serverSearchTab === 'pinned' ? 'No results found' : 'Search this server'}</p><p className="mt-1 text-xs text-slate-500">{serverSearchTab === 'pinned' ? 'Pinned messages in channels you can view will appear here.' : 'Choose a section, enter a search term, and press Search.'}</p></div>}</div>
      </section></div>}

      {showServerSettings && (
        <div className="fixed inset-0 bg-[#080a10] z-[70]">
          <div className="w-full h-full flex text-slate-100">
            
            <aside className="w-[68px] sm:w-60 lg:w-72 shrink-0 border-r border-white/[0.07] bg-[#10121b] flex flex-col">
              <div className="p-2 sm:p-5 border-b border-white/[0.07]">
                <div className="flex items-center gap-3"><div className="w-10 h-10 sm:w-11 sm:h-11 shrink-0 rounded-2xl overflow-hidden bg-white/10 flex items-center justify-center font-black text-lg">{hang?.icon_url ? <img src={hang.icon_url} alt="" className="w-full h-full object-cover" /> : hang?.icon || 'S'}</div><div className="min-w-0 hidden sm:block"><p className="text-[10px] uppercase tracking-[0.2em] text-indigo-300 font-black">Server control</p><h3 className="truncate text-sm font-black text-white">{hang?.name || 'Settings'}</h3></div></div>
                <button title="Back to server" onClick={() => setShowServerSettings(false)} className="mt-3 sm:mt-5 w-full rounded-xl border border-white/10 bg-white/[0.04] px-2 sm:px-3 py-2.5 text-xs font-bold text-slate-300 hover:bg-white/[0.08] flex items-center justify-center gap-2"><X className="w-4 h-4 shrink-0" /><span className="hidden sm:inline">Back to server</span></button>
              </div>
              <nav className="p-1.5 sm:p-3 space-y-1.5 flex-1">
              {settingsTabs.map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  title={tab}
                  className={`w-full rounded-xl px-2 sm:px-3 py-3 text-left text-sm font-bold capitalize transition-all flex items-center justify-center sm:justify-start gap-3 ${
                    activeTab === tab 
                      ? 'bg-indigo-500/15 text-indigo-200 ring-1 ring-indigo-400/20' 
                      : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04]'
                  }`}
                >
                  {tab === 'overview' || tab === 'safety' ? <Settings className="w-4 h-4" /> : tab === 'channels' ? <Hash className="w-4 h-4" /> : tab === 'roles' ? <Shield className="w-4 h-4" /> : tab === 'audit' ? <Clock className="w-4 h-4" /> : tab === 'invites' ? <LinkIcon className="w-4 h-4" /> : tab === 'expressions' ? <ImageIcon className="w-4 h-4" /> : tab === 'bots' ? <Bot className="w-4 h-4" /> : <Users className="w-4 h-4" />}
                  <span className="hidden sm:inline">{tab}</span>
                </button>
              ))}
              </nav>
              <div className="hidden sm:block p-4 border-t border-white/[0.07]"><p className="text-[10px] uppercase tracking-widest text-slate-500 font-black">Community</p><p className="text-xs text-slate-400 mt-2">{membersList.length} members · {channels.length} channels</p></div>
            </aside>

            <main className="min-w-0 flex-1 flex flex-col bg-[radial-gradient(ellipse_at_top_right,_rgba(79,70,229,0.12),_transparent_42%),#0c0e15]">
              <header className="h-20 sm:h-24 shrink-0 px-4 sm:px-8 lg:px-12 border-b border-white/[0.07] flex items-center justify-between">
                <div><p className="text-[10px] uppercase tracking-[0.22em] text-indigo-300 font-black">{hang?.name || 'Server'} / Settings</p><h1 className="text-2xl font-black text-white mt-1 capitalize">{activeTab}</h1></div>
                <div className="hidden sm:block text-right"><p className="text-xs font-bold text-slate-300">Server workspace</p><p className="text-[11px] text-slate-500 mt-1">Manage your community in one place</p></div>
              </header>
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-10 space-y-6">
              {activeTab === 'bots' && (canManageBots || isWebsiteOwner(userProfile?.role)) && <ServerBotsPanel hangId={hangId} hangName={hang?.name || 'Server'} channels={channels} roles={roles} currentUserId={user?.id} isAppOwner={isWebsiteOwner(userProfile?.role)} canManageBots={canManageBots} />}
              {activeTab === 'overview' && canManageServer && (
                <form onSubmit={handleSaveServerSettings} className="space-y-6">
                  <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4"><h4 className="text-sm font-black text-white">Server profile</h4><p className="text-xs text-slate-400 mt-1">Current details are shown below. Select an image to preview it before saving.</p></div>
                  <div className="flex flex-wrap items-center gap-5 rounded-2xl border border-white/[0.07] bg-black/20 p-5"><div className="flex items-center gap-3"><img src={iconPreview || hang?.icon_url || defaultLogo} alt="Current server icon" className="h-16 w-16 rounded-2xl border border-white/10 object-cover" /><div><p className="text-xs font-bold text-white">Server icon</p><p className="text-[10px] text-slate-500">Current or selected preview</p></div></div><div className="h-14 w-40 overflow-hidden rounded-xl border border-white/10 bg-cover bg-center" style={{ backgroundImage: `url(${bannerPreview || hang?.banner_url || defaultBanner})` }} /><div><p className="text-xs font-bold text-white">Server banner</p><p className="text-[10px] text-slate-500">Current or selected preview</p></div></div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-300">Server Name</label>
                    <input 
                      type="text"
                      value={serverNameInput}
                      onChange={(e) => setServerNameInput(e.target.value)}
                      className="w-full bg-[#0d0d12] border border-[#262633] rounded-xl px-4 py-3 text-xs text-white focus:outline-none"
                      required
                    />
                  </div>

                  <div className="space-y-2"><label className="text-xs font-bold text-slate-300">Description</label><textarea value={serverDescriptionInput} onChange={(e) => setServerDescriptionInput(e.target.value)} rows={3} maxLength={500} className="w-full bg-[#0d0d12] border border-[#262633] rounded-xl px-4 py-3 text-xs text-white focus:outline-none" placeholder="What is this community about?" /></div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-300">Server Icon (Image file)</label>
                    <input 
                      type="file" 
                      accept="image/*"
                      onChange={(e) => { const file = e.target.files[0]; setIconFile(file); if (file) setIconPreview(URL.createObjectURL(file)); }}
                      className="w-full bg-[#0d0d12] border border-[#262633] rounded-xl p-2 text-xs text-slate-400"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-300">Server Banner (Image file)</label>
                    <input 
                      type="file" 
                      accept="image/*"
                      onChange={(e) => { const file = e.target.files[0]; setBannerFile(file); if (file) setBannerPreview(URL.createObjectURL(file)); }}
                      className="w-full bg-[#0d0d12] border border-[#262633] rounded-xl p-2 text-xs text-slate-400"
                    />
                  </div>

                  <button 
                    type="submit" 
                    disabled={uploading}
                    className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs rounded-xl shadow-lg transition-all"
                  >
                    {uploading ? 'Saving Updates...' : 'Save Changes'}
                  </button>
                </form>
              )}

              {activeTab === 'overview' && hang?.owner_id === user?.id && <section className="space-y-4 rounded-2xl border border-amber-400/15 bg-amber-400/[0.035] p-5"><div><p className="text-[10px] font-black uppercase tracking-[0.18em] text-amber-300">Ownership</p><h3 className="mt-1 text-lg font-black text-white">Transfer server ownership</h3><p className="mt-1 text-xs text-slate-400">The selected member will become the owner and receive full control of this server.</p></div><div className="flex flex-col gap-3 sm:flex-row"><select value={newOwnerId} onChange={(event) => setNewOwnerId(event.target.value)} className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#0d0d12] px-4 py-3 text-sm text-white"><option value="">Choose a server member</option>{membersList.filter((member) => member.id !== user?.id).map((member) => <option key={member.id} value={member.id}>{member.username || 'Member'}</option>)}</select><button type="button" disabled={!newOwnerId} onClick={handleTransferOwnership} className="rounded-xl bg-amber-500 px-4 py-3 text-xs font-black text-black disabled:opacity-40">Transfer ownership</button></div></section>}

              {activeTab === 'overview' && hang?.owner_id === user?.id && <section className="flex flex-col gap-4 rounded-2xl border border-rose-400/20 bg-rose-400/[0.035] p-5 sm:flex-row sm:items-center"><div className="min-w-0 flex-1"><p className="text-[10px] font-black uppercase tracking-[0.18em] text-rose-300">Danger zone</p><h3 className="mt-1 text-lg font-black text-white">Delete this server</h3><p className="mt-1 text-xs leading-5 text-slate-400">Permanently delete this server and its channels. Only the current server owner can do this.</p></div><button type="button" disabled={deletingServer} onClick={handleDeleteServer} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-rose-400/30 bg-rose-500/15 px-4 py-3 text-xs font-black text-rose-100 transition hover:bg-rose-500/25 disabled:opacity-50"><Trash2 className="h-4 w-4" />{deletingServer ? 'Deleting…' : 'Delete server'}</button></section>}

              {activeTab === 'channels' && <div className="space-y-4"><div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4"><h4 className="text-sm font-black text-white">Channels & access</h4><p className="text-xs text-slate-400 mt-1">Choose which server roles can see each channel.</p></div>{channels.map((channel) => <div key={channel.id} className="rounded-xl border border-[#262633] bg-[#0d0d12] p-4"><div className="flex items-center justify-between"><div className="flex items-center gap-2 text-sm font-bold text-white">{getChannelIcon(channel.type)}{channel.name}</div><span className="text-[10px] text-slate-500">{channel.type}</span></div><div className="mt-3 grid grid-cols-2 gap-2">{roles.map((role) => <label key={role.id} className="flex items-center gap-2 text-xs text-slate-300"><input type="checkbox" checked={!!channel.allowed_roles?.includes(role.name)} onChange={(e) => handleChannelRoleAccess(channel, role.name, e.target.checked)} />{role.name}</label>)}</div><p className="mt-2 text-[10px] text-slate-500">No selected roles means every server member can view it.</p></div>)}<button type="button" onClick={() => setShowCreateModal(true)} className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-sm font-bold text-white">Create a channel</button></div>}

              {activeTab === 'expressions' && canManageExpressions && <div className="space-y-5"><div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5"><p className="text-[10px] font-black uppercase tracking-[0.2em] text-indigo-300">Server expressions</p><h3 className="mt-2 text-xl font-black text-white">Emoji & stickers</h3><p className="mt-1 text-xs text-slate-400">Add custom artwork for members to use in this server. PNG, GIF or WebP, up to 512 KB.</p></div><form onSubmit={handleExpressionUpload} className="grid grid-cols-1 gap-3 rounded-2xl border border-white/[0.08] bg-black/20 p-4 sm:grid-cols-[1fr_150px_1fr_auto] sm:items-end"><label className="text-xs font-bold text-slate-400">Name<input value={expressionName} onChange={(event) => setExpressionName(event.target.value)} required maxLength={32} placeholder="happy_cat" className="mt-2 w-full rounded-xl border border-white/10 bg-[#0d0d12] px-3 py-3 text-sm text-white" /></label><label className="text-xs font-bold text-slate-400">Type<select value={expressionKind} onChange={(event) => setExpressionKind(event.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-[#0d0d12] px-3 py-3 text-sm text-white"><option value="emoji">Emoji</option><option value="sticker">Sticker</option></select></label><label className="text-xs font-bold text-slate-400">Image<input type="file" accept="image/png,image/gif,image/webp" onChange={(event) => setExpressionFile(event.target.files?.[0] || null)} required className="mt-2 w-full rounded-xl border border-white/10 bg-[#0d0d12] px-3 py-2 text-xs text-slate-300" /></label><button type="submit" disabled={uploading} className="rounded-xl bg-indigo-600 px-4 py-3 text-xs font-black text-white disabled:opacity-50">{uploading ? 'Uploading…' : 'Add expression'}</button></form><div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{expressions.map((expression) => <div key={expression.id} className="group rounded-2xl border border-white/[0.08] bg-[#10121a] p-3"><div className="flex h-28 items-center justify-center rounded-xl bg-black/20"><img src={expression.url} alt={expression.name} className="max-h-24 max-w-full object-contain" /></div><div className="mt-3 flex items-center justify-between gap-2"><div className="min-w-0"><p className="truncate text-sm font-bold text-white">:{expression.name}:</p><p className="text-[10px] capitalize text-slate-500">{expression.kind}</p></div><button type="button" onClick={() => handleDeleteExpression(expression)} title="Remove" className="rounded-lg p-2 text-slate-500 hover:bg-rose-500/10 hover:text-rose-300"><Trash2 className="h-4 w-4" /></button></div></div>)}</div>{!expressions.length && <p className="rounded-xl border border-dashed border-white/10 p-8 text-center text-xs text-slate-500">No custom emoji or stickers yet.</p>}</div>}

              {activeTab === 'channels' && canManageChannels && <div className="space-y-3">{channels.map((channel) => <div key={`settings-${channel.id}`} className="grid grid-cols-1 md:grid-cols-[1fr_180px] gap-3 rounded-xl border border-white/[0.07] bg-black/20 p-4"><label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{channel.name} · topic<input key={`${channel.id}-topic-${channel.topic || ''}`} defaultValue={channel.topic || ''} maxLength={120} onBlur={(e) => e.target.value !== (channel.topic || '') && updateChannelSettings(channel, { topic: e.target.value.trim() || null })} placeholder="Set a channel topic" className="mt-2 w-full rounded-lg border border-white/10 bg-[#0d0d12] px-3 py-2 text-xs normal-case text-white" /></label><label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Slow mode<select value={channel.slowmode_seconds || 0} onChange={(e) => updateChannelSettings(channel, { slowmode_seconds: Number(e.target.value) })} className="mt-2 w-full rounded-lg border border-white/10 bg-[#0d0d12] px-3 py-2 text-xs text-white">{[0, 5, 10, 15, 30, 60, 300, 600].map((seconds) => <option key={seconds} value={seconds}>{seconds ? `${seconds} seconds` : 'Off'}</option>)}</select></label></div>)}</div>}

              {activeTab === 'channels' && canManageChannels && <div className="space-y-3">{channels.map((channel) => <div key={`organization-${channel.id}`} className="grid grid-cols-1 md:grid-cols-2 gap-3 rounded-xl border border-white/[0.07] bg-black/20 p-4"><label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Channel name<input key={`${channel.id}-name-${channel.name}`} defaultValue={channel.name} maxLength={50} onBlur={(e) => { const name = e.target.value.trim().toLowerCase().replace(/\s+/g, '-'); if (name && name !== channel.name) updateChannelSettings(channel, { name }); }} className="mt-2 w-full rounded-lg border border-white/10 bg-[#0d0d12] px-3 py-2 text-xs normal-case text-white" /></label><label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Category<input key={`${channel.id}-category-${channel.category || ''}`} defaultValue={channel.category || 'General'} maxLength={40} onBlur={(e) => { const category = e.target.value.trim() || 'General'; if (category !== (channel.category || 'General')) updateChannelSettings(channel, { category }); }} className="mt-2 w-full rounded-lg border border-white/10 bg-[#0d0d12] px-3 py-2 text-xs normal-case text-white" /></label></div>)}</div>}

              {activeTab === 'roles' && canManageRoles && (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-[10px] uppercase tracking-[0.2em] text-indigo-300 font-black">People & access</p><h2 className="mt-2 text-2xl font-black text-white">Server roles</h2><p className="mt-1 text-xs text-slate-400">Organize members and control exactly what they can do.</p></div><button type="button" onClick={() => { setEditingRoleId(null); setNewRoleName(''); setNewRoleColor('#5865f2'); setNewRoleEmoji('🎭'); setSelectedRolePermissions(DEFAULT_PERMISSIONS); setRoleEditorOpen(true); }} className="rounded-xl bg-indigo-600 px-4 py-3 text-xs font-black text-white shadow-lg shadow-indigo-950/40 hover:bg-indigo-500"><Plus className="mr-1 inline h-4 w-4" /> Create role</button></div>

                  {roleEditorOpen && <form onSubmit={(event) => editingRoleId ? (event.preventDefault(), handleSaveRolePermissions(roles.find((role) => role.id === editingRoleId))) : handleCreateRole(event)} className="space-y-6 rounded-2xl border border-indigo-400/20 bg-[#11131c] p-5 sm:p-7 shadow-2xl shadow-black/20">
                    <div className="flex items-start justify-between"><div><p className="text-[10px] font-black uppercase tracking-[0.18em] text-indigo-300">Role editor</p><h3 className="mt-1 text-xl font-black text-white">{editingRoleId ? 'Edit role' : 'Create a role'}</h3></div><button type="button" onClick={() => { setRoleEditorOpen(false); setEditingRoleId(null); }} className="rounded-lg p-2 text-slate-500 hover:bg-white/5 hover:text-white"><X className="h-5 w-5" /></button></div>
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_90px_90px]">
                      <label className="text-xs font-bold text-slate-400">Role name<input value={newRoleName} onChange={(e) => setNewRoleName(e.target.value)} required maxLength={32} placeholder="e.g. Event host" className="mt-2 w-full rounded-xl border border-white/10 bg-[#090b11] px-4 py-3 text-sm text-white outline-none focus:border-indigo-400" /></label>
                      <div className="relative text-xs font-bold text-slate-400">Role emoji<button type="button" onClick={() => setShowRoleEmojiPicker((open) => !open)} className="mt-2 flex h-11 w-full items-center justify-center rounded-xl border border-white/10 bg-[#090b11] text-2xl text-white">{newRoleEmoji}</button>{showRoleEmojiPicker && <div className="absolute right-0 top-full z-50 mt-2 w-[min(360px,80vw)] rounded-xl border border-white/10 bg-[#1e1f26] p-3 shadow-2xl"><EmojiPicker onSelect={(emoji) => { setNewRoleEmoji(emoji); setShowRoleEmojiPicker(false); }} /></div>}</div>
                      <label className="text-xs font-bold text-slate-400">Color<input type="color" value={newRoleColor} onChange={(e) => setNewRoleColor(e.target.value)} className="mt-2 h-11 w-full cursor-pointer rounded-xl border border-white/10 bg-[#090b11] p-1" /></label>
                    </div>
                    <div><p className="mb-2 text-[10px] font-black uppercase tracking-wider text-slate-500">Start from a preset</p><div className="flex flex-wrap gap-2">{['Basic', 'Moderator', 'High access', ...(isAdmin ? ['Administrator'] : [])].map((preset) => <button key={preset} type="button" onClick={() => applyRolePreset(preset)} className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-bold text-slate-300 hover:border-indigo-400/40 hover:bg-indigo-500/10 hover:text-white">{preset}</button>)}</div></div>
                    <div className="space-y-4">{PERMISSION_SECTIONS.map((section) => <section key={section.title} className="overflow-hidden rounded-xl border border-white/[0.07] bg-[#0b0d13]"><h4 className="border-b border-white/[0.06] px-4 py-3 text-xs font-black uppercase tracking-wider text-slate-300">{section.title}</h4><div className="divide-y divide-white/[0.04]">{section.keys.map((permission) => { const allowed = isAdmin || activeRolePermissions[permission]; const enabled = !!roleDraftPermissions[permission]; return <div key={permission} className="flex items-center justify-between gap-4 px-4 py-3"><div><p className={`text-xs font-bold capitalize ${allowed ? 'text-slate-200' : 'text-slate-600'}`}>{permission.replaceAll('_', ' ').toLowerCase()}</p><p className="mt-0.5 text-[10px] text-slate-500">{permission === 'ADMINISTRATOR' ? 'Grants every server permission.' : `Allow this role to ${permission.replaceAll('_', ' ').toLowerCase()}.`}</p></div><button type="button" role="switch" aria-checked={enabled} disabled={!allowed} onClick={() => setRoleDraftPermissions((current) => ({ ...current, [permission]: !current[permission] }))} className={`relative h-5 w-9 shrink-0 rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${enabled ? 'bg-indigo-500' : 'bg-slate-700'}`}><span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${enabled ? 'translate-x-[18px]' : 'translate-x-0.5'}`} /></button></div>; })}</div></section>)}</div>
                    <div className="flex flex-wrap justify-end gap-2 border-t border-white/[0.07] pt-4"><button type="button" onClick={() => { setRoleEditorOpen(false); setEditingRoleId(null); }} className="rounded-xl px-4 py-3 text-xs font-bold text-slate-400 hover:bg-white/5">Cancel</button><button type="submit" className="rounded-xl bg-indigo-600 px-5 py-3 text-xs font-black text-white hover:bg-indigo-500">{editingRoleId ? 'Save role' : 'Create role'}</button></div>
                  </form>}

                  <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#10121a]"><div className="grid grid-cols-[1fr_100px_100px_90px] gap-3 border-b border-white/[0.07] px-4 py-3 text-[10px] font-black uppercase tracking-wider text-slate-500"><span>Role</span><span>Members</span><span>Color</span><span>Actions</span></div>{roles.length ? roles.map((role) => <div key={role.id} className="grid grid-cols-[1fr_100px_100px_90px] items-center gap-3 border-b border-white/[0.04] px-4 py-3 last:border-0 hover:bg-white/[0.025]"><button type="button" onClick={() => { setEditingRoleId(role.id); setNewRoleName(role.name); setNewRoleColor(role.color || '#5865f2'); setNewRoleEmoji(role.emoji || '🎭'); setEditingRolePermissions({ ...DEFAULT_PERMISSIONS, ...(role.permissions || {}) }); setRoleEditorOpen(true); }} className="flex min-w-0 items-center gap-3 text-left"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-lg" style={{ backgroundColor: `${role.color || '#5865f2'}22` }}>{role.emoji || '🎭'}</span><span className="truncate text-sm font-bold" style={{ color: role.color || '#e5e7eb' }}>{role.name}</span></button><span className="text-xs text-slate-400">{membersList.filter((member) => member.role === role.name).length}</span><span className="flex items-center gap-2 text-[10px] text-slate-400"><i className="h-3 w-3 rounded-full" style={{ backgroundColor: role.color || '#5865f2' }} />{role.color || '#5865f2'}</span><div className="flex items-center justify-end gap-1"><button type="button" onClick={() => { setEditingRoleId(role.id); setNewRoleName(role.name); setNewRoleColor(role.color || '#5865f2'); setNewRoleEmoji(role.emoji || '🎭'); setEditingRolePermissions({ ...DEFAULT_PERMISSIONS, ...(role.permissions || {}) }); setRoleEditorOpen(true); }} title="Edit role" className="rounded-lg p-2 text-slate-500 hover:bg-indigo-500/10 hover:text-indigo-200"><Edit2 className="h-4 w-4" /></button><button type="button" onClick={() => handleDeleteRole(role)} title="Delete role" className="rounded-lg p-2 text-slate-500 hover:bg-rose-500/10 hover:text-rose-300"><Trash2 className="h-4 w-4" /></button></div></div>) : <p className="p-8 text-center text-xs text-slate-500">No custom roles yet. Create one to get started.</p>}</div>
                </div>
              )}

              {activeTab === 'safety' && canManageServer && <div className="space-y-5"><div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5"><p className="text-[10px] font-black uppercase tracking-[0.2em] text-amber-300">Trust & safety</p><h3 className="mt-2 text-xl font-black text-white">Protect your community</h3><p className="mt-1 text-xs text-slate-400">Set server-wide controls for links, invites, and moderation.</p></div><label className="flex items-center justify-between gap-5 rounded-2xl border border-white/[0.08] bg-black/20 p-5"><span><b className="block text-sm text-white">Restrict member invites</b><small className="mt-1 block text-xs text-slate-500">Only managers can create new invite links.</small></span><input type="checkbox" checked={hang?.settings?.allow_member_invites === false} onChange={(e) => updateSafetySetting('allow_member_invites', !e.target.checked)} /></label><label className="flex items-center justify-between gap-5 rounded-2xl border border-white/[0.08] bg-black/20 p-5"><span><b className="block text-sm text-white">Block external links</b><small className="mt-1 block text-xs text-slate-500">Members cannot post links in server chat.</small></span><input type="checkbox" checked={!!hang?.settings?.filter_links} onChange={(e) => updateSafetySetting('filter_links', e.target.checked)} /></label><label className="flex items-center justify-between gap-5 rounded-2xl border border-white/[0.08] bg-black/20 p-5"><span><b className="block text-sm text-white">Require rules acknowledgement</b><small className="mt-1 block text-xs text-slate-500">Stores the community onboarding preference.</small></span><input type="checkbox" checked={!!hang?.settings?.require_rules_acknowledgement} onChange={(e) => updateSafetySetting('require_rules_acknowledgement', e.target.checked)} /></label><label className="block rounded-2xl border border-white/[0.08] bg-black/20 p-5"><span><b className="block text-sm text-white">Membership verification</b><small className="mt-1 block text-xs text-slate-500">Choose the level of account verification expected.</small></span><select value={hang?.settings?.verification_level || 'basic'} onChange={(e) => updateSafetySetting('verification_level', e.target.value)} className="mt-4 w-full rounded-xl border border-white/10 bg-[#0d0d12] px-4 py-3 text-sm text-white"><option value="basic">Basic · signed in</option><option value="verified">Verified email</option><option value="established">Established account</option></select></label></div>}

              {activeTab === 'invites' && <div className="space-y-5"><div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5"><p className="text-[10px] font-black uppercase tracking-[0.2em] text-indigo-300">Access links</p><h3 className="mt-2 text-xl font-black text-white">Invite people</h3><p className="mt-1 text-xs text-slate-400">Generate expiring links, limit their uses, or revoke old links.</p></div><div className="grid grid-cols-1 md:grid-cols-3 gap-3 rounded-2xl border border-white/[0.08] bg-black/20 p-4"><label className="text-xs font-bold text-slate-400">Expires after<select value={inviteExpiryHours} onChange={(e) => setInviteExpiryHours(e.target.value)} className="mt-2 w-full rounded-lg border border-white/10 bg-[#0d0d12] p-2.5 text-white"><option value="24">24 hours</option><option value="168">7 days</option><option value="720">30 days</option><option value="0">Never</option></select></label><label className="text-xs font-bold text-slate-400">Maximum uses<input type="number" min="0" value={inviteMaxUses} onChange={(e) => setInviteMaxUses(e.target.value)} placeholder="Unlimited" className="mt-2 w-full rounded-lg border border-white/10 bg-[#0d0d12] p-2.5 text-white" /></label><button type="button" onClick={() => handleCreateInviteCode('', { expiryHours: inviteExpiryHours, maxUses: inviteMaxUses })} className="self-end rounded-lg bg-indigo-600 px-4 py-3 text-xs font-black text-white hover:bg-indigo-500">Create & copy invite</button></div><div className="space-y-2">{invitesList.map((invite) => <div key={invite.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-black/20 p-4"><div><p className="font-mono text-sm font-bold text-white">{invite.code}</p><p className="mt-1 text-[10px] text-slate-500">{invite.use_count || 0}{invite.max_uses ? ` / ${invite.max_uses} uses` : ' uses · unlimited'} · {invite.expires_at ? `expires ${new Date(invite.expires_at).toLocaleString()}` : 'never expires'}</p></div><div className="flex gap-2"><button onClick={() => navigator.clipboard.writeText(`${window.location.origin}/invite/${invite.code}`)} className="rounded-lg bg-white/5 px-3 py-2 text-xs font-bold text-slate-300">Copy</button><button onClick={() => handleRevokeInvite(invite)} className="rounded-lg bg-rose-500/10 px-3 py-2 text-xs font-bold text-rose-300">Revoke</button></div></div>)}</div></div>}

              {activeTab === 'audit' && <div className="space-y-4"><div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5"><p className="text-[10px] font-black uppercase tracking-[0.2em] text-indigo-300">Server history</p><h3 className="mt-2 text-xl font-black text-white">Audit log</h3><p className="mt-1 text-xs text-slate-400">Recent role, channel, invite, and moderation changes.</p></div>{auditLogs.length ? auditLogs.map((entry) => <div key={entry.id} className="flex items-start gap-3 rounded-xl border border-white/[0.07] bg-black/20 p-4"><div className="mt-1 h-2 w-2 rounded-full bg-indigo-400" /><div className="min-w-0 flex-1"><p className="text-sm font-bold text-slate-200">{entry.action.replaceAll('_', ' ')}</p><p className="mt-1 text-xs text-slate-500">{entry.profiles?.username || 'Server member'} · {entry.target_type || 'server'} {entry.details?.name || entry.target_id || ''}</p></div><time className="text-[10px] text-slate-500">{new Date(entry.created_at).toLocaleString()}</time></div>) : <p className="rounded-xl border border-dashed border-white/10 p-8 text-center text-xs text-slate-500">No audit events yet.</p>}</div>}

              {activeTab === 'members' && (
                <div className="space-y-3">
                  <h4 className="text-xs font-black text-slate-400 uppercase tracking-wider">Server Members ({membersList.length})</h4>
                  <div className="space-y-2">
                    {membersList.map((m) => (
                      <div key={m.id} className="flex items-center justify-between bg-[#0d0d12] p-3 rounded-xl border border-[#262633]">
                        <div className="flex items-center gap-3">
                          <img src={m.avatar_url || defaultLogo} alt="avatar" className="w-8 h-8 rounded-full object-cover" />
                          <button type="button" onClick={() => navigate(`/hang/${hangId}/user/${m.id}`)} className="text-xs font-bold text-white hover:underline">{m.username || 'User'}</button>
                        </div>
                        {canManageRoles ? <select value={m.role || 'Member'} onChange={(e) => handleAssignRole(m.id, e.target.value)} className="bg-slate-800 text-slate-200 text-[10px] rounded px-2 py-1">{['Member', ...roles.map((r) => r.name)].map((role) => <option key={role}>{role}</option>)}</select> : <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 font-bold">{m.role || 'Member'}</span>}
                        {hasPermission('KICK_MEMBERS') && <button type="button" title="Kick member" onClick={() => handleMemberModeration(m, 'kick')} className="p-2 text-slate-500 hover:text-amber-300"><UserMinus className="w-4 h-4" /></button>}
                        {hasPermission('BAN_MEMBERS') && <button type="button" title="Ban member" onClick={() => handleMemberModeration(m, 'ban')} className="p-2 text-slate-500 hover:text-rose-400"><Ban className="w-4 h-4" /></button>}
                      </div>
                    ))}
                  </div>
                  {hasPermission('BAN_MEMBERS') && <div className="mt-8 space-y-3"><h4 className="text-xs font-black uppercase tracking-wider text-slate-400">Banned members ({bannedMembersList.length})</h4>{bannedMembersList.length ? bannedMembersList.map((member) => <div key={member.id} className="flex items-center justify-between rounded-xl border border-rose-500/10 bg-rose-500/[0.03] p-3"><span className="text-xs text-slate-200">{member.username || member.id}<span className="ml-2 text-[10px] text-slate-500">{member.reason}</span></span><button onClick={() => handleUnbanMember(member)} className="px-3 py-1.5 rounded-lg bg-white/5 text-xs font-bold text-slate-300 hover:text-white">Unban</button></div>) : <p className="text-xs text-slate-500">No server bans.</p>}</div>}
                </div>
              )}
            </div>
            </main>
          </div>
        </div>
      )}

      {isInVoice && voiceCallMinimized && !showServerSettings && (
        <section className="absolute bottom-4 right-4 z-[65] w-[min(260px,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border bg-[#11131c] shadow-[0_20px_65px_rgba(0,0,0,.65)]" style={{ borderColor: activeSpeakerColors.accent_color || '#5967ce' }} aria-label="Minimized voice call">
          <div className="relative h-40 overflow-hidden bg-gradient-to-br from-indigo-700 via-indigo-900 to-fuchsia-950" style={{ borderColor: activeSpeakerColors.accent_color || '#5967ce' }}>
            <div className="absolute -right-8 -top-10 h-36 w-36 rounded-full bg-fuchsia-400/20 blur-2xl" />
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/20 p-3">
              <img src={activeSpeaker?.avatar_url || defaultLogo} alt="" className={`h-16 w-16 rounded-full border-2 object-cover shadow-xl ${activeSpeakerId === activeSpeaker?.id ? 'border-white ring-4 ring-white/20' : 'border-white/50'}`} />
              <p className="max-w-full truncate text-sm font-black text-white drop-shadow">{activeSpeaker?.display_name || activeSpeaker?.username || (activeSpeaker?.id === user?.id ? 'You' : 'Waiting for someone')}</p>
              <span className="rounded-full bg-black/45 px-2.5 py-1 text-[9px] font-bold text-white/90">{activeSpeakerId === activeSpeaker?.id ? 'Speaking now' : `In ${connectedVoiceChannel?.name || 'voice'}`}</span>
            </div>
            <button type="button" title="Restore call" onClick={() => { if (connectedVoiceChannel) setActiveChannel(connectedVoiceChannel); setVoiceCallMinimized(false); }} className="absolute right-2 top-2 rounded-lg border border-white/15 bg-black/45 p-2 text-white backdrop-blur hover:bg-black/70"><Maximize2 className="h-4 w-4" /></button>
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-white/10 bg-[#11131c] p-2.5"><button type="button" onClick={() => { if (connectedVoiceChannel) setActiveChannel(connectedVoiceChannel); setVoiceCallMinimized(false); }} className="min-w-0 flex-1 truncate text-left text-[10px] font-bold text-slate-300">{hang?.name} · {connectedVoiceChannel?.name || 'Voice connected'}</button><button type="button" onClick={toggleMute} title={isMuted ? 'Unmute microphone' : 'Mute microphone'} className={`rounded-lg p-2 ${isMuted ? 'bg-rose-500/20 text-rose-200' : 'bg-white/[0.06] text-slate-200'}`}>{isMuted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}</button><button type="button" onClick={stopVoiceCall} title="Disconnect" className="rounded-lg bg-rose-500/15 p-2 text-rose-200 hover:bg-rose-500/25"><PhoneOff className="h-4 w-4" /></button></div>
        </section>
      )}

      {serverInfoOpen && <div className="absolute inset-0 z-[60] bg-black/75 flex items-center justify-center p-4"><div className="w-full max-w-md rounded-2xl border border-[#262633] bg-[#16161e] p-6"><div className="flex justify-between items-start"><div><h3 className="text-lg font-black text-white">{hang?.name || 'Server information'}</h3><p className="text-xs text-slate-400 mt-1">Server details</p></div><button onClick={() => setServerInfoOpen(false)}><X className="w-5 h-5" /></button></div><div className="mt-5 space-y-3 text-sm text-slate-300"><p><b>Created:</b> {hang?.created_at ? new Date(hang.created_at).toLocaleString() : 'Not available'}</p>{['Admin', 'Owner'].includes(userProfile?.role) && <p className="break-all"><b>Server ID:</b> {hang?.id}</p>}<p><b>Owner:</b> {membersList.find((member) => member.id === hang?.owner_id)?.username || hang?.owner_id || 'Not available'}</p><p><b>Members:</b> {membersList.length}</p><p><b>Channels:</b> {channels.length}</p></div>{hang?.owner_id === user?.id && <div className="mt-6 border-t border-white/10 pt-4"><p className="text-xs font-black text-amber-300">Transfer ownership</p><p className="mt-1 text-[11px] text-slate-400">Ownership and full server control move to the selected member.</p><select value={newOwnerId} onChange={(event) => setNewOwnerId(event.target.value)} className="mt-3 w-full rounded-xl border border-white/10 bg-[#0d0d12] px-3 py-3 text-sm text-white"><option value="">Choose a server member</option>{membersList.filter((member) => member.id !== user?.id).map((member) => <option key={member.id} value={member.id}>{member.username || 'Member'}</option>)}</select><button type="button" disabled={!newOwnerId} onClick={handleTransferOwnership} className="mt-3 w-full rounded-xl bg-amber-500 px-4 py-3 text-xs font-black text-black disabled:opacity-40">Transfer ownership</button></div>}</div></div>}

    </div>
  );
}
