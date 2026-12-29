import React, { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../supabaseClient';
import { Sparkles, Lock, Mail, User, Shield, ArrowRight, Eye, EyeOff } from 'lucide-react';
import TurnstileCaptcha from '../components/TurnstileCaptcha';

const COMMUNITY_GOAL = 50000;
const TURNSTILE_CONFIGURED = Boolean(import.meta.env.VITE_TURNSTILE_SITE_KEY);

export default function Auth({ onLoginSuccess }) {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [username, setUsername] = useState('');
  const [role, setRole] = useState('Member'); // Member, Mod, Admin, Owner
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [captchaToken, setCaptchaToken] = useState('');
  const captchaTokenRef = useRef('');
  const [captchaResetKey, setCaptchaResetKey] = useState(0);
  const [userCount, setUserCount] = useState(null);

  const loadUserCount = useCallback(async () => {
    const { data, error } = await supabase.rpc('get_signup_user_count');
    if (!error && data !== null) setUserCount(Number(data));
  }, []);

  useEffect(() => {
    void loadUserCount();
    const timer = window.setInterval(loadUserCount, 30000);
    return () => window.clearInterval(timer);
  }, [loadUserCount]);

  const logoUrl = '/hangin-icon.png';

  const handleAuth = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');

    const submittedCaptchaToken = captchaTokenRef.current || captchaToken;
    if (!TURNSTILE_CONFIGURED || !submittedCaptchaToken) {
      setErrorMsg('Complete the CAPTCHA challenge before continuing.');
      setLoading(false);
      return;
    }

    try {
      if (isSignUp) {
        // 1. إنشاء حساب جديد في Auth مع حظر الاعتماد على الإيميل لليوزر نيم
        const finalUsername = username.trim() || `Gamer_${Math.floor(1000 + Math.random() * 9000)}`;

        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            captchaToken: submittedCaptchaToken,
            data: {
              username: finalUsername,
              role: role
            }
          }
        });

        if (error) throw error;

        // 2. إضافة بيانات البروفايل والرتبة في جدول profiles
        if (data.user) {
          const { error: profileError } = await supabase
            .from('profiles')
            .upsert([
              {
                id: data.user.id,
                username: finalUsername,
                role: role,
                avatar_url: logoUrl,
                stars_count: role === 'Owner' ? 100 : role === 'Admin' ? 50 : 10
              }
            ]);

          if (profileError) console.error("Profile creation error:", profileError);

          // إغلاق شاشة التسجيل فوراً والانتقال للتطبيق بنجاح 🚀
          if (onLoginSuccess) {
            onLoginSuccess(data.user);
          }
        }

      } else {
        // تسجيل الدخول
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
          options: { captchaToken: submittedCaptchaToken },
        });

        if (error) throw error;

        // إغلاق شاشة التسجيل فوراً عند نجاح تسجيل الدخول 🚀
        if (onLoginSuccess) {
          onLoginSuccess(data.user);
        }
      }
    } catch (err) {
      setErrorMsg(err.message || 'Authentication failed. Please try again.');
    } finally {
      setLoading(false);
      captchaTokenRef.current = '';
      setCaptchaToken('');
      setCaptchaResetKey((value) => value + 1);
    }
  };

  return (
    <div className="min-h-screen bg-[#0d0d12] text-white flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#16161e] border border-[#262633] rounded-3xl p-8 shadow-2xl relative overflow-hidden">
        
        {/* Glow Header */}
        <div className="absolute -top-12 -left-12 w-32 h-32 bg-slate-700/20 rounded-full blur-3xl pointer-events-none" />

        {/* Logo & Header */}
        <div className="flex flex-col items-center text-center mb-8">
          <div className="w-20 h-20 rounded-full border-2 border-slate-600 bg-[#0d0d12] p-1 overflow-hidden shadow-xl mb-4">
            <img src={logoUrl} alt="HangIn Raccoon Logo" className="h-full w-full rounded-full object-contain brightness-0 invert" />
          </div>
          <h2 className="text-2xl font-black tracking-wide">
            {isSignUp ? 'Join HangIn Network' : 'Welcome Back!'}
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            {isSignUp ? 'Create your Raccoon Profile and choose your role' : 'Enter your details to access your dashboard'}
          </p>
        </div>

        <div className="mb-5 rounded-xl border border-indigo-300/15 bg-indigo-300/[0.05] px-4 py-3 text-center">
          <p className="text-xs font-bold text-indigo-100">Join our 50,000 member community</p>
          <p className="mt-1 text-[11px] text-slate-400">{userCount === null ? 'Loading member count…' : `${new Intl.NumberFormat().format(userCount)} / ${new Intl.NumberFormat().format(COMMUNITY_GOAL)} accounts joined`}</p>
        </div>

        {errorMsg && (
          <div className="mb-4 p-3 rounded-xl bg-red-950/60 border border-red-800 text-red-400 text-xs text-center font-bold">
            {errorMsg}
          </div>
        )}

        {/* Auth Form */}
        <form onSubmit={handleAuth} className="space-y-4">
          
          {isSignUp && (
            <>
              {/* Username Input */}
              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1.5 uppercase">Username</label>
                <div className="relative">
                  <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                  <input 
                    type="text"
                    required
                    placeholder="e.g. RaccoonMaster"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 bg-[#0d0d12] border border-[#262633] rounded-xl text-sm text-white placeholder-slate-600 focus:outline-none focus:border-slate-500"
                  />
                </div>
              </div>

              {/* Role Selection */}
              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1.5 uppercase">Choose Role</label>
                <div className="relative">
                  <Shield className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                  <select 
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 bg-[#0d0d12] border border-[#262633] rounded-xl text-sm text-white focus:outline-none focus:border-slate-500 appearance-none"
                  >
                    <option value="Member">Member (عضو)</option>
                    <option value="Mod">Mod (مشرف)</option>
                    <option value="Admin">Admin (مدير)</option>
                    <option value="Owner">Owner (مالك هانج)</option>
                  </select>
                </div>
              </div>
            </>
          )}

          {/* Email Input */}
          <div>
            <label className="block text-xs font-bold text-slate-400 mb-1.5 uppercase">Email Address</label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input 
                type="email"
                required
                placeholder="name@domain.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-[#0d0d12] border border-[#262633] rounded-xl text-sm text-white placeholder-slate-600 focus:outline-none focus:border-slate-500"
              />
            </div>
          </div>

          {/* Password Input */}
          <div>
            <label className="block text-xs font-bold text-slate-400 mb-1.5 uppercase">Password</label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input 
                type={showPassword ? 'text' : 'password'}
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-10 pr-12 py-2.5 bg-[#0d0d12] border border-[#262633] rounded-xl text-sm text-white placeholder-slate-600 focus:outline-none focus:border-slate-500"
              />
              <button type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400">
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <TurnstileCaptcha onToken={setCaptchaToken} onTokenRef={captchaTokenRef} resetKey={captchaResetKey} />

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading || !TURNSTILE_CONFIGURED || !captchaToken}
            className="w-full py-3 mt-2 rounded-xl bg-slate-200 text-black font-extrabold text-sm hover:bg-white transition-all shadow-lg flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <span>{loading ? 'Processing...' : (isSignUp ? 'Create Account' : 'Sign In')}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {/* Toggle Switch */}
        <div className="mt-6 text-center text-xs text-slate-400">
          {isSignUp ? 'Already have an account?' : "Don't have an account yet?"}{' '}
          <button 
            type="button"
            onClick={() => { setIsSignUp(!isSignUp); setErrorMsg(''); }}
            className="text-white font-bold underline hover:text-slate-300 ml-1"
          >
            {isSignUp ? 'Sign In' : 'Sign Up'}
          </button>
        </div>

      </div>
    </div>
  );
}
