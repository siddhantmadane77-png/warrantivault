import React, { useState, useEffect, useRef, useMemo } from "react";
import Tesseract from "tesseract.js";
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  onAuthStateChanged,
  signOut,
  updateProfile,
} from "firebase/auth";
import {
  doc,
  setDoc,
  getDoc,
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  serverTimestamp,
  query,
  where,
} from "firebase/firestore";
import { auth, db } from "./firebase.js";
import logo from "./assets/logo.png";

// Exact Palette:
// Neon Mint: #36ECDE | Core Navy: #00203F | Soft Gray: #E6E9EC | Graphite Black: #2F2F2F
const BRAND = {
  mint: "#36ECDE",
  navy: "#00203F",
  softGray: "#E6E9EC",
  graphite: "#2F2F2F",
};

// Modern Layered Web Audio Sound Engine
function playTone(type, enabled) {
  if (!enabled) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    if (type === "click") {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.04);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.06);
    } else if (type === "success") {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, now + i * 0.055);
        gain.gain.setValueAtTime(0.045, now + i * 0.055);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.28);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now + i * 0.055);
        osc.stop(now + i * 0.055 + 0.3);
      });
    } else if (type === "decline" || type === "error") {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(290, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.2);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.25);
    } else if (type === "scan") {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(1260, now + 0.18);
      osc.frequency.exponentialRampToValueAtTime(640, now + 0.32);
      gain.gain.setValueAtTime(0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.36);
    }
  } catch {
    // Ignore autoplay restrictions
  }
}

const THEMES = {
  light: {
    bg: BRAND.softGray,
    navBg: "rgba(230, 233, 236, 0.85)",
    cardBg: "rgba(255, 255, 255, 0.82)",
    cardHoverBg: "rgba(255, 255, 255, 0.98)",
    border: "rgba(0, 32, 63, 0.12)",
    borderStrong: "rgba(0, 32, 63, 0.28)",
    text: BRAND.navy,
    bodyText: BRAND.graphite,
    textMuted: "rgba(47, 47, 47, 0.72)",
    textSubtle: "rgba(47, 47, 47, 0.48)",
    primaryBg: BRAND.navy,
    primaryText: BRAND.mint,
    accentBg: BRAND.mint,
    accentText: BRAND.navy,
    inputBg: "#ffffff",
    orb1: "rgba(54, 236, 222, 0.28)",
    orb2: "rgba(0, 32, 63, 0.08)",
    gridLine: "rgba(0, 32, 63, 0.04)",
    skeletonBase: "rgba(0, 32, 63, 0.06)",
    skeletonShine: "rgba(54, 236, 222, 0.18)",
    errorBg: "rgba(220, 38, 38, 0.09)",
    errorBorder: "rgba(220, 38, 38, 0.35)",
    errorText: "#b91c1c",
    selectOptionBg: "#ffffff",
    shadow: "0 18px 42px rgba(0, 32, 63, 0.12)",
  },
  dark: {
    bg: "#001326",
    navBg: "rgba(0, 20, 40, 0.8)",
    cardBg: "rgba(47, 47, 47, 0.32)",
    cardHoverBg: "rgba(0, 32, 63, 0.65)",
    border: "rgba(54, 236, 222, 0.18)",
    borderStrong: "rgba(54, 236, 222, 0.5)",
    text: BRAND.softGray,
    bodyText: BRAND.softGray,
    textMuted: "rgba(230, 233, 236, 0.68)",
    textSubtle: "rgba(230, 233, 236, 0.42)",
    primaryBg: BRAND.mint,
    primaryText: BRAND.navy,
    accentBg: BRAND.mint,
    accentText: BRAND.navy,
    inputBg: "rgba(0, 32, 63, 0.55)",
    orb1: "rgba(54, 236, 222, 0.18)",
    orb2: "rgba(47, 47, 47, 0.45)",
    gridLine: "rgba(54, 236, 222, 0.04)",
    skeletonBase: "rgba(230, 233, 236, 0.06)",
    skeletonShine: "rgba(54, 236, 222, 0.16)",
    errorBg: "rgba(239, 68, 68, 0.15)",
    errorBorder: "rgba(239, 68, 68, 0.45)",
    errorText: "#fca5a5",
    selectOptionBg: BRAND.navy,
    shadow: "0 22px 54px rgba(0, 0, 0, 0.55)",
  },
};

const getGlobalCSS = (t) => `
  * { box-sizing: border-box; }
  html { scroll-behavior: smooth; }
  body { margin: 0; background: ${t.bg}; color: ${t.text}; transition: background 0.3s ease, color 0.3s ease; }

  @keyframes ambientFloat {
    0%, 100% { transform: translate(0px, 0px) scale(1); }
    50% { transform: translate(32px, -24px) scale(1.06); }
  }
  @keyframes scanLaser {
    0% { top: 2%; opacity: 0.95; }
    50% { top: 94%; opacity: 1; }
    100% { top: 2%; opacity: 0.95; }
  }
  @keyframes scanGridPulse {
    0%, 100% { opacity: 0.25; }
    50% { opacity: 0.55; }
  }
  @keyframes rippleAnim {
    to { transform: scale(4); opacity: 0; }
  }
  @keyframes fadeSlideUp {
    from { opacity: 0; transform: translateY(14px); }
    to { opacity: 1; transform: translateY(0); }
  }
  @keyframes toastIn {
    from { opacity: 0; transform: translateY(18px) scale(0.96); }
    to { opacity: 1; transform: translateY(0) scale(1); }
  }
  @keyframes shimmer {
    0% { background-position: -200% 0; }
    100% { background-position: 200% 0; }
  }
  @keyframes spin {
    to { transform: rotate(360deg); }
  }

  .wv-skip-link {
    position: absolute;
    left: -9999px;
    top: 8px;
    z-index: 9999;
    padding: 0.6rem 1.1rem;
    border-radius: 999px;
    background: ${BRAND.mint};
    color: ${BRAND.navy};
    font-weight: 700;
    text-decoration: none;
  }
  .wv-skip-link:focus { left: 12px; }

  button:focus-visible, input:focus-visible, select:focus-visible, a:focus-visible {
    outline: 2px solid ${BRAND.mint};
    outline-offset: 2px;
  }

  .wv-glass-card {
    transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1),
                border-color 0.24s ease,
                background 0.24s ease,
                box-shadow 0.28s ease;
  }
  .wv-glass-card:hover {
    transform: translateY(-4px);
    background: ${t.cardHoverBg} !important;
    border-color: ${BRAND.mint} !important;
    box-shadow: ${t.shadow} !important;
  }

  .wv-pill-btn {
    position: relative;
    overflow: hidden;
    transition: transform 0.18s ease, box-shadow 0.22s ease, filter 0.18s ease;
  }
  .wv-pill-btn:hover:not(:disabled) {
    transform: translateY(-2px);
    box-shadow: 0 8px 22px rgba(54, 236, 222, 0.28);
  }
  .wv-pill-btn:active:not(:disabled) {
    transform: translateY(0) scale(0.96);
  }

  .wv-ripple {
    position: absolute;
    border-radius: 50%;
    transform: scale(0);
    animation: rippleAnim 0.55s ease-out forwards;
    background: rgba(54, 236, 222, 0.45);
    pointer-events: none;
  }

  .wv-fade-in { animation: fadeSlideUp 0.38s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
  .wv-toast { animation: toastIn 0.28s cubic-bezier(0.22, 1, 0.36, 1) forwards; }

  .wv-skeleton {
    background: linear-gradient(90deg, ${t.skeletonBase} 25%, ${t.skeletonShine} 50%, ${t.skeletonBase} 75%);
    background-size: 200% 100%;
    animation: shimmer 1.4s infinite linear;
    border-radius: 12px;
  }
  .wv-spinner {
    width: 15px;
    height: 15px;
    border: 2px solid transparent;
    border-top-color: currentColor;
    border-right-color: currentColor;
    border-radius: 50%;
    display: inline-block;
    animation: spin 0.7s linear infinite;
    vertical-align: middle;
    margin-right: 0.45rem;
  }

  .wv-input::placeholder { color: ${t.textSubtle}; }
  .wv-input:focus {
    border-color: ${BRAND.mint} !important;
    box-shadow: 0 0 0 3px rgba(54, 236, 222, 0.2) !important;
  }

  .wv-scan-overlay {
    position: absolute;
    inset: 0;
    background-image:
      linear-gradient(rgba(54, 236, 222, 0.16) 1px, transparent 1px),
      linear-gradient(90deg, rgba(54, 236, 222, 0.16) 1px, transparent 1px);
    background-size: 22px 22px;
    animation: scanGridPulse 1.4s ease-in-out infinite;
    pointer-events: none;
  }
  .wv-corner {
    position: absolute;
    width: 18px;
    height: 18px;
    border-color: ${BRAND.mint};
    border-style: solid;
    pointer-events: none;
  }

  .wv-metrics-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 1rem;
    margin-bottom: 2.5rem;
  }
  .wv-cards-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 1.15rem;
  }
  .wv-navbar {
    position: sticky;
    top: 0;
    z-index: 30;
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0.9rem 2rem;
    gap: 0.85rem;
    flex-wrap: wrap;
  }
  .wv-nav-links {
    display: flex;
    gap: 1.35rem;
    align-items: center;
    flex-wrap: wrap;
  }
  .wv-nav-actions {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-wrap: wrap;
  }
  .wv-dash-main {
    position: relative;
    z-index: 1;
    max-width: 1180px;
    margin: 0 auto;
    padding: 2.25rem 1.5rem 5rem;
  }
  .wv-hero-row {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: 1rem;
    margin-bottom: 2rem;
    flex-wrap: wrap;
  }
  @media (max-width: 1024px) {
    .wv-cards-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .wv-metrics-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }
  @media (max-width: 640px) {
    .wv-navbar { padding: 0.85rem 1rem; }
    .wv-nav-links { order: 3; width: 100%; justify-content: space-between; gap: 0.6rem; padding-top: 0.45rem; border-top: 1px solid ${t.border}; }
    .wv-dash-main { padding: 1.5rem 1rem 5rem; }
    .wv-cards-grid { grid-template-columns: 1fr; }
    .wv-metrics-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.7rem; }
    .wv-hero-row { flex-direction: column; align-items: stretch; }
    .wv-hero-cta { width: 100%; text-align: center; }
  }
`;

