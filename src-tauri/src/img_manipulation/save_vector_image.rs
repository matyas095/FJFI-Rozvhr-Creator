use base64::{Engine as _, engine::general_purpose};
use rfd::FileDialog;
use std::fs;

#[tauri::command]
pub async fn save_vector_image(data_url: String, filename: String) -> Result<String, String> {
    let svg_data = if let Some(idx) = data_url.find(',') {
        &data_url[idx + 1..]
    } else {
        &data_url
    };

    // Handle both raw SVG text and base64 encoded data URIs
    let bytes = if svg_data.starts_with("<?xml") || svg_data.starts_with("<svg") {
        svg_data.as_bytes().to_vec()
    } else {
        general_purpose::STANDARD
            .decode(svg_data)
            .map_err(|e| format!("Failed to decode svg base64: {}", e))?
    };

    let file_path = FileDialog::new()
        .set_file_name(&filename)
        .add_filter("SVG Vector Image", &["svg"])
        .save_file();

    if let Some(path) = file_path {
        fs::write(&path, bytes).map_err(|e| format!("Failed to write SVG file: {}", e))?;
        Ok(path.to_string_lossy().to_string())
    } else {
        Err("Save cancelled by user".into())
    }
}