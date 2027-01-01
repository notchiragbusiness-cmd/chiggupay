import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Link2, BarChart3, Wallet, ShieldAlert, Menu, X, LogOut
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
  getFirestore, doc, getDoc, setDoc, updateDoc, deleteDoc,
  onSnapshot, collection, addDoc, getDocs, query, where, increment
} from 'firebase/firestore';

// ---------------------------------------------------------------------------
// FIREBASE INITIALIZATION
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
const ACCENT = '#0b44b4';
const USD_TO_INR = 84.5;
const MONETAG_SMARTLINK = 'https://uplcm.com/4/12210662';
const DEFAULT_CPM = 9.0;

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
    return '31 Dec, 10:30 AM IST';
  }
};

const generateDailyChartData = (cpmBase = 9.0, links = []) => {
  const days = [];
  const now = new Date();
  const totalsByDate = {};

  links.forEach((l) => {
    const views = Number(l.views) || 0;
    const earnings = Number(l.earnings) || 0;
    if (views === 0 && earnings === 0) return;
    const d = l.createdAt ? new Date(l.createdAt) : now;
    const key = d.toLocaleDateString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
    });
    if (!totalsByDate[key]) {
      totalsByDate[key] = { views: 0, earnings: 0 };
    }
    totalsByDate[key].views += views;
    totalsByDate[key].earnings += earnings;
  });

  for (let i = 13; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const label = d.toLocaleDateString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
    });
    const entry = totalsByDate[label] || { views: 0, earnings: 0 };
    days.push({
      date: label,
      views: entry.views,
      validViews: entry.views,
      earnings: Number(entry.earnings.toFixed(4)),
      cpm: entry.views > 0 ? Number(((entry.earnings / entry.views) * 1000).toFixed(4)) : cpmBase,
    });
  }
  return days;
};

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
      <span className="w-1.5 h-1.5 rounded-full bg-current opacity-70" />
      {status}
    </span>
  );
};

