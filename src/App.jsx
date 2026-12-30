import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Link2, BarChart3, Wallet, User, ShieldAlert, Settings, LogOut,
  Menu, X, Copy, QrCode, ExternalLink, Search,
  Trash2, Edit3, Power, Lock, Calendar, AlertTriangle,
  TrendingUp, Eye, DollarSign, Users,
  RefreshCw, ShieldCheck, Clock,
  CreditCard, Sparkles, CheckCircle2, XCircle, Play, Database
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip
} from 'recharts';
import { initializeApp } from 'firebase/app';
import {
  getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged,
  signInWithEmailAndPassword, createUserWithEmailAndPassword,
  sendPasswordResetEmail, signOut
} from 'firebase/auth';
import {
  getFirestore, doc, setDoc, updateDoc, deleteDoc,
  onSnapshot, collection, addDoc
} from 'firebase/firestore';

// ---------------------------------------------------------------------------
// FIREBASE INITIALIZATION (WITH SAFE PREVIEW FALLBACK)
// ---------------------------------------------------------------------------
const hasFirebaseConfig = typeof __firebase_config !== 'undefined' && __firebase_config;
let app = null;
let auth = null;
let db = null;

if (hasFirebaseConfig) {
  try {
    const firebaseConfig = typeof __firebase_config === 'string'
      ? JSON.parse(__firebase_config)
      : __firebase_config;
    app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
  } catch (err) {
    console.warn('Firebase initialization failed, falling back to demo mode:', err);
  }
}

const isCloudReady = Boolean(auth && db);
const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';

// ---------------------------------------------------------------------------
// CONSTANTS & SEED DATA (Asia/Kolkata IST)
// ---------------------------------------------------------------------------
const USD_TO_INR = 84.5;

const PAYOUT_METHODS = [
  { id: 'upi', name: 'UPI', minUsd: 4, minLabel: '$4.0000', placeholder: '8607451008@mbk', badge: 'Instant' },
  { id: 'binance', name: 'Binance', minUsd: 12, minLabel: '$12.0000', placeholder: 'Binance id with name', badge: 'Zero Fee' },
  { id: 'usdt_trc20', name: 'USDT (Only trc20)', minUsd: 15, minLabel: '$15.0000', placeholder: 'USDT (Only trc20 address)', badge: 'Popular' },
  { id: 'usdt_bep20', name: 'USDT (Only BEP20)', minUsd: 15, minLabel: '$15.0000', placeholder: 'USDT (Only BEP20 address)', badge: 'Low Gas' },
  { id: 'ltc', name: 'LiteCoin', minUsd: 15, minLabel: '$15.0000', placeholder: 'LTC OR BEP20 address', badge: 'Fast' },
  { id: 'trx', name: 'TRX', minUsd: 15, minLabel: '$15.0000', placeholder: 'TRC20 Address', badge: 'Fast' },
];

const formatIST = (dateInput) => {
  try {
    const d = dateInput ? new Date(dateInput) : new Date();
    return d.toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }) + ' IST';
  } catch {
    return '30 Dec, 08:15 AM IST';
  }
};

const generateDailyChartData = (cpmBase = 4.2) => {
  const days = [];
  const now = new Date('2026-12-30T08:15:00+05:30');
  const pattern = [
    { views: 1420, validRatio: 0.94 },
    { views: 1680, validRatio: 0.95 },
    { views: 1290, validRatio: 0.92 },
    { views: 2150, validRatio: 0.96 },
    { views: 2490, validRatio: 0.93 },
    { views: 1980, validRatio: 0.95 },
    { views: 2840, validRatio: 0.97 },
    { views: 3120, validRatio: 0.94 },
    { views: 2760, validRatio: 0.96 },
    { views: 3480, validRatio: 0.95 },
    { views: 3890, validRatio: 0.93 },
    { views: 4120, validRatio: 0.96 },
    { views: 3650, validRatio: 0.95 },
    { views: 4580, validRatio: 0.97 },
  ];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const label = d.toLocaleDateString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
    });
    const p = pattern[13 - i];
    const validViews = Math.round(p.views * p.validRatio);
    const earnings = Number(((validViews / 1000) * cpmBase).toFixed(2));
    days.push({ date: label, views: p.views, validViews, earnings, cpm: cpmBase });
  }
  return days;
};

const INITIAL_LINKS = [
  { id: 'lnk_1', slug: 'gta6-modpack', shortUrl: 'https://rdlnk.gg/gta6-modpack', originalUrl: 'https://example.com/downloads/gta6-graphics-modpack-v4-ultra', title: 'GTA 6 Graphics Modpack v4', views: 12480, earnings: 54.91, cpm: 4.40, status: 'Active', password: '', expiresAt: '', createdAt: '2026-12-12T10:20:00+05:30' },
  { id: 'lnk_2', slug: 'valorant-sens', shortUrl: 'https://rdlnk.gg/valorant-sens', originalUrl: 'https://example.com/guides/pro-valorant-sensitivity-config-2026', title: 'Pro Valorant Sens Config', views: 9820, earnings: 41.24, cpm: 4.20, status: 'Active', password: '', expiresAt: '', createdAt: '2026-12-15T14:40:00+05:30' },
  { id: 'lnk_3', slug: 'bgmi-90fps', shortUrl: 'https://rdlnk.gg/bgmi-90fps', originalUrl: 'https://example.com/tools/bgmi-90fps-gfx-preset-android', title: 'BGMI 90FPS Preset Guide', views: 8410, earnings: 31.96, cpm: 3.80, status: 'Active', password: 'gg90', expiresAt: '2027-01-31', createdAt: '2026-12-17T09:15:00+05:30' },
  { id: 'lnk_4', slug: 'win11-debloat', shortUrl: 'https://rdlnk.gg/win11-debloat', originalUrl: 'https://example.com/scripts/windows-11-gaming-debloat-ps1', title: 'Win11 Gaming Debloat Script', views: 6230, earnings: 28.04, cpm: 4.50, status: 'Active', password: '', expiresAt: '', createdAt: '2026-12-18T19:00:00+05:30' },
  { id: 'lnk_5', slug: 'obs-stream-pack', shortUrl: 'https://rdlnk.gg/obs-stream-pack', originalUrl: 'https://example.com/assets/neon-red-obs-overlay-bundle', title: 'Neon Red OBS Overlay Bundle', views: 5140, earnings: 22.10, cpm: 4.30, status: 'Active', password: '', expiresAt: '', createdAt: '2026-12-20T12:30:00+05:30' },
  { id: 'lnk_6', slug: 'minecraft-shaders', shortUrl: 'https://rdlnk.gg/minecraft-shaders', originalUrl: 'https://example.com/mods/rtx-shaders-low-end-pc', title: 'RTX Shaders Low-End PC', views: 4390, earnings: 18.00, cpm: 4.10, status: 'Disabled', password: '', expiresAt: '', createdAt: '2026-12-21T16:45:00+05:30' },
  { id: 'lnk_7', slug: 'discord-bot-src', shortUrl: 'https://rdlnk.gg/discord-bot-src', originalUrl: 'https://example.com/github/economy-discord-bot-v14', title: 'Discord Economy Bot Source', views: 3120, earnings: 13.73, cpm: 4.40, status: 'Active', password: '', expiresAt: '', createdAt: '2026-12-23T08:10:00+05:30' },
  { id: 'lnk_8', slug: 'ff-sensitivity', shortUrl: 'https://rdlnk.gg/ff-sensitivity', originalUrl: 'https://example.com/guides/free-fire-headshot-hud-2026', title: 'FF Headshot HUD Layout', views: 2890, earnings: 10.69, cpm: 3.70, status: 'Active', password: '', expiresAt: '', createdAt: '2026-12-25T11:20:00+05:30' },
  { id: 'lnk_9', slug: 'xmas-giveaway', shortUrl: 'https://rdlnk.gg/xmas-giveaway', originalUrl: 'https://example.com/events/christmas-steam-key-drop', title: 'Christmas Steam Key Drop', views: 1940, earnings: 8.54, cpm: 4.40, status: 'Expired', password: '', expiresAt: '2026-12-26', createdAt: '2026-12-22T20:00:00+05:30' },
  { id: 'lnk_10', slug: 'capcut-lut-pack', shortUrl: 'https://rdlnk.gg/capcut-lut-pack', originalUrl: 'https://example.com/presets/gaming-montage-lut-pack', title: 'Gaming Montage LUT Pack', views: 1650, earnings: 7.09, cpm: 4.30, status: 'Active', password: 'luts', expiresAt: '', createdAt: '2026-12-28T15:10:00+05:30' },
];

