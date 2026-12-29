# Testing guide

Run the parts your change affects, and copy the [report](#report) into your pull
request. Use test data only, never real secrets.

## 1. Automated tests

CI runs these, plus credential storage tests on three desktop systems and an
Android emulator test (`tests/e2e/android.mjs`), on every pull request.

```bash
bun install && bun run build
cargo test
```

`cargo test` covers the password lock logic only. It does not test the Android,
iOS or desktop storage backends, so the manual tests below are required.

If `cargo test` says a package requires a newer `rustc`, run `rustup update stable`.

## 2. Start the example app

```bash
cd examples/tauri-app
bun install
bun run tauri dev            # desktop
bun run tauri android dev    # Android device or emulator
bun run tauri ios init       # iOS, first time only
bun run tauri ios dev        # iOS
```

Android builds need JDK 17.

To call the plugin directly, open the webview inspector (desktop: right-click,
**Inspect**; Android: `chrome://inspect` in Chrome; iOS: Safari's **Develop**
menu) and run:

```js
const call = (cmd, args) =>
  window.__TAURI_INTERNALS__.invoke(`plugin:secure-keystore|${cmd}`, args);

await call("set_item", { key: "k", value: "v", requireAuth: "password" });
await call("get_item", { key: "k", requireAuth: "password" });
```

## 3. Plain items (all platforms)

| Do this | Expected |
|---|---|
| Set a value with non-ASCII text, then get it | Same value |
| Set the same key again | New value |
| Get a key that was never set | `null` |
| Delete a key, then get it | `null` |
| Close and reopen the app, then get | Value is still there |

## 4. Password lock (all platforms)

| Do this | Expected |
|---|---|
| Save a password item before setting a password | Error: locked |
| Set an empty password | Error |
| Set a password, then set one again | Second call fails |
| Save and read a password item | Same value |
| `lock_keystore`, then read | Error: locked |
| Unlock with a wrong, then the right password | Error, then success |
| Change the password | Old one fails, new one works, items stay readable |
| Restart the app, then read | Error: locked |
| Enter a wrong password 5 or more times | "Too many failed attempts" |
| Remove the password | Old password items can no longer be read |

## 5. Items with the same key

Use one key for a plain item and a locked item. They must stay separate.

| Do this | Expected |
|---|---|
| Save a password item, then get the key without `requireAuth` | `null` |
| Save a plain item with the same key, then read the password item | Original secret |
| Delete the plain item, then read the password item | Original secret |

Repeat with `requireAuth: "os"` on mobile.

## 6. OS lock (Android and iOS)

| Do this | Expected |
|---|---|
| Save an item with no screen lock on the device | Clear error |
| Set a screen lock, then save | Authentication prompt, then success |
| Read twice | Prompts both times |
| Cancel the prompt | Error, no value returned |
| Use the PIN or passcode instead of biometrics | Success |
| Delete | No prompt, item is gone |

On desktop, `requireAuth: "os"` must fail with an unsupported platform error.

On an Android emulator, set a screen lock with `adb shell locksettings set-pin 1111`.

## 7. Upgrade

Save plain items with the latest released version, install your build over it
without clearing app data, and check that they can still be read.

## Report

```
Platform and OS version:
Device or emulator:
Sections run (1-7):
Failures:
Not tested:
```
