# Bondly — Real People, Real Connections (Frontend)

> **A Product of Kinetic Code Labs** ([www.kineticcodelabs.in](https://www.kineticcodelabs.in))

Full-featured **React + Vite** web application for **Bondly** — combining real-time social networking, WebRTC calls, Create Studio, and a transparent, self-learning personalization engine.

- **Live Web App:** https://bondly-frontend.vercel.app · https://bondly-kineticcodelabs.vercel.app
- **Live Backend API:** https://bondly-backend-etbj.onrender.com
- **Frontend Repo:** https://github.com/kineticscodelabs-ux/bondly-frontend
- **Backend Repo:** https://github.com/kineticscodelabs-ux/bondly-backend

---

## Architecture Highlights

- **Single-Page Responsive Shell (`src/App.jsx`):** Sticky topbar, desktop sidebars, 6-tab mobile bottom navigation, live Socket.IO event bridge (`notification:new`, `call:incoming`, `ml:profile_updated`), and Light / Dark / System theme engine.
- **Network-Adaptive Telemetry SDK (`src/utils/telemetry.js`):**
  - Tracks scroll velocity, `IntersectionObserver` dwell time, fast swipes (`<1s`), video watch/replay completion, unmute, image zoom, caption expand, and comment hesitation.
  - Adapts flush intervals (`4.5s` on Wi-Fi/4G, `20s` on cellular/Save-Data) + `keepalive` flush on tab hide.

---

## Implemented Features (Phase 1 + Phase 2 + Closed-Loop ML)

### 1. AI & Personalization Across Every Page
- **Home Feed & Fragments (`FeedPage.jsx`, `PostCard.jsx`):**
  - **For You (AI)** 4-stage ranked feed alongside `Latest`, `Popular`, and user-controlled `Custom Mix`.
  - **Live Mood Bar** (`Auto AI`, `Chill`, `Hyped`, `Funny`, `Deep`, `Focus`, `Inspire`) + real-time **Cognitive Calm** & **Mindful Dopamine Guard** indicators.
  - Per-post match reason pills, **Not interested (`EyeOff`)** feedback, and transparent **Boost (`Flame`)** control.
- **Vibes & Immersive Reels (`VibesPage.jsx`):** Full-screen vertical snap-scroll autoplay Reels mode with network-adaptive background pre-fetching (3 videos on Wi-Fi, 1 metadata-only on cellular/Save-Data).
- **Explore, Groups, Notifications & Live:** Vibe Compatibility % & shared topics on People cards, Priority Tiering on Notifications, and Mood/Topic Match Scores on Groups & Live rooms.
- **Creator Analytics (`AnalyticsPage.jsx`):** Real telemetry-backed **AI Content Coach**, **Retention & Skip Analysis**, and **24-Hour Audience Activity Curve**.
- **My Algorithm DNA (`SettingsPage.jsx`):** Live view of learned topics, session vector, Online SGD weights (`Watch`, `DM Share`, `Comment`, `Like`, `Skip`), Lookalike Cohort predictions, A/B cohort, Dopamine Pacing mode, and manual SGD Retrain / Reset controls.

### 2. Create Studio & Media (`CreateStudioModal.jsx`, `CreatePost.jsx`)
- Unified composer for **Posts**, **Fragments**, **Vibes**, and **Stories** with canvas **Instagram-style filters & adjustments**, **Stickers & Text overlays**, **GIF Picker**, **Multi-photo collage layouts**, **Live Polls**, **AMA Q&A boxes**, **Collab tagging**, **Trial Vibes**, and **Time Capsule scheduling**.

### 3. Real-Time Messaging, Calls, Live & Trust
- **Messages & WebRTC (`MessagesPage.jsx`, `CallOverlay.jsx`):** Instant DMs (react, reply, forward, edit, unsend, Vanish Mode, E2EE secret chat), Mood-aware Smart Replies, and P2P Voice/Video calls.
- **Bondly Live & Co-Vibe (`LivePage.jsx`):** Live broadcasting + synchronized **Watch Together (Co-Vibe)** video rooms.
- **Enterprise Auth & Safety (`AuthPage.jsx`, `SettingsPage.jsx`):** WhatsApp/Telegram OTP, 2FA, Account Recovery, Live Selfie Verification badge, Close Friends, Blocked/Restricted lists, Hidden Words, and Quiet Mode.

---

## Setup

```bash
npm install
cp .env.example .env
npm run dev
```
