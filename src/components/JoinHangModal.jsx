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
      const { data: hang, error: resolveError } = await supabase.rpc('resolve_hang_invite', { p_code: code });
      if (resolveError) throw resolveError;
      const { data: existing } = await supabase.from('hang_members').select('id').eq('hang_id', hang.id).eq('user_id', session.user.id).maybeSingle();
      const requiresRules = !!hang.settings?.require_rules_acknowledgement;
      const rulesAcknowledged = !requiresRules || window.confirm(`Server rules${hang.rules_text ? `:\n\n${hang.rules_text}` : ': Please read the rules channel.'}\n\nDo you agree to follow these rules?`);
      if (!rulesAcknowledged) return;
      const { error: joinError } = await supabase.rpc('redeem_hang_invite', { p_code: code, p_rules_acknowledged: true });
      if (joinError) throw joinError;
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
