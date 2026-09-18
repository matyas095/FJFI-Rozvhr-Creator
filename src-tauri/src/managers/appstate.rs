use crate::AppState;

#[tauri::command]
pub fn get_package_version(state: tauri::State<'_, AppState>) -> Result<String, String> {
    let version = &state.inner().package_version;    
    Ok(format!("Aktuální verze je: {}", version))
}