const INITIAL_CLICK_LOGS = [
  { id: 'log_1', linkId: 'lnk_1', slug: 'gta6-modpack', time: '2026-12-30T08:09:12+05:30', country: 'IN (India)', device: 'Android / Chrome', referrer: 'youtube.com', ipHash: '9f4a...b21e', status: 'Valid' },
  { id: 'log_2', linkId: 'lnk_1', slug: 'gta6-modpack', time: '2026-12-30T08:06:44+05:30', country: 'US (United States)', device: 'Windows / Edge', referrer: 'discord.com', ipHash: '3c1d...a880', status: 'Valid' },
  { id: 'log_3', linkId: 'lnk_1', slug: 'gta6-modpack', time: '2026-12-30T08:02:19+05:30', country: 'NL (Netherlands)', device: 'Linux / Headless', referrer: 'direct', ipHash: 'e71b...44f9', status: 'VPN/Proxy' },
  { id: 'log_4', linkId: 'lnk_2', slug: 'valorant-sens', time: '2026-12-30T07:58:02+05:30', country: 'IN (India)', device: 'Windows / Chrome', referrer: 'instagram.com', ipHash: 'a42f...99c1', status: 'Valid' },
  { id: 'log_5', linkId: 'lnk_3', slug: 'bgmi-90fps', time: '2026-12-30T07:45:31+05:30', country: 'IN (India)', device: 'Android / Chrome', referrer: 't.me/bgmihub', ipHash: '7b9e...120d', status: 'Self-Click' },
  { id: 'log_6', linkId: 'lnk_2', slug: 'valorant-sens', time: '2026-12-30T07:31:50+05:30', country: 'RU (Russia)', device: 'Unknown / Bot', referrer: 'autosurf.net', ipHash: 'f01a...772c', status: 'Bot Suspected' },
  { id: 'log_7', linkId: 'lnk_4', slug: 'win11-debloat', time: '2026-12-30T07:12:10+05:30', country: 'GB (UK)', device: 'Windows / Firefox', referrer: 'reddit.com', ipHash: '5d2e...88a1', status: 'Valid' },
  { id: 'log_8', linkId: 'lnk_5', slug: 'obs-stream-pack', time: '2026-12-30T06:55:23+05:30', country: 'IN (India)', device: 'iOS / Safari', referrer: 'youtube.com', ipHash: '2a8b...c310', status: 'Valid' },
];

const INITIAL_WITHDRAWALS = [
  { id: 'wd_104', date: '2026-12-28T18:20:00+05:30', method: 'UPI', account: '8607451008@mbk', amount: 18.50, status: 'Pending' },
  { id: 'wd_103', date: '2026-12-22T11:10:00+05:30', method: 'USDT (Only trc20)', account: 'TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE', amount: 42.00, status: 'Approved' },
  { id: 'wd_102', date: '2026-12-10T15:45:00+05:30', method: 'Binance', account: '284910294', amount: 35.00, status: 'Paid' },
  { id: 'wd_101', date: '2026-11-28T09:30:00+05:30', method: 'UPI', account: '8607451008@mbk', amount: 24.00, status: 'Paid' },
  { id: 'wd_100', date: '2026-11-14T21:00:00+05:30', method: 'TRX', account: 'TNPeeaaFB7K9cmo4uQpcU32zGK8G1NYqeL', amount: 6.50, status: 'Rejected' },
];

const INITIAL_ADMIN_USERS = [
  { id: 'usr_1', name: 'Chirag', alias: 'Notchiragofficial', email: 'chirag@chiggupay.com', links: 10, earnings: 236.30, fraudScore: 8, status: 'Active' },
  { id: 'usr_2', name: 'Riya Sharma', alias: 'riya_plays', email: 'riya@chiggupay.com', links: 24, earnings: 612.40, fraudScore: 3, status: 'Active' },
  { id: 'usr_3', name: 'Karan Mehta', alias: 'k_mods', email: 'karan@chiggupay.com', links: 15, earnings: 184.90, fraudScore: 67, status: 'Active' },
  { id: 'usr_4', name: 'Zed BotFarm', alias: 'zed_x99', email: 'zed99@temp-mail.io', links: 89, earnings: 14.20, fraudScore: 94, status: 'Suspended' },
  { id: 'usr_5', name: 'Neha Patel', alias: 'neha_edits', email: 'neha@chiggupay.com', links: 19, earnings: 428.75, fraudScore: 11, status: 'Active' },
];

