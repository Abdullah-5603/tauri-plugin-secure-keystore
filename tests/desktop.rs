//! Runs against the real OS credential store, so it is ignored by default.
//! CI runs it with `cargo test --test desktop -- --ignored`.
#![cfg(desktop)]

use tauri::test::{mock_builder, mock_context, noop_assets};
use tauri_plugin_secure_keystore::{Error, ItemKey, SecureKeystoreExt, SetItemRequest};

fn key(name: &str) -> ItemKey {
    ItemKey { key: name.into() }
}

fn item(name: &str, value: &str) -> SetItemRequest {
    SetItemRequest {
        key: name.into(),
        value: value.into(),
    }
}

#[test]
#[ignore = "writes to the OS credential store"]
fn stores_reads_overwrites_and_deletes() {
    let app = mock_builder()
        .plugin(tauri_plugin_secure_keystore::init())
        .build(mock_context(noop_assets()))
        .expect("app");
    let store = app.secure_keystore();
    let name = "ci-test-item";
    let get = || store.get_item(key(name)).expect("get").value;

    store.delete_item(key(name)).expect("cleanup");
    assert_eq!(get(), None);

    store.set_item(item(name, "first বাংলা")).expect("set");
    assert_eq!(get().as_deref(), Some("first বাংলা"));

    store.set_item(item(name, "second")).expect("overwrite");
    assert_eq!(get().as_deref(), Some("second"));

    store.delete_item(key(name)).expect("delete");
    assert_eq!(get(), None);

    assert!(matches!(
        store.set_item_os(item(name, "x")),
        Err(Error::UnsupportedPlatform)
    ));
}
