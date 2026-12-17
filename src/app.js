import "./styles.css";
import { lineupReview, checkedAt, menuStatus, scoopChoices, season } from "./lineup.js";
import { recipeName, recipeIds, preferredRecipe, savedRecipe, tastingNote, flavorStory, shareDetails } from "./flavor-copy.js";
import { normalizeException } from "./hours-schedule.js";
import { Capacitor } from "@capacitor/core";
import { Browser } from "@capacitor/browser";
import {
  FAVORITE_IDS,
  HOURS_BLURB,
  SEED_INSTAGRAM,
  SHOP_MAPS_URL,
  SHOP_PHONE_TEL,
  STAFF_SESSION_KEY,
} from "./data.js";
import {
  isStaffSignedIn,
  resetStaffPassword,
  signInStaff,
  signOutStaff,
  staffAuthErrorMessage,
  staffResetMessage,
  whenAuthReady,
  currentStaffUser,
} from "./staff-auth.js";
import { setupStaffIdleTimeout } from "./staff-idle.js";
import { INSTAGRAM_FEED_URL, INSTAGRAM_CONNECT_URL } from "./instagram-config.js";
import { createInstagramConnection } from "./instagram-connect.js";
import { createInstagramFeed, featuredInstagram, FEED_REFRESH_MS } from "./instagram-feed.js";
import { setupInstagramVideo } from "./instagram-video.js";
import { activeNotice, freshSwap, JUST_OUT_MS, safeImageSrc, swapKey } from "./presentation.js";
import { setupSheetInteractions } from "./sheet-interactions.js";
import { PAGES, setupCustomerSwipes } from "./customer-swipes.js";
import { tapFeedback } from "./feedback.js";
import { fitFlavorNames, setupFlavorNameFitting } from "./flavor-name-fit.js";
import { getCustomer, subscribeCustomer, toggleFavorite, setAlertPreference, customerStorageAvailable } from "./customer-store.js";
import { customerNav, libraryHtml, alertsHtml, favoriteButton, availabilityChips, flavorLocation, menuBanner, icon } from "./customer-ui.js";
import { aboutButton, aboutSheet } from "./about-ui.js";
import { scheduleSheet, scheduledHoursList } from "./hours-ui.js";
import { addDays } from "./hours-schedule.js";
import { catalogSheet, editSheet, duplicateWarning } from "./catalog-ui.js";
import { availabilityFor, canUndoSwap } from "./case-actions.js";
import { enableNotifications, disableNotifications, initializeNotifications, notificationStatus, subscribeNotifications, publishShopEvent } from "./notifications.js";
import {
  addFlavor,
  editFlavor,
  setFlavorArchived,
  availableForSwap,
  caseFlavors,
  confirmLineup,
  chicagoDate,
  clearHoursOverride,
  flavorById,
  formatClock,
  getHoursOverride,
  getScheduledHours,
  saveScheduledHours,
  getInstagram,
  getShopStatus,
  getState,
  getSyncStatus,
  hoursMode,
  resetInstagram,
  scoopFromHex,
  sendNotice,
  setHoursOverride,
  setInstagram,
  subscribe,
  swapPan,
  undoLastSwap,
  setFlavorAvailability,
} from "./store.js";

const root = document.querySelector("#app");
setupFlavorNameFitting(root);
const instagramVideo = setupInstagramVideo(root);
let failedInstagramImage = "";
const instagramFeed = createInstagramFeed({
  url: INSTAGRAM_FEED_URL,
  onChange: () => {
    failedInstagramImage = "";
    // Replace just the card; preserve scroll, open sheets, and Manager drafts.
    const card = root.querySelector(".ig-card");
    if (card && ui.view === "case") { instagramVideo.stop(); card.outerHTML = igCardHtml(); }
  },
});
const instagramConnection = createInstagramConnection({
  baseUrl: INSTAGRAM_CONNECT_URL,
  getToken: async () => currentStaffUser()?.getIdToken(),
  prepareBrowser: () => {
    if (Capacitor.isNativePlatform()) return { open: url => Browser.open({ url }), cancel() {} };
    const tab = window.open("about:blank", "_blank");
    if (!tab) throw Object.assign(new Error("Browser window unavailable"), { code: "popup-blocked" });
    tab.opener = null;
    return { open: async url => { tab.location.replace(url); }, cancel: () => tab.close() };
  },
  onChange: () => {
    if (ui.view !== "manager") return;
    const panel = root.querySelector("[data-ig-connection]");
    if (panel) panel.innerHTML = instagramConnectionHtml();
  },
});

function instagramConnectionHtml() {
  const state = instagramConnection.state;
  return `<p class="ig-mgr-sub" role="status">${esc(state.message)}</p><div class="ig-mgr-btns">
    <button type="button" class="primary-btn" data-act="ig-connect" ${!state.ready || state.busy ? "disabled" : ""}>${state.connected ? "Reconnect Instagram" : "Connect Instagram"}</button>
    ${instagramConnection.configured ? `<button type="button" class="ghost-btn" data-act="ig-check" ${state.busy ? "disabled" : ""}>Check connection</button>` : ""}</div>`;
}


const STAFF_FAIL_KEY = "janartys-staff-fails";
const STAFF_LOCK_KEY = "janartys-staff-lock-until";
const MAX_FAILS = 5;
const LOCK_MS = 2 * 60 * 1000;
const LOGO_TAPS_NEEDED = 7;
const LOGO_TAP_GAP_MS = 2800;
let renderedView = null;
let renderedSheet = "";
let sheetOpener = null;
let caseIntroduced = false;
let readyAnnounced = false;
let renderedData = "";
let renderedDay = "";
let renderedMenu = "";
const tabHistory = new Map();
let surpriseTimer;
const currentMenu = () => menuStatus(getState(), getSyncStatus().live, navigator.onLine);
const saved = id => savedRecipe(getState(), getCustomer().favorites, id);
const currentStory = () => flavorById(preferredRecipe(getState(), ui.storyId));
function menuTitle(menu) {
  if (menu.kind === "checked") return "In the freezer";
  return menu.kind === "waiting" ? "The freezer" : "Last known lineup";
}
function shopSummary(status) {
  if (!navigator.onLine || !getSyncStatus().live) return "Hours & directions";
  return status.open ? "Open " + status.sub.toLowerCase() : status.sub;
}
let staffSession = 0;
let seenSwap = "";
try { seenSwap = sessionStorage.getItem("janartys-seen-swap") || ""; } catch { /* storage is optional */ }

function justOutSwap() {
  const state = getState();
  const swap = freshSwap(state.lastSwap);
  return state.caseLoaded && swap && !availabilityFor(state, swap.inId).soldOut ? swap : null;
}

function scheduleJustOutClear() {
  clearTimeout(scheduleJustOutClear._t);
  const swap = getState().lastSwap;
  if (!swap?.at) return;
  const at = typeof swap.at === "number" ? swap.at : Date.parse(swap.at);
  if (!Number.isFinite(at)) return;
  const left = JUST_OUT_MS - (Date.now() - at);
  if (left <= 0) return;
  scheduleJustOutClear._t = setTimeout(() => {
    if (ui.view === "case") render();
  }, left + 30);
}

const ui = {
  view: "case", // case | login | manager
  selectedPan: null,
  pickId: null,
  search: "",
  sheet: null, // null | swap | add | story | hours | maps
  storyId: null,
  email: "",
  password: "",
  staffError: "",
  staffMessage: "",
  staffBusy: false,
  signOutBusy: false,
  toast: null, // { kind, html, sub }
  add: { name: "", note: "", dairyFree: false, color: "#A948A6" },
  schedule: null,
  closingDraft: null,
  closingNotice: "",
  reviewed: null,
  catalogSearch: "",
  edit: null,
  ig: null, // { imageUrl, caption, permalink } draft in Manager
  notice: "",
  lastSeenSwapAt: 0,
  lastSeenNoticeAt: 0,
  logoTaps: 0,
  logoTapAt: 0,
  librarySearch: "",
  inCaseOnly: false,
  dairyFreeOnly: false,
  selectedPanId: null,
  operationBusy: false,
  operationMessage: "",
};
const isCustomerView = () => PAGES.includes(ui.view);

function coneSvg(cls = "nav-mark") {
  return `<span class="${cls}" aria-hidden="true"></span>`;
}

function toastCone() {
  return `<span class="toast-mark" aria-hidden="true"></span>`;
}


