import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../api';
import {
  Video,
  MessageCircle,
  ShieldCheck,
  KeyRound,
  Send,
  Eye,
  EyeOff,
  Lock,
  HelpCircle,
  FileText,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  CheckCircle2,
  X
} from 'lucide-react';

const HERO_SLIDES = [
  {
    image: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=900&q=80',
    badge: 'Authentic Community',
    title: 'Where Real People Come Together',
    desc: 'Share everyday moments, thoughtful fragments, and creative stories with the people who matter most.'
  },
  {
    image: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=900&q=80',
    badge: 'Live & Effortless',
    title: 'Conversations Without Distance',
    desc: 'Jump from instant messages and voice notes into crystal-clear video calls and Watch Together rooms.'
  },
  {
    image: 'https://images.unsplash.com/photo-1511632765486-a01980e01a18?w=900&q=80',
    badge: 'Creative Expression',
    title: 'Craft Stories, Vibes & Moments',
    desc: 'Express your world with studio-grade filters, interactive stickers, and inspiring short-form Vibes.'
  },
  {
    image: 'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=900&q=80',
    badge: 'Your Space, Your Rules',
    title: 'Social Media That Respects Your Peace',
    desc: 'Shape your own feed, protect your focus hours, and connect in a trusted, bot-free space.'
  }
];

const FAQS = [
  {
    q: 'How do WhatsApp & Telegram OTP login/signup work?',
    a: 'Enter your WhatsApp phone number (with country code, e.g. +91...) or Telegram Chat ID, request a 6-digit one-time code, and verify instantly. No email required.'
  },
  {
    q: 'Are my voice & video calls private?',
    a: 'Yes. Calls on Bondly use peer-to-peer WebRTC encryption directly between participants, with Socket.IO used only for signaling.'
  },
  {
    q: 'How can I enable Two-Factor Authentication (2FA)?',
    a: 'After signing in, open the Hamburger Menu (≡) → Account & 2FA Security to link WhatsApp or Telegram and require OTP verification on every password login.'
  },
  {
    q: 'What is the difference between Posts, Fragments, and Vibes?',
    a: 'Posts are photos and shared updates, Fragments are quick text thoughts, and Vibes are short-form videos — each automatically sorted into its own feed.'
  },
  {
    q: 'How do I recover my account if I forget my password?',
    a: 'Click "Forgot password?" on the Sign In card, choose WhatsApp or Telegram, verify your 6-digit recovery OTP, and set a new password.'
  }
];