function createRipple(event) {
  const button = event.currentTarget;
  if (!button) return;
  const circle = document.createElement("span");
  const diameter = Math.max(button.clientWidth, button.clientHeight);
  const radius = diameter / 2;
  const rect = button.getBoundingClientRect();
  circle.style.width = circle.style.height = `${diameter}px`;
  circle.style.left = `${event.clientX - rect.left - radius}px`;
  circle.style.top = `${event.clientY - rect.top - radius}px`;
  circle.classList.add("wv-ripple");
  const existing = button.getElementsByClassName("wv-ripple")[0];
  if (existing) existing.remove();
  button.appendChild(circle);
}

class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: "" };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || "Unexpected rendering error." };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "2rem", background: BRAND.navy, color: BRAND.softGray, fontFamily: "system-ui, sans-serif", textAlign: "center" }}>
          <div style={{ maxWidth: "420px", padding: "2rem", borderRadius: "24px", border: `1px solid ${BRAND.mint}`, background: "rgba(47,47,47,0.4)" }}>
            <h1 style={{ fontSize: "1.6rem", margin: "0 0 0.6rem 0", color: BRAND.mint }}>Something went wrong</h1>
            <p style={{ opacity: 0.8, fontSize: "0.9rem", marginBottom: "1.5rem" }}>{this.state.message}</p>
            <button onClick={() => window.location.reload()} style={{ padding: "0.75rem 1.5rem", borderRadius: "999px", border: "none", background: BRAND.mint, color: BRAND.navy, fontWeight: "700", cursor: "pointer" }}>
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const KNOWN_BRANDS = [
  "Sony", "Apple", "Samsung", "LG", "Dell", "HP", "Lenovo", "Asus", "Acer",
  "OnePlus", "Xiaomi", "Realme", "Motorola", "Bosch", "Philips", "JBL", "Boat",
  "Canon", "Nikon", "Whirlpool", "Panasonic", "Google", "Microsoft", "Vivo", "Oppo",
];

function parseReceiptText(text) {
  const clean = text.replace(/\r/g, "");
  const lines = clean.split("\n").map((l) => l.trim()).filter(Boolean);

  let detectedBrand = "";
  for (const b of KNOWN_BRANDS) {
    if (new RegExp(`\\b${b}\\b`, "i").test(clean)) {
      detectedBrand = b;
      break;
    }
  }

  let detectedModel = "";
  const modelMatch = clean.match(/\b([A-Za-z]{1,6}[- ]?[0-9]{2,6}[A-Za-z0-9-]{0,6})\b/);
  if (modelMatch && modelMatch[1].length >= 4 && !/^\d+$/.test(modelMatch[1])) {
    detectedModel = modelMatch[1].toUpperCase();
  }

  let detectedExpiry = "";
  const dateMatch = clean.match(/(\d{4}[/-]\d{1,2}[/-]\d{1,2})|(\d{1,2}[/-]\d{1,2}[/-]\d{2,4})/);
  if (dateMatch) {
    detectedExpiry = dateMatch[0].replace(/-/g, "/");
  }

  let detectedShop = "";
  const shopLine = lines.find(
    (l) => l.length > 3 && l.length < 40 && !/invoice|tax|receipt|bill|gst/i.test(l)
  );
  if (shopLine) detectedShop = shopLine;

  return { brand: detectedBrand, model: detectedModel, expiryDate: detectedExpiry, shopName: detectedShop };
}

const isValidEmail = (val) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());
const isValidDateStr = (val) => /^\d{4}\/\d{2}\/\d{2}$/.test(val.trim());

