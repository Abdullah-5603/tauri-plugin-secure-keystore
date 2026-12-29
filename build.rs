const COMMANDS: &[&str] = &[
    "set_item",
    "get_item",
    "delete_item",
    "set_lock_password",
    "change_lock_password",
    "remove_lock_password",
    "unlock_with_password",
    "lock_keystore",
    "lock_status",
];

fn main() {
    // Tauri needs Common Controls v6; without this manifest the integration
    // tests fail to start on Windows. Applies to this crate's tests only.
    if std::env::var("CARGO_CFG_TARGET_ENV").as_deref() == Ok("msvc") {
        println!("cargo:rustc-link-arg-tests=/MANIFEST:EMBED");
        println!("cargo:rustc-link-arg-tests=/MANIFESTDEPENDENCY:type='win32' name='Microsoft.Windows.Common-Controls' version='6.0.0.0' processorArchitecture='*' publicKeyToken='6595b64144ccf1df' language='*'");
    }

    tauri_plugin::Builder::new(COMMANDS)
        .android_path("android")
        .ios_path("ios")
        .build();
}
