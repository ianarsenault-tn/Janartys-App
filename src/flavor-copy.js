// Presentation only. Preserve the original catalog and staff-authored edits.
const notes = new Map([
  ["Deep cocoa. A house favorite, always on the board.", "Deep cocoa. A house favorite."],
  ["Classic Homemade Vanilla", "Classic homemade vanilla."],
  ["Cocoa, cinnamon, a chile whisper.", "Cocoa, cinnamon and a hint of chile."],
  ["Coconut with cinnamon and cardamom.", "Coconut, cinnamon and cardamom."],
]);
const suggestions = new Map([
  ["apple-cinnamon", "Cinnamon warms up the apple in this scoop. Try it alongside Classic Vanilla for an apple pie pairing."],
  ["classic-vanilla", "Start with a spoonful on its own, then pair it with a scoop of Double Chocolate."],
  ["spiced-coconut", "The coconut comes through first. Cinnamon and cardamom give the finish a little warmth."],
  ["mexican-hot-chocolate", "Deep cocoa and cinnamon, with just a little chile at the finish. Try a spoonful with coffee ice cream."],
  ["birthday-cake-df", "A dairy-free way to celebrate, even when nobody’s blowing out candles."],
  ["honeydew", "A cool melon scoop for a hot afternoon. Try it with another fruit flavor."],
  ["honeydew-2", "A cool melon scoop for a hot afternoon. Try it with another fruit flavor."],
  ["thai-tea-2", "A scoop for Thai tea fans. Look for the separate dairy-free version in the flavor library."],
  ["blueberry-lavender", "A little floral, a little tart. Try a spoonful with Classic Vanilla to bring out the blueberry."],
  ["butterscotch", "Buttery and sweet like a gold-wrapped candy. Try it with a scoop of coffee ice cream."],
]);

export function tastingNote(f) {
  if (f.note === "A new house flavor.") {
    if (f.id === "birthday-cake-df" && f.name === "Birthday Cake" && f.dairyFree) return "Sweet cake flavor.";
    if (f.name === "Honeydew" && f.dairyFree) return "Sweet, mellow melon.";
    return "";
  }
  return notes.get(f.note) || f.note || "";
}
export function flavorStory(f) {
  const original = (f.story || "").trim();
  const story = original.replace(/\s*A house flavor from the binder\.$/i, "").trim();
  if (story && original === story && story !== f.note && story !== "A new house flavor.") return story;
  if (f.id === f.name.toLowerCase().replace(/\s+/g, "-") || (f.id === "birthday-cake-df" && f.name === "Birthday Cake" && f.dairyFree) ||
      (f.id === "honeydew-2" && f.name === "Honeydew") || (f.id === "thai-tea-2" && f.name === "Thai Tea" && !f.dairyFree)) {
    if (suggestions.has(f.id) && (original !== story || f.note === "A new house flavor." || f.note === "Classic Homemade Vanilla")) return suggestions.get(f.id);
  }
  return (story === "A new house flavor." ? "" : story) || tastingNote(f);
}

export function recipeName(f) {
  return f.dairyFree && !/dairy[ -]free/i.test(f.name) ? f.name + " · Dairy-free" : f.name;
}

// The two historical Honeydew IDs may be referenced by favorites and old
// links. Group them only while both records still describe the same recipe.
export function honeydewIds(state) {
  const pair = ["honeydew", "honeydew-2"].map(id => state.catalog.find(f => f.id === id));
  if (pair.some(f => !f || f.archived || f.name !== "Honeydew" || !f.dairyFree)) return [];
  if (["story", "note", "scoopColor", "tags"].some(key => JSON.stringify(pair[0][key]) !== JSON.stringify(pair[1][key]))) return [];
  return pair.map(f => f.id);
}

export function recipeIds(state, id) {
  const pair = id === "honeydew" || id === "honeydew-2" ? honeydewIds(state) : [];
  return pair.length ? pair : [id];
}
export function savedRecipe(state, favorites, id) {
  return recipeIds(state, id).some(key => favorites.includes(key));
}
export function preferredRecipe(state, id) {
  const ids = recipeIds(state, id);
  return ids.find(key => state.caseIds.includes(key)) || ids[0];
}

export function shareDetails(f) {
  const title = recipeName(f) + " at Janarty’s";
  return { title, text: "Try " + title + " Homemade Ice Cream in Smyrna, TN.", url: "https://ianarsenault-tn.github.io/Janartys-App/#/flavor/" + encodeURIComponent(f.id) };
}
