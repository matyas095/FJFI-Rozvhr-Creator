use base64::Engine as _;

#[tauri::command]
pub fn save_div_screenshot(image_base64: String) -> Result<(), String> {
    let file_path = rfd::FileDialog::new()
        .set_title("Save Screenshot")
        .set_file_name("fjfi_rozvrh.png")
        .add_filter("PNG Image", &["png"])
        .save_file();

    let path = match file_path {
        Some(p) => p,
        None => return Ok(()), // User cancelled the dialog gracefully
    };

    let base64_data = if let Some(idx) = image_base64.find(',') {
        &image_base64[idx + 1..]
    } else {
        &image_base64
    };

    let bytes = base64::engine::general_purpose::STANDARD
        .decode(base64_data)
        .map_err(|e| format!("Failed to decode base64 image: {}", e))?;

    std::fs::write(path, bytes)
        .map_err(|e| format!("Failed to write file to disk: {}", e))?;

    Ok(())
}