import { recipeName } from "./flavor-copy.js";
import { SHOP_TZ } from "./data.js";
import { availabilityFor } from "./case-actions.js";
import { updateLabel } from "./presentation.js";

const calendar = new Intl.DateTimeFormat("en-CA", { timeZone: SHOP_TZ, year: "numeric", month: "2-digit", day: "2-digit" });
const clock = new Intl.DateTimeFormat("en-US", { timeZone: SHOP_TZ, hour: "numeric", minute: "2-digit" });
const valid = (at, now) => Number.isFinite(at) && at > 0 && at <= now + 60000;

// A changed recipe, variant or pan order requires a fresh inspection. Edits to
// the copy and routine stock updates alone never certify the other seven pans.
export function lineupKey(state) {
  if (!Array.isArray(state?.caseIds) || !Array.isArray(state.catalog)) return null;
  const pans = state.caseIds.map(id => state.catalog.find(f => f?.id === id && !f.archived));
  if (pans.length !== 8 || pans.some(f => !f?.name) || new Set(state.caseIds).size !== 8) return null;
  return JSON.stringify(pans.map(f => [f.id, f.name, !!f.dairyFree]));
}

export function lineupReview(state, now = Date.now()) {
  const key = lineupKey(state);
  return key && { key, day: calendar.format(now), stock: JSON.stringify(state.caseIds.map(id => availabilityFor(state, id, now))) };
}

export function checkedAt(state, now = Date.now()) {
  const item = state.lineupCheck;
  return valid(item?.at, now) && item.key && item.key === lineupKey(state) && calendar.format(item.at) === calendar.format(now) ? item.at : null;
}

export function confirmationPatch(current, reviewed, now = Date.now()) {
  const actual = lineupReview(current, now);
  if (!actual || !reviewed || actual.key !== reviewed.key || actual.stock !== reviewed.stock || reviewed.day !== actual.day)
    throw new Error("The lineup changed. Review all eight pans again before confirming.");
  if (checkedAt(current, now)) throw new Error("This lineup has already been checked today.");
  return { lineupCheck: { at: now, key: actual.key }, updatedAt: now };
}

export function menuStatus(state, live, online = true, now = Date.now()) {
  if (!state.caseLoaded || !lineupKey(state)) return { kind: "waiting", label: "Current flavors haven’t loaded yet", detail: "Reconnect to load the latest menu." };
  const at = checkedAt(state, now);
  const lastCheck = state.lineupCheck?.key === lineupKey(state) ? state.lineupCheck.at : null;
  const last = Math.max(...[state.caseUpdatedAt, lastCheck].filter(v => valid(v, now)));
  const updated = last > 0 ? updateLabel(last, now) : "Update time unavailable";
  if (!live || !online) return { kind: "offline", label: (online ? "Saved view" : "Offline") + " · " + updated, detail: "Availability may have changed." };
  if (at) return { kind: "checked", label: "Checked today at " + clock.format(at).toLowerCase().replace(/\s/g, "") };
  return { kind: "older", label: updated, detail: "Today’s lineup hasn’t been confirmed yet." };
}

export function scoopChoices(state, dairyFree = false) {
  if (!state.caseLoaded || !lineupKey(state)) return [];
  return state.caseIds.map(id => state.catalog.find(f => f.id === id))
    .filter(f => (!dairyFree || f.dairyFree) && !availabilityFor(state, f.id).soldOut);
}

export function season(now = Date.now()) {
  const month = calendar.formatToParts(now).find(p => p.type === "month").value;
  return { "12": "winter", "02": "hearts", "10": "autumn" }[month] || "";
}

export function widgetSnapshot(state, now = Date.now()) {
  if (!state.caseLoaded || !lineupKey(state)) return null;
  const verified = state.lineupCheck?.key === lineupKey(state) ? state.lineupCheck.at : null;
  const times = [state.caseUpdatedAt, verified].filter(t => valid(t, now));
  return {
    names: scoopChoices(state).map(recipeName),
    updated: times.length ? Math.max(...times) : null,
    checked: checkedAt(state, now),
  };
}
