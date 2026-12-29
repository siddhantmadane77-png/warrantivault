import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
    apiKey: "AIzaSyBi8sgXGCv01pYlJweDmTuDppDGCQswNUw",
    authDomain: "warrantivault-2cdf1.firebaseapp.com",
    projectId: "warrantivault-2cdf1",
    storageBucket: "warrantivault-2cdf1.firebasestorage.app",
    messagingSenderId: "484712314457",
    appId: "1:484712314457:web:1b59b4edd7af4d7d2b6348",
    measurementId: "G-TFZKFYECF2",
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);

// Export Auth, Firestore, and Storage for use in App.jsx and other components
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);