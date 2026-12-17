import { Capacitor, registerPlugin } from "@capacitor/core";
import { getState, getSyncStatus, subscribe } from "./store.js";
import { widgetSnapshot } from "./lineup.js";

// This observes the existing in-memory store. The extension never queries Firebase.
export function setupFreezerWidget() {
  if (Capacitor.getPlatform() !== "ios" || !Capacitor.isPluginAvailable("FreezerWidget")) return;
  const widget = registerPlugin("FreezerWidget");
  let last = "";
  function refresh() {
    if (!getSyncStatus().live) return;
    const menu = widgetSnapshot(getState());
    if (!menu) return;
    const snapshot = JSON.stringify(menu);
    if (snapshot === last) return;
    last = snapshot;
    void widget.save({ snapshot }).catch(() => {
      if (last === snapshot) last = "";
    });
  }
  subscribe(refresh);
  refresh();
}
