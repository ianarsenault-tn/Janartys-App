import { recipeName, preferredRecipe, savedRecipe, tastingNote, honeydewIds } from "./flavor-copy.js";
import { filterLibrary } from "./customer-model.js";
import { availabilityFor } from "./case-actions.js";
export const esc = value => String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const paths = {
  phone: '<path d="M5 3h3l2 5-3 2a16 16 0 0 0 7 7l2-3 5 2v3a2 2 0 0 1-2 2A18 18 0 0 1 3 5a2 2 0 0 1 2-2Z"/>',
  share: '<path d="M12 15V3m-5 5 5-5 5 5M6 10H4v11h16V10h-2"/>',
  visit: '<path d="m9 5 7 7-7 7"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  surprise: '<path d="M9 3c0 5-2 8-7 9 5 1 7 4 7 9 1-5 3-8 8-9-5-1-7-4-8-9Zm9-1v6m-3-3h6m-2 11v5m-2.5-2.5h5"/>',
  case: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 10h18M12 10v10"/>',
  library: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
  favorites: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/>',
  alerts: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
};
export const icon = name => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
export function customerNav(view) {
  return `<nav class="customer-nav" aria-label="Explore Janarty’s">${[["case", "Freezer"], ["library", "Flavors"], ["favorites", "Favorites"], ["alerts", "Alerts"]].map(([id, title]) => `<button type="button" data-act="customer-tab" data-id="${id}" ${view === id ? 'aria-current="page"' : ""}>${icon(id)}<span>${title}</span></button>`).join("")}</nav>`;
}
export function availabilityChips(state, id, includeLocation = false, current = true) {
  const f = state.catalog.find(item => item.id === id);
  if (!f || f.archived || state.caseLoaded === false) return includeLocation && f ? `<span class="case-chip">${flavorLocation(state, f)}</span>` : "";
  const stock = availabilityFor(state, id);
  const location = flavorLocation(state, f, current);
  if (stock.soldOut) return `<span class="stock-chip low">${location}</span>`;
  return `${includeLocation ? `<span class="case-chip ${location === "In the freezer" ? "available" : ""}">${location}</span>` : ""}
    ${stock.pintsAvailable ? '<span class="stock-chip">Pints available</span>' : ""}${stock.runningLow ? '<span class="stock-chip low">Running low</span>' : ""}`.trim();
}
export function flavorLocation(state, f, current = true) {
  if (f.archived) return "Archived";
  if (state.caseLoaded === false) return "Availability not loaded";
  const stock = availabilityFor(state, f.id);
  if (stock.soldOut) return stock.pintsAvailable ? "Pints only" : "Sold out";
  if (state.caseIds.includes(f.id)) return current ? "In the freezer" : "Last listed";
  return "Not in the freezer";
}

export function favoriteButton(flavor, selected, label = false) {
  return `<button type="button" class="favorite-button ${selected ? "selected" : ""}" data-act="favorite" data-id="${esc(flavor.id)}" aria-pressed="${selected}" aria-label="${selected ? "Remove" : "Save"} ${esc(recipeName(flavor))} ${selected ? "from" : "to"} favorites">${icon("favorites")}${label ? `<span>${selected ? "Saved favorite" : "Save favorite"}</span>` : ""}</button>`;
}

export function menuBanner(menu) {
  const checked = menu.kind === "checked";
  return `<div class="menu-status ${menu.kind}" data-menu-status role="status">
    ${checked ? icon("check") : ""}<div><strong data-updated>${esc(menu.label)}</strong>${menu.detail ? `<p>${esc(menu.detail)}</p>` : ""}</div>
  </div>`;
}

