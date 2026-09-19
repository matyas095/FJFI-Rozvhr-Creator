use base64::Engine;

#[tauri::command]
pub async fn save_vector_image(data_url: String, filename: String) -> Result<String, String> {
    let (header, content) = if let Some(idx) = data_url.find(',') {
        (&data_url[..idx], &data_url[idx + 1..])
    } else {
        ("", data_url.as_str())
    };

    let bytes = if header.contains("base64") {
        base64::engine::general_purpose::STANDARD
            .decode(content)
            .map_err(|e| format!("Failed to decode svg base64: {}", e))?
    } else if content.starts_with('%') {
        let decoded_text = percent_decode(content)?;
        decoded_text.into_bytes()
    } else {
        content.as_bytes().to_vec()
    };

    let file_path = rfd::FileDialog::new()
        .set_file_name(&filename)
        .add_filter("SVG Vector Image", &["svg"])
        .save_file();

    if let Some(path) = file_path {
        let decoded_string = String::from_utf8(bytes.clone()).unwrap_or_default();
        println!("\x1b[33mDecoded SVG Content Preview:\x1b[0m {}", &decoded_string[..std::cmp::min(200, decoded_string.len())]);

        std::fs::write(&path, bytes).map_err(|e| format!("Failed to write SVG file: {}", e))?;
        Ok(path.to_string_lossy().to_string())
    } else {
        Err("Save cancelled by user".into())
    }
}

fn percent_decode(input: &str) -> Result<String, String> {
    let mut bytes = Vec::new();
    let mut chars = input.bytes();
    while let Some(b) = chars.next() {
        if b == b'%' {
            let hex = match (chars.next(), chars.next()) {
                (Some(h1), Some(h2)) => {
                    let s = format!("{}{}", h1 as char, h2 as char);
                    u8::from_str_radix(&s, 16).map_err(|_| "Invalid hex in percent encoding")?
                }
                _ => return Err("Incomplete percent encoding".into()),
            };
            bytes.push(hex);
        } else {
            bytes.push(b);
        }
    }
    String::from_utf8(bytes).map_err(|e| format!("Invalid UTF-8 after decoding: {}", e))
}