const QrPreviewSVG = ({ value = 'https://chiggupay.vercel.app' }) => {
  const size = 15;
  const cells = useMemo(() => {
    let hash = 0;
    for (let i = 0; i < value.length; i++) hash = (hash * 31 + value.charCodeAt(i)) % 999999;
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
        if (isBorder || isFinderInner || (!isFinder && pseudo)) grid.push({ r, c });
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
  const [currency, setCurrency] = useState('USD');
  const [toast, setToast] = useState(null);

  const [links, setLinks] = useState([]);
  const [clickLogs, setClickLogs] = useState([]);
  const [withdrawals, setWithdrawals] = useState([]);
  const [adminUsers, setAdminUsers] = useState([]);

  const [globalCpm, setGlobalCpm] = useState(DEFAULT_CPM);
  const [tier1Note, setTier1Note] = useState('Tier-1 (US/UK/CA): $10.00 CPM • India (IN): $9.00 CPM');
  const [announcement, setAnnouncement] = useState('Welcome to ChigguPay! Shorten links & earn $9.00 CPM.');
  const [announcementDraft, setAnnouncementDraft] = useState(announcement);
  const [cpmDraft, setCpmDraft] = useState(globalCpm);
  const [tier1Draft, setTier1Draft] = useState(tier1Note);

  const [profile, setProfile] = useState({
    name: 'Creator',
    alias: 'chiggupay_user',
    email: 'user@chiggupay.com',
    wallets: { upi: '', binance: '', usdt_trc20: '', usdt_bep20: '', ltc: '', trx: '' },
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

  // Wallet Form
  const [wdMethod, setWdMethod] = useState('upi');
  const [wdAmount, setWdAmount] = useState('');
  const [wdAccount, setWdAccount] = useState('');

  // ---------------- 4-STEP MONETAG REDIRECT HANDLER (/r/:slug) ----------------
  const redirectSlug = useMemo(() => {
    const match = window.location.pathname.match(/^\/r\/([^/]+)$/);
    return match ? match[1] : null;
  }, []);
  const TOTAL_STEPS = 4;
  const STEP_TIMERS = { 1: 5, 2: 8, 3: 8, 4: 9 };
  const [redirectState, setRedirectState] = useState({
    loading: Boolean(redirectSlug),
    link: null,
    error: '',
    step: 1,
    countdown: STEP_TIMERS[1],
    counted: false,
  });

  useEffect(() => {
    if (!redirectSlug) return;
    let active = true;
    const fetchLink = async () => {
      try {
        if (!isCloudReady || !db) {
          setRedirectState((s) => ({ ...s, loading: false, error: 'Database not connected.' }));
          return;
        }
        const linksCol = collection(db, 'artifacts', appId, 'public', 'data', 'links');
        const q = query(linksCol, where('slug', '==', redirectSlug));
        const snap = await getDocs(q);
        if (!active) return;
        if (snap.empty) {
          setRedirectState((s) => ({ ...s, loading: false, error: 'Link not found or expired.' }));
          return;
        }
        const docSnap = snap.docs[0];
        const data = { id: docSnap.id, ...docSnap.data() };
        if (data.status && data.status !== 'Active') {
          setRedirectState((s) => ({ ...s, loading: false, error: 'This link is currently disabled.' }));
          return;
        }
        setRedirectState((s) => ({ ...s, loading: false, link: data, step: 1, countdown: STEP_TIMERS[1] }));
      } catch (err) {
        if (!active) return;
        setRedirectState((s) => ({ ...s, loading: false, error: 'Failed to load link.' }));
      }
    };
    fetchLink();
    return () => { active = false; };
  }, [redirectSlug]);

  useEffect(() => {
    if (!redirectSlug || !redirectState.link || redirectState.countdown <= 0) return;
    const timer = setTimeout(() => {
      setRedirectState((s) => ({ ...s, countdown: s.countdown - 1 }));
    }, 1000);
    return () => clearTimeout(timer);
  }, [redirectSlug, redirectState.link, redirectState.countdown, redirectState.step]);

  const handleNextStep = () => {
    if (redirectState.step === 1 || redirectState.step === 3) {
      window.open(MONETAG_SMARTLINK, '_blank', 'noopener,noreferrer');
    }
    setRedirectState((s) => {
      const nextStep = s.step + 1;
      return { ...s, step: nextStep, countdown: STEP_TIMERS[nextStep] || 5 };
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleProceedRedirect = async () => {
    const link = redirectState.link;
    if (!link) return;
    if (!redirectState.counted && isCloudReady && db) {
      try {
        const cpmRate = Number(link.cpm) || globalCpm || 4.2;
        const perClickEarn = Number((cpmRate / 1000).toFixed(4));
        await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'links', link.id), {
          views: increment(1),
          earnings: increment(perClickEarn),
        });
        await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'clickLogs'), {
          linkId: link.id,
          slug: link.slug,
          time: new Date().toISOString(),
          country: 'IN (India)',
          referrer: document.referrer || 'direct',
          status: 'Valid',
        });
        setRedirectState((s) => ({ ...s, counted: true }));
      } catch (err) {
        console.error('Click count error:', err);
      }
    }
    window.location.href = link.originalUrl;
  };

  // ---------------- FIREBASE AUTH & LISTENERS ----------------
  useEffect(() => {
    if (!isCloudReady) {
      setUser({ uid: 'demo-user-01', email: 'demo@chiggupay.com', isAnonymous: false });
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
    const unsub = onAuthStateChanged(auth, (u) => setUser(u));
    return () => unsub();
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
    const unsubSettings = onSnapshot(doc(db, 'artifacts', appId, 'public', 'data', 'settings', 'global'), (snap) => {
      if (snap.exists()) {
        const d = snap.data();
        if (typeof d.globalCpm === 'number') { setGlobalCpm(d.globalCpm); setCpmDraft(d.globalCpm); }
        if (d.tier1Note !== undefined) { setTier1Note(d.tier1Note); setTier1Draft(d.tier1Note); }
        if (d.announcement !== undefined) { setAnnouncement(d.announcement); setAnnouncementDraft(d.announcement); }
      }
    });
    const unsubLinks = onSnapshot(collection(db, 'artifacts', appId, 'public', 'data', 'links'), (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      items.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
      setLinks(items);
    });
    const unsubLogs = onSnapshot(collection(db, 'artifacts', appId, 'public', 'data', 'clickLogs'), (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      items.sort((a, b) => new Date(b.time || 0) - new Date(a.time || 0));
      setClickLogs(items);
    });
    const unsubWd = onSnapshot(collection(db, 'artifacts', appId, 'public', 'data', 'withdrawals'), (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      items.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
      setWithdrawals(items);
    });
    const unsubUsers = onSnapshot(collection(db, 'artifacts', appId, 'public', 'data', 'users'), (snap) => {
      setAdminUsers(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
    return () => { unsubSettings(); unsubLinks(); unsubLogs(); unsubWd(); unsubUsers(); };
  }, [user]);

  const formatMoney = useCallback((usdVal) => {
    const num = Number(usdVal) || 0;
    return currency === 'INR' ? `₹${(num * USD_TO_INR).toFixed(2)}` : `$${num.toFixed(4)}`;
  }, [currency]);

  const copyText = useCallback((text, msg = 'Copied!') => {
    if (navigator?.clipboard?.writeText) navigator.clipboard.writeText(text).then(() => showToast(msg)).catch(() => showToast(msg));
    else showToast(msg);
  }, [showToast]);

  const chartData = useMemo(() => generateDailyChartData(globalCpm, links), [globalCpm, links]);
  const stats = useMemo(() => {
    const totalViews = links.reduce((sum, l) => sum + (Number(l.views) || 0), 0);
    const totalEarnings = links.reduce((sum, l) => sum + (Number(l.earnings) || 0), 0);
    const avgCpm = totalViews > 0 ? (totalEarnings / totalViews) * 1000 : globalCpm;
    const pendingWd = withdrawals.filter(w => w.status === 'Pending' || w.status === 'Approved').reduce((s, w) => s + (Number(w.amount) || 0), 0);
    const paidWd = withdrawals.filter(w => w.status === 'Paid').reduce((s, w) => s + (Number(w.amount) || 0), 0);
    const availableBalance = Math.max(0, totalEarnings - pendingWd - paidWd);
    return { totalViews, totalEarnings, avgCpm, availableBalance, pendingWd, paidWd };
  }, [links, withdrawals, globalCpm]);

  const handleCreateLink = async (e) => {
    e.preventDefault();
    if (!shortenForm.url.trim()) return showToast('Please paste a valid URL.', 'error');
    const now = Date.now();
    const activeWindow = rateTimestamps.filter(ts => now - ts < 60000);
    if (activeWindow.length >= RATE_LIMIT_MAX) return showToast('Rate limit hit: Max 5 links/min.', 'error');
    const normalizedUrl = shortenForm.url.startsWith('http') ? shortenForm.url.trim() : `https://${shortenForm.url.trim()}`;
    const slug = (shortenForm.slug.trim().toLowerCase().replace(/[^a-z0-9-_]/g, '') || Math.random().toString(36).slice(2, 8));
    const origin = window.location.origin;
    const newLink = {
      slug,
      shortUrl: `${window.location.origin}/r/${slug}`,
      originalUrl: normalizedUrl,
      title: shortenForm.title.trim() || `Link /${slug}`,
      views: 0,
      earnings: 0,
      cpm: globalCpm,
      status: 'Active',
      password: shortenForm.password.trim(),
      expiresAt: shortenForm.expiresAt,
      ownerUid: user?.uid || 'anon',
      createdAt: new Date().toISOString(),
    };
    try {
      if (isCloudReady && db) {
        const ref = await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'links'), newLink);
        setLastCreatedLink({ id: ref.id, ...newLink });
      } else {
        const fake = { id: 'lnk_' + Date.now(), ...newLink };
        setLinks((p) => [fake, ...p]);
        setLastCreatedLink(fake);
      }
      setRateTimestamps([...activeWindow, now]);
      setShortenForm({ url: '', title: '', slug: '', expiresAt: '', password: '' });
      showToast('Short link created!');
    } catch (err) {
      showToast('Failed to save link.', 'error');
    }
  };

  // ---------------- RENDER REDIRECT PAGE IF URL IS /r/:slug ----------------
  if (redirectSlug) {
    const progressPct = Math.round((redirectState.step / TOTAL_STEPS) * 100);
    return (
      <div className="min-h-screen bg-[#f4f7fc] flex flex-col items-center justify-center p-4 font-sans">
        <div className="w-full max-w-md bg-white rounded-3xl p-5 shadow-lg border border-slate-100 text-center space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-[#0b44b4] text-white flex items-center justify-center">
                <Link2 className="w-5 h-5" />
              </div>
              <span className="text-lg font-extrabold text-[#0b44b4]">
                Chiggu<span className="text-[#12b7e6]">Pay</span>
              </span>
            </div>
            {redirectState.link && (
              <span className="px-3 py-1 rounded-full bg-blue-50 text-[#0b44b4] text-xs font-extrabold border border-blue-100">
                Step {redirectState.step} / {TOTAL_STEPS}
              </span>
            )}
          </div>

          {redirectState.link && (
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#0b44b4] to-[#12b7e6] transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          )}

          <a
            href={MONETAG_SMARTLINK}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[68px] rounded-2xl bg-blue-50 border border-blue-200 flex items-center justify-center p-3 text-xs font-bold text-[#0b44b4]"
          >
            Sponsored Offer • Tap to Continue Faster
          </a>

          {redirectState.loading ? (
            <div className="py-8">
              <div className="w-10 h-10 rounded-full border-4 border-slate-200 border-t-[#0b44b4] animate-spin mx-auto" />
              <p className="text-xs font-semibold text-slate-500 mt-2">Verifying link...</p>
            </div>
          ) : redirectState.error ? (
            <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-xs font-bold text-red-700">
              {redirectState.error}
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-sm font-extrabold text-slate-800 line-clamp-2">{redirectState.link.title}</p>

              {redirectState.countdown > 0 ? (
                <div className="py-5 px-6 rounded-2xl bg-blue-50 border border-blue-100">
                  <div className="text-xs font-semibold text-slate-500">
                    {redirectState.step < TOTAL_STEPS ? 'Next step unlocks in...' : 'Your link unlocks in...'}
                  </div>
                  <div className="text-4xl font-extrabold text-[#0b44b4] mt-1">{redirectState.countdown}s</div>
                </div>
              ) : redirectState.step < TOTAL_STEPS ? (
                <button
                  onClick={handleNextStep}
                  className="w-full py-3.5 rounded-xl bg-[#0b44b4] hover:bg-[#093691] text-white font-bold text-sm cursor-pointer"
                >
                  Click Here to Continue ({redirectState.step}/{TOTAL_STEPS})
                </button>
              ) : (
                <button
                  onClick={handleProceedRedirect}
                  className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm cursor-pointer"
                >
                  GET LINK & CONTINUE →
                </button>
              )}

              <a
                href={MONETAG_SMARTLINK}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[56px] rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center p-3 text-xs font-bold text-amber-800"
              >
                Advertisement • Tap to View Offer
              </a>
            </div>
          )}
        </div>
      </div>
    );
  }

  const handleLogout = async () => {
    try {
      if (isCloudReady && auth) {
        await auth.signOut();
      }
      setUser(null);
      setMobileMenuOpen(false);
      showToast('Logged out successfully!');
    } catch (err) {
      showToast('Failed to logout.', 'error');
    }
  };

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: BarChart3 },
    { id: 'links', label: 'Manage Links', icon: Link2 },
    { id: 'wallet', label: 'Payments', icon: Wallet },
    { id: 'admin', label: 'Admin', icon: ShieldAlert },
  ];

  return (
    <div className="min-h-screen bg-[#f4f7fc] text-slate-900 flex font-sans">
      {toast && (
        <div className={`fixed bottom-5 right-5 z-[100] px-4 py-3 rounded-2xl shadow-xl text-xs font-bold text-white ${toast.type === 'error' ? 'bg-red-600' : 'bg-slate-900'}`}>
          {toast.message}
        </div>
      )}

      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <aside className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-64 bg-white border-r border-slate-200 flex flex-col transition-transform ${mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <span className="text-xl font-extrabold text-[#0b44b4]">Chiggu<span className="text-[#12b7e6]">Pay</span></span>
          <button onClick={() => setMobileMenuOpen(false)} className="lg:hidden"><X className="w-5 h-5" /></button>
        </div>
        <nav className="flex-1 p-4 space-y-1.5 flex flex-col">
          {navItems.map(item => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => { setActiveTab(item.id); setMobileMenuOpen(false); }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold ${activeTab === item.id ? 'bg-[#0b44b4]/10 text-[#0b44b4]' : 'text-slate-600 hover:bg-slate-50'}`}
              >
                <Icon className="w-4 h-4" /> {item.label}
              </button>
            );
          })}
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-bold text-red-600 hover:bg-red-50 mt-auto border border-red-100 cursor-pointer"
          >
            <LogOut className="w-4 h-4" /> Logout
          </button>
        </nav>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 flex items-center justify-between">
          <button onClick={() => setMobileMenuOpen(true)} className="lg:hidden p-2"><Menu className="w-6 h-6" /></button>
          <div className="font-extrabold text-[#0b44b4]">Chiggu<span className="text-[#12b7e6]">Pay</span></div>
          <div className="flex items-center gap-2">
            <button onClick={() => setCurrency(c => c === 'USD' ? 'INR' : 'USD')} className="px-3 py-1.5 rounded-lg bg-slate-100 text-xs font-bold">{currency}</button>
            <button
              onClick={handleLogout}
              title="Logout"
              className="p-2 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 border border-red-100 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 max-w-4xl w-full mx-auto space-y-5">
          {activeTab === 'dashboard' && (
            <>
              <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm">
                <form onSubmit={handleCreateLink} className="space-y-3">
                  <input
                    type="text"
                    placeholder="Paste your URL here..."
                    value={shortenForm.url}
                    onChange={e => setShortenForm({ ...shortenForm, url: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl bg-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#0b44b4]/25"
                  />
                  <button type="submit" className="px-6 py-2.5 rounded-xl bg-[#0b44b4] text-white font-bold text-sm">Shorten</button>
                </form>
                {lastCreatedLink && (
                  <div className="mt-3 p-3 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#0b44b4] truncate">{lastCreatedLink.shortUrl}</span>
                    <button onClick={() => copyText(lastCreatedLink.shortUrl, 'Copied!')} className="px-3 py-1.5 rounded-lg bg-[#0b44b4] text-white text-xs font-bold">Copy</button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-100 min-w-0">
                  <div className="text-[11px] font-bold text-slate-400">VIEWS</div>
                  <div className="text-lg sm:text-xl font-extrabold truncate">{stats.totalViews}</div>
                </div>
                <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-100 min-w-0">
                  <div className="text-[11px] font-bold text-slate-400">EARNINGS</div>
                  <div className="text-lg sm:text-xl font-extrabold truncate">{formatMoney(stats.totalEarnings)}</div>
                </div>
                <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-100 min-w-0">
                  <div className="text-[11px] font-bold text-slate-400">AVG CPM</div>
                  <div className="text-lg sm:text-xl font-extrabold truncate">{formatMoney(stats.avgCpm)}</div>
                </div>
                <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-100 min-w-0">
                  <div className="text-[11px] font-bold text-slate-400">BALANCE</div>
                  <div className="text-lg sm:text-xl font-extrabold truncate">{formatMoney(stats.availableBalance)}</div>
                </div>
              </div>
            </>
          )}

          {activeTab === 'links' && (
            <div className="space-y-3">
              {links.map(link => (
                <div key={link.id} className="bg-white rounded-2xl p-4 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-bold text-sm truncate">{link.title}</div>
                    <div className="text-xs font-bold text-[#0b44b4] break-all">{link.shortUrl}</div>
                    <div className="text-[11px] text-slate-400 truncate">{link.originalUrl}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs font-bold">{link.views} views</span>
                    <button onClick={() => copyText(link.shortUrl)} className="px-3 py-1.5 rounded-lg bg-slate-100 text-xs font-bold">Copy</button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'wallet' && (
            <div className="bg-white rounded-2xl p-5 border border-slate-200">
              <h3 className="font-bold text-slate-900 mb-2">Available Balance: {formatMoney(stats.availableBalance)}</h3>
              <p className="text-xs text-slate-500">Minimum withdrawal starts at $4.00 via UPI.</p>
            </div>
          )}

          {activeTab === 'admin' && (
            <div className="bg-white rounded-2xl p-5 border border-slate-200">
              <h3 className="font-bold text-slate-900 mb-2">Admin Overview</h3>
              <p className="text-xs text-slate-500">Registered Users: {adminUsers.length} • Total Links: {links.length}</p>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