export function libraryHtml(state, customer, ui, menu) {
  const favoritesOnly = ui.view === "favorites";
  const availableIds = state.caseLoaded === false ? [] : state.caseIds.filter(id => !availabilityFor(state, id).soldOut);
  const current = menu?.kind === "checked";
  const grouped = honeydewIds(state);
  const display = state.catalog.filter(f => !grouped.includes(f.id) || preferredRecipe(state, f.id) === f.id);
  const favorites = customer.favorites.map(id => preferredRecipe(state, id));
  const flavors = filterLibrary(display, { query: ui.librarySearch, favoritesOnly, favorites, inCaseOnly: ui.inCaseOnly, caseIds: availableIds, dairyFree: ui.dairyFreeOnly });
  if (current && favoritesOnly) flavors.sort((a, b) => Number(availableIds.includes(b.id)) - Number(availableIds.includes(a.id)));
  const empty = favoritesOnly && !customer.favorites.length;
  return `<header class="collection-header"><span class="collection-kicker">Janarty’s homemade ice cream</span><h1>${favoritesOnly ? "Your favorites" : "Find your next favorite"}</h1><p>${favoritesOnly ? "A little collection of the flavors you love." : "Every flavor has a story. Find yours."}</p></header>
    ${menu && !current ? menuBanner(menu) : ""}
    <div class="library-tools">
      <label class="library-search"><span class="sr-only">Search flavors</span><input type="search" data-act="library-search" placeholder="Search flavors" value="${esc(ui.librarySearch)}" /></label>
      <div class="filter-chips"><button type="button" data-act="filter-case" aria-pressed="${ui.inCaseOnly}">${current ? "In the freezer" : "Last lineup"}</button><button type="button" data-act="filter-dairy" aria-pressed="${ui.dairyFreeOnly}">Dairy-free</button></div>
    </div>
    <p class="result-count" role="status">${flavors.length} ${flavors.length === 1 ? "flavor" : "flavors"}${ui.librarySearch || ui.inCaseOnly || ui.dairyFreeOnly ? " found" : " to explore"}</p>
    <div class="flavor-library">${flavors.map(f => `<article class="library-card">
      <button class="library-detail" type="button" data-act="open-story" data-id="${esc(f.id)}" aria-label="${esc(recipeName(f))} — flavor story, ${flavorLocation(state, f, current)}">
        <span class="library-scoop" style="background:${esc(f.scoopColor)}"></span>
        <span class="library-copy"><strong>${esc(recipeName(f))}</strong>
        ${tastingNote(f) ? `<span class="library-note">${esc(tastingNote(f))}</span>` : ""}
        <span class="library-badges">${availabilityChips(state, f.id, true, current)}</span></span>
      </button>
      ${favoriteButton(f, savedRecipe(state, customer.favorites, f.id))}</article>`).join("") || `<div class="library-empty">${icon("favorites")}<h2>${empty ? "Make room for your favorites" : "No flavors found"}</h2><p>${empty ? "Tap a heart in the flavor library to save something delicious." : "Try another search or clear the filters."}</p><button type="button" class="text-button" data-act="${empty ? "customer-tab" : "clear-filters"}" data-id="library">${empty ? "Explore flavors" : "Clear filters"}</button></div>`}</div>
    <p class="device-note">Favorites are saved on this device.</p>`;
}
export function alertsHtml(customer, status, following = []) {
  const ready = status.available === true;
  const options = [
    ["favorites", "Favorite flavors", "When a flavor you’ve saved joins the freezer."],
    ["newFlavors", "New flavors", "Any flavor joining the freezer, including your favorites."],
    ["announcements", "Shop announcements", "Hours changes and messages from the shop."],
  ];
  return `<header class="collection-header"><span class="collection-kicker">A little heads-up</span><h1>Your scoop, your alerts</h1><p>Choose what you’d like to hear about.</p></header>
    ${ready ? "" : '<p class="alert-unavailable">Push alerts aren’t available yet. You can save your choices on this device for later.</p>'}
    <section class="alert-options" aria-label="Notification preferences">${options.map(([key, title, description]) => `<label class="alert-option"><span><strong>${title}</strong><small>${description}</small></span><input type="checkbox" role="switch" data-act="alert-preference" data-id="${key}" ${customer.alerts[key] ? "checked" : ""}/></label>`).join("")}</section>
    <div class="alert-setup">
      ${customer.alerts.favorites ? `<p class="alert-following">${following.length ? "Saved flavors · " + following.map(esc).join(", ") : "Save a favorite to choose which flavors you’ll hear about."}</p>` : ""}
      <p class="alert-status" role="status">${esc(status.message)}</p>
      ${ready ? `<button type="button" class="primary-btn" data-act="enable-alerts" ${status.busy || !(customer.alerts.newFlavors || customer.alerts.announcements || (customer.alerts.favorites && following.length)) ? "disabled" : ""}>${status.busy ? "Setting up…" : customer.enabled && status.active ? "Update alerts" : "Notify me"}</button>` : ""}
      ${customer.enabled ? '<button type="button" class="text-button" data-act="disable-alerts">Turn off all alerts</button>' : ""}
      ${ready ? '<p class="device-note">We ask for permission when you tap Notify me. You can change your choices anytime.</p>' : ""}
    </div>`;
}