function WarrantiVaultApp() {
  const [themeMode, setThemeMode] = useState(() => {
    try {
      return localStorage.getItem("wv-theme") || "light";
    } catch {
      return "light";
    }
  });
  const t = THEMES[themeMode];
  const [soundEnabled, setSoundEnabled] = useState(true);

  const [pathname, setPathname] = useState(() =>
    typeof window !== "undefined" ? window.location.pathname : "/"
  );
  const validRoutes = ["/", "/vault", "/outbox", "/history", "/queue", "/scan", "/index.html"];
  const isNotFound = !validRoutes.includes(pathname);

  const [showBackToTop, setShowBackToTop] = useState(false);

  const [toasts, setToasts] = useState([]);
  const addToast = (text, type = "success") => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-3), { id, text, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3600);
  };

  const [user, setUser] = useState(null);
  const [userData, setUserData] = useState(null);
  const [role, setRole] = useState("customer");
  const [authLoading, setAuthLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);

  const [mode, setMode] = useState("login");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [operatingHours, setOperatingHours] = useState("10am - 8pm");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [authErrors, setAuthErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const [warranties, setWarranties] = useState([]);
  const [verifications, setVerifications] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState("newest");
  const [activeTab, setActiveTab] = useState("overview");

  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [category, setCategory] = useState("electronics");
  const [custName, setCustName] = useState("");
  const [shopName, setShopName] = useState("");
  const [sellerMail, setSellerMail] = useState("");
  const [expiryDate, setExpiryDate] = useState("2027/12/24");
  const [formErrors, setFormErrors] = useState({});
  const [savingWarranty, setSavingWarranty] = useState(false);

  const [ocrImage, setOcrImage] = useState(null);
  const [ocrScanning, setOcrScanning] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [ocrStatus, setOcrStatus] = useState("");
  const [ocrRawText, setOcrRawText] = useState("");
  const fileInputRef = useRef(null);

  useEffect(() => {
    const id = "warrantivault-clustr-theme";
    let style = document.getElementById(id);
    if (!style) {
      style = document.createElement("style");
      style.id = id;
      document.head.appendChild(style);
    }
    style.textContent = getGlobalCSS(t);
    try {
      localStorage.setItem("wv-theme", themeMode);
    } catch {
      // Ignore storage errors
    }
  }, [themeMode, t]);

  useEffect(() => {
    const onScroll = () => setShowBackToTop(window.scrollY > 280);
    const onPopState = () => setPathname(window.location.pathname);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("popstate", onPopState);
    };
  }, []);

  const toggleTheme = (e) => {
    createRipple(e);
    playTone("click", soundEnabled);
    setThemeMode((prev) => (prev === "light" ? "dark" : "light"));
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        setUser(currentUser);
        setDataLoading(true);
        try {
          const userSnap = await getDoc(doc(db, "user's", currentUser.uid));
          if (userSnap.exists()) {
            setUserData(userSnap.data());
            setRole("customer");
          } else {
            const merchantSnap = await getDoc(doc(db, "merchant", currentUser.uid));
            if (merchantSnap.exists()) {
              setUserData(merchantSnap.data());
              setRole("merchant");
            } else {
              setUserData({ Name: currentUser.displayName || currentUser.email, Email: currentUser.email });
              setRole("customer");
            }
          }
        } catch (err) {
          console.error("Profile fetch error:", err);
          addToast("Could not load profile details.", "error");
        }
      } else {
        setUser(null);
        setUserData(null);
        setWarranties([]);
        setVerifications([]);
        setDataLoading(false);
      }
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // Filtered Firestore queries matching security rules (fixes permission-denied errors)
  useEffect(() => {
    if (!user) return;
    const myEmail = (user.email || "").toLowerCase().trim();

    const wQuery =
      role === "merchant"
        ? query(collection(db, "warranties"), where("SellerMail", "==", myEmail))
        : query(collection(db, "warranties"), where("CustEmail", "==", myEmail));

    const vQuery =
      role === "merchant"
        ? query(collection(db, "verifications"), where("SellerMail", "==", myEmail))
        : query(collection(db, "verifications"), where("CustEmail", "==", myEmail));

    const unsubW = onSnapshot(
      wQuery,
      (snap) => {
        setWarranties(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setDataLoading(false);
      },
      (err) => {
        console.error("Warranties listener error:", err);
        addToast("Permission error loading warranties.", "error");
        setDataLoading(false);
      }
    );

    const unsubV = onSnapshot(
      vQuery,
      (snap) => {
        setVerifications(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      },
      (err) => console.error("Verifications listener error:", err)
    );

    return () => {
      unsubW();
      unsubV();
    };
  }, [user, role]);

  const switchMode = (newMode, e) => {
    if (e) createRipple(e);
    playTone("click", soundEnabled);
    setMode(newMode);
    setAuthErrors({});
  };

  const formatFirebaseError = (code) => {
    switch (code) {
      case "auth/invalid-email": return "Please enter a valid email address.";
      case "auth/user-not-found":
      case "auth/wrong-password":
      case "auth/invalid-credential": return "Incorrect email or password.";
      case "auth/email-already-in-use": return "An account with this email already exists.";
      case "auth/weak-password": return "Password should be at least 6 characters.";
      case "auth/too-many-requests": return "Too many attempts. Please wait a moment.";
      default: return "Authentication failed. Please check your details and connection.";
    }
  };

  const validateAuthForm = () => {
    const errs = {};
    if (!isValidEmail(email)) errs.email = "Enter a valid email address.";
    if (mode !== "reset") {
      if (!password) errs.password = "Password is required.";
      else if (mode === "register" && password.length < 6) errs.password = "Password must be at least 6 characters.";
    }
    if (mode === "register") {
      if (!fullName.trim()) errs.fullName = role === "merchant" ? "Store name is required." : "Full name is required.";
      if (password !== confirmPassword) errs.confirmPassword = "Passwords do not match.";
    }
    setAuthErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    if (!validateAuthForm()) {
      playTone("error", soundEnabled);
      return;
    }
    setSubmitting(true);
    playTone("click", soundEnabled);
    try {
      const cleanEmail = email.trim().toLowerCase();
      if (mode === "login") {
        await signInWithEmailAndPassword(auth, cleanEmail, password);
        playTone("success", soundEnabled);
        addToast("Signed in successfully.");
      } else if (mode === "register") {
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        await updateProfile(cred.user, { displayName: fullName.trim() });
        if (role === "merchant") {
          const merchantProfile = {
            address: address.trim() || "Not provided",
            email: cleanEmail,
            operatingHours: operatingHours.trim() || "10am - 8pm",
            phone: phone.trim() || "",
            storeId: cred.user.uid,
            storeName: fullName.trim(),
          };
          await setDoc(doc(db, "merchant", cred.user.uid), merchantProfile);
          setUserData(merchantProfile);
        } else {
          const customerProfile = {
            Email: cleanEmail,
            Name: fullName.trim(),
            createdAt: serverTimestamp(),
            phone: phone.trim() || "",
          };
          await setDoc(doc(db, "user's", cred.user.uid), customerProfile);
          setUserData(customerProfile);
        }
        playTone("success", soundEnabled);
        addToast("Account created! Welcome to WarrantiVault.");
      } else if (mode === "reset") {
        await sendPasswordResetEmail(auth, cleanEmail);
        playTone("success", soundEnabled);
        addToast("Password reset link sent to your email.");
        setMode("login");
      }
    } catch (err) {
      const msg = formatFirebaseError(err.code) || err.message;
      setAuthErrors({ form: msg });
      addToast(msg, "error");
      playTone("error", soundEnabled);
    } finally {
      setSubmitting(false);
    }
  };
  const handleLogout = async (e) => {
    createRipple(e);
    playTone("click", soundEnabled);
    await signOut(auth);
    setEmail("");
    setPassword("");
    setConfirmPassword("");
    setFullName("");
    setAuthErrors({});
    addToast("Signed out.");
  };

  const handleReceiptUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      addToast("Please upload a valid image file (PNG, JPG).", "error");
      return;
    }

    playTone("scan", soundEnabled);
    const imageUrl = URL.createObjectURL(file);
    setOcrImage(imageUrl);
    setOcrScanning(true);
    setOcrProgress(0);
    setOcrRawText("");
    setOcrStatus("Initializing OCR scanner...");

    try {
      const result = await Tesseract.recognize(file, "eng", {
        logger: (m) => {
          if (m.status === "recognizing text") {
            setOcrProgress(Math.round(m.progress * 100));
            setOcrStatus(`Extracting receipt text... ${Math.round(m.progress * 100)}%`);
          } else {
            setOcrStatus(m.status);
          }
        },
      });

      const text = result.data.text || "";
      setOcrRawText(text);
      const parsed = parseReceiptText(text);

      if (parsed.brand) setBrand(parsed.brand);
      if (parsed.model) setModel(parsed.model);
      if (parsed.shopName && role !== "merchant") setShopName(parsed.shopName);
      if (parsed.expiryDate) setExpiryDate(parsed.expiryDate);

      setOcrStatus("Scan complete — review the auto-filled fields below.");
      addToast("Receipt scanned successfully.");
      playTone("success", soundEnabled);
    } catch (err) {
      console.error("OCR error:", err);
      setOcrStatus("Could not read receipt. Try a clearer photo or enter manually.");
      addToast("OCR scan failed.", "error");
      playTone("error", soundEnabled);
    } finally {
      setOcrScanning(false);
    }
  };

  const validateWarrantyForm = () => {
    const errs = {};
    if (!brand.trim()) errs.brand = "Brand is required.";
    if (!model.trim()) errs.model = "Model is required.";
    if (role === "merchant") {
      if (!custName.trim()) errs.custName = "Customer name is required.";
    } else {
      if (!shopName.trim()) errs.shopName = "Shop name is required.";
      if (!isValidEmail(sellerMail)) errs.sellerMail = "Enter a valid seller email (e.g. sony@gmail.com).";
    }
    if (!isValidDateStr(expiryDate)) errs.expiryDate = "Use format YYYY/MM/DD.";
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleAddWarranty = async (e) => {
    e.preventDefault();
    if (!validateWarrantyForm()) {
      playTone("error", soundEnabled);
      addToast("Please fix the highlighted fields.", "error");
      return;
    }

    setSavingWarranty(true);
    playTone("click", soundEnabled);
    try {
      const isSeller = role === "merchant";
      const finalCustName = isSeller ? custName.trim() : userData?.Name || user.displayName || user.email;
      const finalCustEmail = isSeller ? "" : (user.email || "").toLowerCase().trim();
      const finalShopName = isSeller ? userData?.storeName || user.displayName || "Store" : shopName.trim();
      const finalSellerMail = isSeller ? (user.email || "").toLowerCase().trim() : sellerMail.toLowerCase().trim();

      await addDoc(collection(db, "warranties"), {
        Brand: brand.trim(),
        CustName: finalCustName,
        CustEmail: finalCustEmail,
        Model: model.trim(),
        SellerMail: finalSellerMail,
        ShopName: finalShopName,
        Status: isSeller ? "Active" : "Pending",
        Verified: isSeller ? true : null,
        category: category.trim() || "electronics",
        expiryDate: expiryDate.trim(),
        issuedBy: isSeller ? "seller" : "user",
        ocrExtracted: Boolean(ocrRawText),
        createdAt: serverTimestamp(),
      });

      if (!isSeller) {
        await addDoc(collection(db, "verifications"), {
          Brand: brand.trim(),
          CustName: finalCustName,
          CustEmail: finalCustEmail,
          Model: model.trim(),
          PurchaseDate: serverTimestamp(),
          SellerMail: finalSellerMail,
          ShopName: finalShopName,
          Status: "pending",
          createdAt: serverTimestamp(),
          expiryDate: expiryDate.trim(),
        });
      }

      setBrand("");
      setModel("");
      setCustName("");
      setShopName("");
      setSellerMail("");
      setOcrImage(null);
      setOcrRawText("");
      setOcrStatus("");
      setFormErrors({});
      addToast(isSeller ? "E-Warranty issued and marked Active." : `Request sent to ${finalSellerMail}. Track it in Outbox.`);
      playTone("success", soundEnabled);
      setActiveTab(isSeller ? "history" : "outbox");
    } catch (err) {
      addToast("Error saving warranty: " + err.message, "error");
      playTone("error", soundEnabled);
    } finally {
      setSavingWarranty(false);
    }
  };

  // Accept/Decline synced across BOTH verifications and warranties
  const handleVerificationAction = async (item, newStatus, collectionName, e) => {
    if (e) createRipple(e);
    try {
      const docRef = doc(db, collectionName, item.id);
      if (collectionName === "verifications") {
        await updateDoc(docRef, { Status: newStatus.toLowerCase() });
        const matchW = warranties.find(
          (w) =>
            (w.Brand || "").toLowerCase().trim() === (item.Brand || "").toLowerCase().trim() &&
            (w.Model || "").toLowerCase().trim() === (item.Model || "").toLowerCase().trim() &&
            (w.SellerMail || "").toLowerCase().trim() === (item.SellerMail || "").toLowerCase().trim()
        );
        if (matchW) {
          await updateDoc(doc(db, "warranties", matchW.id), {
            Status: newStatus,
            Verified: newStatus === "Active",
          });
        }
      } else {
        await updateDoc(docRef, { Status: newStatus, Verified: newStatus === "Active" });
      }
      playTone(newStatus === "Active" ? "success" : "decline", soundEnabled);
      addToast(`${item.Brand} ${item.Model} marked ${newStatus}.`);
    } catch (err) {
      console.error("Failed to update status:", err);
      addToast("Permission error updating status.", "error");
      playTone("error", soundEnabled);
    }
  };

  const handleWithdrawRequest = async (item, collectionName, e) => {
    if (e) createRipple(e);
    if (!window.confirm(`Withdraw the pending request for ${item.Brand} ${item.Model}?`)) return;
    try {
      await deleteDoc(doc(db, collectionName, item.id));
      const isSamePending = (other) =>
        normalizeStatus(other.Status) === "pending" &&
        (other.Brand || "").toLowerCase().trim() === (item.Brand || "").toLowerCase().trim() &&
        (other.Model || "").toLowerCase().trim() === (item.Model || "").toLowerCase().trim() &&
        (other.SellerMail || "").toLowerCase().trim() === (item.SellerMail || "").toLowerCase().trim();

      if (collectionName === "warranties") {
        const matchV = verifications.find(isSamePending);
        if (matchV) await deleteDoc(doc(db, "verifications", matchV.id));
      } else {
        const matchW = warranties.find(isSamePending);
        if (matchW) await deleteDoc(doc(db, "warranties", matchW.id));
      }
      playTone("decline", soundEnabled);
      addToast(`Withdrew ${item.Brand} ${item.Model}.`);
    } catch (err) {
      console.error("Failed to withdraw:", err);
      addToast("Error withdrawing request: " + err.message, "error");
      playTone("error", soundEnabled);
    }
  };

  // Permanent Delete synced across both collections
  const handleDeleteWarranty = async (item, collectionName, e) => {
    if (e) createRipple(e);
    if (!window.confirm(`Permanently delete ${item.Brand} ${item.Model}?`)) return;
    try {
      await deleteDoc(doc(db, collectionName, item.id));
      const isSameRecord = (other) =>
        (other.Brand || "").toLowerCase().trim() === (item.Brand || "").toLowerCase().trim() &&
        (other.Model || "").toLowerCase().trim() === (item.Model || "").toLowerCase().trim() &&
        (other.SellerMail || "").toLowerCase().trim() === (item.SellerMail || "").toLowerCase().trim();

      if (collectionName === "warranties") {
        const matchV = verifications.find(isSameRecord);
        if (matchV) await deleteDoc(doc(db, "verifications", matchV.id));
      } else {
        const matchW = warranties.find(isSameRecord);
        if (matchW) await deleteDoc(doc(db, "warranties", matchW.id));
      }

      playTone("decline", soundEnabled);
      addToast(`Deleted ${item.Brand} ${item.Model}.`);
    } catch (err) {
      console.error("Delete failed:", err);
      addToast("Error deleting record: " + err.message, "error");
      playTone("error", soundEnabled);
    }
  };

  const normalizeStatus = (s) => (s || "pending").toLowerCase();

  const filteredWarranties = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const list = warranties.filter((w) => {
      const status = normalizeStatus(w.Status);
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "resolved" ? status === "active" || status === "declined" : status === statusFilter);
      const matchesSearch =
        !q ||
        (w.Brand || "").toLowerCase().includes(q) ||
        (w.Model || "").toLowerCase().includes(q) ||
        (w.ShopName || "").toLowerCase().includes(q) ||
        (w.CustName || "").toLowerCase().includes(q) ||
        (w.SellerMail || "").toLowerCase().includes(q) ||
        (w.category || "").toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "brand") return (a.Brand || "").localeCompare(b.Brand || "");
      if (sortBy === "expiry") return (a.expiryDate || "9999/99/99").localeCompare(b.expiryDate || "9999/99/99");
      return (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0);
    });
  }, [warranties, searchQuery, statusFilter, sortBy]);

  const outboxItems = warranties.filter((w) => normalizeStatus(w.Status) === "pending");
  const totalCount = warranties.length;
  const activeCount = warranties.filter((w) => normalizeStatus(w.Status) === "active").length;
  const pendingCount = outboxItems.length;
  const declinedCount = warranties.filter((w) => normalizeStatus(w.Status) === "declined").length;

  const getStatusBadgeStyle = (status) => {
    const s = normalizeStatus(status);
    if (s === "active") return { ...styles.statusBadge, background: BRAND.mint, color: BRAND.navy, borderColor: BRAND.mint };
    if (s === "declined") return { ...styles.statusBadge, background: t.errorBg, color: t.errorText, borderColor: t.errorBorder };
    return { ...styles.statusBadge, background: "rgba(0,32,63,0.12)", color: t.text, borderColor: t.borderStrong };
  };

  const styles = {
    bgContainer: { position: "fixed", inset: 0, zIndex: 0, overflow: "hidden", background: t.bg, pointerEvents: "none" },
    subtleGrid: {
      position: "absolute",
      inset: 0,
      backgroundImage: `linear-gradient(${t.gridLine} 1px, transparent 1px), linear-gradient(90deg, ${t.gridLine} 1px, transparent 1px)`,
      backgroundSize: "56px 56px",
    },
    orb: { position: "absolute", width: "620px", height: "620px", borderRadius: "50%", filter: "blur(95px)", animationName: "ambientFloat", animationTimingFunction: "ease-in-out", animationIterationCount: "infinite" },
    authPage: { minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "1.5rem", fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif", position: "relative", color: t.text },
    authCard: { position: "relative", zIndex: 1, width: "100%", maxWidth: "440px", background: t.cardBg, backdropFilter: "blur(24px)", WebkitBackdropFilter: "blur(24px)", border: `1px solid ${t.border}`, borderRadius: "24px", padding: "2.15rem", boxShadow: t.shadow },
    authBrandRow: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.2rem" },
    logo: { width: "44px", height: "44px", borderRadius: "50%", objectFit: "cover", border: `2px solid ${BRAND.mint}` },
    displayTitle: { margin: "0 0 0.4rem 0", fontSize: "2.1rem", fontWeight: "800", letterSpacing: "-0.04em", color: t.text, lineHeight: 1.05 },
    subtitle: { color: t.textMuted, margin: "0 0 1.35rem 0", fontSize: "0.9rem", lineHeight: 1.45 },
    dashPage: { minHeight: "100vh", color: t.text, fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif", position: "relative" },
    navbar: { background: t.navBg, backdropFilter: "blur(20px)", WebkitBackdropFilter: "blur(20px)", borderBottom: `1px solid ${t.border}` },
    topLink: { background: "none", border: "none", color: t.textMuted, fontSize: "0.88rem", fontWeight: "600", cursor: "pointer", padding: "0.3rem 0", borderBottom: "2px solid transparent" },
    activeTopLink: { color: t.text, borderBottom: `2px solid ${BRAND.mint}` },
    ghostPill: { padding: "0.44rem 0.9rem", borderRadius: "999px", border: `1px solid ${t.borderStrong}`, background: t.cardBg, color: t.text, fontSize: "0.78rem", fontWeight: "600", cursor: "pointer" },
    eyebrow: { fontSize: "0.74rem", letterSpacing: "0.1em", textTransform: "uppercase", color: t.textMuted, marginBottom: "0.35rem", fontWeight: "600" },
    heroHeading: { fontSize: "clamp(1.85rem, 4.2vw, 3rem)", fontWeight: "800", letterSpacing: "-0.04em", margin: 0, lineHeight: 1.05, color: t.text },
    primaryButtonInline: { padding: "0.82rem 1.5rem", borderRadius: "999px", border: "none", background: t.primaryBg, color: t.primaryText, fontSize: "0.9rem", fontWeight: "700", cursor: "pointer" },
    metricCard: { background: t.cardBg, backdropFilter: "blur(18px)", WebkitBackdropFilter: "blur(18px)", border: `1px solid ${t.border}`, borderRadius: "20px", padding: "1.35rem 1.45rem" },
    metricLabel: { color: t.textMuted, fontSize: "0.74rem", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: "0.45rem", fontWeight: "700" },
    metricValue: { color: t.text, fontSize: "2.25rem", fontWeight: "800", letterSpacing: "-0.04em", lineHeight: 1 },
    sectionHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "1rem", marginBottom: "1.15rem", flexWrap: "wrap" },
    sectionTitle: { fontSize: "1.5rem", fontWeight: "700", letterSpacing: "-0.03em", margin: 0, color: t.text },
    filterRow: { display: "flex", gap: "0.5rem", flexWrap: "wrap", alignItems: "center", marginBottom: "1.25rem" },
    filterChip: { padding: "0.44rem 0.95rem", borderRadius: "999px", border: `1px solid ${t.border}`, background: t.cardBg, color: t.textMuted, fontSize: "0.8rem", fontWeight: "600", cursor: "pointer" },
    activeFilterChip: { background: BRAND.mint, color: BRAND.navy, borderColor: BRAND.mint },
    itemCard: { background: t.cardBg, backdropFilter: "blur(20px)", WebkitBackdropFilter: "blur(20px)", border: `1px solid ${t.border}`, borderRadius: "22px", padding: "1.45rem", display: "flex", flexDirection: "column" },
    metaList: { display: "flex", flexDirection: "column", gap: "0.42rem", borderTop: `1px solid ${t.border}`, paddingTop: "0.85rem", fontSize: "0.85rem", color: t.textMuted },
    metaRow: { display: "flex", justifyContent: "space-between", gap: "0.5rem" },
    statusBadge: { padding: "0.24rem 0.68rem", borderRadius: "999px", fontSize: "0.7rem", fontWeight: "700", border: "1px solid", letterSpacing: "0.02em", textTransform: "capitalize", whiteSpace: "nowrap" },
    ocrZone: { background: t.inputBg, border: `1.5px dashed ${BRAND.mint}`, borderRadius: "16px", padding: "1.2rem", textAlign: "center" },
    ocrBtn: { padding: "0.72rem 1.35rem", borderRadius: "999px", border: "none", background: BRAND.mint, color: BRAND.navy, fontWeight: "700", fontSize: "0.88rem", cursor: "pointer" },
    previewWrap: { position: "relative", marginTop: "1rem", borderRadius: "14px", overflow: "hidden", maxHeight: "220px", border: `1.5px solid ${BRAND.mint}`, background: BRAND.navy },
    previewImg: { width: "100%", maxHeight: "220px", objectFit: "cover", display: "block", opacity: ocrScanning ? 0.78 : 1 },
    laserLine: { position: "absolute", left: 0, right: 0, height: "3px", background: BRAND.mint, boxShadow: `0 0 18px ${BRAND.mint}, 0 0 36px ${BRAND.mint}`, animation: "scanLaser 1.65s ease-in-out infinite" },
    scanBadge: { position: "absolute", bottom: "10px", left: "50%", transform: "translateX(-50%)", background: "rgba(0, 32, 63, 0.88)", color: BRAND.mint, border: `1px solid ${BRAND.mint}`, padding: "0.28rem 0.85rem", borderRadius: "999px", fontSize: "0.76rem", fontWeight: "700", letterSpacing: "0.04em" },
    ocrRawPre: { background: t.bg, color: t.bodyText, padding: "0.7rem", borderRadius: "10px", fontSize: "0.72rem", maxHeight: "110px", overflowY: "auto", whiteSpace: "pre-wrap", marginTop: "0.45rem", border: `1px solid ${t.border}` },
    acceptBtn: { flex: 1, padding: "0.62rem 1rem", borderRadius: "999px", border: "none", background: BRAND.mint, color: BRAND.navy, fontWeight: "700", fontSize: "0.84rem", cursor: "pointer" },
    declineBtn: { flex: 1, padding: "0.62rem 1rem", borderRadius: "999px", border: `1px solid ${t.borderStrong}`, background: t.cardBg, color: t.text, fontWeight: "600", fontSize: "0.84rem", cursor: "pointer" },
    withdrawBtn: { flex: 1, padding: "0.62rem 1rem", borderRadius: "999px", border: `1px solid ${t.errorBorder}`, background: t.errorBg, color: t.errorText, fontWeight: "600", fontSize: "0.84rem", cursor: "pointer" },
    emptyBox: { background: t.cardBg, border: `1px dashed ${t.borderStrong}`, borderRadius: "20px", padding: "3rem 1.5rem", textAlign: "center", color: t.textMuted, gridColumn: "1 / -1" },
    tabRow: { display: "flex", background: t.inputBg, borderRadius: "999px", padding: "4px", marginBottom: "1.3rem", gap: "4px", border: `1px solid ${t.border}` },
    tab: { flex: 1, padding: "0.56rem", border: "none", borderRadius: "999px", background: "transparent", color: t.textMuted, fontWeight: "600", fontSize: "0.85rem", cursor: "pointer" },
    activeTab: { background: BRAND.mint, color: BRAND.navy },
    form: { display: "flex", flexDirection: "column", gap: "0.82rem" },
    roleRow: { display: "flex", gap: "0.5rem" },
    roleButton: { flex: 1, padding: "0.56rem", borderRadius: "999px", border: `1px solid ${t.border}`, background: "transparent", color: t.textMuted, cursor: "pointer", fontWeight: "600", fontSize: "0.84rem" },
    activeRole: { borderColor: BRAND.mint, background: "rgba(54, 236, 222, 0.16)", color: t.text },
    input: { width: "100%", padding: "0.75rem 1rem", borderRadius: "12px", border: `1px solid ${t.border}`, background: t.inputBg, color: t.bodyText, fontSize: "0.92rem", outline: "none", transition: "border-color 0.2s, box-shadow 0.2s" },
    fieldError: { color: t.errorText, fontSize: "0.76rem", marginTop: "0.25rem", textAlign: "left" },
    showBtn: { position: "absolute", right: "12px", top: "50%", transform: "translateY(-50%)", background: "none", border: "none", color: t.textMuted, fontSize: "0.78rem", cursor: "pointer", fontWeight: "600" },
    primaryButton: { width: "100%", padding: "0.88rem", borderRadius: "999px", border: "none", background: t.primaryBg, color: t.primaryText, fontSize: "0.94rem", fontWeight: "700", cursor: "pointer", marginTop: "0.25rem" },
    linkBtn: { background: "none", border: "none", color: t.textMuted, cursor: "pointer", fontSize: "0.82rem", textDecoration: "underline" },
    errorBox: { background: t.errorBg, border: `1px solid ${t.errorBorder}`, color: t.errorText, padding: "0.65rem 0.9rem", borderRadius: "12px", fontSize: "0.84rem" },
    toastStack: { position: "fixed", bottom: "1.25rem", right: "1.25rem", zIndex: 100, display: "flex", flexDirection: "column", gap: "0.5rem", maxWidth: "340px" },
    backToTop: { position: "fixed", bottom: "1.25rem", left: "1.25rem", zIndex: 90, padding: "0.6rem 1.05rem", borderRadius: "999px", border: `1px solid ${BRAND.mint}`, background: t.navBg, backdropFilter: "blur(16px)", color: t.text, fontSize: "0.82rem", fontWeight: "700", cursor: "pointer", boxShadow: t.shadow },
  };

  const BackgroundFX = () => (
    <div style={styles.bgContainer} aria-hidden="true">
      <div style={{ ...styles.orb, top: "-18%", left: "-10%", background: `radial-gradient(circle, ${t.orb1}, transparent 68%)`, animationDuration: "18s" }} />
      <div style={{ ...styles.orb, bottom: "-20%", right: "-8%", background: `radial-gradient(circle, ${t.orb2}, transparent 68%)`, animationDuration: "22s" }} />
      <div style={styles.subtleGrid} />
    </div>
  );

  const ToastPortal = () => (
    <div style={styles.toastStack} aria-live="polite" role="status">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="wv-toast"
          style={{
            padding: "0.72rem 1rem",
            borderRadius: "14px",
            backdropFilter: "blur(18px)",
            border: `1px solid ${toast.type === "error" ? t.errorBorder : BRAND.mint}`,
            background: toast.type === "error" ? t.errorBg : t.navBg,
            color: toast.type === "error" ? t.errorText : t.text,
            fontSize: "0.84rem",
            fontWeight: "600",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "0.75rem",
            boxShadow: t.shadow,
          }}
        >
          <span>{toast.text}</span>
          <button onClick={() => setToasts((prev) => prev.filter((item) => item.id !== toast.id))} aria-label="Dismiss notification" style={{ background: "none", border: "none", color: "inherit", cursor: "pointer", fontSize: "1rem", lineHeight: 1 }}>
            ×
          </button>
        </div>
      ))}
    </div>
  );

  if (isNotFound) {
    return (
      <div style={styles.authPage}>
        <BackgroundFX />
        <main style={{ ...styles.authCard, textAlign: "center" }} className="wv-fade-in">
          <div style={styles.eyebrow}>Error 404</div>
          <h1 style={{ fontSize: "4.5rem", fontWeight: "800", letterSpacing: "-0.06em", margin: "0.2rem 0", lineHeight: 1, color: BRAND.mint }}>404</h1>
          <p style={styles.subtitle}>The page <strong>{pathname}</strong> could not be found.</p>
          <button className="wv-pill-btn" style={styles.primaryButton} onClick={(e) => { createRipple(e); window.history.pushState({}, "", "/"); setPathname("/"); playTone("click", soundEnabled); }}>
            Return to WarrantiVault →
          </button>
        </main>
        <ToastPortal />
      </div>
    );
  }

  if (authLoading) {
    return (
      <div style={styles.authPage} aria-busy="true">
        <BackgroundFX />
        <div style={{ position: "relative", zIndex: 1, textAlign: "center" }}>
          <div style={{ fontSize: "2.2rem", fontWeight: "800", letterSpacing: "-0.04em", color: t.text }}>w&amp;v</div>
          <div style={{ color: t.textMuted, fontSize: "0.86rem", marginTop: "0.5rem" }}>
            <span className="wv-spinner" /> Opening vault...
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div style={styles.authPage}>
        <BackgroundFX />
        <div style={styles.authCard} className="wv-fade-in">
          <div style={styles.authBrandRow}>
            <img src={logo} alt="WarrantiVault logo" style={styles.logo} />
            <button type="button" onClick={toggleTheme} style={styles.ghostPill} className="wv-pill-btn" aria-label={`Switch to ${themeMode === "light" ? "dark" : "normal"} mode`}>
              {themeMode === "light" ? "Dark Mode" : "Normal Mode"}
            </button>
          </div>
          <h1 style={styles.displayTitle}>warranti&amp;vault</h1>
          <p style={styles.subtitle}>
            {mode === "login" && "Minimal digital warranty storage with OCR receipt scanning."}
            {mode === "register" && "Register as a customer or verified shopkeeper."}
            {mode === "reset" && "Reset your account password."}
          </p>

          {mode !== "reset" && (
            <div style={styles.tabRow} role="tablist">
              <button type="button" role="tab" aria-selected={mode === "login"} onClick={(e) => switchMode("login", e)} style={{ ...styles.tab, ...(mode === "login" ? styles.activeTab : {}) }} className="wv-pill-btn">Log In</button>
              <button type="button" role="tab" aria-selected={mode === "register"} onClick={(e) => switchMode("register", e)} style={{ ...styles.tab, ...(mode === "register" ? styles.activeTab : {}) }} className="wv-pill-btn">Create Account</button>
            </div>
          )}

          <form onSubmit={handleAuthSubmit} style={styles.form} noValidate>
            {mode === "register" && (
              <>
                <div style={styles.roleRow} role="group" aria-label="Account role">
                  <button type="button" onClick={(e) => { createRipple(e); playTone("click", soundEnabled); setRole("customer"); }} style={{ ...styles.roleButton, ...(role === "customer" ? styles.activeRole : {}) }} className="wv-pill-btn">Customer</button>
                  <button type="button" onClick={(e) => { createRipple(e); playTone("click", soundEnabled); setRole("merchant"); }} style={{ ...styles.roleButton, ...(role === "merchant" ? styles.activeRole : {}) }} className="wv-pill-btn">Shopkeeper</button>
                </div>
                <div>
                  <input className="wv-input" type="text" placeholder={role === "merchant" ? "Store Name (e.g. Sony Center)" : "Full Name"} aria-label={role === "merchant" ? "Store Name" : "Full Name"} value={fullName} onChange={(e) => setFullName(e.target.value)} style={{ ...styles.input, borderColor: authErrors.fullName ? t.errorBorder : t.border }} />
                  {authErrors.fullName && <div role="alert" style={styles.fieldError}>{authErrors.fullName}</div>}
                </div>
                <input className="wv-input" type="tel" placeholder="Phone Number (optional)" aria-label="Phone Number" value={phone} onChange={(e) => setPhone(e.target.value)} style={styles.input} />
                {role === "merchant" && (
                  <>
                    <input className="wv-input" type="text" placeholder="Store Address" aria-label="Store Address" value={address} onChange={(e) => setAddress(e.target.value)} style={styles.input} />
                    <input className="wv-input" type="text" placeholder="Operating Hours (e.g. 10am - 8pm)" aria-label="Operating Hours" value={operatingHours} onChange={(e) => setOperatingHours(e.target.value)} style={styles.input} />
                  </>
                )}
              </>
            )}

            <div>
              <input className="wv-input" type="email" placeholder="Email address" aria-label="Email address" value={email} onChange={(e) => setEmail(e.target.value)} style={{ ...styles.input, borderColor: authErrors.email ? t.errorBorder : t.border }} />
              {authErrors.email && <div role="alert" style={styles.fieldError}>{authErrors.email}</div>}
            </div>

            {mode !== "reset" && (
              <div>
                <div style={{ position: "relative" }}>
                  <input className="wv-input" type={showPassword ? "text" : "password"} placeholder="Password" aria-label="Password" value={password} onChange={(e) => setPassword(e.target.value)} style={{ ...styles.input, paddingRight: "3.8rem", borderColor: authErrors.password ? t.errorBorder : t.border }} />
                  <button type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => { playTone("click", soundEnabled); setShowPassword(!showPassword); }} style={styles.showBtn}>{showPassword ? "Hide" : "Show"}</button>
                </div>
                {authErrors.password && <div role="alert" style={styles.fieldError}>{authErrors.password}</div>}
              </div>
            )}

            {mode === "register" && (
              <div>
                <input className="wv-input" type={showPassword ? "text" : "password"} placeholder="Confirm Password" aria-label="Confirm Password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} style={{ ...styles.input, borderColor: authErrors.confirmPassword ? t.errorBorder : t.border }} />
                {authErrors.confirmPassword && <div role="alert" style={styles.fieldError}>{authErrors.confirmPassword}</div>}
              </div>
            )}

            {mode === "login" && (
              <div style={{ textAlign: "right", marginTop: "-0.2rem" }}>
                <button type="button" onClick={(e) => switchMode("reset", e)} style={styles.linkBtn}>Forgot password?</button>
              </div>
            )}

            {authErrors.form && <div role="alert" style={styles.errorBox}>{authErrors.form}</div>}

            <button type="submit" disabled={submitting} style={styles.primaryButton} className="wv-pill-btn" onClick={createRipple}>
              {submitting && <span className="wv-spinner" />}
              {submitting ? "Processing..." : mode === "login" ? "Enter Vault →" : mode === "register" ? "Create Account →" : "Send Reset Link →"}
            </button>
          </form>

          {mode === "reset" && (
            <button type="button" onClick={(e) => switchMode("login", e)} style={{ ...styles.linkBtn, marginTop: "1rem" }}>Back to Log In</button>
          )}
        </div>
        <ToastPortal />
      </div>
    );
  }

  const displayName =
    role === "merchant"
      ? userData?.storeName || user.displayName || user.email
      : userData?.Name || user.displayName || user.email;

  const SkeletonCards = () => (
    <div className="wv-cards-grid" aria-busy="true" aria-label="Loading warranties">
      {[1, 2, 3].map((n) => (
        <div key={n} style={styles.itemCard}>
          <div className="wv-skeleton" style={{ height: "22px", width: "60%", marginBottom: "0.7rem" }} />
          <div className="wv-skeleton" style={{ height: "14px", width: "40%", marginBottom: "1.2rem" }} />
          <div className="wv-skeleton" style={{ height: "12px", width: "100%", marginBottom: "0.5rem" }} />
          <div className="wv-skeleton" style={{ height: "12px", width: "85%", marginBottom: "0.5rem" }} />
          <div className="wv-skeleton" style={{ height: "12px", width: "70%" }} />
        </div>
      ))}
    </div>
  );

  return (
    <div style={styles.dashPage}>
      <a href="#main-content" className="wv-skip-link">Skip to main content</a>
      <BackgroundFX />

      <header className="wv-navbar" style={styles.navbar}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.7rem" }}>
          <img src={logo} alt="WarrantiVault logo" style={{ width: "34px", height: "34px", borderRadius: "50%", objectFit: "cover", border: `2px solid ${BRAND.mint}` }} />
          <span style={{ fontWeight: "800", fontSize: "1.15rem", letterSpacing: "-0.03em" }}>w&amp;v</span>
        </div>

        <nav className="wv-nav-links" aria-label="Primary navigation">
          <button onClick={(e) => { createRipple(e); playTone("click", soundEnabled); setActiveTab("overview"); }} style={{ ...styles.topLink, ...(activeTab === "overview" ? styles.activeTopLink : {}) }}>
            Vault ({warranties.length})
          </button>
          {role === "merchant" && (
            <button onClick={(e) => { createRipple(e); playTone("click", soundEnabled); setActiveTab("history"); }} style={{ ...styles.topLink, ...(activeTab === "history" ? styles.activeTopLink : {}) }}>
              All Records ({warranties.length})
            </button>
          )}
          {role === "customer" && (
            <button onClick={(e) => { createRipple(e); playTone("click", soundEnabled); setActiveTab("outbox"); }} style={{ ...styles.topLink, ...(activeTab === "outbox" ? styles.activeTopLink : {}) }}>
              Outbox ({outboxItems.length})
            </button>
          )}
          <button onClick={(e) => { createRipple(e); playTone("click", soundEnabled); setActiveTab("verifications"); }} style={{ ...styles.topLink, ...(activeTab === "verifications" ? styles.activeTopLink : {}) }}>
            Queue ({verifications.length})
          </button>
          <button onClick={(e) => { createRipple(e); playTone("click", soundEnabled); setActiveTab("add"); }} style={{ ...styles.topLink, ...(activeTab === "add" ? styles.activeTopLink : {}) }}>
            {role === "merchant" ? "Issue" : "OCR Scan"}
          </button>
        </nav>

        <div className="wv-nav-actions">
          <button onClick={toggleTheme} style={styles.ghostPill} className="wv-pill-btn" aria-label={`Switch to ${themeMode === "light" ? "dark" : "normal"} mode`}>
            {themeMode === "light" ? "Dark Mode" : "Normal Mode"}
          </button>
          <button
            onClick={(e) => {
              createRipple(e);
              const next = !soundEnabled;
              setSoundEnabled(next);
              if (next) playTone("click", true);
            }}
            style={styles.ghostPill}
            className="wv-pill-btn"
            aria-label={soundEnabled ? "Mute sounds" : "Enable sounds"}
          >
            {soundEnabled ? "Sound On" : "Muted"}
          </button>
          <button onClick={handleLogout} style={styles.ghostPill} className="wv-pill-btn">Sign Out</button>
        </div>
      </header>

      <main id="main-content" className="wv-dash-main">
        <section className="wv-hero-row wv-fade-in">
          <div>
            <div style={styles.eyebrow}>{role === "merchant" ? "01 / Merchant Portal" : "01 / Personal Vault"} — {user.email}</div>
            <h1 style={styles.heroHeading}>{displayName}</h1>
          </div>
          <button onClick={(e) => { createRipple(e); playTone("click", soundEnabled); setActiveTab("add"); }} style={styles.primaryButtonInline} className="wv-pill-btn wv-hero-cta">
            {role === "merchant" ? "+ Issue E-Warranty →" : "+ Scan Receipt / Add →"}
          </button>
        </section>

        <section className="wv-metrics-grid wv-fade-in" aria-label="Warranty summary">
          <div style={styles.metricCard} className="wv-glass-card">
            <div style={styles.metricLabel}>Total</div>
            <div style={styles.metricValue}>{totalCount}</div>
          </div>
          <div style={styles.metricCard} className="wv-glass-card">
            <div style={styles.metricLabel}>Active</div>
            <div style={styles.metricValue}>{activeCount}</div>
          </div>
          <div style={styles.metricCard} className="wv-glass-card">
            <div style={styles.metricLabel}>Pending</div>
            <div style={styles.metricValue}>{pendingCount}</div>
          </div>
          <div style={styles.metricCard} className="wv-glass-card">
            <div style={styles.metricLabel}>Declined</div>
            <div style={styles.metricValue}>{declinedCount}</div>
          </div>
        </section>

        {/* OVERVIEW / VAULT TAB */}
        {activeTab === "overview" && (
          <section className="wv-fade-in">
            <div style={styles.sectionHeader}>
              <h2 style={styles.sectionTitle}>Vault collection</h2>
              <div style={{ display: "flex", gap: "0.55rem", flexWrap: "wrap", alignItems: "center" }}>
                <div style={{ position: "relative" }}>
                  <input className="wv-input" type="search" placeholder="Search anything..." aria-label="Search warranties" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} style={{ ...styles.input, width: "220px", padding: "0.58rem 2rem 0.58rem 1rem", borderRadius: "999px" }} />
                  {searchQuery && (
                    <button onClick={() => setSearchQuery("")} aria-label="Clear search" style={{ position: "absolute", right: "10px", top: "50%", transform: "translateY(-50%)", background: "none", border: "none", color: t.textMuted, cursor: "pointer", fontSize: "1rem" }}>×</button>
                  )}
                </div>
                <select className="wv-input" aria-label="Sort warranties" value={sortBy} onChange={(e) => setSortBy(e.target.value)} style={{ ...styles.input, width: "auto", padding: "0.58rem 1rem", borderRadius: "999px" }}>
                  <option value="newest" style={{ background: t.selectOptionBg }}>Sort: Newest</option>
                  <option value="expiry" style={{ background: t.selectOptionBg }}>Sort: Expiring Soon</option>
                  <option value="brand" style={{ background: t.selectOptionBg }}>Sort: Brand A–Z</option>
                </select>
              </div>
            </div>

            <div style={styles.filterRow} role="group" aria-label="Filter by status">
              {["all", "resolved", "active", "pending", "declined"].map((status) => (
                <button
                  key={status}
                  onClick={(e) => { createRipple(e); playTone("click", soundEnabled); setStatusFilter(status); }}
                  style={{ ...styles.filterChip, ...(statusFilter === status ? styles.activeFilterChip : {}) }}
                  className="wv-pill-btn"
                >
                  {status === "resolved" ? "Accepted & Declined" : status.charAt(0).toUpperCase() + status.slice(1)}
                </button>
              ))}
            </div>

            {dataLoading ? (
              <SkeletonCards />
            ) : filteredWarranties.length === 0 ? (
              <div style={styles.emptyBox}>No warranties match your current filters. Try clearing search or add a new item.</div>
            ) : (
              <div className="wv-cards-grid">
                {filteredWarranties.map((w) => (
                  <article key={w.id} style={styles.itemCard} className="wv-glass-card">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "0.6rem", marginBottom: "1rem" }}>
                      <div>
                        <div style={{ fontWeight: "700", fontSize: "1.14rem", letterSpacing: "-0.02em" }}>{w.Brand} {w.Model}</div>
                        <div style={{ color: t.textMuted, fontSize: "0.78rem", marginTop: "0.18rem" }}>
                          {w.category || "electronics"} · {w.ocrExtracted ? "OCR scanned" : w.issuedBy || "manual"}
                        </div>
                      </div>
                      <span style={getStatusBadgeStyle(w.Status)}>{w.Status || "Pending"}</span>
                    </div>
                    <div style={styles.metaList}>
                      <div style={styles.metaRow}><span>Customer</span><strong style={{ color: t.text }}>{w.CustName || "—"}</strong></div>
                      <div style={styles.metaRow}><span>Shop</span><strong style={{ color: t.text }}>{w.ShopName || "—"}</strong></div>
                      <div style={styles.metaRow}><span>Expiry</span><strong style={{ color: t.text }}>{w.expiryDate || w.epiryDate || "—"}</strong></div>
                    </div>
                    {role === "merchant" && normalizeStatus(w.Status) === "pending" && (
                      <div style={{ display: "flex", gap: "0.6rem", marginTop: "1.15rem" }}>
                        <button onClick={(e) => handleVerificationAction(w, "Active", "warranties", e)} style={styles.acceptBtn} className="wv-pill-btn">Accept →</button>
                        <button onClick={(e) => handleVerificationAction(w, "Declined", "warranties", e)} style={styles.declineBtn} className="wv-pill-btn">Decline</button>
                      </div>
                    )}
                    {role === "customer" && normalizeStatus(w.Status) === "pending" && (
                      <div style={{ display: "flex", gap: "0.6rem", marginTop: "1.15rem" }}>
                        <button onClick={(e) => handleWithdrawRequest(w, "warranties", e)} style={styles.withdrawBtn} className="wv-pill-btn">Withdraw Request</button>
                      </div>
                    )}
                    <div style={{ display: "flex", gap: "0.6rem", marginTop: "0.65rem" }}>
                      <button onClick={(e) => handleDeleteWarranty(w, "warranties", e)} style={styles.withdrawBtn} className="wv-pill-btn">Delete</button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* MERCHANT ALL RECORDS (PAST + PRESENT) TAB */}
        {activeTab === "history" && role === "merchant" && (
          <section className="wv-fade-in">
            <div style={styles.sectionHeader}>
              <h2 style={styles.sectionTitle}>All Records (Past &amp; Present)</h2>
              <div style={{ display: "flex", gap: "0.55rem", flexWrap: "wrap", alignItems: "center" }}>
                <input className="wv-input" type="search" placeholder="Search customer, brand, model..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} style={{ ...styles.input, width: "240px", padding: "0.58rem 1rem", borderRadius: "999px" }} />
                <select className="wv-input" value={sortBy} onChange={(e) => setSortBy(e.target.value)} style={{ ...styles.input, width: "auto", padding: "0.58rem 1rem", borderRadius: "999px" }}>
                  <option value="newest" style={{ background: t.selectOptionBg }}>Sort: Newest</option>
                  <option value="expiry" style={{ background: t.selectOptionBg }}>Sort: Expiring Soon</option>
                  <option value="brand" style={{ background: t.selectOptionBg }}>Sort: Brand A–Z</option>
                </select>
              </div>
            </div>

            {dataLoading ? (
              <SkeletonCards />
            ) : filteredWarranties.length === 0 ? (
              <div style={styles.emptyBox}>No merchant records found.</div>
            ) : (
              <div className="wv-cards-grid">
                {filteredWarranties.map((w) => (
                  <article key={w.id} style={styles.itemCard} className="wv-glass-card">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "0.6rem", marginBottom: "1rem" }}>
                      <div>
                        <div style={{ fontWeight: "700", fontSize: "1.14rem" }}>{w.Brand} {w.Model}</div>
                        <div style={{ color: t.textMuted, fontSize: "0.78rem", marginTop: "0.18rem" }}>{w.CustName || "—"}</div>
                      </div>
                      <span style={getStatusBadgeStyle(w.Status)}>{w.Status || "Pending"}</span>
                    </div>
                    <div style={styles.metaList}>
                      <div style={styles.metaRow}><span>Customer Email</span><strong style={{ color: t.text }}>{w.CustEmail || "—"}</strong></div>
                      <div style={styles.metaRow}><span>Expiry</span><strong style={{ color: t.text }}>{w.expiryDate || "—"}</strong></div>
                      <div style={styles.metaRow}><span>Issued By</span><strong style={{ color: t.text }}>{w.issuedBy || "manual"}</strong></div>
                    </div>
                    {normalizeStatus(w.Status) === "pending" && (
                      <div style={{ display: "flex", gap: "0.6rem", marginTop: "1.15rem" }}>
                        <button onClick={(e) => handleVerificationAction(w, "Active", "warranties", e)} style={styles.acceptBtn} className="wv-pill-btn">Accept →</button>
                        <button onClick={(e) => handleVerificationAction(w, "Declined", "warranties", e)} style={styles.declineBtn} className="wv-pill-btn">Decline</button>
                      </div>
                    )}
                    <div style={{ display: "flex", gap: "0.6rem", marginTop: "0.65rem" }}>
                      <button onClick={(e) => handleDeleteWarranty(w, "warranties", e)} style={styles.withdrawBtn} className="wv-pill-btn">Delete</button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* CUSTOMER OUTBOX TAB */}
        {activeTab === "outbox" && role === "customer" && (
          <section className="wv-fade-in">
            <div style={styles.sectionHeader}>
              <h2 style={styles.sectionTitle}>Pending Verification Outbox</h2>
            </div>
            {outboxItems.length === 0 ? (
              <div style={styles.emptyBox}>No pending warranty requests right now.</div>
            ) : (
              <div className="wv-cards-grid">
                {outboxItems.map((w) => (
                  <article key={w.id} style={styles.itemCard} className="wv-glass-card">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "0.6rem", marginBottom: "1rem" }}>
                      <div>
                        <div style={{ fontWeight: "700", fontSize: "1.14rem" }}>{w.Brand} {w.Model}</div>
                        <div style={{ color: t.textMuted, fontSize: "0.78rem", marginTop: "0.18rem" }}>Sent to {w.SellerMail}</div>
                      </div>
                      <span style={getStatusBadgeStyle(w.Status)}>Pending</span>
                    </div>
                    <div style={styles.metaList}>
                      <div style={styles.metaRow}><span>Shop</span><strong style={{ color: t.text }}>{w.ShopName || "—"}</strong></div>
                      <div style={styles.metaRow}><span>Expiry</span><strong style={{ color: t.text }}>{w.expiryDate || "—"}</strong></div>
                    </div>
                    <div style={{ display: "flex", gap: "0.6rem", marginTop: "1.15rem" }}>
                      <button onClick={(e) => handleWithdrawRequest(w, "warranties", e)} style={styles.withdrawBtn} className="wv-pill-btn">Withdraw Request</button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* VERIFICATIONS QUEUE TAB */}
        {activeTab === "verifications" && (
          <section className="wv-fade-in">
            <div style={styles.sectionHeader}>
              <h2 style={styles.sectionTitle}>Verification Queue</h2>
            </div>
            {verifications.length === 0 ? (
              <div style={styles.emptyBox}>No verification records in the queue.</div>
            ) : (
              <div className="wv-cards-grid">
                {verifications.map((v) => (
                  <article key={v.id} style={styles.itemCard} className="wv-glass-card">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "0.6rem", marginBottom: "1rem" }}>
                      <div>
                        <div style={{ fontWeight: "700", fontSize: "1.14rem" }}>{v.Brand} {v.Model}</div>
                        <div style={{ color: t.textMuted, fontSize: "0.78rem", marginTop: "0.18rem" }}>
                          {role === "merchant" ? v.CustEmail : v.SellerMail}
                        </div>
                      </div>
                      <span style={getStatusBadgeStyle(v.Status)}>{v.Status || "pending"}</span>
                    </div>
                    <div style={styles.metaList}>
                      <div style={styles.metaRow}><span>Customer</span><strong style={{ color: t.text }}>{v.CustName || "—"}</strong></div>
                      <div style={styles.metaRow}><span>Shop</span><strong style={{ color: t.text }}>{v.ShopName || "—"}</strong></div>
                      <div style={styles.metaRow}><span>Expiry</span><strong style={{ color: t.text }}>{v.expiryDate || "—"}</strong></div>
                    </div>
                    {role === "merchant" && normalizeStatus(v.Status) === "pending" && (
                      <div style={{ display: "flex", gap: "0.6rem", marginTop: "1.15rem" }}>
                        <button onClick={(e) => handleVerificationAction(v, "Active", "verifications", e)} style={styles.acceptBtn} className="wv-pill-btn">Accept →</button>
                        <button onClick={(e) => handleVerificationAction(v, "Declined", "verifications", e)} style={styles.declineBtn} className="wv-pill-btn">Decline</button>
                      </div>
                    )}
                    {role === "customer" && normalizeStatus(v.Status) === "pending" && (
                      <div style={{ display: "flex", gap: "0.6rem", marginTop: "1.15rem" }}>
                        <button onClick={(e) => handleWithdrawRequest(v, "verifications", e)} style={styles.withdrawBtn} className="wv-pill-btn">Withdraw</button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* ADD / OCR SCAN TAB */}
        {activeTab === "add" && (
          <section className="wv-fade-in" style={{ maxWidth: "600px", margin: "0 auto" }}>
            <div style={styles.itemCard}>
              <h2 style={{ ...styles.sectionTitle, marginBottom: "1rem" }}>
                {role === "merchant" ? "Issue New E-Warranty" : "Scan Receipt & Add Warranty"}
              </h2>

              <div style={styles.ocrZone}>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleReceiptUpload}
                  style={{ display: "none" }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={ocrScanning}
                  style={styles.ocrBtn}
                  className="wv-pill-btn"
                >
                  {ocrScanning ? `Scanning ${ocrProgress}%...` : "Upload Receipt Image (OCR)"}
                </button>
                {ocrStatus && (
                  <div style={{ marginTop: "0.65rem", fontSize: "0.82rem", color: t.textMuted }}>{ocrStatus}</div>
                )}
                {ocrImage && (
                  <div style={styles.previewWrap}>
                    <img src={ocrImage} alt="Uploaded receipt preview" style={styles.previewImg} />
                    {ocrScanning && (
                      <>
                        <div className="wv-scan-overlay" />
                        <div style={styles.laserLine} />
                        <div style={styles.scanBadge}>Scanning {ocrProgress}%</div>
                      </>
                    )}
                  </div>
                )}
                {ocrRawText && (
                  <pre style={styles.ocrRawPre}>{ocrRawText}</pre>
                )}
              </div>

              <form onSubmit={handleAddWarranty} style={{ ...styles.form, marginTop: "1.25rem" }} noValidate>
                <div>
                  <input className="wv-input" placeholder="Brand (e.g. Sony)" value={brand} onChange={(e) => setBrand(e.target.value)} style={styles.input} />
                  {formErrors.brand && <div style={styles.fieldError}>{formErrors.brand}</div>}
                </div>
                <div>
                  <input className="wv-input" placeholder="Model (e.g. WH-1000XM5)" value={model} onChange={(e) => setModel(e.target.value)} style={styles.input} />
                  {formErrors.model && <div style={styles.fieldError}>{formErrors.model}</div>}
                </div>
                <select className="wv-input" value={category} onChange={(e) => setCategory(e.target.value)} style={styles.input}>
                  <option value="electronics" style={{ background: t.selectOptionBg }}>Electronics</option>
                  <option value="appliances" style={{ background: t.selectOptionBg }}>Appliances</option>
                  <option value="accessories" style={{ background: t.selectOptionBg }}>Accessories</option>
                  <option value="other" style={{ background: t.selectOptionBg }}>Other</option>
                </select>
                {role === "merchant" ? (
                  <div>
                    <input className="wv-input" placeholder="Customer Name" value={custName} onChange={(e) => setCustName(e.target.value)} style={styles.input} />
                    {formErrors.custName && <div style={styles.fieldError}>{formErrors.custName}</div>}
                  </div>
                ) : (
                  <>
                    <div>
                      <input className="wv-input" placeholder="Shop Name (e.g. Sony Center)" value={shopName} onChange={(e) => setShopName(e.target.value)} style={styles.input} />
                      {formErrors.shopName && <div style={styles.fieldError}>{formErrors.shopName}</div>}
                    </div>
                    <div>
                      <input className="wv-input" type="email" placeholder="Seller Email (e.g. sony@gmail.com)" value={sellerMail} onChange={(e) => setSellerMail(e.target.value)} style={styles.input} />
                      {formErrors.sellerMail && <div style={styles.fieldError}>{formErrors.sellerMail}</div>}
                    </div>
                  </>
                )}
                <div>
                  <input className="wv-input" placeholder="Expiry Date (YYYY/MM/DD)" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} style={styles.input} />
                  {formErrors.expiryDate && <div style={styles.fieldError}>{formErrors.expiryDate}</div>}
                </div>
                <button type="submit" disabled={savingWarranty} style={styles.primaryButton} className="wv-pill-btn">
                  {savingWarranty && <span className="wv-spinner" />}
                  {savingWarranty ? "Saving..." : role === "merchant" ? "Issue E-Warranty →" : "Submit for Verification →"}
                </button>
              </form>
            </div>
          </section>
        )}
      </main>

      {showBackToTop && (
        <button
          style={styles.backToTop}
          className="wv-pill-btn"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        >
          ↑ Top
        </button>
      )}
      <ToastPortal />
    </div>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <WarrantiVaultApp />
    </AppErrorBoundary>
  );
}