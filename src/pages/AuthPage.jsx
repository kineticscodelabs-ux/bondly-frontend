import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../api';
import { Video, MessageCircle, ShieldCheck, KeyRound, Send } from 'lucide-react';

export default function AuthPage() {
  const { login, signup, completeSession } = useAuth();
  const [mode, setMode] = useState('login'); // 'login' | 'signup' | 'recovery' | '2fa'
  const [authMethod, setAuthMethod] = useState('password'); // 'password' | 'whatsapp' | 'telegram'

  // Standard fields
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  // Messaging OTP / Recovery / 2FA fields
  const [channel, setChannel] = useState('whatsapp'); // 'whatsapp' | 'telegram'
  const [target, setTarget] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [twoFaUserId, setTwoFaUserId] = useState('');

  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const resetMessages = () => {
    setError('');
    setInfo('');
  };

  const handleSendOtp = async (purpose) => {
    resetMessages();
    const activeChannel = mode === 'recovery' ? channel : authMethod;
    if (!target.trim()) {
      setError(`Enter your ${activeChannel === 'whatsapp' ? 'WhatsApp number' : 'Telegram Chat ID'}`);
      return;
    }
    setSubmitting(true);
    try {
      const endpoint =
        purpose === 'recovery'
          ? '/api/auth/messaging/recovery/request'
          : '/api/auth/messaging/otp/send';
      const data = await apiRequest(endpoint, {
        method: 'POST',
        body: JSON.stringify({ channel: activeChannel, target, purpose })
      });
      setOtpSent(true);
      setInfo(
        data.devOtp
          ? `OTP sent via ${activeChannel} (Dev preview code: ${data.devOtp})`
          : `OTP sent to your ${activeChannel}!`
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    resetMessages();
    setSubmitting(true);
    try {
      if (mode === '2fa') {
        const data = await apiRequest('/api/auth/messaging/2fa/verify', {
          method: 'POST',
          body: JSON.stringify({ userId: twoFaUserId, code: otpCode })
        });
        completeSession(data);
        return;
      }

      if (mode === 'recovery') {
        const data = await apiRequest('/api/auth/messaging/recovery/reset', {
          method: 'POST',
          body: JSON.stringify({ channel, target, code: otpCode, newPassword })
        });
        setMode('login');
        setAuthMethod('password');
        setOtpSent(false);
        setOtpCode('');
        setNewPassword('');
        setInfo(data.message || 'Password reset! Please log in.');
        return;
      }

      if (mode === 'login') {
        if (authMethod === 'password') {
          const res = await login(identifier, password);
          if (res?.requires2FA) {
            setTwoFaUserId(res.userId);
            setMode('2fa');
            setOtpCode('');
            setInfo(
              res.devOtp
                ? `2FA code sent via ${res.channel} (Dev preview code: ${res.devOtp})`
                : `Enter the 2FA code sent to your ${res.channel}.`
            );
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

  const fillDemo = (demoUser) => {
    setMode('login');
    setAuthMethod('password');
    setIdentifier(demoUser);
    setPassword('password123');
    resetMessages();
  };

  return (
    <div className="auth-page">
      <div className="auth-container">
        <div className="auth-hero">
          <img
            src="/logo.png"
            alt="Bondly — Real People, Real Connections."
            className="auth-full-logo"
          />
          <h1>Connect, share, and talk in real time.</h1>
          <p className="auth-subtitle">
            Your complete social space — share posts, fragments &amp; vibes, react &amp; reply, explore trending creators, chat live, and jump into HD voice or video calls.
          </p>
          <div className="auth-features">
            <div className="auth-feature-item">
              <MessageCircle size={20} />
              <span>Real-time Chat, Reactions &amp; Replies</span>
            </div>
            <div className="auth-feature-item">
              <Video size={20} />
              <span>Instant Voice &amp; Video Calls + Vibes</span>
            </div>
            <div className="auth-feature-item">
              <ShieldCheck size={20} />
              <span>WhatsApp &amp; Telegram OTP, 2FA &amp; Recovery</span>
            </div>
          </div>
        </div>

        <div className="auth-card">
          {mode !== '2fa' && mode !== 'recovery' && (
            <div className="auth-tabs">
              <button
                type="button"
                className={`auth-tab ${mode === 'login' ? 'active' : ''}`}
                onClick={() => { setMode('login'); setOtpSent(false); resetMessages(); }}
              >
                Log In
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
                <button type="submit" className="btn-primary btn-full" disabled={submitting}>
                  {submitting ? 'Verifying...' : 'Verify & Log In'}
                </button>
                <button
                  type="button"
                  className="btn-ghost btn-sm"
                  onClick={() => { setMode('login'); resetMessages(); }}
                >
                  Back to Login
                </button>
              </>
            )}

            {mode === 'recovery' && (
              <>
                <div className="channel-pills">
                  <button
                    type="button"
                    className={channel === 'whatsapp' ? 'active' : ''}
                    onClick={() => { setChannel('whatsapp'); setOtpSent(false); }}
                  >
                    WhatsApp
                  </button>
                  <button
                    type="button"
                    className={channel === 'telegram' ? 'active' : ''}
                    onClick={() => { setChannel('telegram'); setOtpSent(false); }}
                  >
                    Telegram
                  </button>
                </div>

                <div className="form-group">
                  <label>{channel === 'whatsapp' ? 'WhatsApp Number' : 'Telegram Chat ID'}</label>
                  <div className="otp-input-row">
                    <input
                      type="text"
                      placeholder={channel === 'whatsapp' ? '+919876543210' : '123456789'}
                      value={target}
                      onChange={(e) => setTarget(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      className="btn-secondary btn-sm"
                      onClick={() => handleSendOtp('recovery')}
                      disabled={submitting}
                    >
                      <Send size={14} /> Send OTP
                    </button>
                  </div>
                </div>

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
                  Back to Login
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
                {authMethod === 'password' && (
                  <div className="form-group">
                    <label>Email</label>
                    <input
                      type="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>
                )}
                <div className="form-group">
                  <label>Password</label>
                  <input
                    type="password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
                <button type="submit" className="btn-primary btn-full" disabled={submitting}>
                  {submitting ? 'Creating Account...' : 'Sign Up'}
                </button>
              </>
            )}

            {mode === 'login' && authMethod === 'password' && (
              <>
                <div className="form-group">
                  <label>Email or Username</label>
                  <input
                    type="text"
                    placeholder="aarav or aarav@socialsphere.app"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Password</label>
                  <input
                    type="password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
                <button type="submit" className="btn-primary btn-full" disabled={submitting}>
                  {submitting ? 'Please wait...' : 'Log In'}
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
                {submitting ? 'Verifying...' : `Log In with ${authMethod === 'whatsapp' ? 'WhatsApp' : 'Telegram'}`}
              </button>
            )}
          </form>

          {mode === 'login' && authMethod === 'password' && (
            <div className="demo-box">
              <span>Quick Demo Accounts (password: <code>password123</code>):</span>
              <div className="demo-chips">
                <button type="button" onClick={() => fillDemo('aarav')}>Aarav</button>
                <button type="button" onClick={() => fillDemo('priya')}>Priya</button>
                <button type="button" onClick={() => fillDemo('rohan')}>Rohan</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