function esc(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function scheduleDraft(date = addDays(chicagoDate(), 1)) {
  const original = getScheduledHours()[date] || null;
  return { date, closed: original?.closed ?? true, open: original?.open || "11:30", close: original?.close || "21:00", original,
    originalOverride: getState().hoursOverride || null };
}

function infoSheet() {
  return ["about", "privacy"].includes(ui.sheet) ? aboutSheet(ui.sheet === "privacy", sheetControls()) : "";
}

function closeAtValue() {
  return ui.closingDraft?.value ?? (getHoursOverride()?.close || "");
}

async function applyClosingAt() {
  const draft = ui.closingDraft;
  if (!draft) return;
  const open = draft.hours?.open || "11:30";
  const close = draft.value;
  if (!normalizeException({ open, close, closed: false })) {
    ui.operationMessage = "Choose a closing time after " + formatClock(open) + ". For a full closure, use Closed today.";
    render();
    return;
  }
  if (draft.date !== chicagoDate()) {
    ui.closingDraft = null;
    ui.operationMessage = "The shop date changed. Please choose a new time.";
    render(); return;
  }
  if (draft.hours?.close === close) {
    ui.closingDraft = null;
    ui.operationMessage = "That closing time is already saved.";
    render(); return;
  }
  await staffOperation(() => setHoursOverride({
    date: draft.date, closed: false, open, close, mode: "close-at",
  }, draft), () => {
    ui.closingDraft = null;
    ui.operationMessage = "Hours saved.";
    ui.closingNotice = "Closing at " + formatClock(close) + " today.";
    ui.sheet = "notice-preview";
  });
}

function safeHref(url) {
  try {
    const u = new URL(String(url || "").trim());
    if (u.protocol === "http:" || u.protocol === "https:") return u.href;
  } catch {
    /* fall through */
  }
  return "https://www.instagram.com/janartys/";
}

function igDraft() {
  if (ui.ig) return ui.ig;
  const ig = getInstagram();
  return {
    imageUrl: ig.imageUrl || "",
    caption: ig.caption || "",
    permalink: ig.permalink || "",
  };
}

function ensureIgDraft() {
  if (!ui.ig) ui.ig = igDraft();
  return ui.ig;
}

function igCardHtml() {
  const automatic = instagramFeed.current();
  const ig = featuredInstagram(getInstagram(), automatic?.imageUrl === failedInstagramImage ? null : automatic);
  const href = safeHref(ig.permalink);
  const handle = ig.handle || "janartys";
  const src = safeImageSrc(ig.imageUrl) || safeImageSrc(SEED_INSTAGRAM.imageUrl);
  const video = ig === automatic && ig.mediaType === "VIDEO";
  const playable = video && ig.videoUrl;
  return `${video ? '<article class="ig-card ig-video-card">' : `<a class="ig-card" href="${esc(href)}" target="_blank" rel="noopener noreferrer">`}
    <div class="ig-card-head">
      <span class="ig-avatar" aria-hidden="true"><span class="nav-mark"></span></span>
      <span class="ig-card-label">From @${esc(handle)}</span>
      <span class="ig-heart" aria-hidden="true"></span>
    </div>
    <div class="ig-card-photo">
      <img src="${esc(src)}" alt="" data-ig-photo />
      ${playable ? `<video data-ig-video data-video-url="${esc(ig.videoUrl)}" poster="${esc(src)}" preload="none" playsinline controls hidden tabindex="0" aria-label="Instagram video from @janartys"></video><button class="ig-video-start" type="button" data-ig-play aria-label="Play Instagram video"><span aria-hidden="true">▶</span> Play video</button>` : ""}
    </div>
    ${video ? `<p class="ig-video-error" data-ig-video-error role="status" ${playable ? "hidden" : ""}>${playable ? "Video couldn’t play here. Open it in Instagram to watch." : "Watch this video on Instagram."}</p>` : ""}
    <p class="ig-card-caption">${esc(ig.caption)}</p>
    ${video ? `<a class="ig-video-link text-button" href="${esc(href)}" target="_blank" rel="noopener noreferrer">Open in Instagram</a></article>` : "</a>"}`;
}

function sheetControls() {
  return `<div class="sheet-controls">
    <button class="grabber" type="button" data-act="close-sheet" aria-label="Close sheet"><span aria-hidden="true"></span></button>
    <button class="sheet-close" type="button" data-act="close-sheet" aria-label="Close details"><span aria-hidden="true">×</span></button>
  </div>`;
}

function refreshCaseInfo() {
  const updated = root.querySelector("[data-updated]");
  if (updated) updated.textContent = currentMenu().label;
  const summary = root.querySelector("[data-hours-summary]");
  if (summary) {
    const status = getShopStatus();
    summary.textContent = shopSummary(status);
    summary.parentElement.classList.toggle("is-open", status.open && getSyncStatus().live && navigator.onLine);
  }
  const banner = root.querySelector("[data-shop-notice]");
  if (banner) {
    const notice = activeNotice(getState().lastNotice);
    banner.hidden = !notice;
    const message = notice?.message || "";
    if (banner.querySelector("p").textContent !== message) banner.querySelector("p").textContent = message;
  }
}

function isStaffRoute() {
  const raw = (location.hash || "").replace(/^#/, "").replace(/\/+$/, "");
  return raw === "/staff" || raw === "staff";
}

function isStaffUnlocked() {
  const unlocked = isStaffSignedIn();
  try {
    if (unlocked) sessionStorage.setItem(STAFF_SESSION_KEY, "ok");
    else sessionStorage.removeItem(STAFF_SESSION_KEY);
  } catch { /* Firebase Auth, not optional storage, determines the session. */ }
  return unlocked;
}

function lockUntil() {
  const n = Number(sessionStorage.getItem(STAFF_LOCK_KEY) || 0);
  return Number.isFinite(n) ? n : 0;
}

function isLocked() {
  return Date.now() < lockUntil();
}

function failCount() {
  const n = Number(sessionStorage.getItem(STAFF_FAIL_KEY) || 0);
  return Number.isFinite(n) ? n : 0;
}

function scheduleUnlockRender() {
  clearTimeout(scheduleUnlockRender._t);
  const ms = lockUntil() - Date.now();
  if (ms <= 0) return;
  scheduleUnlockRender._t = setTimeout(() => {
    if (ui.view === "login") {
      ui.staffError = "";
      render();
    }
  }, ms + 30);
}

function recordFail() {
  const n = failCount() + 1;
  if (n >= MAX_FAILS) {
    sessionStorage.setItem(STAFF_LOCK_KEY, String(Date.now() + LOCK_MS));
    sessionStorage.setItem(STAFF_FAIL_KEY, "0");
    scheduleUnlockRender();
  } else {
    sessionStorage.setItem(STAFF_FAIL_KEY, String(n));
  }
}

function clearFails() {
  sessionStorage.removeItem(STAFF_FAIL_KEY);
  sessionStorage.removeItem(STAFF_LOCK_KEY);
}

function dismissSheet() {
  if (ui.operationBusy && ui.view === "manager") return;
  const sheet = root.querySelector(".sheet");
  const veil = root.querySelector(".veil");
  const finish = () => {
    if (location.hash.startsWith("#/flavor/") || ["#/about", "#/privacy"].includes(location.hash)) history.replaceState(null, "", "#/");
    ui.sheet = null;
    ui.closingNotice = "";
    ui.selectedPan = null;
    ui.pickId = null;
    ui.storyId = null;
    render();
  };
  if (!sheet) {
    finish();
    return;
  }
  if (sheet.classList.contains("out")) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    finish();
    return;
  }
  sheet.classList.add("out");
  veil?.classList.add("out");
  root.querySelector(".screen")?.classList.add("thaw");
  let done = false;
  const end = () => {
    if (done) return;
    done = true;
    finish();
  };
  sheet.addEventListener("animationend", end, { once: true });
  setTimeout(end, 340);
}

function goCase() {
  ui.view = "case";
  ui.sheet = null;
  ui.storyId = null;
  ui.selectedPan = null;
  ui.pickId = null;
  ui.search = "";
  ui.email = "";
  ui.password = "";
  ui.staffError = "";
  ui.staffMessage = "";
  history.replaceState(null, "", "#/");
  render();
}

function goCustomer(view) {
  const from = PAGES.indexOf(ui.view);
  if (isCustomerView()) {
    tabHistory.set(ui.view, { librarySearch: ui.librarySearch, inCaseOnly: ui.inCaseOnly, dairyFreeOnly: ui.dairyFreeOnly,
      top: root.querySelector(".screen")?.scrollTop || 0 });
  }
  ui.view = PAGES.includes(view) ? view : "case";
  ui.sheet = null; ui.storyId = null; ui.selectedPan = null;
  const last = tabHistory.get(ui.view);
  ui.librarySearch = last?.librarySearch || "";
  ui.inCaseOnly = !!last?.inCaseOnly;
  ui.dairyFreeOnly = !!last?.dairyFreeOnly;
  history.replaceState(null, "", ui.view === "case" ? "#/" : `#/${ui.view}`);
  render();
  const to = PAGES.indexOf(ui.view);
  if (from < 0 || from === to || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const screen = root.querySelector(".screen");
  const buttons = root.querySelectorAll(".customer-nav button");
  if (screen && buttons[from] && buttons[to]) {
    screen.classList.add(to > from ? "tab-forward" : "tab-back");
    const offset = buttons[from].offsetLeft - buttons[to].offsetLeft;
    buttons[to].style.setProperty("--tab-start", offset + "px");
    buttons[to].classList.add("tab-selected");
  }
}

function routeCustomer() {
  const route = location.hash.replace(/^#\/?/, "");
  if (["about", "privacy"].includes(route)) {
    ui.view = "case"; ui.sheet = route; ui.storyId = null; render();
  } else if (route.startsWith("flavor/")) {
    ui.view = "case";
    try { ui.storyId = decodeURIComponent(route.slice(7)); } catch { ui.storyId = null; }
    ui.sheet = ui.storyId && flavorById(ui.storyId) ? "story" : null;
    render();
  } else goCustomer(route);
}

function goStaff(message = "") {
  ui.storyId = null;
  ui.staffMessage = message;
  if (!isStaffUnlocked()) {
    ui.view = "login";
    ui.password = "";
    ui.staffError = isLocked()
      ? "Too many tries. Pause for a couple of minutes."
      : "";
    ui.sheet = null;
    if (isLocked()) scheduleUnlockRender();
  } else {
    ui.view = "manager";
  }
  history.replaceState(null, "", "#/staff");
  render();
  if (ui.view === "login") {
    requestAnimationFrame(() => {
      root.querySelector("[data-act=staff-email]")?.focus();
    });
  }
  if (ui.view === "manager") void instagramConnection.refresh();
}

async function signOutToUnlock(message, toFreezer = false) {
  if (ui.signOutBusy) return;
  ui.signOutBusy = true;
  render();
  try {
    await signOutStaff();
    staffSession++;
    instagramConnection.reset();
    try { sessionStorage.removeItem(STAFF_SESSION_KEY); } catch { /* optional cache */ }
    ui.email = "";
    ui.password = "";
    ui.sheet = null;
    ui.selectedPan = null;
    ui.selectedPanId = null;
    ui.pickId = null;
    ui.toast = null;
    ui.operationMessage = "";
    ui.ig = null;
    ui.add = { name: "", note: "", dairyFree: false, color: "#A948A6" };
    ui.notice = "";
    ui.schedule = null;
    ui.reviewed = null;
    ui.edit = null;
    ui.closingDraft = null;
    ui.closingNotice = "";
    if (toFreezer) goCase();
    else goStaff(message);
  } catch {
    ui.operationMessage = "Couldn’t sign out. Your session is still open. Try Log out again.";
  } finally {
    ui.signOutBusy = false;
    render();
  }
}

function onLogoTap() {
  const now = Date.now();
  if (now - ui.logoTapAt > LOGO_TAP_GAP_MS) ui.logoTaps = 0;
  ui.logoTaps += 1;
  ui.logoTapAt = now;
  if (ui.logoTaps >= LOGO_TAPS_NEEDED) {
    ui.logoTaps = 0;
    goStaff();
  }
}

function showToast(kind, title, sub = "") {
  ui.toast = { kind, title, sub, at: Date.now() };
  render();
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => {
    ui.toast = null;
    render();
  }, 3200);
}

function onSwapSuccess(swap) {
  if (ui.view === "case") {
    render();
  } else {
    showToast(
      "manager",
      "Case updated",
      `${swap.outName} out, ${swap.inName} in`
    );
  }
}

function onNoticeSuccess(notice) {
  if (ui.view === "case") {
    refreshCaseInfo();
  } else {
    showToast("manager", "Shop notice posted", notice.message);
  }
}

function toastHtml() {
  if (!ui.toast) return "";
  const t = ui.toast;
  const sub = t.sub ? `<div class="toast-sub">${esc(t.sub)}</div>` : "";
  return `<div class="toast ${t.kind}" role="status">${toastCone()}
    <div class="toast-text"><em>${esc(t.title)}</em>${sub}</div>
  </div>`;
}

function flavorTagsHtml(f) {
  const tags = [`<span class="story-tag gf">Gluten free</span>`];
  if (f.dairyFree) tags.push(`<span class="story-tag df">Dairy-free</span>`);
  for (const t of f.tags || []) {
    tags.push(`<span class="story-tag">${esc(t)}</span>`);
  }
  return tags.join("");
}

function renderStorySheet() {
  const f = currentStory();
  if (!f) return "";
  const menu = currentMenu();
  const current = menu.kind === "checked";
  const available = notificationStatus().available && !f.archived;
  const story = flavorStory(f);
  const stock = availabilityFor(getState(), f.id);
  return `
    <button class="veil" type="button" tabindex="-1" aria-hidden="true" data-act="close-sheet" aria-label="Close"></button>
    <aside class="sheet story-sheet" role="dialog" aria-modal="true" tabindex="-1" aria-label="${esc(recipeName(f))}">
      ${sheetControls()}
      <div class="sheet-kicker">${flavorLocation(getState(), f, current)}</div>
      <div class="story-head">
        <span class="story-scoop" style="background: ${esc(f.scoopColor)}"></span>
        <div class="sheet-title">${esc(f.name)}</div>
      </div>
      ${story ? `<p class="story-body">${esc(story)}</p>` : ""}
      <div class="story-tags">${flavorTagsHtml(f)}</div>
      ${stock.soldOut ? "" : `<div class="stock-badges">${availabilityChips(getState(), f.id)}</div>`}
      ${!current && !f.archived ? menuBanner(menu) : ""}
      <div class="story-actions">
        ${favoriteButton(f, saved(f.id), true)}
        ${available ? `<button type="button" class="text-button" data-act="flavor-alerts" data-id="${esc(f.id)}">${saved(f.id) && getCustomer().alerts.favorites ? "Manage alerts" : "Set up alerts"}</button>` : ""}
        <button type="button" class="text-button share-flavor" data-act="share-flavor">${icon("share")}Share</button>
      </div>
      <p role="status" class="share-result"></p>
    </aside>
  `;
}

async function shareFlavor() {
  const f = currentStory();
  if (!f) return;
  const details = shareDetails(f);
  const result = root.querySelector(".share-result");
  try {
    if (Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("Share")) {
      const { Share } = await import("@capacitor/share");
      await Share.share(details);
    } else if (navigator.share) await navigator.share(details);
    else {
      await navigator.clipboard.writeText(details.url);
      result.textContent = "Flavor link copied.";
    }
  } catch (error) {
    if (error.name === "AbortError" || /cancel/i.test(error.message)) return;
    result.innerHTML = `<label>Copy this link<input class="field" readonly value="${esc(details.url)}"></label>`;
    result.querySelector("input")?.select();
  }
}

function surprise() {
  const choices = scoopChoices(getState());
  if (!choices.length || surpriseTimer) return;
  const pick = choices[Math.floor(Math.random() * choices.length)];
  const screen = root.querySelector(".case-screen");
  const show = () => {
    surpriseTimer = null;
    if (!screen?.isConnected || ui.sheet || !scoopChoices(getState()).some(f => f.id === pick.id)) return;
    sheetOpener = { act: "surprise" };
    ui.sheet = "story"; ui.storyId = pick.id;
    void tapFeedback(); render();
  };
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return show();
  const cards = [...root.querySelectorAll(".case .card")].filter(el => choices.some(f => f.id === el.dataset.id));
  const final = cards.findIndex(card => card.dataset.id === pick.id);
  const count = Math.min(4, cards.length);
  for (let i = 0; i < count; i++) {
    const card = cards[(final - count + 1 + i + cards.length) % cards.length];
    card.animate?.([{ boxShadow: "0 0 0 3px #ac449d", transform: "scale(1.025)" }, { transform: "none" }], { duration: 230, delay: 95 * i });
  }
  surpriseTimer = setTimeout(show, count * 95 + 100);
}

function renderHoursSheet() {
  const status = getShopStatus();
  const apple = SHOP_MAPS_URL.replace("?q=", "?daddr=") + "&dirflg=d";
  const google =
    "https://www.google.com/maps/dir/?api=1&destination=111%20Front%20Street%2C%20Smyrna%2C%20TN%2037167";
  const waze =
    "https://waze.com/ul?q=111%20Front%20Street%20Smyrna%20TN&navigate=yes";
  return `
    <button class="veil" type="button" tabindex="-1" aria-hidden="true" data-act="close-sheet" aria-label="Close"></button>
    <aside class="sheet hours-sheet" role="dialog" aria-modal="true" tabindex="-1" aria-label="Hours">
      ${sheetControls()}
      <div class="sheet-kicker">Hours</div>
      <div class="sheet-title">Visit Janarty’s</div>
      <p class="story-body">${esc(HOURS_BLURB)}</p>
      <p class="hours-today">${esc(status.todayLine)}</p>
      <div class="visit-phone">
        <span>Shop phone</span>
        <a href="tel:${SHOP_PHONE_TEL}" aria-label="Call Janarty’s at 615-918-0085">${icon("phone")}615-918-0085</a>
      </div>
      ${scheduledHoursList(getScheduledHours(), chicagoDate(), formatClock)}
      <div class="hours-visit-label">Directions</div>
      <p class="hours-addr">111 Front Street, Smyrna</p>
      <div class="maps-list">
        <a class="maps-row" href="${esc(apple)}" target="_blank" rel="noopener noreferrer">Directions in Apple Maps</a>
        <a class="maps-row" href="${esc(google)}" target="_blank" rel="noopener noreferrer">Google Maps</a>
        <a class="maps-row" href="${esc(waze)}" target="_blank" rel="noopener noreferrer">Waze</a>
      </div>
    </aside>
  `;
}

function renderMapsSheet() {
  const apple = SHOP_MAPS_URL.replace("?q=", "?daddr=");
  const google =
    "https://www.google.com/maps/dir/?api=1&destination=111%20Front%20Street%2C%20Smyrna%2C%20TN%2037167";
  const waze =
    "https://waze.com/ul?q=111%20Front%20Street%20Smyrna%20TN&navigate=yes";
  return `
    <button class="veil" type="button" tabindex="-1" aria-hidden="true" data-act="close-sheet" aria-label="Close"></button>
    <aside class="sheet maps-sheet" role="dialog" aria-modal="true" tabindex="-1" aria-label="Get directions">
      ${sheetControls()}
      <div class="sheet-kicker">111 Front Street</div>
      <div class="sheet-title">Get directions</div>
      <div class="maps-list">
        <a class="maps-row" href="${esc(apple)}" target="_blank" rel="noopener noreferrer">Apple Maps</a>
        <a class="maps-row" href="${esc(google)}" target="_blank" rel="noopener noreferrer">Google Maps</a>
        <a class="maps-row" href="${esc(waze)}" target="_blank" rel="noopener noreferrer">Waze</a>
      </div>
    </aside>
  `;
}


// Only run the entrance once the splash is gone and the real pans are visible.
function revealFreezer() {
  if (caseIntroduced || ui.sheet || document.querySelector("#splash")) return;
  const pans = root.querySelectorAll(".case > .card");
  if (!pans.length) return;
  caseIntroduced = true;
  root.querySelector(".case").classList.add("case-enter");
  pans.forEach((pan, index) => pan.style.setProperty("--pan-index", index));
}

window.addEventListener("janartys-revealed", revealFreezer, { once: true });

function renderCase() {
  const state = getState();
  const menu = currentMenu();
  const flavors = menu.kind === "waiting" ? [] : caseFlavors();
  const hits = flavors.filter(f => saved(f.id) && !availabilityFor(state, f.id).soldOut).length;
  const choices = scoopChoices(state);
  const accent = season();
  const fresh = justOutSwap();
  const freshId = fresh?.inId;
  const arrival = !ui.sheet && fresh && swapKey(fresh) !== seenSwap;
  if (arrival) {
    seenSwap = swapKey(fresh);
    try { sessionStorage.setItem("janartys-seen-swap", seenSwap); } catch { /* storage is optional */ }
  }
  const status = getShopStatus();
  const cards = flavors
    .map((f, i) => {
      const fresh = f.id === freshId;
      const liked = saved(f.id);
      const note = tastingNote(f);
      const stock = availabilityFor(state, f.id);
      const chip = f.dairyFree
        ? `<span class="card-chip">Dairy-free</span>`
        : "";
      const badge = fresh ? `<span class="just-out">Just out</span>` : "";
      return `<button class="card ${fresh ? "fresh" : ""} ${fresh && arrival ? "pop" : ""}" type="button" data-act="open-story" data-id="${esc(f.id)}" data-slot="${i}" aria-label="${esc(recipeName(f))} — flavor story${liked ? ", favorite" : ""}${stock.soldOut ? ", " + flavorLocation(state, f) : [stock.runningLow && ", running low", stock.pintsAvailable && ", pints available"].filter(Boolean).join("")}">
        ${badge}
        <div class="card-top">
          <span class="scoop" style="background: ${esc(f.scoopColor)}">${liked ? icon("favorites") : ""}</span>
          <div class="card-name">${esc(f.name)}</div>
        </div>
        ${note ? `<p class="card-note">${esc(note)}</p>` : ""}
        ${chip}
        <span class="stock-badges">${availabilityChips(state, f.id)}</span>
      </button>`;
    })
    .join("");

  let sheet = infoSheet();
  if (ui.sheet === "story") sheet = renderStorySheet();
  if (ui.sheet === "hours") sheet = renderHoursSheet();
  if (ui.sheet === "maps") sheet = renderMapsSheet();

  root.innerHTML = `
    <div class="screen case-screen">
      <header class="nav brand">
        <button class="nav-logo" type="button" data-act="logo-tap" aria-label="Janarty’s Homemade Ice Cream">
          ${coneSvg()}
        </button>
        <div class="nav-copy">
          <h1 class="nav-title">Janarty’s</h1>
          <div class="nav-tagline">Homemade Ice Cream</div>
        </div>
        <button type="button" class="visit-link" data-act="open-hours" data-id="visit">Visit us${icon("visit")}</button>
      </header>
      <div class="shop-summary">
        <button class="hours-summary ${status.open && getSyncStatus().live && navigator.onLine ? "is-open" : ""}" type="button" data-act="open-hours" data-status-chip>
          <span class="dot"></span><span data-hours-summary>${esc(shopSummary(status))}</span>
        </button>
        <span class="gluten-free">100% gluten free</span>
      </div>
      ${menuBanner(menu)}
      <section class="shop-notice" data-shop-notice aria-label="Shop notice" hidden>
        <span class="shop-notice-label">From the shop</span><p role="status" aria-live="polite"></p>
      </section>
      <div class="lineup-heading"><h2>${menuTitle(menu)}</h2>
        ${flavors.length ? `<span>${menu.kind === "checked" && hits ? hits + (hits === 1 ? " favorite" : " favorites") : "8 pans"}</span>` : ""}
      </div>
      <div class="case">${cards || `<p class="empty-cat" role="status">Current flavors haven’t loaded yet. Please reconnect to see what’s out.</p>`}</div>
      <span class="sr-only" role="status">${arrival ? `${esc(fresh.inName || flavorById(fresh.inId)?.name || "A new flavor")} just came out` : ""}</span>
      ${choices.length ? `<button type="button" data-act="surprise" class="surprise">${icon("surprise")}Surprise me${accent ? `<span aria-hidden="true" class="season">${({winter:"❄︎", hearts:"♥", autumn:"❧"})[accent]}</span>` : ""}</button>` : ""}
      ${igCardHtml()}
      ${aboutButton()}
    </div>
    ${customerNav("case")}
    ${sheet}
    ${toastHtml()}
  `;
  revealFreezer();
  refreshCaseInfo();
}

function renderCustomerCollection() {
  const following = [...new Set(getCustomer().favorites.map(id => preferredRecipe(getState(), id)))].map(flavorById).filter(f => f && !f.archived).map(recipeName);
  root.innerHTML = `<div class="screen collection-screen ${ui.view}-screen">${ui.view === "alerts" ? alertsHtml(getCustomer(), notificationStatus(), following) : libraryHtml(getState(), getCustomer(), ui, currentMenu())}${!customerStorageAvailable() ? '<p class="staff-message">Device storage is unavailable. Favorites will last until you close this app.</p>' : ""}${aboutButton()}</div>${customerNav(ui.view)}${ui.sheet === "story" ? renderStorySheet() : infoSheet()}`;
}

function renderNoticePreview() {
  return `<button class="veil" type="button" tabindex="-1" aria-hidden="true" data-act="close-sheet"></button><aside class="sheet notice-preview-sheet" role="dialog" aria-modal="true" tabindex="-1" aria-label="Preview shop notice">${sheetControls()}<div class="sheet-kicker">Preview</div><h2 class="sheet-title">From the shop</h2><p class="device-note">This banner appears above the freezer until midnight, shop time. People who choose shop announcements can also receive a push alert.</p><section class="shop-notice"><span class="shop-notice-label">From the shop</span><p>${esc((ui.closingNotice || ui.notice).trim().slice(0, 100))}</p></section><button type="button" class="primary-btn" data-act="confirm-notice" ${ui.operationBusy ? "disabled" : ""}>${ui.operationBusy ? "Posting…" : "Post shop notice"}</button><button type="button" class="text-button" data-act="close-sheet">${ui.closingNotice ? "Skip announcement" : "Keep editing"}</button>${ui.operationMessage ? `<p class="staff-message">${esc(ui.operationMessage)}</p>` : ""}</aside>`;
}

function renderLogin() {
  const locked = isLocked();
  const err = locked
    ? "Too many tries. Pause for a couple of minutes."
    : ui.staffError;
  const disabled = locked || ui.staffBusy ? "disabled" : "";
  const shake = ui.staffError && !locked ? "shake" : "";

  root.innerHTML = `
    <div class="screen">
      <header class="nav">
        ${coneSvg()}
        <div class="nav-copy">
          <div class="nav-kicker">Staff</div>
          <div class="nav-title lg">Unlock</div>
        </div>
        <button class="nav-case" type="button" data-act="go-case">Case</button>
      </header>
      <form class="staff ${shake}" data-act="staff-form" autocomplete="on">
        <p class="staff-sub">Staff email and password for the case.</p>
        <label class="sr-only" for="staff-email">Email</label>
        <input class="field staff-email" id="staff-email" type="email" name="email"
          autocomplete="username" inputmode="email" data-act="staff-email"
          placeholder="Email" value="${esc(ui.email)}" ${disabled} />
        <label class="sr-only" for="staff-pass">Password</label>
        <input class="field staff-pass" id="staff-pass" type="password" name="password"
          autocomplete="current-password" data-act="staff-pass"
          placeholder="Password" value="${esc(ui.password)}" ${disabled} />
        <div class="staff-error">${esc(err)}</div>
        ${ui.staffMessage ? `<p class="staff-sub" role="status">${esc(ui.staffMessage)}</p>` : ""}
        <button class="primary-btn staff-go" type="submit" data-act="staff-submit" ${disabled}>
          Unlock
        </button>
        <button class="staff-forgot" type="button" data-act="staff-forgot" ${disabled}>
          Forgot password?
        </button>
      </form>
      ${aboutButton()}
    </div>
    ${infoSheet()}
  `;
}

function renderSwapSheet() {
  const slot = ui.selectedPan;
  const current = caseFlavors()[slot];
  if (!current) return "";
  const q = ui.search.trim().toLowerCase();
  const available = availableForSwap().filter((f) => {
    if (!q) return true;
    return (
      f.name.toLowerCase().includes(q) || f.note.toLowerCase().includes(q)
    );
  });
  const inCase = new Set(getState().caseIds);
  const favs = FAVORITE_IDS.map((id) => flavorById(id)).filter(Boolean);
  const favHtml = favs
    .filter((f) => !f.archived && !inCase.has(f.id))
    .map(
      (f) =>
        `<button class="fav ${ui.pickId === f.id ? "on" : ""}" type="button" data-act="pick" data-id="${esc(f.id)}">${esc(recipeName(f))}</button>`
    )
    .join("");

  const rows = available
    .map((f) => {
      const chosen = ui.pickId === f.id;
      return `<button class="row ${chosen ? "chosen" : ""}" type="button" data-act="pick" data-id="${esc(f.id)}">
        <span class="radio"></span>
        <div>
          <div class="row-name">${esc(f.name)}${f.dairyFree ? " · Dairy-free" : ""}</div>
          <div class="row-note">${esc(f.note)}</div>
        </div>
        ${chosen ? `<span class="row-check">In</span>` : ""}
      </button>`;
    })
    .join("");

  const pickName = flavorById(ui.pickId) ? recipeName(flavorById(ui.pickId)) : "";
  const disabled = ui.pickId && !ui.operationBusy ? "" : "disabled";
  const stock = availabilityFor(getState(), current.id);

  return `
    <button class="veil" type="button" tabindex="-1" aria-hidden="true" data-act="close-sheet" aria-label="Close"></button>
    <aside class="sheet swap-sheet" role="dialog" aria-modal="true" tabindex="-1" aria-label="Replace flavor">
      ${sheetControls()}
      <div class="swap-scroll">
        <div class="sheet-kicker">Pan ${slot + 1}</div>
        <div class="sheet-title">Replace ${esc(recipeName(current))}</div>
        <fieldset class="stock-controls" ${ui.operationBusy ? "disabled" : ""}><legend>Pan availability</legend><label><input type="checkbox" data-act="stock-toggle" data-id="${esc(current.id)}" data-key="soldOut" ${stock.soldOut ? "checked" : ""}/>Sold out / empty pan</label><label><input type="checkbox" data-act="stock-toggle" data-id="${esc(current.id)}" data-key="pintsAvailable" ${stock.pintsAvailable ? "checked" : ""}/>Pints available</label><label><input type="checkbox" data-act="stock-toggle" data-id="${esc(current.id)}" data-key="runningLow" ${stock.runningLow ? "checked" : ""} ${stock.soldOut ? "disabled" : ""}/>Running low</label><p>Sold out stays on until you uncheck it after restocking or swap in another flavor. Pints and running low reset at midnight.</p></fieldset>
        ${ui.operationMessage ? `<p class="staff-message">${esc(ui.operationMessage)}</p>` : ""}
        <label class="search">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <circle cx="7" cy="7" r="4.4" stroke="#8A7C76" stroke-width="1.6"/>
            <path d="M10.4 10.4 L13.4 13.4" stroke="#8A7C76" stroke-width="1.6" stroke-linecap="round"/>
          </svg>
          <input type="search" placeholder="Search flavors" value="${esc(ui.search)}" data-act="search" />
        </label>
        ${favHtml ? `<div class="fav-label">Favorites</div><div class="favs">${favHtml}</div>` : ""}
        <div class="catalog">${rows || `<p class="empty-cat">No flavors match. Add one below.</p>`}</div>
      </div>
      <div class="sheet-footer">
        <button class="swap-btn" type="button" data-act="do-swap" ${disabled}>
          ${ui.operationBusy ? "Saving…" : pickName ? `Swap in ${esc(pickName)}` : "Swap pan"}
        </button>
        <div class="swap-sub">The freezer updates when you tap Swap</div>
      </div>
    </aside>
  `;
}

function renderAddSheet() {
  const a = ui.add;
  const preview = scoopFromHex(a.color);
  return `
    <button class="veil" type="button" tabindex="-1" aria-hidden="true" data-act="close-sheet" aria-label="Close"></button>
    <aside class="sheet" role="dialog" aria-modal="true" tabindex="-1" aria-label="Add flavor">
      ${sheetControls()}
      <div class="sheet-kicker">Catalog</div>
      <div class="sheet-title">Add a flavor</div>
      <form class="form" data-act="add-form">
        <div>
          <label class="field-label" for="f-name">Name</label>
          <input class="field" id="f-name" name="name" required maxlength="40" value="${esc(a.name)}" placeholder="Rose Cardamom Pistachio" data-act="add-name" />
        </div>
        ${duplicateWarning(getState().catalog, a, null, "add")}
        <div>
          <label class="field-label" for="f-note">Note</label>
          <textarea class="field" id="f-note" name="note" maxlength="80" placeholder="Floral, nutty, a Saturday night flavor" data-act="add-note">${esc(a.note)}</textarea>
        </div>
        <div>
          <span class="field-label">Scoop color</span>
          <div class="color-row">
            <input type="color" value="${esc(a.color)}" data-act="add-color" aria-label="Scoop color" />
            <span class="color-preview" style="background: ${esc(preview)}"></span>
            <span style="font-size:13px;color:var(--muted)">${esc(a.color)}</span>
          </div>
        </div>
        <label class="check-row">
          <input type="checkbox" data-act="add-df" ${a.dairyFree ? "checked" : ""} />
          Dairy-free
        </label>
      </form>
      <div class="sheet-footer">
        ${ui.operationMessage ? `<p class="staff-message" role="status">${esc(ui.operationMessage)}</p>` : ""}
        <button class="primary-btn" type="button" data-act="do-add" ${a.name.trim() && !ui.operationBusy ? "" : "disabled"}>${ui.operationBusy ? "Saving…" : "Add to catalog"}</button>
        <div class="swap-sub">Then swap it into a pan</div>
      </div>
    </aside>
  `;
}

function confirmationSheet() {
  const state = getState();
  const changed = JSON.stringify(lineupReview(state)) !== JSON.stringify(ui.reviewed);
  const checked = checkedAt(state);
  return `<button class="veil" type="button" tabindex="-1" aria-hidden="true" data-act="close-sheet"></button>
    <aside class="sheet check-sheet" role="dialog" aria-modal="true" tabindex="-1" aria-label="Check the lineup">
      ${sheetControls()}<h2 class="sheet-title">Check all eight pans</h2>
      <p>Compare these with the freezer. If anything is different, close this list and edit the pan first.</p>
      <ol>${caseFlavors().map(f => `<li>${esc(recipeName(f))} ${availabilityChips(state, f.id)}</li>`).join("")}</ol>
      ${checked || changed || ui.operationMessage ? `<p class="staff-message" role="status">${checked ? "This lineup was already checked today." : changed ? "The lineup changed. Close and review it again." : esc(ui.operationMessage)}</p>` : ""}
      <button type="button" class="primary-btn" data-act="confirm-lineup" ${checked || changed || !ui.reviewed || ui.operationBusy || !getSyncStatus().live ? "disabled" : ""}>${ui.operationBusy ? "Saving…" : "Confirm today’s lineup"}</button>
    </aside>`;
}

function renderManager() {
  const pans = caseFlavors()
    .map((f, i) => {
      const selected = ui.selectedPan === i && ui.sheet === "swap";
      const dim = ui.sheet === "swap" && !selected;
      const tag = selected ? `<span class="pan-swap-tag">Swapping</span>` : "";
      return `<button class="pan ${selected ? "selected" : ""} ${dim ? "dim" : ""}" type="button" data-act="tap-pan" data-slot="${i}">
        ${tag}
        <div class="pan-num">Pan ${i + 1}</div>
        <span class="pan-scoop" style="background: ${esc(f.scoopColor)}"></span>
        <div class="pan-name">${esc(recipeName(f))}</div>
        <div class="pan-stock">${[availabilityFor(getState(), f.id).soldOut && "Sold out", availabilityFor(getState(), f.id).pintsAvailable && "Pints", availabilityFor(getState(), f.id).runningLow && "Low"].filter(Boolean).join(" · ")}</div>
      </button>`;
    })
    .join("");

  let sheet = infoSheet();
  if (ui.sheet === "swap") sheet = renderSwapSheet();
  if (ui.sheet === "add") sheet = renderAddSheet();
  if (ui.sheet === "schedule" && ui.schedule) sheet = scheduleSheet(getScheduledHours(), ui.schedule, chicagoDate(), ui.operationBusy, ui.operationMessage, sheetControls(), formatClock);
  if (ui.sheet === "catalog") sheet = catalogSheet(getState(), ui, sheetControls());
  if (ui.sheet === "edit" && ui.edit) sheet = editSheet(getState(), ui, sheetControls());
  if (ui.sheet === "notice-preview") sheet = renderNoticePreview();
  if (ui.sheet === "check") sheet = confirmationSheet();

  root.innerHTML = `
    <div class="screen manager-screen">
      <header class="nav">
        ${coneSvg()}
        <div class="nav-copy">
          <div class="nav-kicker">Staff</div>
          <h1 class="nav-title lg">The case</h1>
        </div>
        <button class="nav-case lock-case" type="button" data-act="lock-case">Lock &amp; return to freezer</button>
      </header>
      <div class="daily-review">
        ${checkedAt(getState()) && getSyncStatus().live ? `<span>${icon("check")} ${esc(currentMenu().label)}</span>` : `<button type="button" class="ghost-btn" data-act="review-lineup" ${!getSyncStatus().live || !lineupReview(getState()) ? "disabled" : ""}>${getSyncStatus().live ? "Check today’s lineup" : "Reconnect to confirm lineup"}</button>`}
      </div>
      <p class="hint">Tap a pan to swap it or mark it sold out. New flavors get a Just out badge.</p>
      ${getSyncStatus().writeError && !ui.operationBusy ? `<p class="sync-warn">${esc(staffWriteErrorMessage(getSyncStatus().writeError))}</p>` : ""}
      <div class="pans">${pans}</div>
      <div class="mgr-actions">
        <button class="ghost-btn" type="button" data-act="open-add">Add flavor</button>
        <button class="ghost-btn" type="button" data-act="manage-flavors">Manage flavors</button>
      </div>
      ${canUndoSwap(getState()) ? `<div class="undo-panel"><span><strong>Last swap</strong><br/>${esc(getState().lastSwap.outName)} → ${esc(getState().lastSwap.inName)}<br/><small>Undo is available for five minutes.</small></span><button type="button" class="text-button" data-act="undo-swap" data-id="${esc(getState().lastSwap.id)}" ${ui.operationBusy ? "disabled" : ""}>Undo swap</button></div>` : ""}
      ${ui.operationMessage ? `<p class="staff-message" role="status">${esc(ui.operationMessage)}</p>` : ""}
      <section class="ig-mgr hours-mgr" aria-label="Today’s hours">
        <div class="ig-mgr-kicker">Today’s hours</div>
        <p class="hours-live">${esc(getShopStatus().label)}</p>
        <p class="ig-mgr-sub">${esc(getShopStatus().todayLine)} · ${esc(getShopStatus().detail)}</p>
        <div class="hours-btns">
          <button class="hours-btn ${hoursMode() === "normal" ? "on" : ""}" type="button" data-act="hours-normal">Follow normal hours</button>
          <button class="hours-btn ${hoursMode() === "closed" ? "on" : ""}" type="button" data-act="hours-closed">Closed today</button>
          <button class="hours-btn ${hoursMode() === "open" ? "on" : ""}" type="button" data-act="hours-open">Open today</button>
          <label class="hours-btn hours-close ${hoursMode() === "early" ? "on" : ""}">
            <span>Closing at</span>
            <input class="hours-close-time" type="time" data-act="hours-close-at" value="${esc(closeAtValue())}" aria-label="Closing time" />
          </label>
          <button class="hours-btn save-hours" type="button" data-act="save-hours" ${ui.closingDraft ? "" : "disabled"}>Save hours</button>
        </div>
        ${ui.closingDraft && ui.operationMessage ? `<p class="staff-message" role="status">${esc(ui.operationMessage)}</p>` : ""}
        <button class="ghost-btn" type="button" data-act="open-schedule">Plan special hours</button>
      </section>
      <section class="ig-mgr notice-mgr" aria-label="Tell customers">
        <div class="ig-mgr-kicker">Tell customers</div>
        <p class="ig-mgr-sub">Shown above the freezer until midnight, shop time. Posting again replaces the current notice.</p>
        <form class="ig-form" data-act="notice-form">
          <div>
            <label class="field-label" for="notice-msg">Message</label>
            <input class="field" id="notice-msg" name="message" type="text" maxlength="100"
              value="${esc(ui.notice)}" data-act="notice-msg"
              placeholder="Pints 20% off after 7 tonight." />
          </div>
          <div class="ig-mgr-btns">
            <button class="primary-btn" type="submit" data-act="notice-send" ${ui.notice.trim() && !ui.operationBusy ? "" : "disabled"}>Preview notice</button>
          </div>
        </form>
      </section>
      <section class="ig-mgr" aria-label="Instagram">
        <div class="ig-mgr-kicker">Instagram</div>
        <div data-ig-connection>${instagramConnectionHtml()}</div>
        <p class="ig-mgr-sub">${INSTAGRAM_FEED_URL ? "A saved post overrides the automatic feed. Reset to use the latest post, or the default when unavailable." : "Featured photo on What’s Out. Paste an image URL, caption, and post link."}</p>
        <form class="ig-form" data-act="ig-form">
          <div>
            <label class="field-label" for="ig-image">Image URL</label>
            <input class="field" id="ig-image" name="imageUrl" type="text" inputmode="url"
              value="${esc(igDraft().imageUrl)}" data-act="ig-image" placeholder="https://…" />
          </div>
          <div>
            <label class="field-label" for="ig-caption">Caption</label>
            <textarea class="field" id="ig-caption" name="caption" maxlength="400"
              data-act="ig-caption" placeholder="What’s on the post">${esc(igDraft().caption)}</textarea>
          </div>
          <div>
            <label class="field-label" for="ig-link">Link</label>
            <input class="field" id="ig-link" name="permalink" type="text" inputmode="url"
              value="${esc(igDraft().permalink)}" data-act="ig-link" placeholder="https://www.instagram.com/janartys/" />
          </div>
          <div class="ig-mgr-btns">
            <button class="primary-btn" type="submit" data-act="ig-save">Save</button>
            <button class="ghost-btn" type="button" data-act="ig-reset">${INSTAGRAM_FEED_URL ? "Use latest post" : "Reset to default"}</button>
          </div>
        </form>
      </section>
      ${aboutButton()}
      <div class="mgr-logout">
        <button class="ghost-btn mgr-logout-btn" type="button" data-act="staff-logout" ${ui.signOutBusy ? "disabled" : ""}>${ui.signOutBusy ? "Signing out…" : "Log out"}</button>
      </div>
    </div>
    ${sheet}
    ${toastHtml()}
  `;
}

function render() {
  // A screen/sheet change stops playback before replacing its DOM, so audio
  // cannot continue behind another view or a modal.
  instagramVideo.stop();
  if (ui.sheet === "story" && !flavorById(ui.storyId)) ui.sheet = null;
  const focus = document.activeElement;
  const nextSheet = ui.sheet ? `${ui.sheet}:${ui.storyId || (ui.sheet === "edit" ? ui.edit?.id : ui.selectedPan) || ""}` : "";
  const sameView = renderedView === ui.view;
  const scrollTop = sameView ? root.querySelector(".screen")?.scrollTop || 0 : tabHistory.get(ui.view)?.top || 0;
  const catalogScroll = nextSheet && nextSheet === renderedSheet ? root.querySelector(".catalog")?.scrollTop || 0 : 0;
  const swapScroll = nextSheet === renderedSheet ? root.querySelector(".swap-scroll")?.scrollTop || 0 : 0;
  const sheetScroll = nextSheet === renderedSheet ? root.querySelector(".sheet")?.scrollTop || 0 : 0;
  const focusedControl = focus?.closest?.("[data-act]");
  const focusKey = focusedControl ? { act: focusedControl.dataset.act, id: focusedControl.dataset.id, slot: focusedControl.dataset.slot, label: focusedControl.getAttribute("aria-label") } : null;
  const restoreSearch =
    focus && focus.getAttribute && ["search", "library-search", "catalog-search"].includes(focus.getAttribute("data-act"));
  const restoreAdd = focus && focus.getAttribute && /^(add|edit|schedule)-/.test(focus.getAttribute("data-act") || "");
  const restoreIg = focus && focus.getAttribute && (focus.getAttribute("data-act") || "").startsWith("ig-");
  const restoreNotice = focus && focus.getAttribute && (focus.getAttribute("data-act") || "").startsWith("notice-");
  const restorePass = focus && focus.getAttribute && focus.getAttribute("data-act") === "staff-pass";
  const restoreEmail = focus && focus.getAttribute && focus.getAttribute("data-act") === "staff-email";
  const restoreStaff = restorePass || restoreEmail;
  const selStart = restoreSearch || restoreAdd || restoreIg || restoreNotice || restoreStaff ? focus.selectionStart : null;
  const selEnd = restoreSearch || restoreAdd || restoreIg || restoreNotice || restoreStaff ? focus.selectionEnd : null;
  const restoreAct = restoreSearch || restoreAdd || restoreIg || restoreNotice || restoreStaff ? focus.getAttribute("data-act") : null;

  if (ui.view === "case") {
    renderCase();
    scheduleJustOutClear();
  } else if (isCustomerView()) renderCustomerCollection();
  else if (ui.view === "login") renderLogin();
  else renderManager();

  if (ui.view === "manager" && (ui.operationBusy || ui.signOutBusy)) {
    root.querySelectorAll("input, textarea, button").forEach(control => {
      if (control.dataset.act !== "staff-logout") control.disabled = true;
    });
  }

  fitFlavorNames(root);

  if (restoreAct) {
    const el = root.querySelector(`[data-act="${restoreAct}"]`);
    if (el && typeof el.focus === "function") {
      el.focus();
      if (selStart != null && el.setSelectionRange) {
        try { el.setSelectionRange(selStart, selEnd); } catch { /* color inputs */ }
      }
    }
  }
  root.classList.toggle("has-sheet", Boolean(ui.sheet));
  const screen = root.querySelector(".screen");
  if (screen) { screen.scrollTop = scrollTop; screen.inert = Boolean(nextSheet); }
  const customerNavigation = root.querySelector(".customer-nav");
  if (customerNavigation) customerNavigation.inert = Boolean(nextSheet);
  const sheet = root.querySelector(".sheet");
  if (sheet) {
    sheet.scrollTop = sheetScroll;
    const swap = sheet.querySelector(".swap-scroll");
    if (swap) swap.scrollTop = swapScroll;
    const catalog = sheet.querySelector(".catalog");
    if (catalog && catalogScroll) catalog.scrollTop = catalogScroll;
    if (nextSheet === renderedSheet) sheet.classList.add("settled");
  }
  const focusControl = (key, container = root) => {
    if (!key) return false;
    const match = [...container.querySelectorAll("[data-act]")].find(el => el.dataset.act === key.act && el.dataset.id === key.id && el.dataset.slot === key.slot && (key.act !== "close-sheet" || key.label == null || el.getAttribute("aria-label") === key.label));
    match?.focus({ preventScroll: true });
    return Boolean(match);
  };
  if (sheet && nextSheet !== renderedSheet) {
    (sheet.querySelector(".sheet-close") || sheet).focus({ preventScroll: true });
  } else if (!nextSheet && renderedSheet && sameView) {
    focusControl(sheetOpener);
  } else if (!restoreAct && sameView) {
    if (!focusControl(focusKey, sheet || root) && focusKey?.act === "favorite") {
      (root.querySelector('.favorite-button') || root.querySelector('[data-act="customer-tab"][data-id="library"]'))?.focus({ preventScroll: true });
    }
  }
  renderedView = ui.view;
  renderedSheet = nextSheet;
  renderedData = JSON.stringify(getState());
  renderedDay = chicagoDate();
  renderedMenu = currentMenu().kind;
  if (!readyAnnounced) {
    readyAnnounced = true;
    window.dispatchEvent(new Event("janartys-ready"));
  }
}

async function requestStaffReset() {
  if (ui.staffBusy || isLocked()) return;
  if (!ui.email.trim()) {
    ui.staffError = "Enter your staff email first.";
    render();
    return;
  }
  ui.staffBusy = true;
  ui.staffError = "";
  ui.staffMessage = "";
  render();
  try {
    await resetStaffPassword(ui.email);
    ui.staffBusy = false;
    ui.staffError = staffResetMessage(null);
    render();
  } catch (err) {
    ui.staffBusy = false;
    ui.staffError = staffResetMessage(err);
    render();
  }
}



async function submitPassword() {
  if (ui.staffBusy) return;
  ui.staffMessage = "";
  if (isLocked()) {
    ui.staffError = "Too many tries. Pause for a couple of minutes.";
    render();
    return;
  }
  if (!ui.email.trim() || !ui.password) {
    ui.staffError = "Enter your staff email and password.";
    render();
    return;
  }
  ui.staffBusy = true;
  ui.staffError = "";
  render();
  try {
    await signInStaff(ui.email, ui.password);
    clearFails();
    sessionStorage.setItem(STAFF_SESSION_KEY, "ok");
    ui.password = "";
    ui.staffError = "";
    ui.staffBusy = false;
    ui.view = "manager";
    render();
    void instagramConnection.refresh();
  } catch (err) {
    ui.password = "";
    recordFail();
    ui.staffBusy = false;
    ui.staffError = isLocked()
      ? "Too many tries. Pause for a couple of minutes."
      : staffAuthErrorMessage(err);
    render();
    requestAnimationFrame(() => {
      root.querySelector("[data-act=staff-pass]")?.focus();
    });
  }
}

function staffWriteErrorMessage(error) {
  const code = (error?.code || "").replace(/^firestore\//, "");
  if (code === "permission-denied") return "This account isn’t permitted to save this change. Ask the shop administrator to check staff access and Firestore rules.";
  if (code === "unauthenticated") return "Your staff session expired. Log out and unlock Manager again.";
  if (["unavailable", "deadline-exceeded"].includes(code)) return "Couldn’t confirm the save. Check your connection and try again.";
  if (code === "aborted") return "The shop changed while saving. Review the current information and try again.";
  if (["invalid-argument", "failed-precondition"].includes(code)) return "This change couldn’t be saved. Check the entered values; if it continues, ask the shop administrator to check the database setup.";
  if (code === "resource-exhausted") return "The server’s save limit was reached. Wait a moment and try again.";
  return code ? "Couldn’t save this change. Please try again." : error?.message || "Couldn’t save this change.";
}

function pendingSaveMessage() {
  return navigator.onLine === false
    ? "Offline. Waiting for save confirmation; don’t submit again."
    : "Saving… Waiting for server confirmation.";
}

async function staffOperation(action, onSuccess) {
  if (ui.operationBusy || ui.signOutBusy || !isStaffSignedIn()) return;
  const session = staffSession;
  ui.operationBusy = true; ui.operationMessage = pendingSaveMessage(); render();
  const waiting = setTimeout(() => {
    if (session !== staffSession || ui.view !== "manager") return;
    ui.operationMessage = navigator.onLine === false ? pendingSaveMessage() : "Still waiting for save confirmation; don’t submit again.";
    render();
  }, 8000);
  try {
    const result = await action();
    if (session === staffSession && isStaffSignedIn() && ui.view === "manager") {
      ui.operationMessage = "";
      if (onSuccess) await onSuccess(result);
    }
  } catch (error) {
    if (session === staffSession && isStaffSignedIn()) ui.operationMessage = staffWriteErrorMessage(error);
  } finally {
    clearTimeout(waiting);
    ui.operationBusy = false;
    render();
  }
}

root.addEventListener("click", async (e) => {
  const t = e.target.closest("[data-act]");
  if (!t) {
    const closeWrap = e.target.closest(".hours-close");
    if (closeWrap) {
      const input = closeWrap.querySelector(".hours-close-time");
      if (input && typeof input.showPicker === "function") {
        try {
          input.showPicker();
        } catch {
          /* picker already open or unsupported */
        }
      }
    }
    return;
  }
  const act = t.getAttribute("data-act");
  if ((ui.operationBusy || ui.signOutBusy) && ui.view === "manager" && act !== "staff-logout") return;
  if (act === "ig-connect" || act === "ig-check") {
    if (ui.view !== "manager" || !isStaffSignedIn()) return;
    if (act === "ig-connect" && instagramConnection.state.ready) await instagramConnection.connect();
    else if (act === "ig-check") await instagramConnection.refresh();
    return;
  }
  if (["open-about", "open-privacy", "back-about"].includes(act)) {
    e.preventDefault();
    if (act === "open-about") sheetOpener = { act };
    ui.sheet = act === "open-privacy" ? "privacy" : "about";
    render(); return;
  }
  if (act === "customer-tab") { goCustomer(t.dataset.id); return; }
  if (act === "favorite") {
    const id = t.dataset.id;
    toggleFavorite(id, recipeIds(getState(), id));
    const buttons = root.querySelectorAll(ui.sheet === "story" ? ".story-sheet .favorite-button" : ".library-card .favorite-button");
    if (saved(id)) [...buttons].find(el => el.dataset.id === id)?.classList.add("hearted");
    void tapFeedback(); return;
  }
  if (act === "surprise") { surprise(); return; }
  if (act === "share-flavor") { await shareFlavor(); return; }
  if (act === "review-lineup") {
    if (ui.view !== "manager" || !getSyncStatus().live || checkedAt(getState())) return;
    ui.reviewed = lineupReview(getState());
    if (!ui.reviewed) return;
    sheetOpener = { act }; ui.operationMessage = ""; ui.sheet = "check"; render(); return;
  }
  if (act === "confirm-lineup") {
    if (ui.sheet !== "check" || !ui.reviewed || !getSyncStatus().live || checkedAt(getState())) return;
    const review = ui.reviewed;
    await staffOperation(() => confirmLineup(review), () => {
      ui.reviewed = null; ui.sheet = null;
      showToast("manager", "Lineup confirmed", "All eight pans checked today.");
    });
    return;
  }
  if (act === "lock-case") { await signOutToUnlock("Signed out.", true); return; }
  if (act === "save-hours") { await applyClosingAt(); return; }
  if (act === "filter-case") { ui.inCaseOnly = !ui.inCaseOnly; render(); return; }
  if (act === "filter-dairy") { ui.dairyFreeOnly = !ui.dairyFreeOnly; render(); return; }
  if (act === "clear-filters") { ui.librarySearch = ""; ui.inCaseOnly = false; ui.dairyFreeOnly = false; render(); return; }
  if (act === "flavor-alerts") {
    if (!notificationStatus().available) return;
    if (!saved(t.dataset.id)) toggleFavorite(t.dataset.id);
    setAlertPreference("favorites", true); goCustomer("alerts"); return;
  }
  if (act === "enable-alerts") { await enableNotifications(); return; }
  if (act === "disable-alerts") { await disableNotifications(); return; }
  if (act === "undo-swap") {
    const id = t.dataset.id;
    await staffOperation(() => undoLastSwap(id), swap => { ui.operationMessage = `Restored ${swap.inName}. Already delivered alerts cannot be recalled.`; void tapFeedback(); });
    return;
  }
  if (act === "confirm-notice") {
    const message = ui.closingNotice || ui.notice;
    await staffOperation(() => sendNotice(message), async notice => {
      if (!notice) return;
      if (!ui.closingNotice) ui.notice = "";
      ui.closingNotice = ""; ui.sheet = null; ui.lastSeenNoticeAt = notice.at;
      onNoticeSuccess(notice);
      ui.operationMessage = await publishShopEvent({ kind: "announcement", id: notice.id, at: notice.at, message: notice.message });
    });
    return;
  }
  if (["open-story", "open-hours", "open-maps", "tap-pan", "open-add", "manage-flavors", "open-schedule"].includes(act)) {
    sheetOpener = { act, id: t.dataset.id, slot: t.dataset.slot };
  }
  if (act === "hours-close-at") {
    if (typeof t.showPicker === "function") {
      try {
        t.showPicker();
      } catch {
        /* picker already open or unsupported */
      }
    }
    return;
  }

  if (act === "logo-tap") {
    onLogoTap();
    return;
  }
  if (act === "go-case") {
    goCase();
    return;
  }
  if (act === "staff-submit") {
    return;
  }
  if (act === "staff-forgot") {
    requestStaffReset();
    return;
  }
  if (act === "staff-logout") {
    await signOutToUnlock("Signed out.");
    return;
  }
  if (act === "tap-pan") {
    const slot = Number(t.getAttribute("data-slot"));
    ui.selectedPan = slot;
    ui.selectedPanId = getState().caseIds[slot];
    ui.operationMessage = "";
    ui.pickId = null;
    ui.search = "";
    ui.sheet = "swap";
    render();
    return;
  }
  if (act === "close-sheet") {
    dismissSheet();
    return;
  }
  if (act === "open-story") {
    void tapFeedback();
    ui.storyId = t.getAttribute("data-id");
    ui.sheet = "story";
    render();
    return;
  }
  if (act === "open-hours") {
    ui.sheet = "hours";
    ui.storyId = null;
    render();
    return;
  }
  if (act === "open-maps") {
    ui.sheet = "maps";
    ui.storyId = null;
    render();
    return;
  }
  if (["hours-normal", "hours-closed", "hours-open", "open-schedule"].includes(act)) ui.closingDraft = null;
  if (act === "hours-normal") {
    await staffOperation(clearHoursOverride, () => { ui.operationMessage = "Normal hours restored."; });
    return;
  }
  if (act === "hours-closed") {
    await staffOperation(() => setHoursOverride({ date: chicagoDate(), closed: true }), () => { ui.operationMessage = "Hours saved."; });
    return;
  }
  if (act === "hours-open") {
    await staffOperation(() => setHoursOverride({
      date: chicagoDate(),
      closed: false,
      open: "11:30",
      close: "21:00",
    }), () => { ui.operationMessage = "Hours saved."; });
    return;
  }
  if (act === "pick") {
    ui.pickId = t.getAttribute("data-id");
    render();
    return;
  }
  if (act === "do-swap") {
    if (ui.selectedPan == null || !ui.pickId) return;
    const slot = ui.selectedPan, incoming = ui.pickId, outgoing = ui.selectedPanId;
    await staffOperation(() => swapPan(slot, incoming, outgoing), async swap => {
      void tapFeedback();
      ui.sheet = null;
      ui.selectedPan = null;
      ui.pickId = null;
      ui.lastSeenSwapAt = swap.at;
      onSwapSuccess(swap);
      ui.operationMessage = await publishShopEvent({ kind: "flavor", id: swap.id, at: swap.at, flavorId: swap.inId, name: swap.inName });
    });
    return;
  }
  if (act === "open-schedule" || act === "schedule-edit") {
    ui.schedule = scheduleDraft(act === "schedule-edit" ? t.dataset.date : undefined);
    ui.operationMessage = ""; ui.sheet = "schedule"; render(); return;
  }
  if (act === "schedule-remove" && ui.schedule?.original) {
    const draft = { ...ui.schedule };
    await staffOperation(() => saveScheduledHours(draft.date, null, draft.original, draft.originalOverride), () => {
      ui.schedule = scheduleDraft(draft.date); ui.operationMessage = "Exception removed. Regular hours apply on that date.";
    }); return;
  }
  if (act === "manage-flavors") {
    ui.catalogSearch = ""; ui.operationMessage = ""; ui.sheet = "catalog"; render(); return;
  }
  if (act === "edit-flavor") {
    const f = flavorById(t.dataset.id);
    if (!f) return;
    ui.edit = { id: f.id, original: { ...f, tags: [...f.tags] }, draft: { ...f, tagsText: f.tags.join(", "), allowDuplicate: false }, confirmArchive: false };
    ui.operationMessage = ""; ui.sheet = "edit"; render(); return;
  }
  if (act === "save-flavor" && ui.edit) {
    const { id, original, draft } = ui.edit;
    const changes = { name: draft.name, note: draft.note, story: draft.story, dairyFree: draft.dairyFree,
      tags: draft.tagsText === original.tags.join(", ") ? original.tags : draft.tagsText.split(",").map(s => s.trim()).filter(Boolean) };
    await staffOperation(() => editFlavor(id, original, changes, draft.allowDuplicate), () => {
      ui.sheet = "catalog"; ui.edit = null; showToast("manager", "Flavor saved", "Catalog updated");
    }); return;
  }
  if (["archive-flavor", "cancel-archive"].includes(act) && ui.edit) {
    ui.edit.confirmArchive = act === "archive-flavor"; render(); return;
  }
  if (["confirm-archive", "restore-flavor"].includes(act) && ui.edit) {
    const archived = act === "confirm-archive";
    if (archived && !ui.edit.confirmArchive) return;
    const id = ui.edit.id;
    await staffOperation(() => setFlavorArchived(id, archived), () => {
      ui.sheet = "catalog"; ui.edit = null;
      showToast("manager", archived ? "Flavor archived" : "Flavor restored", "Saved favorites are kept");
    }); return;
  }
  if (act === "open-add") {
    ui.operationMessage = "";
    ui.sheet = "add";
    ui.selectedPan = null;
    ui.add = { name: "", note: "", dairyFree: false, color: "#A948A6" };
    render();
    return;
  }
  if (act === "do-add") {
    await staffOperation(() => addFlavor({ ...ui.add }), flavor => {
      if (!flavor) return;
      ui.sheet = null;
      ui.add = { name: "", note: "", dairyFree: false, color: "#A948A6" };
      showToast("manager", flavor.name, "Added to the catalog — tap a pan to swap it in");
    });
    return;
  }
  if (act === "ig-reset") {
    await staffOperation(resetInstagram, () => {
      ui.ig = null;
      showToast("manager", "Instagram reset", INSTAGRAM_FEED_URL ? "Latest post will show when available" : "Default post is back on What’s Out");
    });
    return;
  }
  if (act === "ig-save") {
    return;
  }
  if (act === "notice-send") {
    return;
  }
});

root.addEventListener("submit", async (e) => {
  const act = e.target.getAttribute && e.target.getAttribute("data-act");
  if (act === "schedule-form") {
    e.preventDefault();
    if (!ui.schedule) return;
    const draft = { ...ui.schedule };
    const entry = draft.closed ? { closed: true } : { closed: false, open: draft.open, close: draft.close };
    await staffOperation(() => saveScheduledHours(draft.date, entry, draft.original, draft.originalOverride), () => {
      ui.schedule = scheduleDraft(draft.date); ui.operationMessage = "Dated hours saved.";
    }); return;
  }
  if (act === "staff-form") {
    e.preventDefault();
    submitPassword();
  }
  if (act === "add-form") {
    e.preventDefault();
  }
  if (act === "ig-form") {
    e.preventDefault();
    const d = { ...ensureIgDraft() };
    await staffOperation(() => setInstagram(d), () => {
      ui.ig = null;
      showToast("manager", "Instagram updated", "What’s Out shows the new post");
    });
  }
  if (act === "notice-form") {
    e.preventDefault();
    if (!ui.notice.trim() || ui.operationBusy) return;
    sheetOpener = { act: "notice-send" };
    ui.operationMessage = ""; ui.sheet = "notice-preview"; render();
  }
});

root.addEventListener("change", async (e) => {
  const t = e.target;
  const act = t.getAttribute && t.getAttribute("data-act");
  if (act === "schedule-date") { ui.schedule = scheduleDraft(t.value); ui.operationMessage = ""; render(); }
  if (act === "hours-close-at") {
    ui.closingDraft = { value: t.value, date: chicagoDate(), hours: normalizeException(getHoursOverride()) };
    ui.operationMessage = "";
    const save = root.querySelector('[data-act="save-hours"]');
    if (save) save.disabled = ui.operationBusy;
  }
  if (act === "alert-preference") {
    setAlertPreference(t.dataset.id, t.checked);
    const option = [...root.querySelectorAll(".alert-option input")].find(el => el.dataset.id === t.dataset.id);
    option?.classList.add("just-toggled");
  }
  if (act === "stock-toggle") {
    const id = t.dataset.id, key = t.dataset.key, checked = t.checked;
    void staffOperation(() => setFlavorAvailability(id, key, checked));
  }
});

root.addEventListener("input", (e) => {
  const t = e.target;
  const act = t.getAttribute("data-act");
  if (act === "search") {
    ui.search = t.value;
    render();
  }
  if (act === "library-search") { ui.librarySearch = t.value; render(); }
  if (act === "staff-email") {
    ui.email = t.value;
    if (ui.staffError) {
      ui.staffError = "";
      const err = root.querySelector(".staff-error");
      if (err) err.textContent = "";
      root.querySelector(".staff")?.classList.remove("shake");
    }
  }
  if (act === "staff-pass") {
    ui.password = t.value;
    if (ui.staffError) {
      ui.staffError = "";
      const err = root.querySelector(".staff-error");
      if (err) err.textContent = "";
      root.querySelector(".staff")?.classList.remove("shake");
    }
  }
  if (act?.startsWith("schedule-") && ui.schedule) {
    if (act === "schedule-open") ui.schedule.open = t.value;
    if (act === "schedule-close") ui.schedule.close = t.value;
    if (act === "schedule-closed") { ui.schedule.closed = t.checked; render(); }
  }
  if (act === "catalog-search") { ui.catalogSearch = t.value; render(); }
  if (act?.startsWith("edit-") && ui.edit) {
    const key = act.slice(5);
    if (["name", "note", "story"].includes(key)) ui.edit.draft[key] = t.value;
    if (key === "tags") ui.edit.draft.tagsText = t.value;
    if (key === "df") ui.edit.draft.dairyFree = t.checked;
    if (key === "duplicate") ui.edit.draft.allowDuplicate = t.checked;
    if (key === "name" || key === "df") { ui.edit.draft.allowDuplicate = false; render(); }
  }
  if (act === "add-duplicate") ui.add.allowDuplicate = t.checked;
  if (act === "add-name") { ui.add.name = t.value; ui.add.allowDuplicate = false; render(); }
  if (act === "add-note") ui.add.note = t.value;
  if (act === "add-color") {
    ui.add.color = t.value;
    render();
  }
  if (act === "add-df") {
    ui.add.dairyFree = t.checked;
    ui.add.allowDuplicate = false;
    render();
  }
  if (act === "add-name") {
    const btn = root.querySelector("[data-act=do-add]");
    if (btn) btn.disabled = ui.operationBusy || !t.value.trim();
  }
  if (act === "ig-image") ensureIgDraft().imageUrl = t.value;
  if (act === "ig-caption") ensureIgDraft().caption = t.value;
  if (act === "ig-link") ensureIgDraft().permalink = t.value;
  if (act === "notice-msg") {
    ui.notice = t.value;
    const btn = root.querySelector("[data-act=notice-send]");
    if (btn) btn.disabled = !t.value.trim();
  }
});

root.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target.getAttribute("data-act") === "add-name") {
    e.preventDefault();
    root.querySelector("[data-act=do-add]")?.click();
  }
});