function getPasswordStrength(pw) {
  if (!pw) return { score: 0, label: '', color: '' };
  let score = 0;
  if (pw.length >= 6) score++;
  if (pw.length >= 10) score++;
  if (/[A-Z]/.test(pw) && /[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  if (score <= 1) return { score: 1, label: 'Weak', color: '#ef4444' };
  if (score <= 2) return { score: 2, label: 'Fair', color: '#f59e0b' };
  if (score === 3) return { score: 3, label: 'Good', color: '#3b82f6' };
  return { score: 4, label: 'Strong', color: '#22c55e' };
}

export default function AuthPage() {
  const { login, signup, completeSession } = useAuth();
  const [mode, setMode] = useState('login'); // 'login' | 'signup' | 'recovery' | '2fa'
  const [authMethod, setAuthMethod] = useState('password'); // 'password' | 'whatsapp' | 'telegram'

  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(true);

  const [channel, setChannel] = useState('telegram');
  const [target, setTarget] = useState('');
  const [recoveryAccounts, setRecoveryAccounts] = useState([]);
  const [selectedRecoveryUserId, setSelectedRecoveryUserId] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [twoFaUserId, setTwoFaUserId] = useState('');
  const [trustDevice, setTrustDevice] = useState(true);

  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Enterprise Help / Legal / FAQ modal & Carousel
  const [infoModal, setInfoModal] = useState(null); // 'terms' | 'privacy' | 'help' | 'faq' | null
  const [openFaqIdx, setOpenFaqIdx] = useState(0);
  const [slideIdx, setSlideIdx] = useState(0);
  const [pauseCarousel, setPauseCarousel] = useState(false);

  useEffect(() => {
    if (pauseCarousel) return;
    const timer = setInterval(() => {
      setSlideIdx((i) => (i + 1) % HERO_SLIDES.length);
    }, 4200);
    return () => clearInterval(timer);
  }, [pauseCarousel]);

  const resetMessages = () => {
    setError('');
    setInfo('');
  };

  const handleRecoveryLookup = async () => {
    resetMessages();
    if (!target.trim()) {
      setError('Enter your username, phone number, or Telegram Chat ID');
      return;
    }
    setSubmitting(true);
    try {
      const data = await apiRequest('/api/auth/messaging/recovery/lookup', {
        method: 'POST',
        body: JSON.stringify({ identifier: target.trim() })
      });
      const list = Array.isArray(data.accounts) ? data.accounts : [];
      setRecoveryAccounts(list);
      setOtpSent(false);
      if (list.length === 1) {
        setSelectedRecoveryUserId(list[0].id);
        setChannel(list[0].hasTelegram ? 'telegram' : 'whatsapp');
        setInfo(`Account found: @${list[0].username}`);
      } else {
        setSelectedRecoveryUserId('');
        setInfo(`${list.length} accounts found. Select which account you want to reset.`);
      }
    } catch (err) {
      setRecoveryAccounts([]);
      setSelectedRecoveryUserId('');
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendOtp = async (purpose) => {
    resetMessages();
    const activeChannel = mode === 'recovery' ? channel : authMethod;
    if (purpose === 'recovery') {
      if (!selectedRecoveryUserId) {
        setError('Find and select the account to reset first.');
        return;
      }
      setSubmitting(true);
      try {
        const data = await apiRequest('/api/auth/messaging/recovery/request', {
          method: 'POST',
          body: JSON.stringify({ userId: selectedRecoveryUserId, channel: activeChannel })
        });
        if (data.channel) setChannel(data.channel);
        setOtpSent(true);
        setInfo(data.message || `Recovery OTP sent via ${data.channel || activeChannel}!`);
      } catch (err) {
        setError(err.message);
      } finally {
        setSubmitting(false);
      }
      return;
    }
    if (!target.trim()) {
      setError(`Enter your ${activeChannel === 'whatsapp' ? 'WhatsApp number' : 'Telegram Chat ID'}`);
      return;
    }
    setSubmitting(true);
    try {
      const data = await apiRequest('/api/auth/messaging/otp/send', {
        method: 'POST',
        body: JSON.stringify({ channel: activeChannel, target, purpose })
      });
      setOtpSent(true);
      setInfo(data.message || `OTP sent to your ${activeChannel}!`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    resetMessages();

    if (mode === 'signup' && !acceptedTerms) {
      setError('Please accept the Terms & Conditions and Privacy Policy to continue.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === '2fa') {
        const data = await apiRequest('/api/auth/messaging/2fa/verify', {
          method: 'POST',
          body: JSON.stringify({ userId: twoFaUserId, code: otpCode, trustDevice })
        });
        if (data.trustedDeviceToken) {
          try {
            const existing = JSON.parse(localStorage.getItem('bondly_trusted_devices') || '[]');
            const next = [data.trustedDeviceToken, ...(Array.isArray(existing) ? existing : [])].slice(0, 10);
            localStorage.setItem('bondly_trusted_devices', JSON.stringify(next));
          } catch {}
        }
        completeSession(data);
        return;
      }

      if (mode === 'recovery') {
        const data = await apiRequest('/api/auth/messaging/recovery/reset', {
          method: 'POST',
          body: JSON.stringify({ userId: selectedRecoveryUserId, channel, target, code: otpCode, newPassword })
        });
        setMode('login');
        setAuthMethod('password');
        setOtpSent(false);
        setRecoveryAccounts([]);
        setSelectedRecoveryUserId('');
        setOtpCode('');
        setNewPassword('');
        setInfo(data.message || 'Password reset successful! Please sign in.');
        return;
      }

      if (mode === 'login') {
        if (authMethod === 'password') {
          const res = await login(identifier, password);
          if (res?.requires2FA) {
            setTwoFaUserId(res.userId);
            setMode('2fa');
            setOtpCode('');
            setInfo(`Enter the 2FA code sent to your ${res.channel}.`);
          }
        } else {
          const data = await apiRequest('/api/auth/messaging/login', {
            method: 'POST',
            body: JSON.stringify({ channel: authMethod, target, code: otpCode })
          });
          completeSession(data);
        }
        return;
      }

      if (mode === 'signup') {
        if (authMethod === 'password') {
          await signup(name, username, email, password);
        } else {
          const data = await apiRequest('/api/auth/messaging/signup', {
            method: 'POST',
            body: JSON.stringify({
              channel: authMethod,
              target,
              code: otpCode,
              name,
              username,
              password
            })
          });
          completeSession(data);
        }
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const pwStrength = getPasswordStrength(password);

  return (
    <div className="enterprise-auth-shell">
      {/* Enterprise Topbar */}
      <header className="ent-topbar">
        <div className="ent-topbar-inner">
          <div className="ent-brand-group">
            <img src="/icon.png" alt="Bondly" className="ent-top-icon" />
            <span className="ent-brand-wordmark">Bondly</span>
            <a
              href="https://www.kineticcodelabs.in"
              target="_blank"
              rel="noreferrer"
              className="ent-kcl-badge"
            >
              by Kinetic Code Labs <ExternalLink size={12} />
            </a>
          </div>

          <nav className="ent-nav-links">
            <button type="button" onClick={() => setInfoModal('help')}>
              <HelpCircle size={15} /> Help
            </button>
            <button type="button" onClick={() => setInfoModal('faq')}>
              FAQs
            </button>
            <button type="button" onClick={() => setInfoModal('terms')}>
              Terms
            </button>
            <button type="button" onClick={() => setInfoModal('privacy')}>
              Privacy
            </button>
          </nav>
        </div>
      </header>

      {/* Main Two-Column Auth Area */}
      <main className="ent-auth-main">
        <div className="auth-container">
          <div className="auth-hero">
            <div className="ent-eyebrow">
              <span>Introducing Bondly · Kinetic Code Labs</span>
            </div>
            <h1 className="rich-hero-title">
              Real People. <span className="gradient-text">Real Connections.</span>
            </h1>
            <p className="auth-subtitle">
              A calmer, more human social platform crafted by{' '}
              <a href="https://www.kineticcodelabs.in" target="_blank" rel="noreferrer" className="ent-inline-link">
                Kinetic Code Labs
              </a>
              . Share your stories, discover local communities, and stay close to your inner circle—without the noise.
            </p>

            {/* Interactive Showcase Carousel */}
            <div
              className="hero-carousel"
              onMouseEnter={() => setPauseCarousel(true)}
              onMouseLeave={() => setPauseCarousel(false)}
            >
              <div
                className="hero-carousel-track"
                style={{ transform: `translateX(-${slideIdx * 100}%)` }}
              >
                {HERO_SLIDES.map((s) => (
                  <div key={s.title} className="hero-slide">
                    <img src={s.image} alt={s.title} className="hero-slide-img" />
                    <div className="hero-slide-overlay">
                      <span className="hero-slide-badge">{s.badge}</span>
                      <h3>{s.title}</h3>
                      <p>{s.desc}</p>
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                className="carousel-arrow left"
                onClick={() => setSlideIdx((slideIdx - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)}
                aria-label="Previous slide"
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                className="carousel-arrow right"
                onClick={() => setSlideIdx((slideIdx + 1) % HERO_SLIDES.length)}
                aria-label="Next slide"
              >
                <ChevronRight size={18} />
              </button>

              <div className="carousel-dots">
                {HERO_SLIDES.map((s, idx) => (
                  <button
                    key={s.title}
                    type="button"
                    className={`carousel-dot ${slideIdx === idx ? 'active' : ''}`}
                    onClick={() => setSlideIdx(idx)}
                    aria-label={`Go to slide ${idx + 1}`}
                  />
                ))}
              </div>
            </div>

            <div className="ent-trust-strip">
              <div>
                <strong>Human-First</strong>
                <span>Verified real community</span>
              </div>
              <div>
                <strong>Your Feed</strong>
                <span>Zero forced algorithms</span>
              </div>
              <div>
                <strong>All-in-One</strong>
                <span>Stories, Vibes, Live &amp; Chat</span>
              </div>
            </div>
          </div>

          <div className="auth-card ent-auth-card">
            {mode !== '2fa' && mode !== 'recovery' && (
              <div className="auth-tabs">
                <button
                  type="button"
                  className={`auth-tab ${mode === 'login' ? 'active' : ''}`}
                  onClick={() => { setMode('login'); setOtpSent(false); resetMessages(); }}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  className={`auth-tab ${mode === 'signup' ? 'active' : ''}`}
                  onClick={() => {
                    setMode('signup');
                    if (authMethod === 'password') setAuthMethod('whatsapp');
                    setOtpSent(false);
                    resetMessages();
                  }}
                >
                  Create Account
                </button>
              </div>
            )}

            {(mode === 'login' || mode === 'signup') && (
              <div className="channel-pills">
                {mode === 'login' && (
                  <button
                    type="button"
                    className={authMethod === 'password' ? 'active' : ''}
                    onClick={() => { setAuthMethod('password'); setOtpSent(false); resetMessages(); }}
                  >
                    Username / Pass
                  </button>
                )}
                <button
                  type="button"
                  className={authMethod === 'whatsapp' ? 'active' : ''}
                  onClick={() => { setAuthMethod('whatsapp'); setOtpSent(false); resetMessages(); }}
                >
                  WhatsApp OTP
                </button>
                <button
                  type="button"
                  className={authMethod === 'telegram' ? 'active' : ''}
                  onClick={() => { setAuthMethod('telegram'); setOtpSent(false); resetMessages(); }}
                >
                  Telegram OTP
                </button>
              </div>
            )}

            {mode === '2fa' && (
              <div className="auth-subhead">
                <ShieldCheck size={20} />
                <h3>Two-Factor Verification</h3>
              </div>
            )}

            {mode === 'recovery' && (
              <div className="auth-subhead">
                <KeyRound size={20} />
                <h3>Account Recovery</h3>
              </div>
            )}

            {error && <div className="alert-error">{error}</div>}
            {info && <div className="alert-info">{info}</div>}

            <form onSubmit={handleSubmit} className="auth-form">
              {mode === '2fa' && (
                <>
                  <div className="form-group">
                    <label>6-Digit 2FA Code</label>
                    <input
                      type="text"
                      placeholder="Enter 6-digit OTP"
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      required
                    />
                  </div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.84rem', marginBottom: '10px', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={trustDevice}
                      onChange={(e) => setTrustDevice(e.target.checked)}
                    />
                    <span>Trust this device for 30 days (skip 2FA next time)</span>
                  </label>
                  <button type="submit" className="btn-primary btn-full" disabled={submitting}>
                    {submitting ? 'Verifying...' : 'Verify & Sign In'}
                  </button>
                  <button
                    type="button"
                    className="btn-ghost btn-sm"
                    onClick={() => { setMode('login'); resetMessages(); }}
                  >
                    Back to Sign In
                  </button>
                </>
              )}

              {mode === 'recovery' && (
                <>
                  <div className="form-group">
                    <label>Username (Priority), Phone Number, or Telegram ID</label>
                    <div className="otp-input-row">
                      <input
                        type="text"
                        placeholder="@username or +919876543210 or Telegram ID"
                        value={target}
                        onChange={(e) => {
                          setTarget(e.target.value);
                          setRecoveryAccounts([]);
                          setSelectedRecoveryUserId('');
                          setOtpSent(false);
                        }}
                        required
                      />
                      <button
                        type="button"
                        className="btn-secondary btn-sm"
                        onClick={handleRecoveryLookup}
                        disabled={submitting}
                      >
                        Find
                      </button>
                    </div>
                  </div>

                  {recoveryAccounts.length > 0 && (
                    <div className="form-group">
                      <label>Select Account to Reset</label>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        {recoveryAccounts.map((acc) => (
                          <button
                            key={acc.id}
                            type="button"
                            onClick={() => {
                              setSelectedRecoveryUserId(acc.id);
                              setChannel(acc.hasTelegram ? 'telegram' : 'whatsapp');
                              setOtpSent(false);
                            }}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              padding: '8px 10px',
                              borderRadius: '10px',
                              border: selectedRecoveryUserId === acc.id ? '1.5px solid #2563eb' : '1px solid var(--border)',
                              background: selectedRecoveryUserId === acc.id ? 'rgba(37,99,235,0.12)' : 'transparent',
                              color: 'inherit',
                              cursor: 'pointer',
                              textAlign: 'left'
                            }}
                          >
                            <span>
                              <strong>@{acc.username}</strong> ({acc.name})
                            </span>
                            <span style={{ fontSize: '0.75rem', opacity: 0.75 }}>
                              {acc.hasTelegram ? 'Telegram' : ''}{acc.hasTelegram && acc.hasWhatsapp ? ' / ' : ''}{acc.hasWhatsapp ? 'WhatsApp' : ''}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {selectedRecoveryUserId && (
                    <>
                      <div className="channel-pills">
                        <button
                          type="button"
                          className={channel === 'telegram' ? 'active' : ''}
                          onClick={() => { setChannel('telegram'); setOtpSent(false); }}
                        >
                          Telegram (Primary)
                        </button>
                        <button
                          type="button"
                          className={channel === 'whatsapp' ? 'active' : ''}
                          onClick={() => { setChannel('whatsapp'); setOtpSent(false); }}
                        >
                          WhatsApp
                        </button>
                      </div>
                      <button
                        type="button"
                        className="btn-secondary btn-full"
                        onClick={() => handleSendOtp('recovery')}
                        disabled={submitting}
                      >
                        <Send size={14} /> Send Recovery OTP via {channel === 'telegram' ? 'Telegram' : 'WhatsApp'}
                      </button>
                    </>
                  )}

                  {otpSent && (
                    <>
                      <div className="form-group">
                        <label>Recovery OTP</label>
                        <input
                          type="text"
                          placeholder="6-digit code"
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value)}
                          required
                        />
                      </div>
                      <div className="form-group">
                        <label>New Password</label>
                        <input
                          type="password"
                          placeholder="Minimum 6 characters"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          required
                        />
                      </div>
                      <button type="submit" className="btn-primary btn-full" disabled={submitting}>
                        {submitting ? 'Resetting...' : 'Reset Password'}
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    className="btn-ghost btn-sm"
                    onClick={() => { setMode('login'); setOtpSent(false); resetMessages(); }}
                  >
                    Back to Sign In
                  </button>
                </>
              )}

              {(mode === 'login' || mode === 'signup') && authMethod !== 'password' && (
                <>
                  <div className="form-group">
                    <label>{authMethod === 'whatsapp' ? 'WhatsApp Number' : 'Telegram Chat ID'}</label>
                    <div className="otp-input-row">
                      <input
                        type="text"
                        placeholder={authMethod === 'whatsapp' ? '+919876543210' : '123456789'}
                        value={target}
                        onChange={(e) => setTarget(e.target.value)}
                        required
                      />
                      <button
                        type="button"
                        className="btn-secondary btn-sm"
                        onClick={() => handleSendOtp(mode)}
                        disabled={submitting}
                      >
                        <Send size={14} /> Send OTP
                      </button>
                    </div>
                  </div>

                  <div className="form-group">
                    <label>OTP Code</label>
                    <input
                      type="text"
                      placeholder="Enter 6-digit OTP"
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      required
                    />
                  </div>
                </>
              )}

              {mode === 'signup' && (
                <>
                  <div className="form-group">
                    <label>Full Name</label>
                    <input
                      type="text"
                      placeholder="e.g. Aarav Sharma"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Username</label>
                    <input
                      type="text"
                      placeholder="e.g. aarav_dev"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Password</label>
                    <div className="password-input-wrap">
                      <input
                        type={showPass ? 'text' : 'password'}
                        placeholder="Create a strong password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                      />
                      <button
                        type="button"
                        className="pw-eye-btn"
                        onClick={() => setShowPass(!showPass)}
                        aria-label="Toggle password visibility"
                      >
                        {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                    {password && (
                      <div className="pw-strength-bar">
                        <div className="pw-strength-track">
                          <div
                            className="pw-strength-fill"
                            style={{
                              width: `${(pwStrength.score / 4) * 100}%`,
                              background: pwStrength.color
                            }}
                          />
                        </div>
                        <span style={{ color: pwStrength.color }}>{pwStrength.label}</span>
                      </div>
                    )}
                  </div>

                  <label className="ent-terms-check">
                    <input
                      type="checkbox"
                      checked={acceptedTerms}
                      onChange={(e) => setAcceptedTerms(e.target.checked)}
                    />
                    <span>
                      I agree to Bondly&apos;s{' '}
                      <button type="button" onClick={() => setInfoModal('terms')}>
                        Terms &amp; Conditions
                      </button>{' '}
                      and{' '}
                      <button type="button" onClick={() => setInfoModal('privacy')}>
                        Privacy Policy
                      </button>
                      .
                    </span>
                  </label>

                  <button type="submit" className="btn-primary btn-full" disabled={submitting}>
                    {submitting ? 'Creating Account...' : 'Create Bondly Account'}
                  </button>
                </>
              )}

              {mode === 'login' && authMethod === 'password' && (
                <>
                  <div className="form-group">
                    <label>Username or Email</label>
                    <input
                      type="text"
                      placeholder="Enter your username"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Password</label>
                    <div className="password-input-wrap">
                      <input
                        type={showPass ? 'text' : 'password'}
                        placeholder="••••••••"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                      />
                      <button
                        type="button"
                        className="pw-eye-btn"
                        onClick={() => setShowPass(!showPass)}
                        aria-label="Toggle password visibility"
                      >
                        {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>
                  <button type="submit" className="btn-primary btn-full" disabled={submitting}>
                    {submitting ? 'Signing In...' : 'Sign In'}
                  </button>
                  <button
                    type="button"
                    className="btn-link-muted"
                    onClick={() => { setMode('recovery'); setOtpSent(false); resetMessages(); }}
                  >
                    Forgot password? Recover via WhatsApp / Telegram
                  </button>
                </>
              )}

              {mode === 'login' && authMethod !== 'password' && (
                <button type="submit" className="btn-primary btn-full" disabled={submitting}>
                  {submitting ? 'Verifying...' : `Sign In with ${authMethod === 'whatsapp' ? 'WhatsApp' : 'Telegram'}`}
                </button>
              )}
            </form>

            <div className="ent-card-security-foot">
              <Lock size={13} />
              <span>Private, verified, and built for real people.</span>
            </div>
          </div>
        </div>

        {/* Rich Aesthetic Story, Vision & Benefits Section */}
        <section className="landing-story-section">
          <div className="landing-bento-grid">
            <div className="landing-bento-card">
              <span className="bento-kicker">What is Bondly</span>
              <h3>A Home for Meaningful Expression</h3>
              <p>
                Bondly brings together visual Posts, thoughtful Fragments, expressive Vibes, 24-hour Stories, and live conversations into one distraction-free experience designed around genuine relationships.
              </p>
            </div>

            <div className="landing-bento-card">
              <span className="bento-kicker">Why We Built It</span>
              <h3>Less Noise. More Presence.</h3>
              <p>
                Modern social feeds often trade real friendships for endless scrolling. Bondly puts you back in charge—prioritizing your Inner Circle, quiet focus hours, and conversations that actually matter.
              </p>
            </div>

            <div className="landing-bento-card">
              <span className="bento-kicker">Our Vision</span>
              <h3>Technology That Feels Human</h3>
              <p>
                Engineered by Kinetic Code Labs, our vision is a digital town square where creators, friends, and local communities thrive together with complete trust, privacy, and creative freedom.
              </p>
            </div>
          </div>

          <div className="benefits-showcase">
            <div className="benefits-header">
              <span className="bento-kicker">Application Benefits</span>
              <h2>Everything You Need to Stay Connected</h2>
            </div>
            <div className="benefits-grid">
              <div className="benefit-pill-card">
                <strong>Create Without Limits</strong>
                <p>Studio-grade photo filters, multi-photo grids, interactive story stickers, and short-form Vibes.</p>
              </div>
              <div className="benefit-pill-card">
                <strong>Closer Inner Circles</strong>
                <p>Live voice &amp; video calls, Watch Together rooms, voice notes, and private Bond Scores.</p>
              </div>
              <div className="benefit-pill-card">
                <strong>Hyper-Local Discovery</strong>
                <p>Explore nearby communities, local events, interest pods, and neighborhood marketplaces.</p>
              </div>
              <div className="benefit-pill-card">
                <strong>Digital Wellbeing First</strong>
                <p>Custom feed sliders, Quiet Mode focus hours, and verified human profiles free from bots.</p>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Enterprise Footer */}
      <footer className="ent-footer">
        <div className="ent-footer-inner">
          <span>
            © {new Date().getFullYear()} <strong>Bondly</strong> — A Product of{' '}
            <a href="https://www.kineticcodelabs.in" target="_blank" rel="noreferrer">
              Kinetic Code Labs
            </a>{' '}
            (www.kineticcodelabs.in)
          </span>
          <div className="ent-footer-links">
            <button type="button" onClick={() => setInfoModal('terms')}>Terms &amp; Conditions</button>
            <button type="button" onClick={() => setInfoModal('privacy')}>Privacy Policy</button>
            <button type="button" onClick={() => setInfoModal('help')}>Help Center</button>
            <button type="button" onClick={() => setInfoModal('faq')}>FAQs</button>
            <a href="https://www.kineticcodelabs.in" target="_blank" rel="noreferrer">
              kineticcodelabs.in ↗
            </a>
          </div>
        </div>
      </footer>

      {/* Legal / Help / FAQs Modal */}
      {infoModal && (
        <div className="modal-overlay" onClick={() => setInfoModal(null)}>
          <div className="modal-card ent-legal-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>
                {infoModal === 'terms' && 'Terms & Conditions'}
                {infoModal === 'privacy' && 'Privacy Policy'}
                {infoModal === 'help' && 'Help Center & Support'}
                {infoModal === 'faq' && 'Frequently Asked Questions'}
              </h3>
              <button className="icon-btn" onClick={() => setInfoModal(null)}>
                <X size={20} />
              </button>
            </div>

            <div className="modal-body ent-legal-body">
              {infoModal === 'terms' && (
                <div className="legal-sections">
                  <p className="muted">Effective: December 2026 · Operated by Kinetic Code Labs (www.kineticcodelabs.in)</p>
                  <h4>1. Acceptance of Terms</h4>
                  <p>By creating an account or accessing Bondly, you agree to these Terms &amp; Conditions and all applicable laws.</p>
                  <h4>2. Account &amp; Security</h4>
                  <p>You are responsible for safeguarding your password, WhatsApp/Telegram OTPs, and 2FA credentials. Never share verification codes.</p>
                  <h4>3. Acceptable Use &amp; Content</h4>
                  <p>Do not post spam, harassment, hate speech, or unlawful media. You retain ownership of your Posts, Fragments, Vibes, and Stories.</p>
                  <h4>4. Moderation &amp; Termination</h4>
                  <p>Kinetic Code Labs reserves the right to suspend accounts that violate community safety or attempt unauthorized access.</p>
                  <h4>5. Contact</h4>
                  <p>For legal or enterprise inquiries, visit <a href="https://www.kineticcodelabs.in" target="_blank" rel="noreferrer">www.kineticcodelabs.in</a>.</p>
                </div>
              )}

              {infoModal === 'privacy' && (
                <div className="legal-sections">
                  <p className="muted">Effective: December 2026 · Kinetic Code Labs Privacy Commitment</p>
                  <h4>1. Information We Collect</h4>
                  <p>Account profile details (name, username, bio, optional website/gender), WhatsApp/Telegram contact for OTP/2FA, and content you share.</p>
                  <h4>2. How We Use &amp; Store Data</h4>
                  <p>Authentication uses hashed passwords (`bcrypt`) and signed JWTs. Media uploads are stored securely via Cloudinary, and relational data is synced to PostgreSQL.</p>
                  <h4>3. Real-Time Calls &amp; Messages</h4>
                  <p>Voice and video calls use peer-to-peer WebRTC media streams. You control your privacy via Account Privacy, Blocked/Restricted lists, and Hidden Words.</p>
                  <h4>4. Your Rights</h4>
                  <p>You can edit your profile, delete posts/stories anytime, disable activity status, or manage 2FA from Settings.</p>
                </div>
              )}

              {infoModal === 'help' && (
                <div className="legal-sections">
                  <div className="help-step-card">
                    <CheckCircle2 size={18} />
                    <div>
                      <strong>Signing Up with WhatsApp or Telegram</strong>
                      <p>Select Create Account → choose WhatsApp OTP or Telegram OTP → enter your number/Chat ID → click Send OTP → enter the 6-digit code.</p>
                    </div>
                  </div>
                  <div className="help-step-card">
                    <CheckCircle2 size={18} />
                    <div>
                      <strong>Account Recovery</strong>
                      <p>Click &quot;Forgot password?&quot; on Sign In, verify your WhatsApp or Telegram OTP, and set a new password immediately.</p>
                    </div>
                  </div>
                  <div className="help-step-card">
                    <FileText size={18} />
                    <div>
                      <strong>Official Support</strong>
                      <p>Need technical or business support? Reach Kinetic Code Labs at <a href="https://www.kineticcodelabs.in" target="_blank" rel="noreferrer">www.kineticcodelabs.in</a>.</p>
                    </div>
                  </div>
                </div>
              )}

              {infoModal === 'faq' && (
                <div className="faq-list">
                  {FAQS.map((item, idx) => (
                    <div key={item.q} className="faq-item">
                      <button
                        type="button"
                        className="faq-q"
                        onClick={() => setOpenFaqIdx(openFaqIdx === idx ? -1 : idx)}
                      >
                        <span>{item.q}</span>
                        {openFaqIdx === idx ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                      </button>
                      {openFaqIdx === idx && <p className="faq-a">{item.a}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
