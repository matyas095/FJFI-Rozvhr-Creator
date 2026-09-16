pub mod img_manipulation;


fn return_cargo_package_name() -> String { env!("CARGO_PKG_NAME").to_string() }
fn return_cargo_version() -> String { env!("CARGO_PKG_VERSION").to_string() }

pub struct AppState {
    pub package_name: String,
    pub package_version: String
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())

        .invoke_handler(tauri::generate_handler![
            img_manipulation::image::scan_and_capture_region
        ])

        .manage(AppState {
            package_name: return_cargo_package_name(),
            package_version: return_cargo_version()
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
