import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Link2, BarChart3, Wallet, User, ShieldAlert, Settings, LogOut,
  Menu, X, Copy, QrCode, ExternalLink, Search, Trash2, Edit3, Power,
  Lock, Calendar, AlertTriangle, TrendingUp, Eye, DollarSign, Users,
  RefreshCw, ShieldCheck, Clock, CreditCard, Sparkles, CheckCircle2,
  XCircle, Play, Database
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip
} from 'recharts';
import { initializeApp } from 'firebase/app';
import {
  getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged, signOut
} from 'firebase/auth';
import {
  getFirestore, doc, setDoc, updateDoc, deleteDoc,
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
// CONSTANTS
// ---------------------------------------------------------------------------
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
    return 'Today IST';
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
    if (!totalsByDate[key]) totalsByDate[key] = { views: 0, earnings: 0 };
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
        const cpmRate = Number(link.cpm) || globalCpm || 9.0;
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
    const unsubProfile = onSnapshot(doc(db, 'artifacts', appId, 'users', user.uid, 'profile', 'main'), (snap) => {
      if (snap.exists()) setProfile((p) => ({ ...p, ...snap.data() }));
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
    return () => { unsubSettings(); unsubProfile(); unsubLinks(); unsubLogs(); unsubWd(); unsubUsers(); };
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
    return {
      totalViews,
      totalEarnings,
      referralEarnings: 0,
      avgCpm,
      availableBalance,
      pendingWd,
      paidWd,
      todayViews: totalViews,
      todayEarnings: totalEarnings,
    };
  }, [links, withdrawals, globalCpm]);

  const top10Links = useMemo(() => [...links].sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 10), [links]);

  const filteredLinks = useMemo(() => {
    return links.filter(l => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        (l.title || '').toLowerCase().includes(q) ||
        (l.slug || '').toLowerCase().includes(q) ||
        (l.originalUrl || '').toLowerCase().includes(q);
      const matchesStatus =
        statusFilter === 'All' ||
        (statusFilter === 'Password-Protected' ? Boolean(l.password) : l.status === statusFilter);
      return matchesSearch && matchesStatus;
    });
  }, [links, searchQuery, statusFilter]);

  const handleCreateLink = async (e) => {
    e.preventDefault();
    if (!shortenForm.url.trim()) return showToast('Please paste a valid destination URL.', 'error');
    const now = Date.now();
    const activeWindow = rateTimestamps.filter(ts => now - ts < 60000);
    if (activeWindow.length >= RATE_LIMIT_MAX) return showToast('Rate limit hit: Max 5 links/min.', 'error');
    const normalizedUrl = shortenForm.url.startsWith('http') ? shortenForm.url.trim() : `https://${shortenForm.url.trim()}`;
    const slug = (shortenForm.slug.trim().toLowerCase().replace(/[^a-z0-9-_]/g, '') || Math.random().toString(36).slice(2, 8));
    if (links.some(l => l.slug === slug)) return showToast('That slug is already taken.', 'error');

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

  const handleToggleLinkStatus = async (link) => {
    try {
      const next = link.status === 'Active' ? 'Disabled' : 'Active';
      await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'links', link.id), { status: next });
      showToast(`Link marked ${next}.`);
    } catch { showToast('Error updating status.', 'error'); }
  };

  const handleDeleteLink = async (id) => {
    try {
      await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'links', id));
      showToast('Link deleted.', 'error');
    } catch { showToast('Error deleting link.', 'error'); }
  };

  const handleSaveEditLink = async (e) => {
    e.preventDefault();
    if (!editingLink) return;
    try {
      await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'links', editingLink.id), {
        title: editingLink.title,
        originalUrl: editingLink.originalUrl,
      });
      setEditingLink(null);
      showToast('Link updated!');
    } catch { showToast('Error updating link.', 'error'); }
  };

  const handleWithdrawSubmit = async (e) => {
    e.preventDefault();
    const methodObj = PAYOUT_METHODS.find(m => m.id === wdMethod);
    const amt = parseFloat(wdAmount);
    if (!amt || isNaN(amt)) return showToast('Enter a valid amount.', 'error');
    if (amt < methodObj.minUsd) return showToast(`Minimum for ${methodObj.name} is $${methodObj.minUsd}.`, 'error');
    if (amt > stats.availableBalance) return showToast('Insufficient balance.', 'error');
    try {
      await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'withdrawals'), {
        userId: user?.uid || 'anon',
        date: new Date().toISOString(),
        method: methodObj.name,
        account: wdAccount.trim(),
        amount: amt,
        status: 'Pending',
      });
      setWdAmount('');
      showToast('Withdrawal request submitted!');
    } catch { showToast('Failed to submit withdrawal.', 'error'); }
  };

  const handleSaveProfile = async () => {
    if (!user || !isCloudReady) return showToast('Profile saved locally.');
    try {
      await setDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'profile', 'main'), profile, { merge: true });
      showToast('Profile & wallets saved!');
    } catch { showToast('Failed to save profile.', 'error'); }
  };

  const handleSaveGlobalSettings = async (e) => {
    e.preventDefault();
    const parsedCpm = parseFloat(cpmDraft);
    try {
      await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'settings', 'global'), {
        globalCpm: !isNaN(parsedCpm) && parsedCpm > 0 ? parsedCpm : globalCpm,
        tier1Note: tier1Draft,
        announcement: announcementDraft,
      }, { merge: true });
      showToast('Global settings saved!');
    } catch { showToast('Failed to save settings.', 'error'); }
  };

  const handleSignOut = async () => {
    if (isCloudReady && auth) await signOut(auth);
    showToast('Signed out.');
  };

  // ---------------- RENDER 4-STEP MONETAG REDIRECT PAGE (/r/:slug) ----------------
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

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#f4f7fc] flex items-center justify-center">
        <p className="text-xs font-bold text-slate-500">Connecting to ChigguPay Cloud...</p>
      </div>
    );
  }

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: BarChart3, color: 'text-indigo-500' },
    { id: 'links', label: 'Manage Links', icon: Link2, color: 'text-blue-500' },
    { id: 'wallet', label: 'Payments', icon: Wallet, color: 'text-purple-500' },
    { id: 'shorten', label: 'Tools', icon: Sparkles, color: 'text-rose-400' },
    { id: 'profile', label: 'Settings', icon: Settings, color: 'text-emerald-500' },
    { id: 'admin', label: 'Admin', icon: ShieldAlert, color: 'text-rose-500' },
  ];

  return (
    <div className="min-h-screen bg-[#f4f7fc] text-slate-900 flex font-sans selection:bg-[#0b44b4] selection:text-white">
      {toast && (
        <div className={`fixed bottom-5 right-5 z-[100] flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-xl border text-xs font-bold ${
          toast.type === 'error' ? 'bg-red-600 text-white border-red-500' : 'bg-slate-900 text-white border-slate-800'
        }`}>
          {toast.type === 'error' ? <XCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
          <span>{toast.message}</span>
        </div>
      )}

      {mobileMenuOpen && <div className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-xs lg:hidden" onClick={() => setMobileMenuOpen(false)} />}

      {/* WHITE DRAWER SIDEBAR (ORIGINAL TFU-STYLE UI) */}
      <aside className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-72 bg-white border-r border-slate-200 flex flex-col justify-between transition-transform duration-200 ${
        mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
      }`}>
        <div className="flex flex-col flex-1 min-h-0">
          <div className="flex justify-end p-3 lg:hidden">
            <button onClick={() => setMobileMenuOpen(false)} className="p-1.5 rounded-full border border-slate-200 text-slate-400">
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
        <div className="p-3 border-t border-slate-100">
          <button onClick={handleSignOut} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-500 hover:bg-slate-100 hover:text-[#0b44b4] cursor-pointer">
            <LogOut className="w-5 h-5" /> Sign Out
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200/80 px-4 lg:px-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => setMobileMenuOpen(true)} className="lg:hidden p-2 rounded-xl text-slate-600 hover:bg-slate-100">
              <Menu className="w-6 h-6" />
            </button>
            <div className="text-lg font-extrabold tracking-tight text-[#0b44b4]">
              Chiggu<span className="text-[#12b7e6]">Pay</span>
            </div>
          </div>
          <button onClick={() => setActiveTab('profile')} className="w-10 h-10 rounded-full border border-slate-200 flex items-center justify-center text-slate-500 hover:border-[#0b44b4] hover:text-[#0b44b4]">
            <User className="w-5 h-5" />
          </button>
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-4xl w-full mx-auto space-y-5">
          {/* ===================== TAB: DASHBOARD ===================== */}
          {activeTab === 'dashboard' && (
            <div className="space-y-5">
              {/* QUICK SHORTENER CARD */}
              <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-100 shadow-sm">
                <form onSubmit={handleCreateLink} className="space-y-3">
                  <input
                    type="text"
                    placeholder="Your URL Here"
                    value={shortenForm.url}
                    onChange={e => setShortenForm({ ...shortenForm, url: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl bg-slate-100/80 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0b44b4]/25"
                  />
                  <div className="flex items-center gap-3">
                    <button type="submit" className="px-6 py-2.5 rounded-xl bg-[#0b44b4] hover:bg-[#093691] text-white font-bold text-sm shadow-sm cursor-pointer">
                      Shorten
                    </button>
                    <button type="button" onClick={() => setActiveTab('shorten')} className="px-6 py-2.5 rounded-xl bg-[#12b7e6] hover:bg-[#0ea3cd] text-white font-bold text-sm shadow-sm cursor-pointer">
                      Advance
                    </button>
                  </div>
                </form>
                {lastCreatedLink && (
                  <div className="mt-3 p-3 rounded-xl bg-blue-50 border border-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#0b44b4] break-all">{lastCreatedLink.shortUrl}</span>
                    <div className="flex items-center gap-2">
                      <button onClick={() => copyText(lastCreatedLink.shortUrl, 'Short URL copied!')} className="px-3 py-1.5 rounded-lg bg-[#0b44b4] text-white text-xs font-bold cursor-pointer">Copy</button>
                      <button onClick={() => setQrModalLink(lastCreatedLink)} className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 text-xs font-bold cursor-pointer">QR</button>
                    </div>
                  </div>
                )}
              </div>

              {/* BLUE REPORT PILL */}
              <div className="bg-[#0b44b4] text-white rounded-2xl py-3 px-5 text-center font-semibold text-sm shadow-sm">
                Today's report &nbsp;/&nbsp; {new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' })}
              </div>

              {/* 2x2 COLORFUL ICON STAT CARDS */}
              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="text-[11px] font-bold uppercase text-slate-400">VIEWS</div>
                      <div className="text-xl font-extrabold text-slate-900 mt-0.5">{stats.todayViews.toLocaleString()}</div>
                    </div>
                    <div className="w-10 h-10 rounded-full bg-[#1dd1a1] text-white flex items-center justify-center shrink-0">
                      <TrendingUp className="w-5 h-5" />
                    </div>
                  </div>
                  <div className="mt-3 text-xs font-semibold text-emerald-500">Live Cloud</div>
                </div>

                <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="text-[11px] font-bold uppercase text-slate-400">EARNINGS</div>
                      <div className="text-xl font-extrabold text-slate-900 mt-0.5">{formatMoney(stats.todayEarnings)}</div>
                    </div>
                    <div className="w-10 h-10 rounded-full bg-[#12b7e6] text-white flex items-center justify-center shrink-0">
                      <CreditCard className="w-5 h-5" />
                    </div>
                  </div>
                  <div className="mt-3 text-xs font-semibold text-emerald-500">Live Cloud</div>
                </div>

                <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="text-[11px] font-bold uppercase text-slate-400">REF EARN</div>
                      <div className="text-xl font-extrabold text-slate-900 mt-0.5">$0.0000</div>
                    </div>
                    <div className="w-10 h-10 rounded-full bg-[#ff8c42] text-white flex items-center justify-center shrink-0">
                      <Users className="w-5 h-5" />
                    </div>
                  </div>
                  <div className="mt-3 text-xs font-semibold text-emerald-500">Live Cloud</div>
                </div>

                <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="text-[11px] font-bold uppercase text-slate-400">AVG CPM</div>
                      <div className="text-xl font-extrabold text-slate-900 mt-0.5">${stats.avgCpm.toFixed(4)}</div>
                    </div>
                    <div className="w-10 h-10 rounded-full bg-[#a855f7] text-white flex items-center justify-center shrink-0 font-extrabold text-base">
                      %
                    </div>
                  </div>
                  <div className="mt-3 text-xs font-semibold text-emerald-500">Live Rate</div>
                </div>
              </div>

              {/* ANNOUNCEMENTS CARD */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100 space-y-3">
                <h3 className="text-base font-bold text-[#0b44b4]">Announcements</h3>
                <p className="text-sm text-slate-700">{announcement}</p>
                <p className="text-xs text-slate-500"><strong>Traffic Rules:</strong> No self-clicks, VPN/proxy, bots, or faucet/PTC traffic allowed.</p>
              </div>

              {/* STATISTICS CHART CARD */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="font-bold text-[#0b44b4]">Statistics</h4>
                  <span className="text-xs font-semibold px-3 py-1.5 rounded-full bg-slate-100 text-[#0b44b4]">Last 14 Days</span>
                </div>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                      <Tooltip />
                      <Area type="monotone" dataKey="views" name="Views" stroke="#22c5d4" strokeWidth={2.5} fill="#22c5d4" fillOpacity={0.08} dot={{ r: 3.5, fill: '#22c5d4' }} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* TOP 10 LINKS TABLE */}
              <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                <div className="p-5 pb-3">
                  <h4 className="font-bold text-[#0b44b4]">Top 10 Links</h4>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="text-slate-700 font-bold border-b border-slate-100">
                      <tr>
                        <th className="py-2.5 px-4">Alias</th>
                        <th className="py-2.5 px-4">Views</th>
                        <th className="py-2.5 px-4">Link Earnings</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {top10Links.map((link) => (
                        <tr key={link.id} className="hover:bg-slate-50">
                          <td className="py-3 px-4 font-bold text-[#0b44b4]">/{link.slug}</td>
                          <td className="py-3 px-4 font-semibold">{Number(link.views || 0).toLocaleString()}</td>
                          <td className="py-3 px-4 font-bold">{formatMoney(link.earnings)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ===================== TAB: SHORTEN (ADVANCE) ===================== */}
          {activeTab === 'shorten' && (
            <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm space-y-4">
              <h3 className="text-lg font-extrabold text-[#0b44b4]">Advance Link Shortener</h3>
              <form onSubmit={handleCreateLink} className="space-y-3">
                <input required placeholder="Destination URL" value={shortenForm.url} onChange={e => setShortenForm({ ...shortenForm, url: e.target.value })} className="w-full px-4 py-2.5 rounded-xl bg-slate-100 text-sm" />
                <input placeholder="Title (Optional)" value={shortenForm.title} onChange={e => setShortenForm({ ...shortenForm, title: e.target.value })} className="w-full px-4 py-2.5 rounded-xl bg-slate-100 text-sm" />
                <input placeholder="Custom Slug (Optional)" value={shortenForm.slug} onChange={e => setShortenForm({ ...shortenForm, slug: e.target.value })} className="w-full px-4 py-2.5 rounded-xl bg-slate-100 text-sm" />
                <button type="submit" className="w-full py-3 rounded-xl bg-[#0b44b4] text-white font-bold text-sm cursor-pointer">Generate Short Link</button>
              </form>
            </div>
          )}

          {/* ===================== TAB: MANAGE LINKS ===================== */}
          {activeTab === 'links' && (
            <div className="space-y-4">
              <div className="bg-white rounded-2xl p-3 border border-slate-100 flex gap-2">
                <input placeholder="Search links..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="flex-1 px-3 py-2 rounded-xl bg-slate-100 text-sm" />
              </div>
              {filteredLinks.map(link => (
                <div key={link.id} className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm truncate">{link.title}</span>
                      <StatusBadge status={link.status} />
                    </div>
                    <div className="text-xs font-bold text-[#0b44b4] break-all">{link.shortUrl}</div>
                    <div className="text-[11px] text-slate-400 truncate">{link.originalUrl}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs font-bold">{link.views || 0} views</span>
                    <button onClick={() => copyText(link.shortUrl, 'Copied!')} className="p-2 rounded-xl bg-slate-100"><Copy className="w-4 h-4" /></button>
                    <button onClick={() => handleToggleLinkStatus(link)} className="p-2 rounded-xl bg-slate-100"><Power className="w-4 h-4" /></button>
                    <button onClick={() => handleDeleteLink(link.id)} className="p-2 rounded-xl bg-red-50 text-red-600"><Trash2 className="w-4 h-4" /></button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ===================== TAB: PAYMENTS ===================== */}
          {activeTab === 'wallet' && (
            <div className="space-y-4">
              <div className="bg-[#0b44b4] text-white rounded-2xl p-5">
                <div className="text-xs opacity-80">Available Balance</div>
                <div className="text-3xl font-extrabold">{formatMoney(stats.availableBalance)}</div>
              </div>
              <div className="bg-white rounded-2xl p-5 border border-slate-100">
                <form onSubmit={handleWithdrawSubmit} className="space-y-3">
                  <select value={wdMethod} onChange={e => setWdMethod(e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-slate-100 text-sm">
                    {PAYOUT_METHODS.map(m => <option key={m.id} value={m.id}>{m.name} (Min {m.minLabel})</option>)}
                  </select>
                  <input value={wdAccount} onChange={e => setWdAccount(e.target.value)} placeholder="UPI ID / Wallet Address" className="w-full px-3 py-2.5 rounded-xl bg-slate-100 text-sm" />
                  <input type="number" step="0.01" value={wdAmount} onChange={e => setWdAmount(e.target.value)} placeholder="Amount (USD)" className="w-full px-3 py-2.5 rounded-xl bg-slate-100 text-sm" />
                  <button type="submit" className="w-full py-3 rounded-xl bg-[#0b44b4] text-white font-bold text-sm">Request Withdrawal</button>
                </form>
              </div>
            </div>
          )}

          {/* ===================== TAB: SETTINGS ===================== */}
          {activeTab === 'profile' && (
            <div className="bg-white rounded-2xl p-5 border border-slate-100 space-y-3">
              <h3 className="font-bold text-[#0b44b4]">Settings & Payout Wallets</h3>
              <input value={profile.alias || ''} onChange={e => setProfile({ ...profile, alias: e.target.value })} placeholder="Username / Alias" className="w-full px-3 py-2.5 rounded-xl bg-slate-100 text-sm" />
              <input value={profile.wallets?.upi || ''} onChange={e => setProfile({ ...profile, wallets: { ...profile.wallets, upi: e.target.value } })} placeholder="UPI ID" className="w-full px-3 py-2.5 rounded-xl bg-slate-100 text-sm" />
              <button onClick={handleSaveProfile} className="px-6 py-2.5 rounded-xl bg-[#0b44b4] text-white font-bold text-sm">Save Settings</button>
            </div>
          )}

          {/* ===================== TAB: ADMIN ===================== */}
          {activeTab === 'admin' && (
            <div className="space-y-4">
              <div className="bg-white rounded-2xl p-5 border border-slate-100">
                <h3 className="font-bold text-[#0b44b4] mb-3">Admin Overview</h3>
                <p className="text-xs text-slate-600 mb-3">Registered Users: {adminUsers.length} • Total Links: {links.length}</p>
                <form onSubmit={handleSaveGlobalSettings} className="space-y-3">
                  <input type="number" step="0.1" value={cpmDraft} onChange={e => setCpmDraft(e.target.value)} placeholder="Global CPM" className="w-full px-3 py-2 rounded-xl bg-slate-100 text-sm" />
                  <input value={announcementDraft} onChange={e => setAnnouncementDraft(e.target.value)} placeholder="Announcement" className="w-full px-3 py-2 rounded-xl bg-slate-100 text-sm" />
                  <button type="submit" className="px-5 py-2 rounded-xl bg-[#0b44b4] text-white text-xs font-bold">Save Global Settings</button>
                </form>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* QR MODAL */}
      {qrModalLink && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-xs w-full text-center space-y-3">
            <h4 className="font-extrabold">QR Code</h4>
            <p className="text-xs text-[#0b44b4] font-bold break-all">{qrModalLink.shortUrl}</p>
            <QrPreviewSVG value={qrModalLink.shortUrl} />
            <button onClick={() => setQrModalLink(null)} className="w-full py-2 rounded-xl bg-slate-900 text-white text-xs font-bold">Close</button>
          </div>
        </div>
      )}
    </div>
  );
}