root.addEventListener("error", (event) => {
  const automatic = instagramFeed.current();
  if (!event.target?.hasAttribute?.("data-ig-photo")) return;
  if (!automatic || event.target.src !== automatic.imageUrl
      || featuredInstagram(getInstagram(), automatic) !== automatic
      || failedInstagramImage === automatic.imageUrl) {
    // A local brand mark keeps a missing manual photo from leaving a broken image.
    event.target.replaceWith(Object.assign(document.createElement("span"), { className: "nav-mark" }));
    return;
  }
  // Instagram CDN links can expire before the next sync; fall back as a whole
  // card so a default image never appears beside an unrelated post's caption.
  failedInstagramImage = automatic.imageUrl;
  const card = root.querySelector(".ig-card");
  if (card) { instagramVideo.stop(); card.outerHTML = igCardHtml(); }
}, true);

subscribe(() => {
  if (location.hash.startsWith("#/flavor/") && ui.storyId && flavorById(ui.storyId)) ui.sheet = "story";
  if (ui.view === "case" && currentMenu().kind === renderedMenu && JSON.stringify(getState()) === renderedData) refreshCaseInfo();
  else render();
});
subscribeCustomer(() => { if (isCustomerView()) render(); });
subscribeNotifications(() => { if (ui.view === "alerts" || ui.sheet === "story") render(); });

