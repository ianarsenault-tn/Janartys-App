# Janarty’s · What’s Out

A mobile-first flavor board for Janarty’s Homemade Ice Cream in Smyrna, Tennessee. Customers can see the eight flavors in the freezer, explore the flavor library, save favorites, and check shop updates. Staff manage the case and shop information from Manager.

**[Open the live app](https://ianarsenault-tn.github.io/Janartys-App/)**

The web app is published on GitHub Pages. A Capacitor iOS project is included for native builds. **Background push alerts are implemented but disabled pending Apple/APNs and Firebase sender setup.**

## Contents

- [Customer features](#customer-features)
- [Staff features](#staff-features)
- [Design, interaction, and accessibility](#design-interaction-and-accessibility)
- [Notifications](#notifications)
- [Data, synchronization, and cost](#data-synchronization-and-cost)
- [Local development](#local-development)
- [iOS (Xcode)](#ios-xcode)
- [Validation and deployment](#validation-and-deployment)
- [Project structure](#project-structure)
- [Current scope and limitations](#current-scope-and-limitations)

## Customer features

Customers do not need an account. Four bottom-navigation tabs organize the experience:

| Tab | Functionality |
| --- | --- |
| **Freezer** | The current eight pans, flavor descriptions, shop status, notices, and the featured Instagram card. |
| **Flavors** | The complete available catalog, alphabetical browsing, search, and combined freezer/dairy-free filters. |
| **Favorites** | Flavors saved with the heart button, including their current freezer status. |
| **Alerts** | Separate choices for favorite flavors, new flavors, and shop announcements. |

### The freezer

- Eight flavor cards sit inside a reusable, top-down freezer frame made with CSS. Scoop colors and descriptions represent each flavor; individual flavor photos are not required.
- Cards show the flavor name, a short description, and a dairy-free chip where applicable. The page also presents the shop’s gluten-free message.
- Staff-maintained **Pints available**, **Running low**, and **Sold out** labels appear when active. Sold-out pans remain visible but are excluded from the available-only library filter.
- The latest incoming flavor receives a **Just out** badge for 30 minutes, with an arrival animation and accessible announcement. Undoing a swap does not create a fresh-arrival badge.
- **Checked today** means staff confirmed the eight pans on the current shop day. An older lineup displays its last known update, and cached views show **Saved view** or **Offline**. The app withholds the example pans until shop data loads. Changes to notices, hours, and descriptions cannot certify the lineup.
- Tap a flavor for details, tags, stock, **Save favorite**, and **Share**. **Surprise me** picks a scoop from the displayed lineup, skipping sold-out pans. **Pints only** identifies a sold-out pan with take-home stock.
- A heart marks saved flavors. Separate dairy-free recipes have their own labels. Matching Honeydew records share a customer listing while keeping both underlying IDs and saved preferences.

### Flavor library and favorites

- Swipe left or right through **Freezer**, **Flavors**, **Favorites**, and **Alerts**, or use the bottom navigation. Swipe over the content or along the tab bar. Mouse drags and horizontal trackpad gestures also work. Swipes stop at either end and tolerate a small diagonal start before moving horizontally. Vertical scrolling, form controls, and Instagram controls keep their normal behavior.
- Browse active flavors received from the live shop document, including flavors not currently in the freezer. Archived flavors remain in saved Favorites with an Archived label, so they can still be removed or restored later.
- Search by flavor name, description, or tags. Combine **In the freezer** and **Dairy-free** filters, including within Favorites.
- Each tab remembers its search, filters, and scroll position during the session. After staff confirmation, available favorites sort first. Otherwise, **Last lineup** and **Last listed** describe the previous menu.
- Heart or unheart a flavor from its library card or detail sheet. Favorites persist across app launches on that device/browser.
- Empty favorites and unmatched searches offer a route back to the library or a way to clear filters.
- Favorites use local device storage. They do not create Firebase customer accounts, synchronize between devices, or reserve a flavor.

### Hours, notices, and visiting

- The status card shows whether the shop is open, its closing time, or its next scheduled opening. Tap it for today’s hours, the regular schedule, and upcoming dated exceptions.
- The configured schedule is Wednesday–Sunday, 11:30am–9pm, with Monday and Tuesday closed. Staff can override today’s schedule or plan holiday closures and special openings in advance. Time calculations use `America/Chicago`.
- **Visit us** shows hours and directions in Apple Maps, Google Maps, or Waze. Tap **615-918-0085** just below today’s hours to call. Menu and flavor detail screens have no phone shortcut.
- A **From the shop** banner displays the latest active notice above the freezer. Posting another notice replaces it; notices expire at midnight in the shop’s time zone.
- The **From @janartys** card shows a staff-selected image and caption and links to the configured Instagram post/profile. The optional automatic feed also supports tap-to-play videos with native controls and an **Open in Instagram** fallback. Setup is still pending; the feed remains disabled. See [INSTAGRAM.md](INSTAGRAM.md).

### About, help, and privacy

**About, help & privacy** is available from customer screens and Manager, including before sign-in. It includes email support, the app content version, information about saved favorites and a [privacy policy](https://ianarsenault-tn.github.io/Janartys-App/privacy.html) that is also available without JavaScript.

Drawers can be pulled down from the wide top strip around the centered dash; the separate close button and keyboard dismissal remain available. On landscape phones, What's Out arranges the eight pans in two equal rows of four, with vertical scrolling when needed.

## Staff features

Manager is separate from customer navigation. Staff sign in with an allowlisted email/password through Firebase Authentication; there is no customer-facing account registration. See [FIRESTORE.md](FIRESTORE.md) for Auth and database-rule setup.

### Manage the eight pans

At opening, use **Check today’s lineup**. Compare the eight names, variants and stock labels with the actual case. Correct any differences, then tap **Confirm today’s lineup**. Previewing the list is free of database writes. Confirmation expires at midnight in Smyrna. A change in pans, recipe names or dairy-free status requires a new check. A concurrent change to the reviewed pans or stock blocks confirmation.

To replace a pan, use the following steps.

1. Tap the pan to replace.
2. Search the replacement catalog or choose a staff shortcut. Flavors already in the freezer are excluded from replacement choices.
3. Select a flavor and confirm **Swap in …**. The action stays below the scrolling list.
4. After the server confirms the change, connected customers receive the updated case. Manager stays open and offers **Undo swap**.

Swaps check the current server state before saving. If another staff member has already changed that pan, the stale selection is rejected instead of overwriting it.

**Undo swap** restores the most recent swap for up to five minutes, provided the case still matches that swap. It preserves unrelated shop information and subsequent stock edits. It cannot undo an older swap after a newer one, and it cannot recall an already delivered push notification.

### Maintain today’s availability

Inside a pan’s sheet, staff can toggle **Pints available**, **Running low**, and **Sold out / empty pan** for its flavor. These labels appear in customer cards and details; Manager also shows compact stock indicators.

Pints and running-low labels expire at shop midnight. Sold out remains until staff uncheck it after restocking or replace the pan. Sold-out pans retain their slot and flavor ID, suppress running-low/Just out claims, and allow separate pint availability. Replacing a pan clears its running-low and sold-out flags; undo can restore the previous flags. These are manual labels, not inventory counts or automatic stock detection.

### Add a flavor

The **Add flavor** form accepts a name, short note, scoop color, and dairy-free choice. The app creates a flavor ID and adds the flavor to the alphabetical catalog, ready to be selected for a pan. A new flavor uses its note as its initial story. No image upload is needed.

### Edit, archive, and restore flavors

**Manage flavors** opens a searchable catalog, including archived entries. Select a flavor to edit its name, short note, story, tags, or dairy-free flag. IDs and saved favorites are preserved. Saves update only edited fields; a newer staff edit to the same field is rejected for review. Failed saves keep the draft.

Adding or renaming to an existing name (ignoring case and repeated spaces) shows a warning and requires explicit confirmation that it is a different flavor. Existing duplicates are not automatically changed. **Archive flavor** requires confirmation and is blocked while that flavor occupies a pan; **Restore flavor** returns the same ID to the catalog and swap choices. Archiving does not free space under the 500-entry catalog limit.

### Preview and post notices

- Write a message of up to 100 characters and select **Preview notice**.
- Review the customer banner, choose **Keep editing**, or confirm **Post shop notice**.
- Opening the preview does not post the notice. A failed save leaves the preview/draft available for another attempt.
- When push is activated, a confirmed post also attempts an alert to shop-announcement subscribers. Save status and push-delivery status are reported separately.

### Adjust hours and the featured post

| Control | Behavior |
| --- | --- |
| **Follow normal hours** | Removes today’s quick override and dated exception, returning to the weekly schedule while retaining future exceptions. |
| **Plan special hours** | Schedule, edit, or remove a dated closure or special opening up to 366 days ahead, with at most 60 upcoming exceptions. |
| **Closed today** | Marks the shop closed for the current shop date. |
| **Open today** | Uses an 11:30am–9pm window for the current shop date. |
| **Closing at** | Choose a time after opening and tap **Save hours**. A separate announcement preview follows a successful change. Skipping that announcement preserves any earlier notice draft. |
| **Instagram** | Saves an HTTPS image URL, caption, and HTTPS post/profile link, or resets the card to its default content. Invalid URLs retain the draft and show an error; blank image/link fields use the default photo/profile. |

Today’s quick controls take priority over a planned exception. Saving today’s dated hours replaces that quick override. Saves wait for confirmation; failed saves retain the draft, and conflicting edits require reviewing the latest hours.

Hours overrides apply only to their stored shop date. Manager includes **Connect Instagram** and connection feedback; it is visibly disabled until server setup is complete. Owners then authorize @janartys through Instagram's sign-in page. Connecting and activating the feed are separate steps. The card remains manual until activation; saved Manager posts override the feed and resetting resumes automatic/default content. See [INSTAGRAM.md](INSTAGRAM.md).

### Staff session controls

- Sign-in includes readable errors, a password-reset action for allowlisted staff, and a local cooldown after repeated failed attempts.
- Firebase Auth may persist a signed-in session across reloads. Closing a tab alone does not guarantee sign-out.
- **Lock & return to freezer** signs out before showing the customer view. **Log out** returns to the unlock screen. Manager checks its 15-minute idle deadline when the app resumes and reports unsuccessful sign-outs.
- Firestore rules restrict writes to the approved Firebase account IDs and their matching staff emails. A hidden Manager entry point and client-side allowlist cannot grant database access. See [FIRESTORE.md](FIRESTORE.md).

## Design, interaction, and accessibility

- A branded splash appears for roughly one second on each page/app launch, with a bounded fallback so it cannot remain indefinitely.
- The freezer has inner padding around its responsive card grid. Multiword names wrap between words where possible. Long words can use the full card width below the scoop.
- Phone and iPad layouts support portrait, landscape, dynamic viewport height, and safe-area insets around notches and the home indicator. Wider app windows use a tablet layout capped at 1280px.
- Scoops appear in sequence after launch. Tabs slide in the direction of travel, the selected tab highlight glides into place, and hearts and alert switches animate on selection. Supported native devices add light haptics for flavor/favorite interactions and successful swaps.
- Sheets support close buttons, backdrop dismissal, dragging the handle down, and Escape. Keyboard focus is contained within an open sheet and restored to the triggering control where available; background content becomes inactive.
- Phone drawers expand higher when needed and scroll for longer content. Bottom controls have clearance above the home indicator, while the background remains blurred when a drawer is open.
- Search fields preserve focus during filtering. Controls expose labels and selected states, and status changes use accessible announcements.
- The system’s **Reduce Motion** preference disables decorative motion and haptic feedback.

### iPad layout

The same application and Firebase document serve both iPhone and iPad. Layouts respond to available window space rather than device detection:

- Windows at least 700px wide and 501px tall use larger typography, roomier cards, and a horizontal icon-and-label navigation bar.
- The freezer keeps two columns in portrait and switches to four columns in landscape when the window is at least 1000px wide. The eight pan IDs retain their order.
- The flavor library and Favorites use two columns on smaller tablets and three at widths of 1000px or more.
- The Instagram card places its image beside the caption. Alerts places preferences beside setup controls, and Manager places hours beside notice editing.
- Detail and staff sheets are centered horizontally, capped at 640px, and remain scrollable. Search, favorites, staff controls, and existing sheet interactions are shared with the phone view.
- Narrow multitasking windows and short landscape windows use the compact layout. Resizing or rotating does not reset the current view or require additional Firestore queries.

Tablet layouts can be previewed in the browser. Native iPad builds require the usual Capacitor sync/Xcode build, with final device checks for safe areas, rotation, touch gestures, and multitasking.

## Notifications

### Customer choices

| Choice | Intended alert |
| --- | --- |
| **Favorite flavors** | A saved flavor joins the freezer. |
| **New flavors** | Any flavor joins the freezer, including returning flavors and favorites. |
| **Shop announcements** | A staff notice, such as a change of hours. |

All choices start off. Until native messaging and the relay are ready, the app offers saved favorites and local alert preferences. Once ready, **Set up alerts** in a flavor sheet saves the flavor, selects its category and opens Alerts. The Alerts screen lists the followed flavors. Only **Notify me** can request system permission.

Preferences remain editable. Once enabled on iOS, topic subscriptions follow those choices; **Turn off all alerts** removes the messaging token. Flavor notifications open the corresponding flavor’s details, while shop announcements open the freezer.

### Current status and delivery path

**Push delivery is not active yet.** The web app saves notification choices and explains that delivery requires the configured iOS app. The native messaging plugin is deliberately excluded until its real Firebase configuration file is installed.

The prepared delivery path is:

1. Staff successfully save a swap or notice to Firestore.
2. The app submits the event to a Cloudflare Worker using the staff member’s Firebase ID token.
3. The Worker validates staff authorization and reserves the event ID in D1 to prevent duplicate attempts.
4. Firebase Cloud Messaging (FCM) sends a topic-based message through Apple Push Notification service (APNs) to opted-in iPhones.

The relay has a cap of 100 new send attempts per rolling 24 hours. A single topic condition avoids duplicate flavor alerts for customers following both favorite and new-flavor categories. Uncertain sends are not retried automatically; messages expire after 30 minutes. Manual edits in Firebase Console do not trigger pushes, and undo does not send another flavor alert.

Cloudflare rate-limit bindings also allow 120 incoming requests per minute per IP and 20 publish attempts per minute per verified staff member, enforced approximately per Cloudflare location. Excess traffic receives HTTP 429 before protected work, with a 60-second retry hint. These checks use no Firebase calls or database counters. Incoming Worker requests still consume Cloudflare request quota; this is not a global billing cap. See [request rate limits](PUSH_NOTIFICATIONS.md#request-rate-limits).

See [PUSH_NOTIFICATIONS.md](PUSH_NOTIFICATIONS.md) for Apple/APNs configuration, Firebase sender credentials, relay activation, delivery limitations, and physical-device acceptance checks. Permission, background delivery, and notification taps still require testing on a signed iPhone build before production activation.

## Data, synchronization, and cost

### Shared shop state

Firebase project `janarty-s`, Firestore document `shop/live`, is the shared source of truth:

| Field | Purpose |
| --- | --- |
| `catalog` | Flavor IDs, names, descriptions/stories, scoop colors, dietary flags, and tags. |
| `caseIds` | Ordered IDs for the eight active pans. |
| `lineupCheck` | Optional staff confirmation time and a key identifying the ordered recipes reviewed. |
| `caseUpdatedAt` | Optional timestamp for swaps, undo, pan availability, and edits to flavors currently in the case. Missing legacy values remain unknown until a case-affecting save. |
| `updatedAt` | Latest confirmed shop update: case/catalog, availability, notice, hours (including clear), or Instagram (including reset). |
| `lastSwap` | Latest swap or undo, including information needed for a guarded undo. |
| `lastNotice` | Latest shop announcement and its timestamp. |
| `hoursOverride` | Optional override for a particular shop date. |
| `instagram` | Featured image URL, caption, permalink, and handle. |
| `availability` | Optional flavor-level pints/running-low flags and timestamps. |

Clients listen to this existing document for updates. Customer launches never create or backfill Firestore documents. Library search, filters, favorites, and alert choices reuse the loaded catalog rather than adding database queries.

Swaps, undo, availability, hours, Instagram save/reset, Add flavor, and notices use server transactions. They fail offline instead of queuing writes for later. Manager retains drafts and displays pending/error feedback until confirmation. Success messages, notice push attempts, and the suggested closing-time notice appear only after acknowledgement. Failed saves keep the last confirmed shop state; pending local Firestore snapshots are not cached as confirmed data. A prolonged wait is shown as pending, not treated as a canceled write.

Add flavor appends to the current server catalog, including on transaction retries, preserving other staff edits and avoiding ID collisions. Catalog fields received from Firestore take precedence over bundled seed values, including intentionally empty descriptions/tags and a false dairy-free flag. The seed only fills missing fields and missing `SEED_CASE` entries; it is not written back during loading.

### Device storage and offline behavior

| Local storage key | Purpose |
| --- | --- |
| `janartys-case-v1` | Last available shop snapshot. |
| `janartys-customer-v1` | This device’s favorites, notification choices, and alert-enabled preference. |
| `janartys-push-topics-v1` | Native messaging token/topic bookkeeping; never a Firestore customer record. |

After the app loads, cached shop data remains browsable if Firestore is unreachable. A small bundled seed supplies an initial fallback when no cache exists; the full library needs a successful live load first. The web app does not include a service worker that guarantees an offline page launch.

Clearing device storage removes local favorites/preferences and cached data. Live shop state remains in Firestore. Cached information is not a guarantee of current availability, and staff transaction/notice saves require connectivity.

### Cost controls

- The app uses one existing listener on `shop/live`. The freezer, sharing, filters, and iOS widget reuse the data already received. No extra Firebase listener, polling job, Cloud Function, or paid plan is needed.
- Staff confirmation uses a transaction on that document, normally one read and one write. Retries and delivery of changed documents to listeners use [normal Firestore quota](https://firebase.google.com/docs/firestore/pricing). A repeated check of the already confirmed lineup is blocked. Keep the project on [Spark](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans) to avoid paid overages. Quota exhaustion can interrupt service.

- Favorites and preferences stay on the device: no customer Auth records, per-user Firestore documents, or extra Firestore writes for those actions.
- The alert architecture uses [no-cost FCM](https://firebase.google.com/pricing) and a Cloudflare relay instead of Firebase Cloud Functions. It does not require a Firebase billing upgrade.
- The relay uses features available on [Workers Free](https://developers.cloudflare.com/workers/platform/pricing/) and [D1 Free](https://developers.cloudflare.com/d1/platform/pricing/). D1 stores event IDs/statuses, not customer profiles or device lists; there are no scheduled polling jobs.
- Staff edits and the existing Firestore listener still consume normal Firestore quota. Cloudflare quotas are also shared with other applications on the account. This design does not guarantee zero charges for an account already using paid plans or exceeding included usage. See the detailed [cost boundary](PUSH_NOTIFICATIONS.md#cost-boundary).

## Local development

Tests require Node.js 22.5 or newer (SQLite test scripts include its experimental flag); use the latest Node.js 22 or newer LTS for the development tools. GitHub Actions uses the latest Node.js 22.

```sh
npm run setup
npm run dev
```

Vite defaults to port **5173**. Build and preview the production bundle with:

```sh
npm run build
npm run preview
```

The build is written to `dist/`; preview defaults to port **4173**. Vite uses relative asset URLs so the build works under the GitHub Pages project path and inside Capacitor.

**The checked-in Firebase configuration points to the live shop project.** Local development does not automatically use an emulator. Use a separate Firebase test project or deliberately blocked/mocked backend calls for mutation testing.

Before using Manager against a new Firebase project, configure email/password Auth, authorized domains, staff accounts, appropriate Firestore rules, and an initial `shop/live` document. Follow [FIRESTORE.md](FIRESTORE.md). The Firebase web configuration is public client configuration; sender service-account credentials and APNs private keys must never be added to client code or committed.

## iOS (Xcode)

The repository includes a Capacitor 8 iOS project using Swift Package Manager. On a Mac with Xcode:

```sh
npm ci
npm run cap:sync
npx cap open ios
```

`cap:sync` rebuilds the web app and copies it into the native project. In Xcode, select the **App** target, configure your signing team, select a simulator or connected iPhone, and run. The bundle ID is `com.janartys.app`.

Native sharing, status bar, splash screen and haptics plugins are included. The **FreezerWidget** extension reads a dated menu saved by the app. Register the App Group for both targets before signing. See [IOS.md](IOS.md) for setup. Push setup is separate. Follow [PUSH_NOTIFICATIONS.md](PUSH_NOTIFICATIONS.md) before running `npm run ios:enable-push` and syncing again.

The app icon uses Janarty’s heart-and-cone mark with its blue/purple-to-pink gradient on warm cream, matching the app’s palette. The [1024×1024 PNG](public/brand/janartys-app-icon.png) is included in the iOS AppIcon asset catalog; matching browser and Apple home-screen icons are linked from the web app. See [branding assets](public/brand/README.md) for file sizes and update instructions.

GitHub Pages publishing does not update an installed iOS binary. Native changes require another sync/build and the appropriate iOS distribution process.

## Validation and deployment

### Checks

```sh
npm run setup
npm test
npx playwright install chromium webkit
npm run test:ui
npm run test:rules
npm ci --prefix push-relay
npm run check --prefix push-relay
npm run test:relay
npm run build
```

- App tests cover the app/data structure, staff allowlist, catalog behavior, display timestamps, notice expiry, favorites/filtering/topic consent, stale-swap protection, undo, and availability expiry. `npm test` also runs `test:manager`: the actual Manager/store modules with mocked Firebase, browser layout APIs, and timers, covering logout destinations/messages, rejected and pending saves, draft retention, concurrent catalog additions, and remote seed-field precedence. This uses Node's experimental VM modules flag and never connects to the live Firebase project.
- Firestore rules tests use a local emulator and require Java 21+. They check exact staff UID/email authorization, public read-only access, legitimate staff edits/transactions, and rejected deletion, invalid data, and unrelated document access. They never write to the live Firebase project.
- Mobile UI regressions run in Chromium and WebKit across narrow phones, landscape, tablet, and 200% text sizing. They measure touch targets, clipping, contrast, form text, drawer blur, and focus return. Firebase is mocked and external requests are blocked; no production data or credentials are used. The Mobile UI checks PR workflow installs the browsers automatically. Physical iPhone text settings, VoiceOver, and keyboard behavior still need device validation.
- Relay checks generate Worker types and run TypeScript validation. Relay tests cover message construction, invalid authorization/origins, duplicate prevention, failed-send handling, payload limits, and the daily send cap.
- The September 2026 feature release also received local browser checks for the full 152-flavor catalog across 14 phone-sized portrait/landscape viewports, favorites persistence, notification choices/deep links, and staff workflows using mocked saves. These were release checks, not an automated Xcode/device test suite.
- For future UI changes, check narrow and large phone layouts, landscape scrolling, long names, reduced motion, sheet dismissal/focus, and safe-area behavior. Validate native delivery on a real signed device when push is activated.

### Publishing

[The Pages workflow](.github/workflows/pages.yml) runs on pushes to `main` or manual dispatch. It installs locked dependencies, runs app and relay checks/tests, builds the web app, and deploys `dist/` to GitHub Pages.

The Cloudflare relay is deployed separately from `push-relay/`:

```sh
npx wrangler d1 migrations apply janartys-push-events --remote
npm run deploy
```

These commands affect the configured Cloudflare resources. Keep `PUSH_ENABLED=false` until credentials and device validation are ready; store sender credentials only as Worker secrets. Pages deployment does not publish Firestore rules, configure Firebase Auth, enable push, or distribute the iOS app.

## Project structure

| Path | Responsibility |
| --- | --- |
| `index.html` | Page shell and branded startup splash. |
| `src/app.js` | Customer/Manager views, routing, sheets, and UI event handling. |
| `src/store.js`, `src/firebase.js` | Shared shop state, Firestore synchronization, staff writes, and cache. |
| `src/data.js` | Small seed catalog/case, shop details, weekly hours, and staff allowlist. |
| `src/customer-model.js`, `src/customer-store.js`, `src/customer-ui.js` | Favorites/preferences, catalog filters, topic selection, and customer navigation/views. |
| `src/case-actions.js`, `src/presentation.js` | Swap/undo rules, stock expiry, notice/freshness logic, and status labels. |
| `src/notifications.js`, `src/push-config.js` | Native notification consent/topics, tap handling, and relay calls. |
| `src/flavor-name-fit.js` | Responsive whole-word fitting for freezer titles. |
| `src/staff-auth.js`, `src/staff-idle.js` | Staff authentication, password reset, and Manager idle sign-out. |
| `src/sheet-interactions.js`, `src/feedback.js`, `src/native-chrome.js` | Sheet gestures/keyboard behavior, haptics, and native chrome. |
| `src/*.css`, including `src/tablet.css` | Brand styling, freezer frame, phone/tablet layouts, and motion. |
| `public/`, `ios/` | Static assets and the native Xcode project. |
| `push-relay/` | Cloudflare Worker, D1 migration, configuration, and relay tests. |
| `scripts/enable-ios-push.mjs` | Validates the Firebase iOS plist before enabling the messaging plugin. |
| `test/`, `.github/workflows/pages.yml` | App tests and web deployment pipeline. |

## Current scope and limitations

- The app supports flavor discovery and shop updates. Ordering, checkout, payments, reservations, loyalty rewards, and automated inventory are not implemented.
- Customer favorites/preferences are device-local. There is no customer login or cloud backup/sync for favorites.
- Manager supports editing and reversible archiving/restoring; permanent deletion and automatic duplicate cleanup are not provided. Existing live duplicates await owner review.
- Native push activation and physical-iPhone delivery verification remain outstanding. Browser push notifications are not implemented.
- Instagram's optional automatic feed is prepared, not deployed or connected. [INSTAGRAM.md](INSTAGRAM.md) documents owner authorization, the separate Cloudflare Worker/KV setup, free-tier limits, and activation gates. It requires no Firebase billing upgrade and does not write `shop/live`.
- The iOS project supports iPhone and iPad. An Android native project is not included.

For operational detail, use [FIRESTORE.md](FIRESTORE.md), [IOS.md](IOS.md), and [PUSH_NOTIFICATIONS.md](PUSH_NOTIFICATIONS.md).

`npm run setup` installs the locked root and Instagram test dependencies (network access required). Run it after cloning or changing lockfiles. Once dependencies are installed, `npm test` does not install packages and can run offline. CI and Pages install these dependencies explicitly before testing.
