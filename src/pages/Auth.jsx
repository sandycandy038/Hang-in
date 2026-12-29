import { useEffect, useRef, useState } from 'react';
import { supabase } from '../supabaseClient';
import { Lock, Mail, User, ArrowRight } from 'lucide-react';
import TurnstileCaptcha from '../../components/TurnstileCaptcha';

const TURNSTILE_CONFIGURED = Boolean(import.meta.env.VITE_TURNSTILE_SITE_KEY || import.meta.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY);

export default function Auth({ onLoginSuccess }) {
  const [isSignUp, setIsSignUp] = useState(false);
  const [isResetMode, setIsResetMode] = useState(false);
  const [isRecoveryMode, setIsRecoveryMode] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [authNotice, setAuthNotice] = useState('');
  const [captchaToken, setCaptchaToken] = useState('');
  const captchaTokenRef = useRef('');
  const [captchaResetKey, setCaptchaResetKey] = useState(0);

  const logoUrl = `${import.meta.env.BASE_URL}hangin-icon.png`;

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setIsRecoveryMode(true);
        setIsResetMode(false);
        setIsSignUp(false);
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  const handleAuth = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');
    setAuthNotice('');

    const needsCaptcha = !isRecoveryMode;
    const submittedCaptchaToken = captchaTokenRef.current || captchaToken;
    if (needsCaptcha && (!TURNSTILE_CONFIGURED || !submittedCaptchaToken)) {
      setErrorMsg('Complete the CAPTCHA challenge before continuing.');
      setLoading(false);
      return;
    }

    try {
      if (isRecoveryMode) {
        const { data, error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        setIsRecoveryMode(false);
        setAuthNotice('Your password has been updated. You can now sign in.');
        if (data.user && onLoginSuccess) onLoginSuccess(data.user);
      } else if (isResetMode) {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}${import.meta.env.BASE_URL}`,
          captchaToken: submittedCaptchaToken,
        });
        if (error) throw error;
        setAuthNotice('Password reset email sent. Check your inbox.');
      } else if (isSignUp) {
        // 1. إنشاء حساب جديد في Auth مع حظر الاعتماد على الإيميل لليوزر نيم
        const finalUsername = username.trim() || `Gamer_${Math.floor(1000 + Math.random() * 9000)}`;

        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            captchaToken: submittedCaptchaToken,
            data: { username: finalUsername, avatar_url: logoUrl }
          }
        });

        if (error) throw error;

        // 2. إضافة بيانات البروفايل والرتبة في جدول profiles
        if (data.user && data.session) {
          const { error: profileError } = await supabase
            .from('profiles')
            .upsert([
              {
                id: data.user.id,
                username: finalUsername,
                full_name: finalUsername,
                role: 'Member',
                avatar_url: logoUrl,
                stars_count: 10
              }
            ]);

          if (profileError) console.error("Profile creation error:", profileError);

          // إغلاق شاشة التسجيل فوراً والانتقال للتطبيق بنجاح 🚀
          if (onLoginSuccess) {
            onLoginSuccess(data.user);
          }
        } else if (data.user) {
          setAuthNotice('Account created. Check your email to confirm it before signing in.');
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
      console.error('Authentication request failed:', err);
      const details = [err?.message, err?.details, err?.hint]
        .filter((value) => typeof value === 'string' && value.trim() && value.trim() !== '{}');
      const errorCode = typeof err?.code === 'string' && err.code !== '{}' ? ` (${err.code})` : '';
      setErrorMsg(details.length ? `${details.join(' — ')}${errorCode}` : (isSignUp
        ? `Could not create your account${errorCode}. Open Supabase Dashboard → Logs → Auth Logs and check the latest signup error.`
        : `The request failed${errorCode}. Check your connection and try again.`));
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
            {isRecoveryMode ? 'Choose a new password' : isResetMode ? 'Reset your password' : isSignUp ? 'Join HangIn Network' : 'Welcome Back!'}
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            {isRecoveryMode ? 'Set a secure password for your account' : isResetMode ? 'Enter your email and we will send a reset link' : isSignUp ? 'Create your Raccoon Profile' : 'Enter your details to access your dashboard'}
          </p>
        </div>

        {errorMsg && (
          <div className="mb-4 p-3 rounded-xl bg-red-950/60 border border-red-800 text-red-400 text-xs text-center font-bold">
            {errorMsg}
          </div>
        )}
        {authNotice && <div role="status" className="mb-4 rounded-xl border border-sky-800 bg-sky-950/50 p-3 text-center text-xs font-bold text-sky-200">{authNotice}</div>}

        {/* Auth Form */}
        <form onSubmit={handleAuth} className="space-y-4">
          
          {isSignUp && !isResetMode && (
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
          {!isResetMode && <div>
            <label className="block text-xs font-bold text-slate-400 mb-1.5 uppercase">Password</label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input 
                type="password"
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-[#0d0d12] border border-[#262633] rounded-xl text-sm text-white placeholder-slate-600 focus:outline-none focus:border-slate-500"
              />
            </div>
          </div>}
          {!isRecoveryMode && (
            <TurnstileCaptcha
              onToken={setCaptchaToken}
              onTokenRef={captchaTokenRef}
              resetKey={captchaResetKey}
            />
          )}
{/* Submit Button */}
          <button
            type="submit"
            disabled={loading || (!isRecoveryMode && (!TURNSTILE_CONFIGURED || !captchaToken))}
            className="w-full py-3 mt-2 rounded-xl bg-slate-200 text-black font-extrabold text-sm hover:bg-white transition-all shadow-lg flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <span>{loading ? 'Processing...' : (isRecoveryMode ? 'Save new password' : isResetMode ? 'Send reset link' : isSignUp ? 'Create Account' : 'Sign In')}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {/* Toggle Switch */}
        {!isRecoveryMode && <div className="mt-6 text-center text-xs text-slate-400">
          {isResetMode ? 'Remembered it?' : isSignUp ? 'Already have an account?' : "Don't have an account yet?"}{' '}
          <button 
            type="button"
            onClick={() => {
              if (isResetMode) setIsResetMode(false);
              else setIsSignUp(!isSignUp);
              setErrorMsg('');
              captchaTokenRef.current = '';
              setCaptchaToken('');
              setCaptchaResetKey((value) => value + 1);
            }}
            className="text-white font-bold underline hover:text-slate-300 ml-1"
          >
            {isResetMode ? 'Back to sign in' : isSignUp ? 'Sign In' : 'Sign Up'}
          </button>
        </div>}
        {!isSignUp && !isResetMode && !isRecoveryMode && <button type="button" onClick={() => {
          setIsResetMode(true);
          setErrorMsg('');
          captchaTokenRef.current = '';
          setCaptchaToken('');
          setCaptchaResetKey((value) => value + 1);
        }} className="mt-3 w-full text-center text-xs font-bold text-indigo-300 hover:text-white">Forgot password?</button>}

      </div>
    </div>
  );
}