window.addEventListener("janartys-remote-swap", (e) => {
  const swap = e.detail;
  if (!swap || swap.at === ui.lastSeenSwapAt) return;
  ui.lastSeenSwapAt = swap.at;
  if (isCustomerView()) {
    // The fresh pan and its live announcement already rendered with the store update.
    refreshCaseInfo();
  } else {
    showToast(
      "manager",
      "Case updated",
      `${swap.outName} out, ${swap.inName} in`
    );
  }
});

window.addEventListener("janartys-remote-notice", (e) => {
  const notice = e.detail;
  if (!notice || notice.at === ui.lastSeenNoticeAt) return;
  ui.lastSeenNoticeAt = notice.at;
  if (isCustomerView()) {
    refreshCaseInfo();
  } else {
    if (activeNotice(notice)) showToast("manager", "Shop notice posted", notice.message);
  }
});

window.addEventListener("hashchange", () => {
  if (isStaffRoute()) goStaff();
  else routeCustomer();
});

setInterval(() => {
  if (renderedDay !== chicagoDate() || renderedMenu !== currentMenu().kind) render();
  if (ui.view === "case") {
    refreshCaseInfo();
    const showing = root.querySelector(".just-out");
    if (showing && !justOutSwap()) render();
  }
  if (ui.view === "manager" && root.querySelector(".undo-panel") && !canUndoSwap(getState())) render();
}, 15000);


