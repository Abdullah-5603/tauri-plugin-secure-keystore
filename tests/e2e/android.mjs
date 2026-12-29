// End-to-end test of the example app on a running Android emulator.
// Usage: bun tests/e2e/android.mjs <path-to-apk>
import { execFileSync } from "node:child_process";

const APP = "io.github.abdullah5603.securekeystoreexample";
const adb = (...args) => execFileSync("adb", args, { encoding: "utf8" }).trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws;
let id = 0;
let failed = 0;

async function restart() {
  ws?.close();
  // The plugin saves with SharedPreferences.apply(), which writes in the
  // background. Give it time before killing the app.
  await sleep(3000);
  adb("shell", "am", "force-stop", APP);
  adb("shell", "am", "start", "-n", `${APP}/.MainActivity`);
  for (let i = 0; i < 60; i++) {
    await sleep(2000);
    try {
      const pid = adb("shell", "pidof", APP);
      adb("forward", "tcp:9333", `localabstract:webview_devtools_remote_${pid}`);
      const pages = await (await fetch("http://localhost:9333/json")).json();
      ws = new WebSocket(pages.find((p) => p.type === "page").webSocketDebuggerUrl);
      await new Promise((ok, no) => ((ws.onopen = ok), (ws.onerror = no)));
      if ((await evaluate("!!window.__TAURI_INTERNALS__")) === true) return;
    } catch {}
  }
  throw new Error("app did not start");
}

function evaluate(expression) {
  const mine = ++id;
  return new Promise((ok, no) => {
    const timer = setTimeout(() => no(new Error("timeout")), 60000);
    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id !== mine) return;
      clearTimeout(timer);
      ok(msg.result.result.value);
    };
    ws.send(JSON.stringify({ id: mine, method: "Runtime.evaluate",
      params: { expression, awaitPromise: true, returnByValue: true } }));
  });
}

// Resolves to {value} on success or {error} on failure.
const call = (cmd, args = {}) =>
  evaluate(`window.__TAURI_INTERNALS__.invoke("plugin:secure-keystore|${cmd}", ${JSON.stringify(args)})
    .then((r) => ({ value: r && typeof r === "object" && "value" in r ? r.value : r }), (e) => ({ error: String(e) }))`);

function check(name, result, want, known = false) {
  const pass = want instanceof RegExp ? want.test(result.error ?? "")
    : !result.error && JSON.stringify(result.value ?? null) === JSON.stringify(want);
  const label = pass ? "PASS" : known ? "KNOWN FAIL" : "FAIL";
  if (!pass && !known) failed++;
  console.log(`${label}  ${name}${pass ? "" : "  got " + JSON.stringify(result)}`);
}

// Starts a call that shows the system prompt, then answers it.
async function withPrompt(cmd, args, answer) {
  const pending = call(cmd, args);
  await sleep(6000);
  if (answer === "pin") {
    adb("shell", "input", "text", "1111");
    adb("shell", "input", "keyevent", "66");
  } else {
    adb("shell", "input", "keyevent", "4");
    await sleep(1000);
    adb("shell", "input", "keyevent", "4");
  }
  return pending;
}

adb("install", "-r", process.argv[2]);
adb("shell", "pm", "clear", APP);
await restart();

const P = { requireAuth: "password" };
const OS = { requireAuth: "os" };

check("plain set", await call("set_item", { key: "k", value: "v1 বাংলা" }), null);
check("plain get", await call("get_item", { key: "k" }), "v1 বাংলা");
check("overwrite", await call("set_item", { key: "k", value: "v2" }), null);
check("read overwritten", await call("get_item", { key: "k" }), "v2");
check("missing key", await call("get_item", { key: "nope" }), null);
await call("set_item", { key: "gone", value: "x" });
await call("delete_item", { key: "gone" });
check("deleted key", await call("get_item", { key: "gone" }), null);

check("locked before password", await call("set_item", { key: "p", value: "s", ...P }), /locked/);
check("empty password", await call("set_lock_password", { password: "" }), /empty/);
check("set password", await call("set_lock_password", { password: "first-pass-123" }), null);
check("set password twice", await call("set_lock_password", { password: "x-pass-123" }), /already set/);
await call("set_item", { key: "p", value: "secret", ...P });
check("password item", await call("get_item", { key: "p", ...P }), "secret");
await call("lock_keystore");
check("get while locked", await call("get_item", { key: "p", ...P }), /locked/);
check("wrong password", await call("unlock_with_password", { password: "nope-nope" }), /incorrect/);
await call("unlock_with_password", { password: "first-pass-123" });
check("change password", await call("change_lock_password",
  { oldPassword: "first-pass-123", newPassword: "second-pass-456" }), null);

await restart();
check("plain survives restart", await call("get_item", { key: "k" }), "v2");
check("locked after restart", await call("get_item", { key: "p", ...P }), /locked/);
check("unlock after restart", await call("unlock_with_password", { password: "second-pass-456" }), null);
check("status after unlock", await call("lock_status"), { hasLockPassword: true, unlocked: true });
check("item after password change", await call("get_item", { key: "p", ...P }), "secret");

// Known bug: plain and password items share storage. Remove `true` once fixed.
await call("set_item", { key: "same", value: "SECRET", ...P });
check("plain read hides password item", await call("get_item", { key: "same" }), null, true);
await call("set_item", { key: "same", value: "plain" });
check("plain write keeps password item", await call("get_item", { key: "same", ...P }), "SECRET", true);

for (let i = 0; i < 5; i++) await call("unlock_with_password", { password: `bad-${i}` });
check("rate limit", await call("unlock_with_password", { password: "bad-again" }), /too many/);

check("os item without screen lock", await call("set_item", { key: "o", value: "s", ...OS }), /lock screen/i);
adb("shell", "locksettings", "set-pin", "1111");
check("os set with PIN", await withPrompt("set_item", { key: "o", value: "os-secret", ...OS }, "pin"), null);
check("os get with PIN", await withPrompt("get_item", { key: "o", ...OS }, "pin"), "os-secret");
check("os get cancelled", await withPrompt("get_item", { key: "o", ...OS }, "cancel"), /cancel/i);
check("os delete", await call("delete_item", { key: "o", ...OS }), null);
adb("shell", "locksettings", "clear", "--old", "1111");

ws.close();
console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);