// ---------------------------------------------------------------------------
// HELPER COMPONENTS
// ---------------------------------------------------------------------------
const StatusBadge = ({ status }) => {
  const styles = {
    Active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Valid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Approved: 'bg-blue-50 text-blue-700 border-blue-200',
    Pending: 'bg-amber-50 text-amber-700 border-amber-200',
    Disabled: 'bg-slate-100 text-slate-600 border-slate-200',
    Expired: 'bg-orange-50 text-orange-700 border-orange-200',
    Rejected: 'bg-red-50 text-red-700 border-red-200',
    Suspended: 'bg-red-50 text-red-700 border-red-200',
    'VPN/Proxy': 'bg-purple-50 text-purple-700 border-purple-200',
    'Bot Suspected': 'bg-red-50 text-red-700 border-red-200',
    'Self-Click': 'bg-amber-50 text-amber-700 border-amber-200',
    Banned: 'bg-slate-900 text-white border-slate-900',
  };
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${styles[status] || styles.Disabled}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${
        status === 'Active' || status === 'Valid' || status === 'Paid' ? 'bg-emerald-500' :
        status === 'Pending' || status === 'Self-Click' ? 'bg-amber-500' :
        status === 'Approved' ? 'bg-blue-500' :
        status === 'VPN/Proxy' ? 'bg-purple-500' :
        status === 'Rejected' || status === 'Suspended' || status === 'Bot Suspected' ? 'bg-red-500' :
        'bg-slate-400'
      }`} />
      {status}
    </span>
  );
};

const QrPreviewSVG = ({ value = 'https://rdlnk.gg/demo' }) => {
  const size = 15;
  const cells = useMemo(() => {
    let hash = 0;
    for (let i = 0; i < value.length; i++) {
      hash = (hash * 31 + value.charCodeAt(i)) % 999999;
    }
    const grid = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const isFinder = (r < 4 && c < 4) || (r < 4 && c >= size - 4) || (r >= size - 4 && c < 4);
        const isFinderInner =
          ((r === 1 || r === 2) && (c === 1 || c === 2)) ||
          ((r === 1 || r === 2) && (c === size - 3 || c === size - 2)) ||
          ((r === size - 3 || r === size - 2) && (c === 1 || c === 2));
        const isBorder =
          (r === 0 && c < 4) || (r === 3 && c < 4) || (c === 0 && r < 4) || (c === 3 && r < 4) ||
          (r === 0 && c >= size - 4) || (r === 3 && c >= size - 4) || (c === size - 4 && r < 4) || (c === size - 1 && r < 4) ||
          (r === size - 4 && c < 4) || (r === size - 1 && c < 4) || (c === 0 && r >= size - 4) || (c === 3 && r >= size - 4);
        const pseudo = ((hash + r * 17 + c * 31 + r * c * 7) % 10) > 4;
        if (isBorder || isFinderInner || (!isFinder && pseudo)) {
          grid.push({ r, c });
        }
      }
    }
    return grid;
  }, [value]);

  return (
    <div className="bg-white p-3 rounded-2xl border-2 border-slate-100 shadow-inner inline-block">
      <svg width="160" height="160" viewBox={`0 0 ${size} ${size}`} className="rounded-md">
        <rect width={size} height={size} fill="#FFFFFF" />
        {cells.map((cell, idx) => (
          <rect key={idx} x={cell.c} y={cell.r} width="0.92" height="0.92" rx="0.15" fill="#0F172A" />
        ))}
      </svg>
    </div>
  );
};

// ---------------------------------------------------------------------------
// MAIN APPLICATION COMPONENT
// ---------------------------------------------------------------------------
export default function App() {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);

  const [activeTab, setActiveTab] = useState('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [currency] = useState('USD');
  const [toast, setToast] = useState(null);
  const [seeding, setSeeding] = useState(false);

  const [links, setLinks] = useState([]);
  const [clickLogs, setClickLogs] = useState([]);
  const [withdrawals, setWithdrawals] = useState([]);
  const [adminUsers, setAdminUsers] = useState([]);

  const [globalCpm, setGlobalCpm] = useState(4.20);
  const [tier1Note, setTier1Note] = useState('Tier-1 (US/UK/CA): $8.50 CPM • India (IN): $3.80 CPM');
  const [announcement, setAnnouncement] = useState('🚀 Welcome to ChigguPay! Connect & monetize your links in real time.');
  const [announcementDraft, setAnnouncementDraft] = useState(announcement);
  const [cpmDraft, setCpmDraft] = useState(globalCpm);
  const [tier1Draft, setTier1Draft] = useState(tier1Note);

  const [profile, setProfile] = useState({
    name: 'Notchiragofficial',
    firstName: 'CHIRAG',
    lastName: 'CHIRAG',
    address1: 'Indian Shahbad Markanda',
    address2: 'Haryana Kurukshetra',
    city: 'Shahbad Markanda',
    state: 'Haryana',
    zip: '136135',
    country: 'India',
    phone: '8607451008',
    alias: 'Notchiragofficial',
    email: 'chirag@chiggupay.com',
    role: 'creator',
    status: 'Active',
    referralCode: 'CHIGGUPAY-GG',
    wallets: {
      upi: '8607451008@mbk',
      binance: '',
      usdt_trc20: '',
      usdt_bep20: '',
      ltc: '',
      trx: '',
    },
  });

  const [shortenForm, setShortenForm] = useState({ url: '', title: '', slug: '', expiresAt: '', password: '' });
  const [lastCreatedLink, setLastCreatedLink] = useState(null);
  const [rateTimestamps, setRateTimestamps] = useState([]);
  const RATE_LIMIT_MAX = 5;

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [editingLink, setEditingLink] = useState(null);
  const [logsModalLink, setLogsModalLink] = useState(null);
  const [qrModalLink, setQrModalLink] = useState(null);
  const [testModalLink, setTestModalLink] = useState(null);
  const [testStage, setTestStage] = useState('idle');
  const [testPasswordInput, setTestPasswordInput] = useState('');

  const [wdMethod, setWdMethod] = useState('upi');
  const [wdAmount, setWdAmount] = useState('');
  const [wdAccount, setWdAccount] = useState('');

  useEffect(() => {
    if (!isCloudReady) {
      setUser({ uid: 'demo-user-01', email: 'chirag@chiggupay.com', isAnonymous: false });
      setLinks(INITIAL_LINKS);
      setClickLogs(INITIAL_CLICK_LOGS);
      setWithdrawals(INITIAL_WITHDRAWALS);
      setAdminUsers(INITIAL_ADMIN_USERS);
      setAuthReady(true);
      return;
    }

    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) {
        console.error('Auth init error:', err);
      } finally {
        setAuthReady(true);
      }
    };
    initAuth();
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    setWdAccount(profile.wallets?.[wdMethod] || '');
  }, [wdMethod, profile.wallets]);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => {
    if (!user || !isCloudReady) return;

    const settingsRef = doc(db, 'artifacts', appId, 'public', 'data', 'settings', 'global');
    const unsubSettings = onSnapshot(settingsRef, (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        if (typeof data.globalCpm === 'number') { setGlobalCpm(data.globalCpm); setCpmDraft(data.globalCpm); }
        if (data.tier1Note !== undefined) { setTier1Note(data.tier1Note); setTier1Draft(data.tier1Note); }
        if (data.announcement !== undefined) { setAnnouncement(data.announcement); setAnnouncementDraft(data.announcement); }
      }
    }, (err) => console.error('Settings snapshot error:', err));

    const profileRef = doc(db, 'artifacts', appId, 'users', user.uid, 'profile', 'main');
    const unsubProfile = onSnapshot(profileRef, (snap) => {
      if (snap.exists()) {
        setProfile((prev) => ({ ...prev, ...snap.data() }));
      }
    }, (err) => console.error('Profile snapshot error:', err));

    const linksCol = collection(db, 'artifacts', appId, 'public', 'data', 'links');
    const unsubLinks = onSnapshot(linksCol, (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      items.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
      setLinks(items);
    }, (err) => console.error('Links snapshot error:', err));

    const logsCol = collection(db, 'artifacts', appId, 'public', 'data', 'clickLogs');
    const unsubLogs = onSnapshot(logsCol, (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      items.sort((a, b) => new Date(b.time || 0) - new Date(a.time || 0));
      setClickLogs(items);
    }, (err) => console.error('Click logs snapshot error:', err));

    const wdCol = collection(db, 'artifacts', appId, 'public', 'data', 'withdrawals');
    const unsubWd = onSnapshot(wdCol, (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      items.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
      setWithdrawals(items);
    }, (err) => console.error('Withdrawals snapshot error:', err));

    const usersCol = collection(db, 'artifacts', appId, 'public', 'data', 'users');
    const unsubUsers = onSnapshot(usersCol, (snap) => {
      setAdminUsers(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    }, (err) => console.error('Users snapshot error:', err));

    return () => {
      unsubSettings(); unsubProfile(); unsubLinks(); unsubLogs(); unsubWd(); unsubUsers();
    };
  }, [user]);

  const formatMoney = useCallback((usdVal) => {
    const num = Number(usdVal) || 0;
    if (currency === 'INR') return `₹${(num * USD_TO_INR).toFixed(2)}`;
    return `$${num.toFixed(4)}`;
  }, [currency]);

  const copyText = useCallback((text, msg = 'Copied!') => {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(() => showToast(msg)).catch(() => showToast(msg));
    } else {
      showToast(msg);
    }
  }, [showToast]);

  const handleSeedDemoData = async () => {
    if (!isCloudReady || !db) {
      setLinks(INITIAL_LINKS);
      setClickLogs(INITIAL_CLICK_LOGS);
      setWithdrawals(INITIAL_WITHDRAWALS);
      setAdminUsers(INITIAL_ADMIN_USERS);
      setGlobalCpm(4.20);
      setCpmDraft(4.20);
      showToast('Demo data loaded in local preview mode!');
      return;
    }
    setSeeding(true);
    try {
      for (const link of INITIAL_LINKS) {
        const { id, ...rest } = link;
        await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'links', id), { ...rest, ownerUid: user.uid }, { merge: true });
      }
      for (const log of INITIAL_CLICK_LOGS) {
        const { id, ...rest } = log;
        await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'clickLogs', id), rest, { merge: true });
      }
      for (const wd of INITIAL_WITHDRAWALS) {
        const { id, ...rest } = wd;
        await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'withdrawals', id), { ...rest, userId: user.uid }, { merge: true });
      }
      for (const u of INITIAL_ADMIN_USERS) {
        const { id, ...rest } = u;
        await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'users', id), rest, { merge: true });
      }
      showToast('Demo data seeded to Cloud Firestore!');
    } catch (err) {
      console.error('Seed error:', err);
      showToast('Failed to seed demo data.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  const chartData = useMemo(() => generateDailyChartData(globalCpm), [globalCpm]);

  const stats = useMemo(() => {
    const totalViews = links.reduce((sum, l) => sum + (Number(l.views) || 0), 0);
    const totalEarnings = links.reduce((sum, l) => sum + (Number(l.earnings) || 0), 0);
    const referralEarnings = totalEarnings > 0 ? 18.45 : 0;
    const avgCpm = totalViews > 0 ? (totalEarnings / totalViews) * 1000 : globalCpm;
    const pendingWd = withdrawals.filter(w => w.status === 'Pending' || w.status === 'Approved').reduce((s, w) => s + (Number(w.amount) || 0), 0);
    const paidWd = withdrawals.filter(w => w.status === 'Paid').reduce((s, w) => s + (Number(w.amount) || 0), 0);
    const availableBalance = Math.max(0, totalEarnings + referralEarnings - pendingWd - paidWd);
    return {
      totalViews,
      totalEarnings,
      referralEarnings,
      avgCpm,
      availableBalance,
      pendingWd,
      paidWd,
      todayViews: totalViews > 0 ? Math.min(4580, totalViews) : 0,
      todayEarnings: totalViews > 0 ? Number(((Math.min(4580, totalViews) * 0.97 / 1000) * globalCpm).toFixed(2)) : 0,
    };
  }, [links, withdrawals, globalCpm]);

  const top10Links = useMemo(() => [...links].sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 10), [links]);
  const filteredLinks = useMemo(() => links.filter(l => {
    const q = searchQuery.toLowerCase();
    const matchesSearch = (l.title || '').toLowerCase().includes(q) || (l.slug || '').toLowerCase().includes(q) || (l.originalUrl || '').toLowerCase().includes(q);
    const matchesStatus = statusFilter === 'All' || (statusFilter === 'Password-Protected' ? Boolean(l.password) : l.status === statusFilter);
    return matchesSearch && matchesStatus;
  }), [links, searchQuery, statusFilter]);
  const flaggedLogs = useMemo(() => clickLogs.filter(l => l.status !== 'Valid'), [clickLogs]);
  const recentCreations = rateTimestamps.filter(ts => Date.now() - ts < 60000).length;
  const remainingRate = Math.max(0, RATE_LIMIT_MAX - recentCreations);

  const handleSignOut = async () => {
    try {
      if (isCloudReady && auth) {
        await signOut(auth);
      } else {
        setUser(null);
      }
      showToast('Signed out.');
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateLink = async (e) => {
    e.preventDefault();
    const now = Date.now();
    const activeWindow = rateTimestamps.filter(ts => now - ts < 60000);
    if (activeWindow.length >= RATE_LIMIT_MAX) {
      showToast('Rate limit hit: Max 5 links per minute.', 'error');
      return;
    }
    if (!shortenForm.url.trim()) {
      showToast('Please paste a valid destination URL.', 'error');
      return;
    }
    const normalizedUrl = shortenForm.url.startsWith('http') ? shortenForm.url.trim() : `https://${shortenForm.url.trim()}`;
    const slug = (shortenForm.slug.trim().toLowerCase().replace(/[^a-z0-9-_]/g, '') || Math.random().toString(36).slice(2, 8));
    if (links.some(l => l.slug === slug)) {
      showToast('That custom slug is already taken.', 'error');
      return;
    }
    const newLink = {
      id: `lnk_${Date.now()}`,
      slug,
      shortUrl: `https://rdlnk.gg/${slug}`,
      originalUrl: normalizedUrl,
      title: shortenForm.title.trim() || `Link /${slug}`,
      views: 0,
      earnings: 0,
      cpm: globalCpm,
      status: 'Active',
      password: shortenForm.password.trim(),
      expiresAt: shortenForm.expiresAt,
      ownerUid: user?.uid || 'demo-user-01',
      createdAt: new Date().toISOString(),
    };
    if (!isCloudReady || !db) {
      setLinks(prev => [newLink, ...prev]);
      setRateTimestamps([...activeWindow, now]);
      setLastCreatedLink(newLink);
      setShortenForm({ url: '', title: '', slug: '', expiresAt: '', password: '' });
      showToast('Short link created!');
      return;
    }
    try {
      const { id, ...rest } = newLink;
      const ref = await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'links'), rest);
      setRateTimestamps([...activeWindow, now]);
      setLastCreatedLink({ id: ref.id, ...rest });
      setShortenForm({ url: '', title: '', slug: '', expiresAt: '', password: '' });
      showToast('Short link saved to Cloud!');
    } catch (err) {
      console.error(err);
      showToast('Failed to save link.', 'error');
    }
  };

  const handleToggleLinkStatus = async (link) => {
    const next = link.status === 'Active' ? 'Disabled' : 'Active';
    if (!isCloudReady || !db) {
      setLinks(prev => prev.map(l => l.id === link.id ? { ...l, status: next } : l));
      showToast(`Link marked ${next}.`);
      return;
    }
    await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'links', link.id), { status: next });
    showToast(`Link marked ${next}.`);
  };

  const handleDeleteLink = async (id) => {
    if (!isCloudReady || !db) {
      setLinks(prev => prev.filter(l => l.id !== id));
      showToast('Link deleted.', 'error');
      return;
    }
    await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'links', id));
    showToast('Link deleted from Cloud.', 'error');
  };

  const handleSaveEditLink = async (e) => {
    e.preventDefault();
    if (!editingLink) return;
    if (!isCloudReady || !db) {
      setLinks(prev => prev.map(l => l.id === editingLink.id ? editingLink : l));
      setEditingLink(null);
      showToast('Destination URL updated!');
      return;
    }
    await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'links', editingLink.id), {
      title: editingLink.title,
      originalUrl: editingLink.originalUrl,
    });
    setEditingLink(null);
    showToast('Destination URL updated in Cloud!');
  };

  const handleOpenTestLink = (link) => {
    setTestModalLink(link);
    setTestPasswordInput('');
    setTestStage('checking');
    setTimeout(() => {
      setTestStage(link.password ? 'password' : 'ready');
    }, 800);
  };

  const handleWithdrawSubmit = async (e) => {
    e.preventDefault();
    const methodObj = PAYOUT_METHODS.find(m => m.id === wdMethod);
    const amt = parseFloat(wdAmount);
    if (!amt || isNaN(amt)) return showToast('Enter a valid withdrawal amount.', 'error');
    if (amt < methodObj.minUsd) return showToast(`Minimum withdrawal for ${methodObj.name} is $${methodObj.minUsd}.`, 'error');
    if (amt > stats.availableBalance) return showToast('Insufficient available balance.', 'error');
    if (!wdAccount.trim()) return showToast('Please enter a valid payout address/UPI ID.', 'error');
    const newWd = {
      id: `wd_${Date.now().toString().slice(-4)}`,
      userId: user?.uid || 'demo-user-01',
      date: new Date().toISOString(),
      method: methodObj.name,
      account: wdAccount.trim(),
      amount: amt,
      status: 'Pending',
    };
    if (!isCloudReady || !db) {
      setWithdrawals(prev => [newWd, ...prev]);
      setWdAmount('');
      showToast('Withdrawal request submitted!');
      return;
    }
    await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'withdrawals'), newWd);
    setWdAmount('');
    showToast('Withdrawal request saved to Firestore!');
  };

  const handleSaveProfile = async () => {
    if (!isCloudReady || !db || !user) {
      showToast('Profile & payout settings saved locally!');
      return;
    }
    await setDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'profile', 'main'), profile, { merge: true });
    showToast('Profile & payout wallets saved to Cloud!');
  };

  const handleAdminPayoutStatus = async (id, status) => {
    if (!isCloudReady || !db) {
      setWithdrawals(prev => prev.map(w => w.id === id ? { ...w, status } : w));
      showToast(`Payout marked as ${status}.`);
      return;
    }
    await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'withdrawals', id), { status });
    showToast(`Payout marked as ${status}.`);
  };

  const handleAdminFlagAction = async (logId, newStatus) => {
    if (!isCloudReady || !db) {
      setClickLogs(prev => prev.map(l => l.id === logId ? { ...l, status: newStatus } : l));
      showToast(`Flagged log updated to ${newStatus}.`);
      return;
    }
    await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'clickLogs', logId), { status: newStatus });
    showToast(`Flagged log updated to ${newStatus}.`);
  };

  const handleAdminToggleUser = async (u) => {
    const next = u.status === 'Active' ? 'Suspended' : 'Active';
    if (!isCloudReady || !db) {
      setAdminUsers(prev => prev.map(usr => usr.id === u.id ? { ...usr, status: next } : usr));
      showToast(`User account marked ${next}.`);
      return;
    }
    await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'users', u.id), { status: next });
    showToast(`User account marked ${next}.`);
  };

  const handleSaveGlobalSettings = async (e) => {
    e.preventDefault();
    const parsedCpm = parseFloat(cpmDraft);
    const nextCpm = !isNaN(parsedCpm) && parsedCpm > 0 ? parsedCpm : globalCpm;
    setGlobalCpm(nextCpm);
    setTier1Note(tier1Draft);
    setAnnouncement(announcementDraft);
    if (isCloudReady && db) {
      await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'settings', 'global'), {
        globalCpm: nextCpm,
        tier1Note: tier1Draft,
        announcement: announcementDraft,
      }, { merge: true });
    }
    showToast('Global CPM & Announcement updated!');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#f4f7fc] flex items-center justify-center">
        <div className="text-center space-y-2">
          <div className="w-10 h-10 rounded-xl bg-[#0b44b4] text-white flex items-center justify-center mx-auto animate-pulse">
            <Link2 className="w-5 h-5" />
          </div>
          <p className="text-xs font-bold text-slate-500">Loading ChigguPay...</p>
        </div>
      </div>
    );
  }

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: BarChart3, color: 'text-indigo-500' },
    { id: 'links', label: 'Manage Links', icon: Link2, color: 'text-blue-500' },
    { id: 'wallet', label: 'Payments', icon: Wallet, color: 'text-purple-500' },
    { id: 'shorten', label: 'Tools', icon: Sparkles, color: 'text-rose-400' },
    { id: 'antiabuse', label: 'Referrals', icon: Users, color: 'text-amber-500' },
    { id: 'profile', label: 'Settings', icon: Settings, color: 'text-emerald-500' },
    { id: 'admin', label: 'Support', icon: ShieldAlert, color: 'text-rose-500' },
  ];

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-[#f4f7fc] text-slate-900 flex font-sans selection:bg-[#0b44b4] selection:text-white">
      {toast && (
        <div className={`fixed bottom-4 left-4 right-4 sm:left-auto sm:right-5 sm:bottom-5 z-[100] flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-xl border text-xs font-bold transition-all ${
          toast.type === 'error'
            ? 'bg-red-600 text-white border-red-500'
            : 'bg-slate-900 text-white border-slate-800'
        }`}>
          {toast.type === 'error' ? <XCircle className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
          <span className="truncate">{toast.message}</span>
        </div>
      )}

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-xs lg:hidden" onClick={() => setMobileMenuOpen(false)} />
      )}

      <aside className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-72 bg-white border-r border-slate-200 flex flex-col justify-between transition-transform duration-200 ${
        mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
      }`}>
        <div className="flex flex-col flex-1 min-h-0">
          <div className="flex justify-end p-3 lg:hidden">
            <button onClick={() => setMobileMenuOpen(false)} className="p-1.5 rounded-full border border-slate-200 text-slate-400 hover:text-slate-700 cursor-pointer" aria-label="Close menu">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="flex flex-col items-center pt-2 pb-6 px-4 border-b border-slate-100">
            <div className="relative">
              <div className="w-20 h-20 rounded-full bg-indigo-200 flex items-center justify-center text-3xl font-extrabold text-[#0b44b4] shadow-inner">
                {(profile.alias || 'C').charAt(0).toUpperCase()}
              </div>
              <span className="w-4 h-4 rounded-full bg-emerald-500 border-2 border-white absolute bottom-1 right-1" />
            </div>
            <div className="mt-3 text-base font-bold text-[#0b44b4] truncate max-w-full">{profile.alias || 'ChigguPay User'}</div>
            <div className="text-[11px] font-semibold text-slate-400">ChigguPay</div>
          </div>
          <nav className="flex-1 overflow-y-auto p-4 space-y-1.5">
            {navItems.map(item => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => { setActiveTab(item.id); setMobileMenuOpen(false); }}
                  className={`w-full flex items-center gap-3.5 px-3.5 py-2.5 rounded-xl text-[15px] font-medium transition-all cursor-pointer ${
                    isActive ? 'bg-[#0b44b4]/10 text-[#0b44b4] font-bold' : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Icon className={`w-5 h-5 shrink-0 ${isActive ? 'text-[#0b44b4]' : item.color}`} />
                  <span className="truncate flex-1 text-left">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
        <div className="p-3 border-t border-slate-100 space-y-2 shrink-0">
          <button
            onClick={handleSeedDemoData}
            disabled={seeding}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[#0b44b4] text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            <Database className="w-3.5 h-3.5" />
            {seeding ? 'Seeding...' : 'Seed Demo Data'}
          </button>
          <button
            onClick={handleSignOut}
            className="w-full flex items-center justify-center lg:justify-start gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-500 hover:bg-slate-100 hover:text-[#0b44b4] transition-colors cursor-pointer"
          >
            <LogOut className="w-5 h-5 shrink-0" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0 w-full max-w-full">
        <header className="sticky top-0 z-30 h-14 sm:h-16 bg-white border-b border-slate-200/80 px-3 sm:px-6 flex items-center justify-between gap-2 w-full">
          <div className="flex items-center gap-2.5 min-w-0">
            <button onClick={() => setMobileMenuOpen(true)} className="lg:hidden p-2 -ml-1 rounded-xl text-slate-600 hover:bg-slate-100 cursor-pointer shrink-0" aria-label="Open menu">
              <Menu className="w-5 h-5 sm:w-6 sm:h-6" />
            </button>
            <div className="text-base sm:text-lg font-extrabold tracking-tight text-[#0b44b4] truncate">
              Chiggu<span className="text-[#12b7e6]">Pay</span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button onClick={() => setActiveTab('profile')} className="w-9 h-9 sm:w-10 sm:h-10 rounded-full border border-slate-200 flex items-center justify-center text-slate-500 hover:border-[#0b44b4] hover:text-[#0b44b4] cursor-pointer shrink-0" title="Profile & Settings">
              <User className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>
        </header>

        <main className="flex-1 p-3 sm:p-5 lg:p-6 max-w-4xl w-full mx-auto space-y-4 sm:space-y-5 overflow-x-hidden">
          {activeTab === 'dashboard' && (
            <div className="space-y-4 sm:space-y-5 w-full">
              <div className="bg-white rounded-2xl p-3.5 sm:p-5 border border-slate-100 shadow-sm w-full">
                <form onSubmit={handleCreateLink} className="space-y-3">
                  <input
                    type="text"
                    placeholder="Your URL Here"
                    value={shortenForm.url}
                    onChange={e => setShortenForm({ ...shortenForm, url: e.target.value })}
                    className="w-full px-3.5 py-2.5 sm:py-3 rounded-xl bg-slate-100/80 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0b44b4]/25"
                  />
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button type="submit" className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl bg-[#0b44b4] hover:bg-[#093691] text-white font-bold text-sm shadow-sm cursor-pointer">
                      Shorten
                    </button>
                    <button type="button" onClick={() => setActiveTab('shorten')} className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl bg-[#12b7e6] hover:bg-[#0ea3cd] text-white font-bold text-sm shadow-sm cursor-pointer">
                      Advance
                    </button>
                  </div>
                </form>
                {lastCreatedLink && (
                  <div className="mt-3 p-3 rounded-xl bg-blue-50 border border-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span className="text-xs sm:text-sm font-bold text-[#0b44b4] break-all">{lastCreatedLink.shortUrl}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button onClick={() => copyText(lastCreatedLink.shortUrl, 'Short URL copied!')} className="px-3 py-1.5 rounded-lg bg-[#0b44b4] text-white text-xs font-bold cursor-pointer">Copy</button>
                      <button onClick={() => setQrModalLink(lastCreatedLink)} className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 text-xs font-bold cursor-pointer">QR</button>
                    </div>
                  </div>
                )}
              </div>

              <div className="bg-[#0b44b4] text-white rounded-2xl py-2.5 px-4 text-center font-semibold text-xs sm:text-sm shadow-sm">
                Today's report &nbsp;/&nbsp; 30 December 08:15 AM
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:gap-4 w-full">
                <div className="bg-white rounded-2xl p-3 sm:p-4 shadow-sm border border-slate-100 min-w-0 overflow-hidden">
                  <div className="flex items-start justify-between gap-1.5">
                    <div className="min-w-0">
                      <div className="text-[10px] sm:text-[11px] font-bold uppercase text-slate-400 truncate">VIEWS</div>
                      <div className="text-base sm:text-xl font-extrabold text-slate-900 mt-0.5 truncate">{stats.todayViews.toLocaleString()}</div>
                    </div>
                    <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-[#1dd1a1] text-white flex items-center justify-center shrink-0">
                      <TrendingUp className="w-4 h-4 sm:w-5 sm:h-5" />
                    </div>
                  </div>
                  <div className="mt-2 sm:mt-3 text-[11px] sm:text-xs font-semibold text-emerald-500">↑ 100%</div>
                  <div className="text-[11px] sm:text-xs text-slate-500 mt-0.5 truncate">30-December</div>
                </div>

                <div className="bg-white rounded-2xl p-3 sm:p-4 shadow-sm border border-slate-100 min-w-0 overflow-hidden">
                  <div className="flex items-start justify-between gap-1.5">
                    <div className="min-w-0">
                      <div className="text-[10px] sm:text-[11px] font-bold uppercase text-slate-400 truncate">EARNINGS</div>
                      <div className="text-base sm:text-xl font-extrabold text-slate-900 mt-0.5 truncate">${stats.todayEarnings.toFixed(4)}</div>
                    </div>
                    <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-[#12b7e6] text-white flex items-center justify-center shrink-0">
                      <CreditCard className="w-4 h-4 sm:w-5 sm:h-5" />
                    </div>
                  </div>
                  <div className="mt-2 sm:mt-3 text-[11px] sm:text-xs font-semibold text-emerald-500">↑ 100%</div>
                  <div className="text-[11px] sm:text-xs text-slate-500 mt-0.5 truncate">30-December</div>
                </div>

                <div className="bg-white rounded-2xl p-3 sm:p-4 shadow-sm border border-slate-100 min-w-0 overflow-hidden">
                  <div className="flex items-start justify-between gap-1.5">
                    <div className="min-w-0">
                      <div className="text-[10px] sm:text-[11px] font-bold uppercase text-slate-400 truncate">REF EARN</div>
                      <div className="text-base sm:text-xl font-extrabold text-slate-900 mt-0.5 truncate">$0.0000</div>
                    </div>
                    <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-[#ff8c42] text-white flex items-center justify-center shrink-0">
                      <Users className="w-4 h-4 sm:w-5 sm:h-5" />
                    </div>
                  </div>
                  <div className="mt-2 sm:mt-3 text-[11px] sm:text-xs font-semibold text-emerald-500">↑ 100%</div>
                  <div className="text-[11px] sm:text-xs text-slate-500 mt-0.5 truncate">30-December</div>
                </div>

                <div className="bg-white rounded-2xl p-3 sm:p-4 shadow-sm border border-slate-100 min-w-0 overflow-hidden">
                  <div className="flex items-start justify-between gap-1.5">
                    <div className="min-w-0">
                      <div className="text-[10px] sm:text-[11px] font-bold uppercase text-slate-400 truncate">AVG CPM</div>
                      <div className="text-base sm:text-xl font-extrabold text-slate-900 mt-0.5 truncate">${stats.avgCpm.toFixed(4)}</div>
                    </div>
                    <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-[#a855f7] text-white flex items-center justify-center shrink-0 font-extrabold text-sm sm:text-base">
                      %
                    </div>
                  </div>
                  <div className="mt-2 sm:mt-3 text-[11px] sm:text-xs font-semibold text-emerald-500">↑ 100%</div>
                  <div className="text-[11px] sm:text-xs text-slate-500 mt-0.5 truncate">30-December</div>
                </div>
              </div>

              <div className="bg-[#0b44b4] text-white rounded-2xl py-2.5 px-4 text-center font-semibold text-xs sm:text-sm shadow-sm">
                This month's report &nbsp;/&nbsp; December-2026
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:gap-4 w-full">
                <div className="bg-white rounded-2xl p-3 sm:p-4 shadow-sm border border-slate-100 min-w-0 overflow-hidden">
                  <div className="flex items-start justify-between gap-1.5">
                    <div className="min-w-0">
                      <div className="text-[10px] sm:text-[11px] font-bold uppercase text-slate-400 truncate">VIEWS</div>
                      <div className="text-base sm:text-xl font-extrabold text-slate-900 mt-0.5 truncate">{stats.totalViews.toLocaleString()}</div>
                    </div>
                    <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-[#1dd1a1] text-white flex items-center justify-center shrink-0">
                      <Eye className="w-4 h-4 sm:w-5 sm:h-5" />
                    </div>
                  </div>
                  <div className="mt-2 sm:mt-3 text-[11px] sm:text-xs font-semibold text-emerald-500">↑ 100%</div>
                  <div className="text-[11px] sm:text-xs text-slate-500 mt-0.5 truncate">December-2026</div>
                </div>

                <div className="bg-white rounded-2xl p-3 sm:p-4 shadow-sm border border-slate-100 min-w-0 overflow-hidden">
                  <div className="flex items-start justify-between gap-1.5">
                    <div className="min-w-0">
                      <div className="text-[10px] sm:text-[11px] font-bold uppercase text-slate-400 truncate">EARNINGS</div>
                      <div className="text-base sm:text-xl font-extrabold text-slate-900 mt-0.5 truncate">${stats.totalEarnings.toFixed(4)}</div>
                    </div>
                    <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-[#12b7e6] text-white flex items-center justify-center shrink-0">
                      <DollarSign className="w-4 h-4 sm:w-5 sm:h-5" />
                    </div>
                  </div>
                  <div className="mt-2 sm:mt-3 text-[11px] sm:text-xs font-semibold text-emerald-500">↑ 100%</div>
                  <div className="text-[11px] sm:text-xs text-slate-500 mt-0.5 truncate">December-2026</div>
                </div>

                <div className="bg-white rounded-2xl p-3 sm:p-4 shadow-sm border border-slate-100 min-w-0 overflow-hidden">
                  <div className="flex items-start justify-between gap-1.5">
                    <div className="min-w-0">
                      <div className="text-[10px] sm:text-[11px] font-bold uppercase text-slate-400 truncate">REF EARN</div>
                      <div className="text-base sm:text-xl font-extrabold text-slate-900 mt-0.5 truncate">${stats.referralEarnings.toFixed(4)}</div>
                    </div>
                    <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-[#ff8c42] text-white flex items-center justify-center shrink-0">
                      <Users className="w-4 h-4 sm:w-5 sm:h-5" />
                    </div>
                  </div>
                  <div className="mt-2 sm:mt-3 text-[11px] sm:text-xs font-semibold text-emerald-500">↑ 100%</div>
                  <div className="text-[11px] sm:text-xs text-slate-500 mt-0.5 truncate">December-2026</div>
                </div>

                <div className="bg-white rounded-2xl p-3 sm:p-4 shadow-sm border border-slate-100 min-w-0 overflow-hidden">
                  <div className="flex items-start justify-between gap-1.5">
                    <div className="min-w-0">
                      <div className="text-[10px] sm:text-[11px] font-bold uppercase text-slate-400 truncate">AVG CPM</div>
                      <div className="text-base sm:text-xl font-extrabold text-slate-900 mt-0.5 truncate">${stats.avgCpm.toFixed(4)}</div>
                    </div>
                    <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-[#a855f7] text-white flex items-center justify-center shrink-0 font-extrabold text-sm sm:text-base">
                      %
                    </div>
                  </div>
                  <div className="mt-2 sm:mt-3 text-[11px] sm:text-xs font-semibold text-emerald-500">↑ 100%</div>
                  <div className="text-[11px] sm:text-xs text-slate-500 mt-0.5 truncate">December-2026</div>
                </div>
              </div>

              <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-slate-100 space-y-4">
                <h3 className="text-base font-bold text-[#0b44b4]">Announcements</h3>
                <div className="space-y-2 text-sm text-slate-700 border-b border-slate-100 pb-4">
                  <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                    <span className="font-bold text-slate-900">» Important Notice</span>
                    <span className="text-slate-400 flex items-center gap-1"><Clock className="w-3 h-3" /> 12/23/24, 12:30 PM</span>
                  </div>
                  <p>Kindly, <strong className="text-emerald-600">upload your traffic sources</strong> after registration to verify your traffic sources.</p>
                  <button onClick={() => setActiveTab('antiabuse')} className="text-rose-500 font-bold hover:underline cursor-pointer">Click Here to Upload</button>
                  <div className="font-bold pt-1">Today Exchange Rates:</div>
                  <div className="font-extrabold text-slate-900">1USDT = 0.70$</div>
                </div>
                <div className="space-y-2 text-sm text-slate-700">
                  <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                    <span className="font-bold text-slate-900">» Type of traffic which is not Allowed.</span>
                    <span className="text-slate-400 flex items-center gap-1"><Clock className="w-3 h-3" /> 10/19/24, 5:36 PM</span>
                  </div>
                  <ul className="list-disc pl-5 space-y-1 font-medium text-slate-800 text-xs sm:text-sm">
                    <li>Faucet/PTC sites</li>
                    <li>Force Click On the link</li>
                    <li>Self Clicks</li>
                    <li>Vpn/proxy clicks</li>
                    <li>Task Completing Websites</li>
                  </ul>
                </div>
              </div>

              <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-slate-100">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="font-bold text-[#0b44b4]">Statistics</h4>
                  <span className="text-xs font-semibold px-3 py-1.5 rounded-full bg-slate-100 text-[#0b44b4]">December 2026 ⌄</span>
                </div>
                <div className="h-60 sm:h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ backgroundColor: '#0f172a', color: '#fff', borderRadius: '10px', border: 'none', fontSize: '12px' }} />
                      <Area type="monotone" dataKey="views" name="Views" stroke="#22c5d4" strokeWidth={2.5} fill="#22c5d4" fillOpacity={0.08} dot={{ r: 3, fill: '#22c5d4' }} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
                <p className="text-center text-xs text-slate-500 mt-2">Data is reported in Asia/Kolkata timezone</p>
              </div>

              <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                <div className="p-4 sm:p-5 pb-3"><h4 className="font-bold text-[#0b44b4]">Reports</h4></div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="text-slate-500 font-semibold border-b border-slate-100">
                      <tr>
                        <th className="py-2.5 px-3 sm:px-4">Date</th>
                        <th className="py-2.5 px-3 sm:px-4">Views</th>
                        <th className="py-2.5 px-3 sm:px-4">Earnings</th>
                        <th className="py-2.5 px-3 sm:px-4">CPM</th>
                        <th className="py-2.5 px-3 sm:px-4">Ref</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {chartData.slice(-6).reverse().map((row, idx) => (
                        <tr key={idx} className={idx % 2 === 0 ? 'bg-slate-50/70' : 'bg-white'}>
                          <td className="py-3 px-3 sm:px-4 font-semibold text-slate-700 whitespace-nowrap">{row.date}</td>
                          <td className="py-3 px-3 sm:px-4 font-semibold">{row.views}</td>
                          <td className="py-3 px-3 sm:px-4 font-bold">${row.earnings.toFixed(4)}</td>
                          <td className="py-3 px-3 sm:px-4">${row.cpm.toFixed(4)}</td>
                          <td className="py-3 px-3 sm:px-4">$0.0000</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                <div className="p-4 sm:p-5 pb-3"><h4 className="font-bold text-[#0b44b4]">Top 10 Links</h4></div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="text-slate-700 font-bold border-b border-slate-100">
                      <tr>
                        <th className="py-2.5 px-3 sm:px-4">Alias</th>
                        <th className="py-2.5 px-3 sm:px-4">Views</th>
                        <th className="py-2.5 px-3 sm:px-4">Link Earnings</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {top10Links.map((link) => (
                        <tr key={link.id} className="hover:bg-slate-50">
                          <td className="py-3 px-3 sm:px-4 font-bold text-[#0b44b4]">/{link.slug}</td>
                          <td className="py-3 px-3 sm:px-4 font-semibold">{link.views.toLocaleString()}</td>
                          <td className="py-3 px-3 sm:px-4 font-bold">${Number(link.earnings || 0).toFixed(4)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <footer className="text-center text-xs text-slate-500 py-4">Copyright © ChigguPay 2026</footer>
            </div>
          )}

          {activeTab === 'shorten' && (
            <div className="bg-white rounded-2xl p-4 sm:p-6 border border-slate-100 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900">Create Monetized Short Link</h3>
                  <p className="text-xs text-slate-500">Custom slug, expiration date, or password lock.</p>
                </div>
                <div className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  Rate Limit: {remainingRate}/{RATE_LIMIT_MAX}
                </div>
              </div>
              <form onSubmit={handleCreateLink} className="space-y-3.5">
                <input type="text" required placeholder="https://example.com/your-link" value={shortenForm.url} onChange={e => setShortenForm({ ...shortenForm, url: e.target.value })} className="w-full px-4 py-2.5 rounded-xl bg-slate-100/80 text-sm focus:outline-none focus:ring-2 focus:ring-[#0b44b4]/25" />
                <div className="grid sm:grid-cols-2 gap-3.5">
                  <input type="text" placeholder="Title (Optional)" value={shortenForm.title} onChange={e => setShortenForm({ ...shortenForm, title: e.target.value })} className="w-full px-4 py-2.5 rounded-xl bg-slate-100/80 text-sm focus:outline-none" />
                  <input type="text" placeholder="Custom Slug (Optional)" value={shortenForm.slug} onChange={e => setShortenForm({ ...shortenForm, slug: e.target.value })} className="w-full px-4 py-2.5 rounded-xl bg-slate-100/80 text-sm focus:outline-none" />
                </div>
                <div className="grid sm:grid-cols-2 gap-3.5">
                  <input type="date" value={shortenForm.expiresAt} onChange={e => setShortenForm({ ...shortenForm, expiresAt: e.target.value })} className="w-full px-4 py-2.5 rounded-xl bg-slate-100/80 text-sm focus:outline-none" />
                  <input type="text" placeholder="Password (Optional)" value={shortenForm.password} onChange={e => setShortenForm({ ...shortenForm, password: e.target.value })} className="w-full px-4 py-2.5 rounded-xl bg-slate-100/80 text-sm focus:outline-none" />
                </div>
                <button type="submit" className="w-full py-3 rounded-xl bg-[#0b44b4] hover:bg-[#093691] text-white font-bold text-sm cursor-pointer">Generate Short Link</button>
              </form>
            </div>
          )}

          {activeTab === 'links' && (
            <div className="space-y-4">
              <div className="bg-white rounded-2xl p-3.5 border border-slate-100 shadow-sm flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input type="text" placeholder="Search links..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none" />
                </div>
                <div className="flex gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                  {['All', 'Active', 'Disabled', 'Expired'].map(st => (
                    <button key={st} onClick={() => setStatusFilter(st)} className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap border cursor-pointer ${statusFilter === st ? 'bg-[#0b44b4] text-white border-[#0b44b4]' : 'bg-white text-slate-600 border-slate-200'}`}>{st}</button>
                  ))}
                </div>
              </div>
              <div className="grid gap-3">
                {filteredLinks.map(link => (
                  <div key={link.id} className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-bold text-slate-900 truncate">{link.title}</div>
                      <StatusBadge status={link.status} />
                    </div>
                    <div className="text-xs sm:text-sm font-bold text-[#0b44b4] break-all">{link.shortUrl}</div>
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <div className="text-xs text-slate-500"><strong>{link.views.toLocaleString()}</strong> views • <strong>{formatMoney(link.earnings)}</strong></div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button onClick={() => copyText(link.shortUrl, 'Copied!')} className="p-2 rounded-lg bg-slate-100 text-slate-700 cursor-pointer"><Copy className="w-4 h-4" /></button>
                        <button onClick={() => setQrModalLink(link)} className="p-2 rounded-lg bg-slate-100 text-slate-700 cursor-pointer"><QrCode className="w-4 h-4" /></button>
                        <button onClick={() => handleOpenTestLink(link)} className="p-2 rounded-lg bg-blue-50 text-[#0b44b4] cursor-pointer"><Play className="w-4 h-4" /></button>
                        <button onClick={() => setLogsModalLink(link)} className="p-2 rounded-lg bg-slate-100 text-slate-700 cursor-pointer"><Eye className="w-4 h-4" /></button>
                        <button onClick={() => setEditingLink({ ...link })} className="p-2 rounded-lg bg-slate-100 text-slate-700 cursor-pointer"><Edit3 className="w-4 h-4" /></button>
                        <button onClick={() => handleToggleLinkStatus(link)} className="p-2 rounded-lg bg-emerald-50 text-emerald-700 cursor-pointer"><Power className="w-4 h-4" /></button>
                        <button onClick={() => handleDeleteLink(link.id)} className="p-2 rounded-lg bg-red-50 text-red-600 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'wallet' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-[#0b44b4] text-white rounded-2xl p-4 shadow-sm">
                  <div className="text-xs text-blue-100">Available Balance</div>
                  <div className="text-2xl font-extrabold mt-1">{formatMoney(stats.availableBalance)}</div>
                </div>
                <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm">
                  <div className="text-xs text-slate-500">Pending Withdrawal</div>
                  <div className="text-2xl font-extrabold text-amber-600 mt-1">{formatMoney(stats.pendingWd)}</div>
                </div>
                <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm">
                  <div className="text-xs text-slate-500">Total Withdrawn</div>
                  <div className="text-2xl font-extrabold text-slate-900 mt-1">{formatMoney(stats.paidWd)}</div>
                </div>
              </div>
              <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-100 shadow-sm">
                <h4 className="font-bold text-slate-900 mb-3">Request Withdrawal</h4>
                <form onSubmit={handleWithdrawSubmit} className="space-y-3">
                  <select value={wdMethod} onChange={e => setWdMethod(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white">
                    {PAYOUT_METHODS.map(m => (<option key={m.id} value={m.id}>{m.name} (Min {m.minLabel})</option>))}
                  </select>
                  <input type="text" required value={wdAccount} onChange={e => setWdAccount(e.target.value)} placeholder="Wallet / UPI ID" className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" />
                  <input type="number" step="0.01" required value={wdAmount} onChange={e => setWdAmount(e.target.value)} placeholder="Amount (USD)" className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" />
                  <button type="submit" className="w-full py-2.5 rounded-xl bg-[#0b44b4] text-white font-bold text-sm cursor-pointer">Submit Withdrawal</button>
                </form>
              </div>
              <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                <div className="p-4 border-b border-slate-100 font-bold text-slate-900">Payout History</div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-slate-50 text-slate-500">
                      <tr><th className="py-2.5 px-3">Date</th><th className="py-2.5 px-3">Method</th><th className="py-2.5 px-3">Amount</th><th className="py-2.5 px-3">Status</th></tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {withdrawals.map(w => (
                        <tr key={w.id}>
                          <td className="py-2.5 px-3 whitespace-nowrap">{formatIST(w.date)}</td>
                          <td className="py-2.5 px-3">{w.method}</td>
                          <td className="py-2.5 px-3 font-bold">{formatMoney(w.amount)}</td>
                          <td className="py-2.5 px-3"><StatusBadge status={w.status} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'antiabuse' && (
            <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-100 shadow-sm space-y-4">
              <h4 className="font-bold text-[#0b44b4] flex items-center gap-2"><ShieldCheck className="w-5 h-5" /> Anti-Abuse & Flagged Clicks</h4>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-50 text-slate-500">
                    <tr><th className="py-2.5 px-3">Slug</th><th className="py-2.5 px-3">Country</th><th className="py-2.5 px-3">Referrer</th><th className="py-2.5 px-3">Flag</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {flaggedLogs.map(log => (
                      <tr key={log.id}>
                        <td className="py-2.5 px-3 font-bold text-[#0b44b4]">/{log.slug}</td>
                        <td className="py-2.5 px-3">{log.country}</td>
                        <td className="py-2.5 px-3">{log.referrer}</td>
                        <td className="py-2.5 px-3"><StatusBadge status={log.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'profile' && (
            <div className="bg-white rounded-2xl p-4 sm:p-6 border border-slate-100 shadow-sm space-y-5">
              <h3 className="text-base sm:text-lg font-bold text-slate-800 border-b border-slate-100 pb-2">Billing Address & Withdrawal Info</h3>
              <div className="grid sm:grid-cols-2 gap-3 text-sm">
                <input placeholder="First Name" value={profile.firstName || ''} onChange={e => setProfile({ ...profile, firstName: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100/80" />
                <input placeholder="Last Name" value={profile.lastName || ''} onChange={e => setProfile({ ...profile, lastName: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100/80" />
                <input placeholder="City" value={profile.city || ''} onChange={e => setProfile({ ...profile, city: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100/80" />
                <input placeholder="Phone" value={profile.phone || ''} onChange={e => setProfile({ ...profile, phone: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100/80" />
              </div>
              <div className="overflow-hidden rounded-xl border border-slate-200">
                <table className="w-full text-center text-xs border-collapse">
                  <thead className="bg-slate-50 font-bold border-b border-slate-200">
                    <tr><th className="py-2 px-2">Withdraw Method</th><th className="py-2 px-2">Minimum Withdrawal Amount</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {PAYOUT_METHODS.map((m, idx) => (
                      <tr key={m.id} className={idx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'}>
                        <td className="py-2 px-2 font-medium">{m.name}</td>
                        <td className="py-2 px-2 font-bold">{m.minLabel}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <textarea
                rows={3}
                placeholder={PAYOUT_METHODS.find(m => m.id === wdMethod)?.placeholder}
                value={profile.wallets[wdMethod] || ''}
                onChange={e => setProfile({ ...profile, wallets: { ...profile.wallets, [wdMethod]: e.target.value } })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100/80 text-sm"
              />
              <button onClick={handleSaveProfile} className="px-6 py-2.5 rounded-xl bg-[#0b44b4] text-white font-bold text-sm cursor-pointer">Submit</button>
            </div>
          )}

          {activeTab === 'admin' && (
            <div className="space-y-4">
              <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-100 shadow-sm">
                <h4 className="font-bold text-[#0b44b4] mb-3">Global CPM & Announcement Settings</h4>
                <form onSubmit={handleSaveGlobalSettings} className="space-y-3">
                  <input type="number" step="0.1" value={cpmDraft} onChange={e => setCpmDraft(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" />
                  <input type="text" value={announcementDraft} onChange={e => setAnnouncementDraft(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" />
                  <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#0b44b4] text-white text-xs font-bold cursor-pointer">Save Settings</button>
                </form>
              </div>
              <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                <div className="p-4 border-b border-slate-100 font-bold text-slate-900">Payout Approval Queue</div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-slate-50 text-slate-500">
                      <tr><th className="py-2.5 px-3">Method</th><th className="py-2.5 px-3">Amount</th><th className="py-2.5 px-3">Status</th><th className="py-2.5 px-3 text-right">Actions</th></tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {withdrawals.map(w => (
                        <tr key={w.id}>
                          <td className="py-2.5 px-3">{w.method}</td>
                          <td className="py-2.5 px-3 font-bold">{formatMoney(w.amount)}</td>
                          <td className="py-2.5 px-3"><StatusBadge status={w.status} /></td>
                          <td className="py-2.5 px-3 text-right space-x-1 whitespace-nowrap">
                            <button onClick={() => handleAdminPayoutStatus(w.id, 'Approved')} className="px-2 py-1 rounded bg-blue-50 text-blue-700 font-bold cursor-pointer">Approve</button>
                            <button onClick={() => handleAdminPayoutStatus(w.id, 'Paid')} className="px-2 py-1 rounded bg-emerald-50 text-emerald-700 font-bold cursor-pointer">Paid</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                <div className="p-4 border-b border-slate-100 font-bold text-slate-900">Registered Creators</div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-slate-50 text-slate-500">
                      <tr><th className="py-2.5 px-3">Creator</th><th className="py-2.5 px-3">Earnings</th><th className="py-2.5 px-3">Status</th><th className="py-2.5 px-3 text-right">Action</th></tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {adminUsers.map(u => (
                        <tr key={u.id}>
                          <td className="py-2.5 px-3 font-bold">{u.alias}</td>
                          <td className="py-2.5 px-3">{formatMoney(u.earnings)}</td>
                          <td className="py-2.5 px-3"><StatusBadge status={u.status} /></td>
                          <td className="py-2.5 px-3 text-right">
                            <button onClick={() => handleAdminToggleUser(u)} className="px-2.5 py-1 rounded bg-slate-100 font-bold cursor-pointer">{u.status === 'Active' ? 'Suspend' : 'Activate'}</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {editingLink && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-5 shadow-2xl space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-bold">Edit Link</h4>
              <button onClick={() => setEditingLink(null)} className="cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSaveEditLink} className="space-y-3">
              <input value={editingLink.title} onChange={e => setEditingLink({ ...editingLink, title: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
              <input value={editingLink.originalUrl} onChange={e => setEditingLink({ ...editingLink, originalUrl: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-[#0b44b4] text-white font-bold text-sm cursor-pointer">Save</button>
            </form>
          </div>
        </div>
      )}

      {logsModalLink && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[80vh] overflow-auto p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h4 className="font-bold">Logs — /{logsModalLink.slug}</h4>
              <button onClick={() => setLogsModalLink(null)} className="cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50"><tr><th className="py-2 px-2">Time</th><th className="py-2 px-2">Country</th><th className="py-2 px-2">Flag</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {clickLogs.map(log => (
                  <tr key={log.id}><td className="py-2 px-2">{formatIST(log.time)}</td><td className="py-2 px-2">{log.country}</td><td className="py-2 px-2"><StatusBadge status={log.status} /></td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {qrModalLink && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-xs p-5 text-center shadow-2xl">
            <div className="flex justify-end"><button onClick={() => setQrModalLink(null)} className="cursor-pointer"><X className="w-5 h-5" /></button></div>
            <h4 className="font-bold mb-2">QR Code</h4>
            <QrPreviewSVG value={qrModalLink.shortUrl} />
            <button onClick={() => copyText(qrModalLink.shortUrl, 'Copied!')} className="mt-4 w-full py-2 rounded-xl bg-[#0b44b4] text-white text-xs font-bold cursor-pointer">Copy Link</button>
          </div>
        </div>
      )}

      {testModalLink && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm p-5 text-center shadow-2xl space-y-3">
            <div className="flex justify-end"><button onClick={() => setTestModalLink(null)} className="cursor-pointer"><X className="w-5 h-5" /></button></div>
            {testStage === 'checking' && <p className="text-sm font-bold text-slate-700 py-4">Checking anti-abuse rules...</p>}
            {testStage === 'password' && (
              <div className="space-y-3">
                <p className="text-xs text-slate-500">Password hint: <strong>{testModalLink.password}</strong></p>
                <input value={testPasswordInput} onChange={e => setTestPasswordInput(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm text-center" />
                <button onClick={() => testPasswordInput === testModalLink.password ? setTestStage('ready') : showToast('Wrong password', 'error')} className="w-full py-2 rounded-xl bg-[#0b44b4] text-white text-xs font-bold cursor-pointer">Unlock</button>
              </div>
            )}
            {testStage === 'ready' && (
              <div className="space-y-3">
                <p className="text-sm font-bold text-emerald-600">Verification Passed!</p>
                <button onClick={() => { setTestModalLink(null); showToast('Simulated redirect done!'); }} className="w-full py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer">Proceed</button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
