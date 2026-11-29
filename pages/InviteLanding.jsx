import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import { playSound } from '../lib/soundEffects';
import { ShieldCheck, LogIn, X } from 'lucide-react';

export default function InviteLanding({ user }) {
  const { inviteCode } = useParams();
  const navigate = useNavigate();
  
  const [hang, setHang] = useState(null);
  const [memberCount, setMemberCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [inviteRecord, setInviteRecord] = useState(null);

  const defaultLogo = '/hangin-icon.png';
  const defaultBanner = "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=1000";

  useEffect(() => {
    fetchInviteDetails();
  }, [inviteCode]);

  const fetchInviteDetails = async () => {
    setLoading(true);
    try {
      let targetHangId = null;

      // 1. فحص ما إذا كان الرابط هو رابط خاص (Custom Vanity Code)
      const { data: customHang } = await supabase
        .from('hangs')
        .select('*')
        .eq('custom_invite_code', inviteCode)
        .maybeSingle();

      if (customHang) {
        setHang(customHang);
        targetHangId = customHang.id;
      } else {
        // 2. فحص كود الدعوة من جدول الدعوات
        const { data: inviteData } = await supabase
          .from('hang_invites')
          .select('*')
          .eq('code', inviteCode)
          .maybeSingle();

        if (inviteData) {
          if (inviteData.expires_at && new Date(inviteData.expires_at) <= new Date()) throw new Error('This invite link has expired.');
          if (inviteData.max_uses && Number(inviteData.use_count || 0) >= Number(inviteData.max_uses)) throw new Error('This invite link has reached its use limit.');
          setInviteRecord(inviteData);
          const { data: hangData } = await supabase
            .from('hangs')
            .select('*')
            .eq('id', inviteData.hang_id)
            .maybeSingle();
            
          setHang(hangData);
          targetHangId = hangData?.id;
        }
      }

      if (!targetHangId) {
        setError('رابط الدعوة هذا غير صالحة أو انتهت صلاحيته.');
      } else {
        // جلب عدد الأعضاء (اختياري)
        const { count } = await supabase.from('hang_members').select('id', { count: 'exact', head: true }).eq('hang_id', targetHangId);
        setMemberCount(count || 0);
      }
    } catch (err) {
      setError('حدث خطأ أثناء تحميل الدعوة');
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = async () => {
    if (!user) {
      // توجيه المستخدم لتسجيل الدخول إذا لم يكن مسجلاً
      navigate('/auth');
      return;
    }

    // الانتقال مباشرة للسيرفر
    if (hang) {
      try {
        const { data: banned } = await supabase.from('hang_bans').select('user_id').eq('hang_id', hang.id).eq('user_id', user.id).maybeSingle();
        if (banned) { setError('You are banned from this server.'); return; }
        const verificationLevel = hang.settings?.verification_level || 'basic';
        if (verificationLevel === 'verified' && !user.email_confirmed_at) { setError('Verify your email address before joining this server.'); return; }
        if (verificationLevel === 'established' && Date.now() - new Date(user.created_at).getTime() < 7 * 86400000) { setError('Your account must be at least 7 days old to join this server.'); return; }
        if (hang.settings?.require_rules_acknowledgement) {
          const { data: rulesChannel } = await supabase.from('channels').select('id').eq('hang_id', hang.id).eq('type', 'rules').limit(1).maybeSingle();
          const { data: rules } = rulesChannel ? await supabase.from('messages').select('content').eq('hang_id', hang.id).eq('channel_id', rulesChannel.id).order('created_at', { ascending: true }).limit(8) : { data: [] };
          const rulesText = (rules || []).map((item) => item.content).filter(Boolean).join('\n\n');
          if (!window.confirm(`Server rules${rulesText ? `:\n\n${rulesText}` : ': Please read the rules channel.'}\n\nDo you agree to follow these rules?`)) return;
        }
        const { data: existing } = await supabase.from('hang_members').select('id').eq('hang_id', hang.id).eq('user_id', user.id).maybeSingle();
        if (!existing) {
          const { error: joinError } = await supabase.from('hang_members').insert([{ hang_id: hang.id, user_id: user.id, role: 'Member' }]);
          if (joinError) throw joinError;
          playSound('join');
          if (inviteRecord) await supabase.from('hang_invites').update({ use_count: Number(inviteRecord.use_count || 0) + 1 }).eq('id', inviteRecord.id).eq('hang_id', hang.id);
        }
      } catch (joinError) { setError(joinError.message || 'Could not join this server.'); return; }
      navigate(`/hang/${hang.id}`);
    }
  };

  const handleDismiss = () => {
    navigate('/');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0d0d12] flex items-center justify-center text-white font-bold">
        جاري تحميل الدعوة... 🚀
      </div>
    );
  }

  if (error || !hang) {
    return (
      <div className="min-h-screen bg-[#0d0d12] flex flex-col items-center justify-center p-4 text-center text-slate-300">
        <div className="bg-[#16161e] border border-[#262633] p-8 rounded-3xl max-w-sm space-y-4 shadow-2xl">
          <X className="w-12 h-12 text-red-500 mx-auto" />
          <h2 className="text-xl font-black text-white">الدعوة غير صالحة</h2>
          <p className="text-xs text-slate-400">{error}</p>
          <button onClick={handleDismiss} className="w-full py-3 bg-slate-800 hover:bg-slate-700 text-white font-extrabold rounded-xl text-xs">
            العودة للرئيسية
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0d0d12] flex items-center justify-center p-4 relative overflow-hidden">
      
      {/* خلفية جمالية مموهة */}
      <div 
        className="absolute inset-0 bg-cover bg-center opacity-20 filter blur-xl scale-110"
        style={{ backgroundImage: `url(${hang.banner_url || defaultBanner})` }}
      />

      {/* بطاقة الدعوة الرئيسية */}
      <div className="bg-[#16161e] border border-[#262633] rounded-3xl w-full max-w-md overflow-hidden shadow-2xl relative z-10 flex flex-col">
        
        {/* البانر */}
        <div className="h-36 w-full bg-cover bg-center relative" style={{ backgroundImage: `url(${hang.banner_url || defaultBanner})` }}>
          <div className="absolute inset-0 bg-gradient-to-t from-[#16161e] via-transparent to-black/30" />
        </div>

        {/* معلومات السيرفر والأزراز */}
        <div className="px-6 pb-6 text-center -mt-12 flex flex-col items-center space-y-4">
          
          {/* لوجو السيرفر */}
          <div className="w-24 h-24 rounded-3xl bg-[#16161e] border-4 border-[#16161e] overflow-hidden flex items-center justify-center shadow-2xl">
            {hang.icon_url ? (
              <img src={hang.icon_url} alt="Server Icon" className="w-full h-full object-cover" />
            ) : (
              <span className="text-4xl">{hang.icon || '🎮'}</span>
            )}
          </div>

          <div className="space-y-1">
            <span className="text-[10px] font-extrabold text-purple-400 uppercase tracking-widest bg-purple-500/10 px-3 py-1 rounded-full border border-purple-500/20">
              دعوة للانضمام إلى الهانج
            </span>
            <h1 className="text-2xl font-black text-white pt-1">{hang.name}</h1>
            <p className="text-xs text-slate-400 font-medium">
              أنت مدعو للانضمام والتفاعل مع أعضاء هذا السيرفر!
            </p>
          </div>

          {/* الأزرار: Join & Dismiss */}
          <div className="w-full pt-4 space-y-2">
            <button 
              onClick={handleJoin}
              className="w-full py-3.5 bg-emerald-500 hover:bg-emerald-400 text-black font-black rounded-2xl text-sm transition-all shadow-lg flex items-center justify-center gap-2"
            >
              <span>Join Server</span>
            </button>

            <button 
              onClick={handleDismiss}
              className="w-full py-3 bg-[#262633] hover:bg-[#323244] text-slate-300 font-extrabold rounded-2xl text-xs transition-all"
            >
              Dismiss
            </button>
          </div>

        </div>

      </div>
    </div>
  );
}
