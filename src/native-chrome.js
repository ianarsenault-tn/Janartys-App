import { Capacitor } from "@capacitor/core";

if (Capacitor.isNativePlatform()) document.documentElement.classList.add("is-native");
