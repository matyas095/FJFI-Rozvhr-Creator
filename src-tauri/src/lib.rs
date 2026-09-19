#[cfg(debug_assertions)]
use tauri::Manager;
use crate::internal::asciicolors::AnsiColors;

pub mod img_manipulation;
pub mod rozvrh;
pub mod managers;
pub mod internal;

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
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            #[cfg(debug_assertions)]
            {
                let window = app.get_webview_window("main").unwrap();
                window.open_devtools();
            }

            // Silence the unused variable warning in release builds
            #[cfg(not(debug_assertions))]
            let _ = app;

            let app_dir = app.path().app_data_dir().expect("failed to get app data directory");

            let saves_dir = app_dir.join("saves");

            if !saves_dir.exists() {
                std::fs::create_dir_all(&saves_dir).expect("failed to create saves directory");
            }

            println!("{}{}[INFO]{} Saves directory initialized at: {:?}{}",
                     AnsiColors::BOLD,
                     AnsiColors::BRIGHT_GREEN,
                     AnsiColors::RESET,
                     saves_dir,
                     AnsiColors::RESET
            );

            Ok(())
        })

        .invoke_handler(tauri::generate_handler![
            img_manipulation::image::scan_and_capture_region,
            img_manipulation::save_base64_image::save_base64_image,
            img_manipulation::save_crop::save_native_crop,
            img_manipulation::save_vector_image::save_vector_image,


            managers::appstate::get_package_version,
            managers::autoupdater::check_and_apply_update,


            rozvrh::rozvrhsave::save_div_screenshot
        ])

        .manage(AppState {
            package_name: return_cargo_package_name(),
            package_version: return_cargo_version()
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
