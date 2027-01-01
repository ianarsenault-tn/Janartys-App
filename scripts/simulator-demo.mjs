// Only the disposable simulator job uses these edits. Never prepare a store release with them.
import { readFile, writeFile } from "node:fs/promises";
import { lineupKey } from "../src/lineup.js";

if (process.env.GITHUB_ACTIONS !== "true" || process.env.GITHUB_EVENT_NAME !== "workflow_dispatch") {
  throw Error("Only run in the manual simulator workflow");
}
const response = await fetch("https://firestore.googleapis.com/v1/projects/janarty-s/databases/(default)/documents/shop/live?mask.fieldPaths=catalog&mask.fieldPaths=caseIds");
if (!response.ok) throw Error("Public menu is unavailable");
const {fields} = await response.json();
const caseIds = fields.caseIds.arrayValue.values.map(v => v.stringValue);
const catalog = fields.catalog.arrayValue.values.map(v => v.mapValue.fields)
  .filter(f => !f.archived?.booleanValue)
  .map(f => ({
    id: f.id.stringValue, name: f.name.stringValue, note: f.note?.stringValue,
    story: f.story?.stringValue, scoopColor: f.scoopColor?.stringValue,
    dairyFree: !!f.dairyFree?.booleanValue, tags: f.tags?.arrayValue?.values?.map(t => t.stringValue) || []
  }));
if (!lineupKey({caseIds, catalog})) throw Error("Expected eight distinct flavors");
console.log("Bundling a snapshot of", catalog.length, "public flavors");
await writeFile("src/demo-menu.json", JSON.stringify({caseIds, catalog, caseLoaded:true}));

async function replace(file, pattern, replacement) {
  const source = await readFile(file, "utf8");
  const output = source.replace(pattern, () => replacement);
  if (output === source) throw Error("Check demo build in " + file);
  await writeFile(file, output);
}
await replace("src/store.js", /import \{\s*doc,[^}]+\} from "firebase\/firestore";/, 'import demo from "./demo-menu.json";');
await replace("src/store.js", 'import { db } from "./firebase.js";', '');
await replace("src/store.js", 'const LIVE_REF = doc(db, "shop", "live");', '');
await replace("src/store.js", "let state = load();", "let state = { ...seedState(), ...demo };");
await replace("src/store.js", /function startLiveSync\(\)[\s\S]*?\nstartLiveSync\(\);/, '');
await replace("src/store.js", /async function changeLive\(makePatch\) \{[\s\S]*?\n\}/, 'async function changeLive() { throw Error("Read-only demo"); }');
await replace("src/lineup.js", /export function menuStatus\([^\n]+\{[\s\S]*?\n\}/,
  'export function menuStatus() { return {kind:"offline",label:"Demo menu · Sample flavors only"}; }');
await replace("src/app.js", /function goStaff\([^\n]+\{[\s\S]*?\n\}/, 'function goStaff() { goCase(); }');
await writeFile("src/staff-auth.js", `
export const currentStaffUser = () => null;
export const isStaffSignedIn = () => false;
export const whenAuthReady = async () => null;
export const signOutStaff = async () => {};
export const signInStaff = async () => { throw Error("Customer demo only"); };
export const resetStaffPassword = signInStaff;
export const staffAuthErrorMessage = () => "Customer demo only";
export const staffResetMessage = staffAuthErrorMessage;
`);
await replace("ios/App/App/Info.plist", "<string>Janarty's</string>", "<string>Janarty's Demo</string>");
