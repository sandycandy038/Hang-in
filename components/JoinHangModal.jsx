import React, { useState } from 'react';
import { supabase } from '../supabaseClient';
import { playSound } from '../lib/soundEffects';
import { useNavigate } from 'react-router-dom';
import { Link2, Sparkles, X } from 'lucide-react';

export default function JoinHangModal({ isOpen, onClose, onJoined }) {
  const [inviteInput, setInviteInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const navigate = useNavigate();

  if (!isOpen) return null;

  const handleJoin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) {
        throw new Error('You must be logged in to join a Hang.');
      }

      // استخراج الكود إذا تم إدخال رابط كامل أو كود فقط
      let code = inviteInput.trim();
      if (code.includes('/invite/')) {
        code = code.split('/invite/')[1];
      }

      if (!code) throw new Error('Please enter a valid invite code or link.');

      // 1. جلب الهانج من قاعدة البيانات عبر الكود
      let hang = null;
      let invite = null;
      const { data: directHang } = await supabase.from('hangs').select('*').or(`invite_code.eq.${code},custom_invite_code.eq.${code}`).maybeSingle();
      hang = directHang;
      if (!hang) {
        const { data: inviteData, error: inviteError } = await supabase.from('hang_invites').select('*').eq('code', code).maybeSingle();
        if (inviteError) throw inviteError;
        if (inviteData?.expires_at && new Date(inviteData.expires_at) <= new Date()) throw new Error('This invite link has expired.');
        if (inviteData?.max_uses && Number(inviteData.use_count || 0) >= Number(inviteData.max_uses)) throw new Error('This invite link has reached its use limit.');
        invite = inviteData;
        if (inviteData) {
          const { data: invitedHang, error: hangError } = await supabase.from('hangs').select('*').eq('id', inviteData.hang_id).maybeSingle();
          if (hangError) throw hangError;
          hang = invitedHang;
        }
      }
      if (!hang) throw new Error('Invalid invite code or server not found.');

      // 2. إضافة المستخدم إلى hang_members
      const { data: banned } = await supabase.from('hang_bans').select('user_id').eq('hang_id', hang.id).eq('user_id', session.user.id).maybeSingle();
      if (banned) throw new Error('You are banned from this server.');
      const verificationLevel = hang.settings?.verification_level || 'basic';
      if (verificationLevel === 'verified' && !session.user.email_confirmed_at) throw new Error('Verify your email address before joining this server.');
      if (verificationLevel === 'established' && Date.now() - new Date(session.user.created_at).getTime() < 7 * 86400000) throw new Error('Your account must be at least 7 days old to join this server.');
      if (hang.settings?.require_rules_acknowledgement) {
        const { data: rulesChannel } = await supabase.from('channels').select('id').eq('hang_id', hang.id).eq('type', 'rules').limit(1).maybeSingle();
        const { data: rules } = rulesChannel ? await supabase.from('messages').select('content').eq('hang_id', hang.id).eq('channel_id', rulesChannel.id).order('created_at', { ascending: true }).limit(8) : { data: [] };
        const rulesText = (rules || []).map((item) => item.content).filter(Boolean).join('\n\n');
        if (!window.confirm(`Server rules${rulesText ? `:\n\n${rulesText}` : ': Please read the rules channel.'}\n\nDo you agree to follow these rules?`)) return;
      }
      const { data: existing } = await supabase.from('hang_members').select('id').eq('hang_id', hang.id).eq('user_id', session.user.id).maybeSingle();
      let joinError = null;
      if (!existing) {
        const { error } = await supabase.from('hang_members').insert([{ hang_id: hang.id, user_id: session.user.id, role: 'Member' }]);
        joinError = error;
        if (!error && invite) await supabase.from('hang_invites').update({ use_count: Number(invite.use_count || 0) + 1 }).eq('id', invite.id).eq('hang_id', hang.id);
      }

      // إذا كان منضماً مسبقاً (Unique Error) نتجاهلها
      if (joinError && joinError.code !== '23505') {
        throw joinError;
      }

      if (onJoined) onJoined();
      if (!existing) playSound('join');
      onClose();
      navigate(`/hang/${hang.id}`);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-[#16161e] border border-[#262633] rounded-3xl p-6 w-full max-w-md shadow-2xl relative">
        <button 
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-400 hover:text-white p-1 rounded-full"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center mb-3">
            <Link2 className="w-6 h-6" />
          </div>
          <h3 className="text-xl font-black text-white">Join a Hang</h3>
          <p className="text-xs text-slate-400 mt-1">Enter an invite link or code below to join an existing Hang.</p>
        </div>

        {errorMsg && (
          <div className="mb-4 p-3 bg-red-950/60 border border-red-800 rounded-xl text-red-400 text-xs text-center font-bold">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleJoin} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-400 mb-1.5 uppercase">Invite Link or Code</label>
            <input 
              type="text"
              required
              placeholder="e.g. hng_8f9a2b OR https://.../invite/hng_8f9a2b"
              value={inviteInput}
              onChange={(e) => setInviteInput(e.target.value)}
              className="w-full px-4 py-3 bg-[#0d0d12] border border-[#262633] rounded-xl text-sm text-white placeholder-slate-600 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-indigo-600 text-white font-extrabold text-sm hover:bg-indigo-500 transition-all shadow-lg flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <Sparkles className="w-4 h-4" />
            <span>{loading ? 'Joining...' : 'Join Hang'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
