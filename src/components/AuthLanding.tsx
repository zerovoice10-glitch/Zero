import React, { useState } from 'react';
import {
  ArrowRight,
  CalendarCheck,
  Eye,
  EyeOff,
  HeartPulse,
  Mail,
  Phone,
  Sprout,
  UserCheck,
  Wallet,
} from 'lucide-react';
import { FARM_IMAGES } from '../utils/bengali';

type AuthTab = 'google' | 'email' | 'phone';

interface AuthLandingProps {
  onGoogleSignIn: () => Promise<void>;
  onGuestSignIn: () => Promise<void>;
  onEmailSignIn: (email: string, password: string) => Promise<void>;
  onEmailSignUp: (name: string, email: string, password: string) => Promise<void>;
  onPasswordReset: (email: string) => Promise<void>;
  onSendPhoneOtp: (phoneNumber: string) => Promise<void>;
  onVerifyPhoneOtp: (otpCode: string) => Promise<void>;
  onResetPhoneStep: () => void;
  phoneOtpSent: boolean;
  errorMsg: string | null;
  infoMsg: string | null;
  onClearMessages: () => void;
}

export function AuthLanding({
  onGoogleSignIn,
  onGuestSignIn,
  onEmailSignIn,
  onEmailSignUp,
  onPasswordReset,
  onSendPhoneOtp,
  onVerifyPhoneOtp,
  onResetPhoneStep,
  phoneOtpSent,
  errorMsg,
  infoMsg,
  onClearMessages,
}: AuthLandingProps) {
  const [authTab, setAuthTab] = useState<AuthTab>('google');
  const [busyAction, setBusyAction] = useState<string | null>(null);

  // Email state
  const [emailMode, setEmailMode] = useState<'login' | 'signup'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Phone state
  const [phoneInput, setPhoneInput] = useState('');
  const [otpCode, setOtpCode] = useState('');

  const switchTab = (tab: AuthTab) => {
    setAuthTab(tab);
    onClearMessages();
  };

  const handleGoogle = async () => {
    setBusyAction('google');
    try {
      await onGoogleSignIn();
    } finally {
      setBusyAction(null);
    }
  };

  const handleGuest = async () => {
    setBusyAction('guest');
    try {
      await onGuestSignIn();
    } finally {
      setBusyAction(null);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setBusyAction('email');
    try {
      if (emailMode === 'signup') {
        await onEmailSignUp(fullName.trim(), email.trim(), password);
      } else {
        await onEmailSignIn(email.trim(), password);
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleForgotPassword = async () => {
    if (!email.trim()) return;
    setBusyAction('reset');
    try {
      await onPasswordReset(email.trim());
    } finally {
      setBusyAction(null);
    }
  };

  const handlePhoneSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phoneInput.trim()) return;
    setBusyAction('phone-send');
    try {
      await onSendPhoneOtp(phoneInput.trim());
    } finally {
      setBusyAction(null);
    }
  };

  const handlePhoneVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpCode.trim()) return;
    setBusyAction('phone-verify');
    try {
      await onVerifyPhoneOtp(otpCode.trim());
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7F3] text-[#17201A] flex flex-col">
      <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-10 flex-1 flex flex-col justify-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-stretch">
          {/* Visual Hero Card */}
          <div className="lg:col-span-6 relative rounded-3xl overflow-hidden border border-[#E3E7DF] bg-[#1D2D21] min-h-[240px] sm:min-h-[320px] lg:min-h-[560px] flex items-end">
            <img
              src={FARM_IMAGES.heroBanner}
              alt="সবুজ চারণভূমিতে সুস্থ ছাগলের পাল ও আধুনিক খামার"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />
            <div className="relative z-10 p-6 sm:p-8 text-white max-w-xl space-y-2.5">
              <p className="text-xs sm:text-sm font-medium text-emerald-200 tracking-wide">
                খামার সাথী · ডিজিটাল ছাগল খামার খাতা
              </p>
              <h1 className="font-[var(--font-display)] text-2xl sm:text-4xl font-bold leading-tight text-balance">
                আপনার ছাগলের খামারের সম্পূর্ণ হিসাব এখন হাতের মুঠোয়
              </h1>
              <p className="text-sm text-white/85 leading-relaxed hidden sm:block">
                প্রতিটি ছাগলের ট্যাগ, ওজন, টিকা রিমাইন্ডার, প্রসবের সম্ভাব্য তারিখ ও প্রতিদিনের দুধ-খাদ্যের আয়-ব্যয় এক জায়গায় রাখুন।
              </p>

              <div className="pt-2 hidden lg:grid grid-cols-2 gap-3 text-xs text-white/90">
                <div className="flex items-center gap-2">
                  <Sprout className="w-4 h-4 text-emerald-300 shrink-0" />
                  <span>পাল ও ওজন ট্র্যাকিং</span>
                </div>
                <div className="flex items-center gap-2">
                  <HeartPulse className="w-4 h-4 text-emerald-300 shrink-0" />
                  <span>টিকা ও কৃমিনাশক সময়সূচি</span>
                </div>
                <div className="flex items-center gap-2">
                  <CalendarCheck className="w-4 h-4 text-emerald-300 shrink-0" />
                  <span>১৫০ দিনের প্রজনন হিসাব</span>
                </div>
                <div className="flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-emerald-300 shrink-0" />
                  <span>দৈনিক দুধ ও আয়-ব্যয়</span>
                </div>
              </div>
            </div>
          </div>

          {/* Multi-Method Auth Card */}
          <div className="lg:col-span-6 flex flex-col justify-between bg-white border border-[#E3E7DF] rounded-3xl p-5 sm:p-8 space-y-5">
            <div className="space-y-5">
              <div className="space-y-1">
                <h2 className="text-xl sm:text-2xl font-bold text-[#17201A]">
                  খামারে প্রবেশ করুন
                </h2>
                <p className="text-xs sm:text-sm text-[#4F5B52]">
                  Google, ইমেইল, মোবাইল নম্বর অথবা অতিথি হিসেবে সরাসরি ব্যবহার শুরু করুন।
                </p>
              </div>

              {/* Segmented Auth Method Selector */}
              <div className="grid grid-cols-3 gap-1 p-1 bg-[#EAEFE6] rounded-xl">
                <button
                  type="button"
                  onClick={() => switchTab('google')}
                  className={`min-h-[42px] px-2 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    authTab === 'google'
                      ? 'bg-white text-[#17201A] shadow-sm'
                      : 'text-[#556358] hover:text-[#17201A]'
                  }`}
                >
                  Google
                </button>
                <button
                  type="button"
                  onClick={() => switchTab('email')}
                  className={`min-h-[42px] px-2 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                    authTab === 'email'
                      ? 'bg-white text-[#17201A] shadow-sm'
                      : 'text-[#556358] hover:text-[#17201A]'
                  }`}
                >
                  <Mail className="w-3.5 h-3.5 shrink-0" />
                  <span>ইমেইল</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchTab('phone')}
                  className={`min-h-[42px] px-2 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                    authTab === 'phone'
                      ? 'bg-white text-[#17201A] shadow-sm'
                      : 'text-[#556358] hover:text-[#17201A]'
                  }`}
                >
                  <Phone className="w-3.5 h-3.5 shrink-0" />
                  <span>ফোন</span>
                </button>
              </div>

              {/* Feedback Messages */}
              {errorMsg && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 leading-relaxed">
                  {errorMsg}
                </div>
              )}
              {infoMsg && (
                <div className="p-3.5 rounded-xl bg-[#ECFDF3] border border-[#BBF7D0] text-xs text-[#166534] leading-relaxed">
                  {infoMsg}
                </div>
              )}

              {/* Tab 1: Google Sign-In */}
              {authTab === 'google' && (
                <div className="space-y-4 pt-1">
                  <p className="text-sm text-[#4F5B52] leading-relaxed">
                    পাসওয়ার্ড মনে রাখার ঝামেলা ছাড়াই এক ক্লিকে আপনার Google অ্যাকাউন্ট দিয়ে নিরাপদে প্রবেশ করুন। সব তথ্য স্বয়ংক্রিয়ভাবে সিঙ্ক থাকবে।
                  </p>
                  <button
                    type="button"
                    onClick={handleGoogle}
                    disabled={busyAction !== null}
                    className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#166534] hover:bg-[#14532D] active:scale-[0.99] text-white font-semibold text-sm flex items-center justify-center gap-2.5 transition-all disabled:opacity-60 cursor-pointer"
                  >
                    <span>
                      {busyAction === 'google'
                        ? 'সংযোগ করা হচ্ছে...'
                        : 'Google দিয়ে প্রবেশ করুন'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Tab 2: Email & Password */}
              {authTab === 'email' && (
                <form onSubmit={handleEmailSubmit} className="space-y-3.5">
                  <div className="flex items-center justify-between gap-2 pb-1">
                    <div className="flex items-center gap-4 text-xs font-semibold">
                      <button
                        type="button"
                        onClick={() => {
                          setEmailMode('login');
                          onClearMessages();
                        }}
                        className={`min-h-[36px] border-b-2 transition-colors cursor-pointer ${
                          emailMode === 'login'
                            ? 'border-[#166534] text-[#166534]'
                            : 'border-transparent text-[#556358]'
                        }`}
                      >
                        লগইন করুন
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEmailMode('signup');
                          onClearMessages();
                        }}
                        className={`min-h-[36px] border-b-2 transition-colors cursor-pointer ${
                          emailMode === 'signup'
                            ? 'border-[#166534] text-[#166534]'
                            : 'border-transparent text-[#556358]'
                        }`}
                      >
                        নতুন অ্যাকাউন্ট
                      </button>
                    </div>
                  </div>

                  {emailMode === 'signup' && (
                    <div>
                      <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
                        আপনার নাম
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={60}
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="যেমন: রহিম উদ্দিন"
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D4DBD0] text-sm focus:outline-none focus:ring-2 focus:ring-[#166534]/25 focus:border-[#166534]"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
                      ইমেইল ঠিকানা
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D4DBD0] text-sm focus:outline-none focus:ring-2 focus:ring-[#166534]/25 focus:border-[#166534]"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-semibold text-[#3C4B40]">
                        পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)
                      </label>
                      {emailMode === 'login' && (
                        <button
                          type="button"
                          onClick={handleForgotPassword}
                          disabled={!email.trim() || busyAction !== null}
                          className="text-xs font-medium text-[#166534] hover:underline disabled:opacity-50 cursor-pointer"
                        >
                          পাসওয়ার্ড ভুলে গেছেন?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••"
                        className="w-full min-h-[44px] pl-3.5 pr-11 py-2 rounded-xl border border-[#D4DBD0] text-sm focus:outline-none focus:ring-2 focus:ring-[#166534]/25 focus:border-[#166534]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}
                        className="min-h-[44px] min-w-[44px] absolute right-0 top-0 flex items-center justify-center text-[#556358] hover:text-[#17201A] cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={busyAction !== null}
                    className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#166534] hover:bg-[#14532D] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    <span>
                      {busyAction === 'email'
                        ? 'অপেক্ষা করুন...'
                        : emailMode === 'signup'
                          ? 'অ্যাকাউন্ট তৈরি করুন'
                          : 'ইমেইল দিয়ে প্রবেশ করুন'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>
              )}

              {/* Tab 3: Phone OTP */}
              {authTab === 'phone' && (
                <div className="space-y-3.5">
                  {!phoneOtpSent ? (
                    <form onSubmit={handlePhoneSend} className="space-y-3.5">
                      <div>
                        <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
                          মোবাইল নম্বর
                        </label>
                        <input
                          type="tel"
                          required
                          value={phoneInput}
                          onChange={(e) => setPhoneInput(e.target.value)}
                          placeholder="017XXXXXXXX বা +88017XXXXXXXX"
                          className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D4DBD0] text-sm font-[var(--font-mono)] focus:outline-none focus:ring-2 focus:ring-[#166534]/25 focus:border-[#166534]"
                        />
                        <p className="text-[11px] text-[#556358] mt-1">
                          বাংলাদেশি ১১ সংখ্যার নম্বর লিখলে স্বয়ংক্রিয়ভাবে +880 যুক্ত হবে।
                        </p>
                      </div>
                      <div id="recaptcha-container" className="flex justify-center" />
                      <button
                        type="submit"
                        disabled={busyAction !== null}
                        className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#166534] hover:bg-[#14532D] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
                      >
                        <span>
                          {busyAction === 'phone-send'
                            ? 'OTP পাঠানো হচ্ছে...'
                            : 'OTP কোড পাঠান'}
                        </span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={handlePhoneVerify} className="space-y-3.5">
                      <div>
                        <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
                          ৬ সংখ্যার OTP কোড লিখুন
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          required
                          maxLength={6}
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value)}
                          placeholder="123456"
                          className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D4DBD0] text-base tracking-widest font-[var(--font-mono)] text-center focus:outline-none focus:ring-2 focus:ring-[#166534]/25 focus:border-[#166534]"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={busyAction !== null}
                        className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#166534] hover:bg-[#14532D] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
                      >
                        <span>
                          {busyAction === 'phone-verify'
                            ? 'যাচাই করা হচ্ছে...'
                            : 'যাচাই করে প্রবেশ করুন'}
                        </span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setOtpCode('');
                          onResetPhoneStep();
                        }}
                        className="w-full min-h-[40px] text-xs font-semibold text-[#556358] hover:text-[#17201A] cursor-pointer"
                      >
                        নম্বর পরিবর্তন করুন
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>

            {/* Guest (Anonymous) Login Option */}
            <div className="pt-4 border-t border-[#EEF1EA] space-y-2.5">
              <button
                type="button"
                onClick={handleGuest}
                disabled={busyAction !== null}
                className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-[#D4DBD0] bg-[#FAFBF9] hover:bg-[#F1F4EE] text-[#17201A] font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
              >
                <UserCheck className="w-4 h-4 text-[#166534]" />
                <span>
                  {busyAction === 'guest'
                    ? 'অতিথি মোড চালু হচ্ছে...'
                    : 'অতিথি হিসেবে প্রবেশ করুন (Guest)'}
                </span>
              </button>
              <p className="text-[11px] text-center text-[#556358]">
                অতিথি মোডে কোনো অ্যাকাউন্ট ছাড়াই খামার পরিচালনা পরীক্ষা করতে পারবেন।
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
