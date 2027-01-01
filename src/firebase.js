import { initializeApp, getApps } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore, initializeFirestore } from "firebase/firestore";
import { Capacitor } from "@capacitor/core";

export const firebaseConfig = {
  apiKey: "AIzaSyBn_zDrhmWeIJ4UfAaTpkPIHKqjyBwpRj0",
  authDomain: "janarty-s.firebaseapp.com",
  projectId: "janarty-s",
  storageBucket: "janarty-s.firebasestorage.app",
  messagingSenderId: "716339529146",
  appId: "1:716339529146:web:8f7715a3d84f5837df8983",
};

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);

export const auth = getAuth(app);
// Use the same shop listener with non-streaming responses in the iOS WebView.
export const db = Capacitor.getPlatform() === "ios"
  ? initializeFirestore(app, { experimentalForceLongPolling: true })
  : getFirestore(app);

void import("./live-ui.js");
