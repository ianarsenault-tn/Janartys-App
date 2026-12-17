# iOS platform

The `ios/` Xcode project is committed (Capacitor 8, Swift Package Manager). On a Mac, after installing dependencies, run the cap:sync script and open the project in Xcode. See README.md **iOS (Xcode)**.

Light haptic feedback uses the Capacitor Haptics plugin when opening a flavor or completing a pan swap. Run `npm run cap:sync` and rebuild the iOS app in Xcode to include the plugin. Browser sessions have no haptic feedback. Reduce Motion disables the decorative animations and haptic feedback.

Manager's **Connect Instagram** uses the Capacitor Browser plugin on iOS
(SFSafariViewController), not an embedded login form. The owner closes the browser
with Done and returns to Manager; closing it refreshes connection status, and
**Check connection** is available as a fallback. The plugin is included in the
committed Swift package configuration. Connection and feed settings remain
disabled until setup/owner approval; see [INSTAGRAM.md](INSTAGRAM.md). A signed
Mac/Xcode build must verify browser cookies, the Meta callback, cancellation,
return-to-app and idle sign-out on a real iPhone before release. Web/fixture
tests and a successful Capacitor sync do not prove these native behaviors.

## Launch, sharing and home screen widget

The launch storyboard opens on cream. The in-app splash carries the black wordmark, and the app packages its header mark and fonts locally. The Capacitor status bar uses dark icons on cream. Flavor sharing opens the native share sheet with a public flavor link.

The Xcode project embeds **FreezerWidget** for medium and large Home Screen widgets. The host app saves only a list of scoop names and menu timestamps when the existing shop listener delivers a confirmed server snapshot. The widget reads that local file and has no Firebase connection, customer data, background refresh schedule or push token. A saved menu can be stale. Open the app for current information.

Before signing on the Janarty’s Apple team, register `com.janartys.app`, `com.janartys.app.FreezerWidget` and the App Group `group.com.janartys.app`. In Signing & Capabilities, select the same team and enable that group for both targets. Keep the two targets’ version and build numbers in sync. If the group identifier changes, update both entitlements and `FreezerMenu.swift`.

The iOS simulator build workflow compiles and checks the embedded extension without signing. For TestFlight, also check launch, status bar, large text, VoiceOver, keyboard, native sharing, and widget updates after an app visit on signed devices. Confirm that the widget keeps its date offline. Push requires the separate Apple and Firebase setup.

## iPad

The App target already includes iPhone and iPad, and its Info.plist supports all four iPad orientations. The shared web UI now adapts to the available app window: a two-column portrait freezer, a four-column freezer in wide landscape windows, two/three-column flavor browsing, larger controls, and bounded detail sheets. Narrow multitasking windows fall back to the compact layout.

No separate catalog, Firebase project, or iPad-specific images are needed. After `npm run cap:sync`, build the App target for an iPad simulator or signed iPad. Browser viewport checks cover resizing and interactions; also verify real-device safe areas, keyboard presentation, rotation with a sheet open, and multitasking before distribution. Native compilation and device validation require Xcode on a Mac.

Keep the committed Xcode project when syncing. Regenerating the platform from scratch would lose the custom widget target, App Group, bridge, and branded launch setup.
