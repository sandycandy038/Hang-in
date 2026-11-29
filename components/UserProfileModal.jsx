function UserProfileModal({ isOpen, onClose, targetUser, currentUser, onOpenDM }) {
  const [showDropdown, setShowDropdown] = useState(false);
  const [copied, setCopied] = useState(false);
  const [friendshipData, setFriendshipData] = useState(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [profileData, setProfileData] = useState(null);

  const isSelf = currentUser?.id === targetUser?.id;

  useEffect(() => {
    if (!isOpen || !targetUser) return;

    const loadData = async () => {
      setLoadingStatus(true);
      try {
        // 1. جلب البيانات طازجة دائماً من Supabase (للصفحة الشخصية وللآخرين)
        const { data: fetchedProfile, error: profileErr } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', targetUser.id)
          .single();

        if (!profileErr && fetchedProfile) {
          setProfileData(fetchedProfile);
        } else {
          setProfileData(targetUser);
        }

        // 2. جلب حالة الصداقة (إذا لم يكن البروفايل شخصياً)
        if (currentUser && currentUser.id !== targetUser.id) {
          const { data: friendship } = await supabase
            .from('friendships')
            .select('*')
            .or(`user_id.eq.${currentUser.id},friend_id.eq.${currentUser.id}`)
            .or(`user_id.eq.${targetUser.id},friend_id.eq.${targetUser.id}`)
            .maybeSingle();

          setFriendshipData(friendship || null);
        }
      } catch (err) {
        console.error('Error loading modal profile:', err);
      } finally {
        setLoadingStatus(false);
      }
    };

    loadData();
  }, [isOpen, targetUser?.id, currentUser?.id]); // 👈 ربط الـ Hook بـ ID لضمان إعادة الجلب عند التبديل

  if (!isOpen || !targetUser) return null;

  // دمج البيانات المجلوبة مع التفضيل للبيانات الطازجة
  const user = profileData || targetUser;
  const username = user?.username || user?.display_name || user?.full_name || 'Gamer';
  const displayName = user?.full_name || user?.display_name || user?.username || 'Gamer';
  const profileVisibility = user?.social_links?.profile_visibility || {};
  const canSeeProfileField = (field) => currentUser?.id === user?.id || profileVisibility[field] === 'everyone' || (profileVisibility[field] === 'friends' && friendshipData?.status === 'accepted');
  const customTitle = user?.custom_title || user?.role || 'Member';
  const pronouns = user?.pronouns || '';
  
  // 📌 فحص حقل الملاحظة بجميع المسميات الاحتمالية
  const statusNote = canSeeProfileField('mood') ? user?.status_note || user?.note || user?.custom_status || user?.status_text || '' : '';

  // 🎨 فحص دقيق للون الثيم
  const rawColor = user?.accent_color || user?.theme_color || user?.color;
  const themeColor = (typeof rawColor === 'string' && rawColor.trim().startsWith('#'))
    ? rawColor.trim() 
    : '#6366f1'; // اللون الافتراضي (البنفسجي)

  const joinedDate = user?.created_at 
    ? new Date(user.created_at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
    : 'Recently';

  const handleCopyUsername = () => {
    navigator.clipboard.writeText(`@${username.toLowerCase().replace(/\s+/g, '')}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    setShowDropdown(false);
  };

  const handleAddFriend = async () => {
    if (!currentUser || !targetUser) return;
    setLoadingStatus(true);
    try {
      const { data, error } = await supabase
        .from('friendships')
        .insert([{ user_id: currentUser.id, friend_id: targetUser.id, status: 'pending' }])
        .select()
        .single();

      if (!error && data) setFriendshipData(data);
    } catch (err) {
      console.error('Error sending friend request:', err);
    } finally {
      setLoadingStatus(false);
    }
  };

  const handleAcceptFriend = async () => {
    if (!friendshipData) return;
    setLoadingStatus(true);
    try {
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
    setLoadingStatus(true);
    try {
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

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      
      {/* البطاقة الرئيسية */}
      <div className="w-full max-w-sm bg-slate-900 rounded-3xl overflow-hidden shadow-2xl relative text-white border border-slate-800">
        
        {/* 🎨 البانير العلوي - يتعرف على صورة البانير أو يتلون بلون الثيم الخاص بالمستخدم */}
        <div
          className="h-32 w-full relative transition-all duration-300"
          style={{
            backgroundColor: themeColor,
            backgroundImage: user?.banner_url ? `url(${user.banner_url})` : undefined,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        >
          {/* أزرار الإغلاق والخيارات */}
          <div className="absolute top-3 right-3 flex items-center gap-2 z-10">
            {!isSelf && (
              <div className="relative">
                <button
                  onClick={() => setShowDropdown(!showDropdown)}
                  className="p-2 rounded-full bg-black/40 hover:bg-black/60 text-white backdrop-blur-md transition-all"
                >
                  <MoreVertical className="w-4 h-4" />
                </button>

                {showDropdown && (
                  <div className="absolute right-0 mt-2 w-48 bg-slate-800 border border-slate-700 rounded-2xl shadow-xl py-2 z-20 text-xs space-y-1">
                    <button
                      onClick={handleCopyUsername}
                      className="w-full px-4 py-2 hover:bg-white/10 flex items-center gap-2 text-slate-200 text-left transition-colors"
                    >
                      {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                      <span>{copied ? 'Copied Tag!' : 'Copy Username'}</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            <button
              onClick={onClose}
              className="p-2 rounded-full bg-black/40 hover:bg-black/60 text-white backdrop-blur-md transition-all"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 👤 محتوى البروفايل */}
        <div className="px-6 pb-6 relative">
          
          <div className="-mt-12 mb-3 flex items-end justify-between">
            {/* 🟡 الصورة الدائرية */}
            <div className="w-24 h-24 rounded-full border-4 border-slate-900 overflow-hidden shadow-xl bg-slate-800 relative">
              {user.avatar_url ? (
                <img src={user.avatar_url} alt={username} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-3xl">⚔️</div>
              )}
              {canSeeProfileField('status') && <div className="absolute bottom-1 right-1 w-4 h-4 rounded-full border-2 border-slate-900" style={{ backgroundColor: ({ online: '#43b581', idle: '#faa61a', dnd: '#f04747', offline: '#747f8d' })[user?.social_links?.presence_status || 'online'] }} />}
            </div>

            {/* شارة اللقب متأثرة بلون ثيم المستخدم */}
            <div 
              className="px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 border border-white/10 shadow-sm"
              style={{ 
                backgroundColor: `${themeColor}33`, 
                color: themeColor !== '#6366f1' ? themeColor : '#a5b4fc' 
              }}
            >
              <Award className="w-3 h-3" />
              <span>{customTitle}</span>
            </div>
          </div>

          {/* الاسم واسم المستخدم */}
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-xl font-bold truncate text-white">{displayName}</h3>
            {pronouns && (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 font-medium border border-slate-700">
                {pronouns}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400 font-medium">@{username.toLowerCase().replace(/\s+/g, '')}</p>

          {/* 📌 الملاحظة (Note) */}
          <div className="mt-3.5 p-3 rounded-2xl bg-slate-800/80 border border-slate-700/60 flex items-start gap-2.5">
            <StickyNote className="w-4 h-4 text-amber-400 mt-0.5 flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <span className="text-[9px] uppercase font-bold text-amber-400/80 tracking-wider block mb-0.5">Note</span>
              <p className="text-xs italic text-slate-200 leading-snug">
                {statusNote ? statusNote : 'No note set.'}
              </p>
            </div>
          </div>

          {/* نبذة عني (Bio) */}
          <div className="mt-3 p-3 rounded-2xl bg-slate-800/40 border border-slate-800 space-y-1">
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">About Me</span>
            <p className="text-xs text-slate-300 leading-relaxed">
              {user.bio || 'No bio provided yet.'}
            </p>
          </div>

          {/* تاريخ الانضمام */}
          <div className="mt-3 flex items-center gap-2 text-xs text-slate-400 font-medium">
            <Calendar className="w-3.5 h-3.5" />
            <span>Joined {joinedDate}</span>
          </div>

          {/* الأزرار التفاعلية */}
          {!isSelf && (
            <div className="flex items-center gap-2 mt-5">
              {friendshipData?.status === 'accepted' ? (
                <button
                  onClick={handleDeclineOrRemoveFriend}
                  disabled={loadingStatus}
                  className="flex-1 py-3 px-3 rounded-2xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 hover:bg-rose-500/20 hover:text-rose-400 hover:border-rose-500/30"
                >
                  <UserCheck className="w-4 h-4" />
                  <span>Friends</span>
                </button>
              ) : friendshipData?.status === 'pending' ? (
                friendshipData.user_id === currentUser.id ? (
                  <button
                    onClick={handleDeclineOrRemoveFriend}
                    disabled={loadingStatus}
                    className="flex-1 py-3 px-3 rounded-2xl font-bold text-xs flex items-center justify-center gap-1.5 border border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-rose-500/20 hover:text-rose-400 transition-all"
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
                  className="flex-1 py-3 px-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all shadow-md active:scale-95"
                >
                  <UserPlus className="w-4 h-4 text-white" />
                  <span className="text-white font-bold">Add Friend</span>
                </button>
              )}

              <button
                onClick={() => {
                  if (onOpenDM) onOpenDM(user);
                  onClose();
                }}
                className="flex-1 py-3 px-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all shadow-md active:scale-95"
              >
                <MessageSquare className="w-4 h-4 text-white" />
                <span className="text-white font-bold">Message</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
