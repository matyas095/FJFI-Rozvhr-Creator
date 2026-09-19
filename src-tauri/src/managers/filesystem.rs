use tauri::{Manager, Runtime};

pub(crate) fn get_saves_path<R: Runtime>(manager: &impl Manager<R>) -> Result<std::path::PathBuf, String> {
    let app_dir = manager.path().app_data_dir()
        .map_err(|e| e.to_string())?;

    let saves_dir = app_dir.join("saves");

    if !saves_dir.exists() {
        std::fs::create_dir_all(&saves_dir).map_err(|e| e.to_string())?;
    }

    Ok(saves_dir)
}