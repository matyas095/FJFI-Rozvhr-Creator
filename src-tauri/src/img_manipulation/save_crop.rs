use image::{GenericImage, ImageFormat}; // Use GenericImage instead of GenericImageView for crop_imm if needed, or import standard traits
use screenshots::Screen;
use serde::Deserialize;

#[derive(Deserialize)]
pub struct Bounds {
    x: u32,
    y: u32,
    width: u32,
    height: u32,
}

#[tauri::command]
pub fn save_native_crop(bounds: Bounds) -> Result<(), String> {
    let screens = Screen::all().map_err(|e| format!("Failed to get screens: {}", e))?;
    let screen = screens.first().ok_or("No screen found")?;

    let image = screen.capture().map_err(|e| format!("Failed to capture screen: {}", e))?;

    // Extract raw parts safely to avoid version mismatch structs
    let width = image.width();
    let height = image.height();
    let raw_pixels = image.into_raw(); // Extracts the Vec<u8> directly

    let img_buffer = image::RgbaImage::from_raw(width, height, raw_pixels)
        .ok_or("Failed to create image buffer from screen capture")?;
    let dynamic_img = image::DynamicImage::ImageRgba8(img_buffer);

    let img_width = dynamic_img.width();
    let img_height = dynamic_img.height();

    let x = bounds.x.min(img_width);
    let y = bounds.y.min(img_height);
    let width = bounds.width.min(img_width - x);
    let height = bounds.height.min(img_height - y);

    let cropped = dynamic_img.crop_imm(x, y, width, height);

    let file_path = rfd::FileDialog::new()
        .set_title("Save Schedule Screenshot")
        .set_file_name("fjfi_rozvrh.png")
        .add_filter("PNG Image", &["png"])
        .save_file();

    let path = match file_path {
        Some(p) => p,
        None => return Ok(()),
    };

    cropped.save_with_format(&path, ImageFormat::Png)
        .map_err(|e| format!("Failed to save cropped image: {}", e))?;

    Ok(())
}