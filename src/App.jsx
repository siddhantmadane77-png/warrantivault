import React, { useState, useEffect, useRef } from "react";
import Tesseract from "tesseract.js";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import {
  collection,
  addDoc,
  onSnapshot,
  query,
  where,
  updateDoc,
  doc,
  getDoc,
  setDoc,
  serverTimestamp,
} from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { auth, db, storage } from "./firebase";
import logoImg from "./assets/logo.png"; // Change to .jpg / .svg / .webp if needed

// 🔊 Web Audio API Sound Engine (always unlocks cleanly on user interaction)
let sharedAudioCtx = null;
const getAudioCtx = () => {
  if (typeof window === "undefined") return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === "suspended") {
    sharedAudioCtx.resume().catch(() => { });
  }
  return sharedAudioCtx;
};

const playSound = (type) => {
  try {
    const ctx = getAudioCtx();
    if (!ctx) return;

    const now = ctx.currentTime;
    const playTone = (freq, startOffset, duration, wave = "sine", vol = 0.08, endFreq = null) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, now + startOffset);
      if (endFreq) {
        osc.frequency.exponentialRampToValueAtTime(endFreq, now + startOffset + duration);
      }
      gain.gain.setValueAtTime(vol, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    if (type === "success") {
      playTone(523.25, 0, 0.14, "sine", 0.09);
      playTone(659.25, 0.08, 0.16, "sine", 0.09);
      playTone(783.99, 0.16, 0.28, "sine", 0.09);
    } else if (type === "approve") {
      playTone(587.33, 0, 0.12, "triangle", 0.09);
      playTone(880, 0.09, 0.28, "sine", 0.09);
    } else if (type === "error") {
      playTone(220, 0, 0.18, "sawtooth", 0.06, 130);
      playTone(170, 0.14, 0.2, "sawtooth", 0.06, 110);
    } else if (type === "click") {
      playTone(680, 0, 0.045, "triangle", 0.04, 480);
    } else if (type === "capture") {
      playTone(950, 0, 0.05, "square", 0.05, 320);
      playTone(420, 0.05, 0.06, "triangle", 0.05, 180);
    } else if (type === "toggle") {
      playTone(480, 0, 0.07, "sine", 0.05, 720);
    }
  } catch {
    // Ignore audio errors if blocked by browser policy
  }
};

// 🧊 Interactive 3D Tilt Card Wrapper
function TiltCard({ children, className = "", onClick }) {
  const cardRef = useRef(null);

  const handleMouseMove = (e) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    const rotateX = ((y - centerY) / centerY) * -6;
    const rotateY = ((x - centerX) / centerX) * 6;
    el.style.transform = `perspective(900px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateZ(6px)`;
  };

  const handleMouseLeave = () => {
    const el = cardRef.current;
    if (!el) return;
    el.style.transform = "perspective(900px) rotateX(0deg) rotateY(0deg) translateZ(0px)";
  };

  return (
    <div
      ref={cardRef}
      className={`wv-tilt-card ${className}`}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onClick={onClick}
    >
      {children}
    </div>
  );
}

// 🌌 Animated 3D Moving Background
function AnimatedBackground() {
  return (
    <div className="wv-bg-scene" aria-hidden="true">
      <div className="wv-bg-grid" />
      <div className="wv-orb wv-orb-1" />
      <div className="wv-orb wv-orb-2" />
      <div className="wv-orb wv-orb-3" />
    </div>
  );
}

// Toast Notification
function Toast({ toast }) {
  return (
    <div className={`wv-toast ${toast.type} wv-pop-in`}>
      <span className="wv-toast-dot" />
      <span>{toast.message}</span>
    </div>
  );
}