setupStaffIdleTimeout({
  isManagerActive: () => ui.view === "manager",
  onTimeout: () => signOutToUnlock("Signed out after 15 minutes idle."),
});

setupSheetInteractions(root, dismissSheet);
setupCustomerSwipes(root, () => ui.view, goCustomer);

for (const event of ["online", "offline"]) window.addEventListener(event, () => {
  if (isCustomerView() && renderedMenu !== currentMenu().kind) render();
  else if (isCustomerView()) refreshCaseInfo();
  if (ui.operationBusy && ui.view === "manager") {
    ui.operationMessage = pendingSaveMessage();
    render();
  }
});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    if (ui.view === "manager" && isStaffSignedIn()) void instagramConnection.refresh();
    void instagramFeed.refresh();
    if (renderedDay !== chicagoDate() || renderedMenu !== currentMenu().kind) render();
    refreshCaseInfo();
    if (ui.view === "case" && root.querySelector(".just-out") && !justOutSwap()) render();
  }
});
window.addEventListener("janartys-open-notification", event => {
  if (event.detail.flavorId) { location.hash = `#/flavor/${encodeURIComponent(event.detail.flavorId)}`; routeCustomer(); }
  else goCustomer("case");
});
if (!isStaffRoute()) routeCustomer();
void initializeNotifications();
if (INSTAGRAM_FEED_URL) {
  void instagramFeed.refresh();
  setInterval(() => { if (!document.hidden) void instagramFeed.refresh(); }, FEED_REFRESH_MS);
}

whenAuthReady().then(() => {
  if (isStaffRoute()) goStaff();
  else {
    if (isCustomerView()) refreshCaseInfo();
    else routeCustomer();
  }
});

if (Capacitor.isNativePlatform()) {
  void Browser.addListener("browserFinished", () => {
    if (ui.view === "manager" && isStaffSignedIn()) void instagramConnection.refresh();
  }).catch(() => {});
}

