use base64::{Engine as _, engine::general_purpose};
use rfd::FileDialog;
use std::fs;

#[tauri::command]
pub async fn save_base64_image(data_url: String, filename: String) -> Result<String, String> {
    let base64_data = if let Some(idx) = data_url.find(',') {
        &data_url[idx + 1..]
    } else {
        &data_url
    };

    let bytes = general_purpose::STANDARD
        .decode(base64_data)
        .map_err(|e| format!("Failed to decode base64: {}", e))?;

    let file_path = FileDialog::new()
        .set_file_name(&filename)
        .add_filter("PNG Image", &["png"])
        .save_file();

    if let Some(path) = file_path {
        fs::write(&path, bytes).map_err(|e| format!("Failed to write file: {}", e))?;
        Ok(path.to_string_lossy().to_string())
    } else {
        Err("Save cancelled by user".into())
    }
}