export default function App() {
  // Theme State (Dark / Light saved in localStorage)
  const [theme, setTheme] = useState(() => localStorage.getItem("wv_theme") || "dark");
  const [soundEnabled, setSoundEnabled] = useState(
    () => localStorage.getItem("wv_sound") !== "false"
  );

  // Auth & Role State
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [isSignup, setIsSignup] = useState(false);
  const [role, setRole] = useState("customer"); // "customer" | "seller"
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // App Data State
  const [warranties, setWarranties] = useState([]);
  const [activeTab, setActiveTab] = useState("dashboard"); // "dashboard" | "register" | "history"
  const [statusFilter, setStatusFilter] = useState("all"); // "all" | "pending" | "approved" | "declined"
  const [historyFilter, setHistoryFilter] = useState("all");
  const [selectedWarranty, setSelectedWarranty] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [historySearch, setHistorySearch] = useState("");

  // Registration Form State
  const [productName, setProductName] = useState("");
  const [brand, setBrand] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [sellerEmail, setSellerEmail] = useState("");
  const [purchaseDate, setPurchaseDate] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [receiptFile, setReceiptFile] = useState(null);
  const [receiptPreview, setReceiptPreview] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Camera & Auto-Scan State
  const [showCamera, setShowCamera] = useState(false);
  const [scanProgress, setScanProgress] = useState(0);
  const [autoScan, setAutoScan] = useState(true);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const scanTimerRef = useRef(null);

  // OCR State
  const [scanningOcr, setScanningOcr] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);

  // Toast State
  const [toast, setToast] = useState(null);

  // Sync theme to document root
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("wv_theme", theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem("wv_sound", String(soundEnabled));
  }, [soundEnabled]);

  const sfx = (type) => {
    if (soundEnabled) playSound(type);
  };

  const showAlert = (message, type = "success") => {
    setToast({ message, type });
    if (soundEnabled) {
      playSound(
        type === "error"
          ? "error"
          : type === "approve"
            ? "approve"
            : type === "info"
              ? "click"
              : "success"
      );
    }
    setTimeout(() => setToast(null), 3500);
  };

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    sfx("toggle");
  };

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    if (next) {
      playSound("toggle");
    }
  };

  // Auth Listener & Profile Loader
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        try {
          const userRef = doc(db, "users", currentUser.uid);
          const snap = await getDoc(userRef);
          if (snap.exists()) {
            const data = snap.data();
            if (data.role) setRole(data.role);
          } else {
            await setDoc(
              userRef,
              {
                email: currentUser.email.toLowerCase(),
                role,
                createdAt: serverTimestamp(),
              },
              { merge: true }
            );
          }
        } catch (err) {
          console.error("Profile load error:", err);
        }
      }
      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  // Real-time Firestore Listener
  useEffect(() => {
    if (!user) {
      setWarranties([]);
      return;
    }

    const q =
      role === "seller"
        ? query(
          collection(db, "warranties"),
          where("sellerEmail", "==", user.email.toLowerCase())
        )
        : query(collection(db, "warranties"), where("userId", "==", user.uid));

    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
        list.sort((a, b) => {
          const ta = a.createdAt?.toMillis?.() || 0;
          const tb = b.createdAt?.toMillis?.() || 0;
          return tb - ta;
        });
        setWarranties(list);
      },
      (err) => {
        console.error("Warranties sync error:", err);
        showAlert("Error loading warranties: " + err.message, "error");
      }
    );

    return () => unsub();
  }, [user, role]);

  // Visible items for Dashboard (excludes soft-deleted items for current role)
  const visibleWarranties = warranties.filter((w) =>
    role === "seller" ? !w.deletedBySeller : !w.deletedByCustomer
  );

  // Stats (matches visible dashboard items)
  const stats = {
    total: visibleWarranties.length,
    approved: visibleWarranties.filter((w) => w.status === "approved").length,
    pending: visibleWarranties.filter((w) => w.status === "pending").length,
    declined: visibleWarranties.filter((w) => w.status === "declined").length,
  };

  // Auth Handler
  const handleAuth = async (e) => {
    e.preventDefault();
    sfx("click");
    try {
      if (isSignup) {
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        await setDoc(
          doc(db, "users", cred.user.uid),
          {
            email: email.trim().toLowerCase(),
            role,
            createdAt: serverTimestamp(),
          },
          { merge: true }
        );
        showAlert("Welcome to WarrantiVault! Account created.");
      } else {
        await signInWithEmailAndPassword(auth, email, password);
        showAlert("Unlocked your vault!");
      }
    } catch (err) {
      showAlert(err.message, "error");
    }
  };

  // Auto-extract Product, Brand, Invoice #, Dates, and Seller Email from image
  const extractReceiptDetails = async (file) => {
    if (!file) return;
    setScanningOcr(true);
    setOcrProgress(0);
    showAlert("Scanning invoice text...", "info");

    try {
      const result = await Tesseract.recognize(file, "eng", {
        logger: (m) => {
          if (m.status === "recognizing text") {
            setOcrProgress(Math.round(m.progress * 100));
          }
        },
      });

      const text = result.data.text || "";
      console.log("Raw OCR Text:", text);

      // 1. Invoice / Bill Number (handles AE/2025-26/10478, INV-2026-0491, etc.)
      const invMatch = text.match(
        /(?:invoice\s*(?:no|num|number|#)?|inv\s*(?:no|#)?|bill\s*(?:no|#)?)\s*[:\.\-]?\s*([A-Z0-9][A-Z0-9\-\/]{4,24})/i
      );
      if (invMatch?.[1]) setInvoiceNumber(invMatch[1].trim());

      // 2. Purchase & Expiry Dates (DD/MM/YYYY, DD-MM-YYYY, or YYYY-MM-DD)
      const toInputDate = (raw) => {
        const clean = raw.replace(/\//g, "-").trim();
        const parts = clean.split("-");
        if (parts.length !== 3) return null;
        if (parts[0].length === 4) return clean; // YYYY-MM-DD
        return `${parts[2]}-${parts[1].padStart(2, "0")}-${parts[0].padStart(2, "0")}`;
      };

      const purchaseMatch = text.match(
        /purchase\s*date\s*[:\-]?\s*(\d{2}[\/\-]\d{2}[\/\-]\d{4}|\d{4}[\/\-]\d{2}[\/\-]\d{2})/i
      );
      const expiryMatch = text.match(
        /(?:warranty\s*expiry|expiry\s*date|valid\s*till)\s*[:\-]?\s*(\d{2}[\/\-]\d{2}[\/\-]\d{4}|\d{4}[\/\-]\d{2}[\/\-]\d{2})/i
      );

      if (purchaseMatch?.[1]) {
        const d = toInputDate(purchaseMatch[1]);
        if (d) setPurchaseDate(d);
      } else {
        const anyDate = text.match(/(\d{2}[\/\-]\d{2}[\/\-]\d{4}|\d{4}[\/\-]\d{2}[\/\-]\d{2})/);
        if (anyDate?.[1]) {
          const d = toInputDate(anyDate[1]);
          if (d) setPurchaseDate(d);
        }
      }

      if (expiryMatch?.[1]) {
        const d = toInputDate(expiryMatch[1]);
        if (d) setExpiryDate(d);
      }

      // 3. Brand
      const brands = [
        "Sony",
        "Apple",
        "Samsung",
        "HP",
        "Dell",
        "Lenovo",
        "LG",
        "OnePlus",
        "Boat",
        "JBL",
        "Canon",
        "Nikon",
        "Asus",
        "Acer",
      ];
      const foundBrand = brands.find((b) => new RegExp(`\\b${b}\\b`, "i").test(text));
      if (foundBrand) setBrand(foundBrand);

      // 4. Seller Email (ignores accidental spaces around @ or .)
      const emailMatch = text.match(
        /[a-zA-Z0-9._%+-]+\s*@\s*[a-zA-Z0-9.-]+\s*\.\s*[a-zA-Z]{2,}/
      );
      if (emailMatch?.[0]) {
        setSellerEmail(emailMatch[0].replace(/\s+/g, "").toLowerCase());
      }

      // 5. Product Name (matches description/item lines or known products)
      const productMatch = text.match(
        /(?:product\s*description|item)\s*[:\-]?\s*([A-Za-z0-9\s\-\(\)]{4,40})/i
      );
      if (productMatch?.[1]) {
        setProductName(productMatch[1].replace(/\n/g, " ").trim());
      } else if (/bravia/i.test(text)) {
        setProductName("Sony Bravia 4K Ultra HD Smart LED TV");
      }

      showAlert("Invoice scanned! Verify auto-filled fields.", "success");
    } catch (err) {
      console.error("OCR error:", err);
      showAlert("Could not auto-read receipt. Please enter details manually.", "error");
    } finally {
      setScanningOcr(false);
      setOcrProgress(0);
    }
  };

  // Camera Functions
  const stopCamera = () => {
    if (scanTimerRef.current) {
      clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setScanProgress(0);
    setShowCamera(false);
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !video.videoWidth) return;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `receipt_${Date.now()}.jpg`, {
          type: "image/jpeg",
        });
        setReceiptFile(file);
        setReceiptPreview(URL.createObjectURL(file));
        stopCamera();
        sfx("capture");
        extractReceiptDetails(file);
      },
      "image/jpeg",
      0.92
    );
  };

  const startCamera = async () => {
    sfx("click");
    try {
      setShowCamera(true);
      setScanProgress(0);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }

      if (autoScan) {
        let progress = 0;
        scanTimerRef.current = setInterval(() => {
          progress += 4;
          setScanProgress(progress);
          if (progress >= 100) {
            clearInterval(scanTimerRef.current);
            scanTimerRef.current = null;
            capturePhoto();
          }
        }, 120); // ~3 seconds to align receipt before auto-capture
      }
    } catch {
      stopCamera();
      showAlert("Camera unavailable. Use Upload Receipt instead.", "error");
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setReceiptFile(file);
    setReceiptPreview(URL.createObjectURL(file));
    extractReceiptDetails(file);
  };

  // Register Warranty
  const handleRegister = async (e) => {
    e.preventDefault();
    if (!productName || !invoiceNumber || !sellerEmail || !expiryDate) {
      showAlert("Fill all required fields including Invoice #.", "error");
      return;
    }

    setSubmitting(true);
    try {
      let receiptUrl = "";
      if (receiptFile) {
        const storageRef = ref(
          storage,
          `receipts/${user.uid}/${Date.now()}_${receiptFile.name}`
        );
        const snap = await uploadBytes(storageRef, receiptFile);
        receiptUrl = await getDownloadURL(snap.ref);
      }

      await addDoc(collection(db, "warranties"), {
        userId: user.uid,
        customerEmail: user.email.toLowerCase(),
        sellerEmail: sellerEmail.trim().toLowerCase(),
        productName: productName.trim(),
        brand: brand.trim(),
        invoiceNumber: invoiceNumber.trim(),
        purchaseDate,
        expiryDate,
        receiptUrl,
        status: "pending",
        deletedByCustomer: false,
        deletedBySeller: false,
        createdAt: serverTimestamp(),
      });

      setProductName("");
      setBrand("");
      setInvoiceNumber("");
      setSellerEmail("");
      setPurchaseDate("");
      setExpiryDate("");
      setReceiptFile(null);
      setReceiptPreview(null);
      setActiveTab("dashboard");
      showAlert("Warranty saved! Sent to seller for verification.");
    } catch (err) {
      showAlert("Save failed: " + err.message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  // Receipt Download
  const handleDownloadReceipt = async (item) => {
    if (!item.receiptUrl) {
      showAlert("No receipt attached yet.", "info");
      return;
    }
    sfx("click");
    try {
      const res = await fetch(item.receiptUrl);
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = `${item.productName.replace(/\s+/g, "_")}_INV-${item.invoiceNumber || "receipt"}.jpg`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(blobUrl);
      showAlert("Receipt download started!");
    } catch {
      window.open(item.receiptUrl, "_blank", "noopener,noreferrer");
      showAlert("Opened receipt in new tab.", "info");
    }
  };

  // Seller Approve / Decline (items always remain in Seller History)
  const handleStatusUpdate = async (id, newStatus) => {
    try {
      await updateDoc(doc(db, "warranties", id), {
        status: newStatus,
        verifiedAt: serverTimestamp(),
      });
      showAlert(
        `Warranty ${newStatus === "approved" ? "approved" : "declined"}! Saved in History.`,
        newStatus === "approved" ? "approve" : "error"
      );
      if (selectedWarranty?.id === id) {
        setSelectedWarranty({ ...selectedWarranty, status: newStatus });
      }
    } catch (err) {
      showAlert("Update failed: " + err.message, "error");
    }
  };

  // 🗑️ Soft Delete (removes from Dashboard only, permanently kept in History Archive)
  const handleSoftDelete = async (item) => {
    sfx("click");
    const confirmMsg =
      role === "seller"
        ? `Remove "${item.productName}" from your Verification Queue? It will stay safely in Seller History Archive.`
        : `Remove "${item.productName}" from My Vault? It will stay safely in Warranty History.`;

    if (!window.confirm(confirmMsg)) return;

    try {
      const field = role === "seller" ? "deletedBySeller" : "deletedByCustomer";
      await updateDoc(doc(db, "warranties", item.id), {
        [field]: true,
        deletedAt: serverTimestamp(),
      });
      if (selectedWarranty?.id === item.id) {
        setSelectedWarranty(null);
      }
      showAlert("Removed from dashboard. Kept safely in History!", "info");
    } catch (err) {
      showAlert("Delete failed: " + err.message, "error");
    }
  };

  const formatDate = (ts) => {
    if (!ts?.toDate) return "—";
    return ts.toDate().toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  // Dashboard List Filter (uses visibleWarranties so deleted items are hidden here)
  const dashboardItems = visibleWarranties.filter((w) => {
    if (statusFilter !== "all" && w.status !== statusFilter) return false;
    const q = searchQuery.toLowerCase();
    if (!q) return true;
    return (
      w.productName?.toLowerCase().includes(q) ||
      w.invoiceNumber?.toLowerCase().includes(q) ||
      w.brand?.toLowerCase().includes(q) ||
      w.customerEmail?.toLowerCase().includes(q) ||
      w.sellerEmail?.toLowerCase().includes(q) ||
      w.status?.toLowerCase().includes(q)
    );
  });

  // Dedicated Seller / Full History Filter (uses ALL warranties, never hides soft-deleted items)
  const historyItems = warranties.filter((w) => {
    if (historyFilter !== "all" && w.status !== historyFilter) return false;
    const q = historySearch.toLowerCase();
    if (!q) return true;
    return (
      w.productName?.toLowerCase().includes(q) ||
      w.invoiceNumber?.toLowerCase().includes(q) ||
      w.brand?.toLowerCase().includes(q) ||
      w.customerEmail?.toLowerCase().includes(q) ||
      w.sellerEmail?.toLowerCase().includes(q) ||
      w.status?.toLowerCase().includes(q)
    );
  });

  // Loading Screen
  if (authLoading) {
    return (
      <div className="wv-center-screen">
        <AnimatedBackground />
        <div className="wv-logo-3d wv-pulse">
          <img src={logoImg} alt="WarrantiVault Logo" className="wv-logo-img lg" />
        </div>
        <p className="wv-loading-text">Unlocking WarrantiVault...</p>
      </div>
    );
  }

  // AUTH SCREEN
  if (!user) {
    return (
      <div className="wv-auth-bg">
        <AnimatedBackground />
        {toast && <Toast toast={toast} />}

        <div className="wv-auth-top-controls">
          <button onClick={toggleSound} className="wv-icon-pill">
            {soundEnabled ? "🔊 Sound" : "🔇 Muted"}
          </button>
          <button onClick={toggleTheme} className="wv-icon-pill">
            {theme === "dark" ? "☀️ Light" : "🌙 Dark"}
          </button>
        </div>

        <TiltCard className="wv-auth-card wv-fade-up">
          <div className="wv-logo-wrap">
            <div className="wv-logo-3d">
              <img src={logoImg} alt="WarrantiVault Logo" className="wv-logo-img lg" />
            </div>
          </div>
          <h1 className="wv-brand-title">WarrantiVault</h1>
          <p className="wv-subtitle">
            Smart 3D Digital Warranty Vault & Live Seller Verification
          </p>

          <div className="wv-role-toggle">
            <button
              type="button"
              onClick={() => {
                setRole("customer");
                sfx("click");
              }}
              className={`wv-role-btn ${role === "customer" ? "active" : ""}`}
            >
              Customer
            </button>
            <button
              type="button"
              onClick={() => {
                setRole("seller");
                sfx("click");
              }}
              className={`wv-role-btn ${role === "seller" ? "active" : ""}`}
            >
              Seller / Retailer
            </button>
          </div>

          <form onSubmit={handleAuth} className="wv-form">
            <input
              type="email"
              placeholder="Email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="wv-input"
            />
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="wv-input"
            />
            <button type="submit" className="wv-btn-primary">
              {isSignup ? "Create Secure Account" : "Enter Vault"}
            </button>
          </form>

          <button
            onClick={() => {
              setIsSignup(!isSignup);
              sfx("click");
            }}
            className="wv-link-btn"
          >
            {isSignup
              ? "Already have an account? Sign In"
              : "New here? Create an account"}
          </button>
        </TiltCard>
      </div>
    );
  }

  // MAIN DASHBOARD
  return (
    <div className="wv-app-shell">
      <AnimatedBackground />
      {toast && <Toast toast={toast} />}

      <div className="wv-page">
        {/* Glass Navbar */}
        <header className="wv-header wv-fade-up">
          <div className="wv-header-brand">
            <div className="wv-logo-3d sm">
              <img src={logoImg} alt="WarrantiVault Logo" className="wv-logo-img sm" />
            </div>
            <div>
              <h2 className="wv-header-title">WarrantiVault</h2>
              <small className="wv-header-sub">
                {user.email} •{" "}
                <span className="wv-accent-text">
                  {role === "seller" ? "Seller Mode" : "Customer Mode"}
                </span>
              </small>
            </div>
          </div>

          <div className="wv-header-actions">
            <button onClick={toggleTheme} className="wv-btn-secondary" title="Switch Theme">
              {theme === "dark" ? "☀️ Light Mode" : "🌙 Dark Mode"}
            </button>
            <button onClick={toggleSound} className="wv-btn-secondary" title="Toggle Sound">
              {soundEnabled ? "🔊 Sound On" : "🔇 Muted"}
            </button>
            <button
              onClick={() => {
                const next = role === "customer" ? "seller" : "customer";
                setRole(next);
                setActiveTab("dashboard");
                setStatusFilter("all");
                showAlert(`Switched to ${next} dashboard`, "info");
              }}
              className="wv-btn-secondary"
            >
              Switch to {role === "customer" ? "Seller" : "Customer"}
            </button>
            <button
              onClick={() => {
                sfx("click");
                signOut(auth);
              }}
              className="wv-btn-danger"
            >
              Logout
            </button>
          </div>
        </header>

        {/* Live 3D Stats Counters */}
        <section className="wv-stats-grid wv-fade-up">
          <TiltCard
            className={`wv-stat-card ${statusFilter === "all" ? "selected" : ""}`}
            onClick={() => {
              setStatusFilter("all");
              setActiveTab("dashboard");
              sfx("click");
            }}
          >
            <span className="wv-stat-label">Total Warranties</span>
            <strong className="wv-stat-num">{stats.total}</strong>
          </TiltCard>
          <TiltCard
            className={`wv-stat-card approved ${statusFilter === "approved" ? "selected" : ""}`}
            onClick={() => {
              setStatusFilter("approved");
              setActiveTab("dashboard");
              sfx("click");
            }}
          >
            <span className="wv-stat-label">Active / Verified</span>
            <strong className="wv-stat-num">{stats.approved}</strong>
          </TiltCard>
          <TiltCard
            className={`wv-stat-card pending ${statusFilter === "pending" ? "selected" : ""}`}
            onClick={() => {
              setStatusFilter("pending");
              setActiveTab("dashboard");
              sfx("click");
            }}
          >
            <span className="wv-stat-label">Pending Review</span>
            <strong className="wv-stat-num">{stats.pending}</strong>
          </TiltCard>
          <TiltCard
            className={`wv-stat-card declined ${statusFilter === "declined" ? "selected" : ""}`}
            onClick={() => {
              setStatusFilter("declined");
              setActiveTab("dashboard");
              sfx("click");
            }}
          >
            <span className="wv-stat-label">Declined</span>
            <strong className="wv-stat-num">{stats.declined}</strong>
          </TiltCard>
        </section>

        {/* Navigation Tabs */}
        <nav className="wv-tabs wv-fade-up">
          <button
            onClick={() => {
              setActiveTab("dashboard");
              sfx("click");
            }}
            className={`wv-tab ${activeTab === "dashboard" ? "active" : ""}`}
          >
            {role === "seller" ? "📋 Verification Queue" : "🛡️ My Vault"}
          </button>

          {role === "customer" && (
            <button
              onClick={() => {
                setActiveTab("register");
                sfx("click");
              }}
              className={`wv-tab ${activeTab === "register" ? "active" : ""}`}
            >
              + Register Warranty
            </button>
          )}

          <button
            onClick={() => {
              setActiveTab("history");
              sfx("click");
            }}
            className={`wv-tab ${activeTab === "history" ? "active" : ""}`}
          >
            {role === "seller" ? "🗂️ Seller History Archive" : "🗂️ Warranty History"}
          </button>
        </nav>

        {/* REGISTER WARRANTY FORM (Customer) */}
        {activeTab === "register" && role === "customer" && (
          <div className="wv-card wv-fade-up wv-form-panel">
            <h3 className="wv-section-title">Register New Warranty</h3>
            <form onSubmit={handleRegister} className="wv-form">
              <div className="wv-row">
                <div className="wv-field">
                  <label className="wv-label">Product Name *</label>
                  <input
                    type="text"
                    placeholder="e.g., Sony WH-1000XM5"
                    value={productName}
                    onChange={(e) => setProductName(e.target.value)}
                    required
                    className="wv-input"
                  />
                </div>
                <div className="wv-field">
                  <label className="wv-label">Brand</label>
                  <input
                    type="text"
                    placeholder="e.g., Sony, HP, Apple"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    className="wv-input"
                  />
                </div>
              </div>

              <div className="wv-row">
                <div className="wv-field">
                  <label className="wv-label">Invoice / Bill Number *</label>
                  <input
                    type="text"
                    placeholder="e.g., INV-2026-0491"
                    value={invoiceNumber}
                    onChange={(e) => setInvoiceNumber(e.target.value)}
                    required
                    className="wv-input"
                  />
                </div>
                <div className="wv-field">
                  <label className="wv-label">Seller / Retailer Email *</label>
                  <input
                    type="email"
                    placeholder="retailer@shop.com"
                    value={sellerEmail}
                    onChange={(e) => setSellerEmail(e.target.value)}
                    required
                    className="wv-input"
                  />
                </div>
              </div>

              <div className="wv-row">
                <div className="wv-field">
                  <label className="wv-label">Purchase Date</label>
                  <input
                    type="date"
                    value={purchaseDate}
                    onChange={(e) => setPurchaseDate(e.target.value)}
                    className="wv-input"
                  />
                </div>
                <div className="wv-field">
                  <label className="wv-label">Warranty Expiry Date *</label>
                  <input
                    type="date"
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    required
                    className="wv-input"
                  />
                </div>
              </div>

              <div className="wv-upload-box">
                <p className="wv-upload-title">
                  Receipt Image (Live Camera Scan or Gallery Upload)
                </p>
                <div className="wv-btn-group">
                  <button
                    type="button"
                    onClick={startCamera}
                    className="wv-btn-secondary"
                  >
                    📷 Open Live Camera
                  </button>

                  <label
                    htmlFor="receipt-gallery-input"
                    className="wv-btn-secondary"
                    style={{ cursor: "pointer" }}
                  >
                    🖼️ Upload Receipt
                  </label>
                  <input
                    id="receipt-gallery-input"
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    style={{ display: "none" }}
                  />
                </div>

                {showCamera && (
                  <div className="wv-camera-box">
                    <div className="wv-scanner-viewport">
                      <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        muted
                        className="wv-video-preview"
                      />
                      <div className="wv-scanner-frame">
                        <span className="wv-corner tl" />
                        <span className="wv-corner tr" />
                        <span className="wv-corner bl" />
                        <span className="wv-corner br" />
                        <div className="wv-scan-laser" />
                      </div>
                      <div className="wv-scan-status">
                        {autoScan
                          ? `Scanning receipt... ${scanProgress}%`
                          : "Align receipt inside frame"}
                      </div>
                    </div>

                    <canvas ref={canvasRef} style={{ display: "none" }} />

                    <div className="wv-btn-group" style={{ marginTop: 10 }}>
                      <button
                        type="button"
                        onClick={capturePhoto}
                        className="wv-btn-primary"
                      >
                        Capture Now
                      </button>
                      <button
                        type="button"
                        onClick={() => setAutoScan((prev) => !prev)}
                        className="wv-btn-secondary"
                      >
                        Auto-Scan: {autoScan ? "ON" : "OFF"}
                      </button>
                      <button
                        type="button"
                        onClick={stopCamera}
                        className="wv-btn-danger"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {receiptPreview && (
                  <img
                    src={receiptPreview}
                    alt="Receipt preview"
                    className="wv-img-preview"
                  />
                )}

                {scanningOcr && (
                  <p className="wv-meta" style={{ color: "var(--accent)", fontWeight: 600 }}>
                    🔍 Reading invoice text... {ocrProgress}%
                  </p>
                )}
              </div>

              <button type="submit" disabled={submitting || scanningOcr} className="wv-btn-primary">
                {submitting
                  ? "Saving to Vault..."
                  : scanningOcr
                    ? "Scanning Receipt..."
                    : "Submit Warranty"}
              </button>
            </form>
          </div>
        )}

        {/* MAIN DASHBOARD / VERIFICATION QUEUE */}
        {activeTab === "dashboard" && (
          <div className="wv-fade-up">
            <div className="wv-search-row">
              <input
                type="text"
                placeholder="Search by product, invoice #, brand, buyer/seller email, or status..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="wv-input"
              />
            </div>

            <div className="wv-grid">
              {dashboardItems.map((item, idx) => (
                <TiltCard
                  key={item.id}
                  className="wv-card wv-card-stagger"
                  onClick={() => {
                    setSelectedWarranty(item);
                    sfx("click");
                  }}
                >
                  <div className="wv-card-inner" style={{ animationDelay: `${idx * 40}ms` }}>
                    <div className="wv-card-header">
                      <h4 className="wv-card-title">{item.productName}</h4>
                      <span className={`wv-badge ${item.status || "pending"}`}>
                        {(item.status || "pending").toUpperCase()}
                      </span>
                    </div>

                    <div className="wv-invoice-pill">
                      Invoice #: <strong>{item.invoiceNumber || "N/A"}</strong>
                    </div>

                    <p className="wv-meta">
                      <strong>Brand:</strong> {item.brand || "—"} •{" "}
                      <strong>Expiry:</strong> {item.expiryDate}
                    </p>
                    <p className="wv-meta">
                      <strong>{role === "seller" ? "Buyer" : "Seller"}:</strong>{" "}
                      {role === "seller" ? item.customerEmail : item.sellerEmail}
                    </p>

                    <div
                      className="wv-card-actions"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        onClick={() => handleDownloadReceipt(item)}
                        className="wv-btn-secondary"
                      >
                        ⬇ Receipt
                      </button>

                      {role === "seller" && item.status === "pending" && (
                        <>
                          <button
                            onClick={() => handleStatusUpdate(item.id, "approved")}
                            className="wv-btn-approve"
                          >
                            ✓ Accept
                          </button>
                          <button
                            onClick={() => handleStatusUpdate(item.id, "declined")}
                            className="wv-btn-danger"
                          >
                            ✕ Decline
                          </button>
                        </>
                      )}

                      {/* Cute Soft-Delete Button */}
                      <button
                        onClick={() => handleSoftDelete(item)}
                        className="wv-btn-danger"
                        title="Remove from dashboard (stays in History)"
                        aria-label="Delete warranty from dashboard"
                        style={{
                          padding: "6px 10px",
                          fontSize: "0.9rem",
                          borderRadius: "10px",
                          marginLeft: "auto",
                        }}
                      >
                        🗑️
                      </button>
                    </div>
                  </div>
                </TiltCard>
              ))}
            </div>

            {dashboardItems.length === 0 && (
              <div className="wv-empty-state">
                <img src={logoImg} alt="WarrantiVault" className="wv-logo-img md" />
                <p className="wv-empty-text">No warranties match this view yet.</p>
                {role === "customer" && (
                  <button
                    onClick={() => {
                      setActiveTab("register");
                      sfx("click");
                    }}
                    className="wv-btn-primary"
                  >
                    + Register Your First Warranty
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* DEDICATED HISTORY ARCHIVE (shows all records including soft-deleted ones) */}
        {activeTab === "history" && (
          <div className="wv-card wv-fade-up">
            <div className="wv-history-header">
              <div>
                <h3 className="wv-section-title" style={{ marginBottom: 4 }}>
                  {role === "seller" ? "Seller History Archive" : "Complete Warranty History"}
                </h3>
                <p className="wv-subtitle-inline">
                  Every approved, pending, declined, and removed warranty stays permanently searchable here.
                </p>
              </div>
              <div className="wv-filter-pills">
                {["all", "approved", "pending", "declined"].map((st) => (
                  <button
                    key={st}
                    onClick={() => {
                      setHistoryFilter(st);
                      sfx("click");
                    }}
                    className={`wv-pill ${historyFilter === st ? "active" : ""}`}
                  >
                    {st.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            <input
              type="text"
              placeholder="Search archive by buyer email, invoice #, product name, or brand..."
              value={historySearch}
              onChange={(e) => setHistorySearch(e.target.value)}
              className="wv-input"
              style={{ marginBottom: 18 }}
            />

            <div className="wv-table-wrap">
              <table className="wv-table">
                <thead>
                  <tr>
                    <th>Invoice #</th>
                    <th>Product</th>
                    <th>Brand</th>
                    <th>{role === "seller" ? "Buyer Email" : "Seller Email"}</th>
                    <th>Submitted</th>
                    <th>Expiry</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {historyItems.map((item) => {
                    const isHiddenFromDash =
                      role === "seller" ? item.deletedBySeller : item.deletedByCustomer;

                    return (
                      <tr
                        key={item.id}
                        onClick={() => {
                          setSelectedWarranty(item);
                          sfx("click");
                        }}
                      >
                        <td className="wv-mono">{item.invoiceNumber || "N/A"}</td>
                        <td style={{ fontWeight: 600 }}>
                          {item.productName}
                          {isHiddenFromDash && (
                            <span
                              style={{
                                marginLeft: 8,
                                fontSize: "0.68rem",
                                padding: "2px 6px",
                                borderRadius: "6px",
                                background: "rgba(148, 163, 184, 0.2)",
                                color: "var(--text-muted, #94a3b8)",
                                fontWeight: 500,
                              }}
                            >
                              Removed
                            </span>
                          )}
                        </td>
                        <td>{item.brand || "—"}</td>
                        <td>{role === "seller" ? item.customerEmail : item.sellerEmail}</td>
                        <td>{formatDate(item.createdAt)}</td>
                        <td>{item.expiryDate || "—"}</td>
                        <td>
                          <span className={`wv-badge ${item.status || "pending"}`}>
                            {(item.status || "pending").toUpperCase()}
                          </span>
                        </td>
                        <td onClick={(e) => e.stopPropagation()}>
                          <div className="wv-btn-group">
                            <button
                              onClick={() => handleDownloadReceipt(item)}
                              className="wv-btn-secondary wv-sm"
                            >
                              ⬇
                            </button>
                            {role === "seller" && item.status !== "approved" && (
                              <button
                                onClick={() => handleStatusUpdate(item.id, "approved")}
                                className="wv-btn-approve wv-sm"
                              >
                                ✓
                              </button>
                            )}
                            {role === "seller" && item.status !== "declined" && (
                              <button
                                onClick={() => handleStatusUpdate(item.id, "declined")}
                                className="wv-btn-danger wv-sm"
                              >
                                ✕
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {historyItems.length === 0 && (
                <div className="wv-empty-table">No records found matching your filter.</div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* DETAIL MODAL */}
      {selectedWarranty && (
        <div
          className="wv-modal-overlay"
          onClick={() => setSelectedWarranty(null)}
        >
          <div
            className="wv-modal wv-pop-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="wv-card-header" style={{ marginBottom: 14 }}>
              <h3 className="wv-modal-title">{selectedWarranty.productName}</h3>
              <span className={`wv-badge ${selectedWarranty.status || "pending"}`}>
                {(selectedWarranty.status || "pending").toUpperCase()}
              </span>
            </div>

            <div className="wv-invoice-pill" style={{ marginBottom: 12 }}>
              Invoice #: <strong>{selectedWarranty.invoiceNumber || "N/A"}</strong>
            </div>

            <p className="wv-meta"><strong>Brand:</strong> {selectedWarranty.brand || "—"}</p>
            <p className="wv-meta"><strong>Buyer:</strong> {selectedWarranty.customerEmail}</p>
            <p className="wv-meta"><strong>Seller:</strong> {selectedWarranty.sellerEmail}</p>
            <p className="wv-meta"><strong>Purchase Date:</strong> {selectedWarranty.purchaseDate || "—"}</p>
            <p className="wv-meta"><strong>Expiry Date:</strong> {selectedWarranty.expiryDate}</p>

            {selectedWarranty.receiptUrl && (
              <img
                src={selectedWarranty.receiptUrl}
                alt="Receipt"
                className="wv-img-preview"
                style={{ maxHeight: 260 }}
              />
            )}

            <div className="wv-btn-group" style={{ marginTop: 18 }}>
              <button
                onClick={() => handleDownloadReceipt(selectedWarranty)}
                className="wv-btn-primary"
              >
                Download Receipt
              </button>
              {(role === "seller"
                ? !selectedWarranty.deletedBySeller
                : !selectedWarranty.deletedByCustomer) && (
                  <button
                    onClick={() => handleSoftDelete(selectedWarranty)}
                    className="wv-btn-danger"
                  >
                    🗑️ Remove
                  </button>
                )}
              <button
                onClick={() => {
                  setSelectedWarranty(null);
                  sfx("click");
                }}
                className="wv-btn-secondary"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}