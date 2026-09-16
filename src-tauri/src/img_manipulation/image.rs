use xcap::Monitor;
use image::{GenericImageView, ImageBuffer, Rgba};

#[tauri::command]
pub async fn scan_and_capture_region(x: u32, y: u32, width: u32, height: u32) -> Result<bool, String> {
    // 1. Capture the primary monitor
    let monitors = Monitor::all().map_err(|e| e.to_string())?;
    let monitor = monitors.first().ok_or("No monitor found")?;

    let image_buffer = monitor.capture_image().map_err(|e| e.to_string())?;

    // 2. Crop the specific 50x50 surface area
    // Ensure coordinates are within bounds
    if x + width > image_buffer.width() || y + height > image_buffer.height() {
        return Err("Coordinates out of bounds".into());
    }

    let sub_img = image_buffer.view(x, y, width, height);

    // 3. Scan pixels (Example: Check if a certain amount of pixels match a condition)
    let mut target_detected = false;
    let mut matching_pixels = 0;

    for (_px, _py, pixel) in sub_img.pixels() {
        let Rgba([r, g, b, _a]) = pixel;

        // Example Condition: looking for a specific color threshold (e.g., bright red)
        if r > 200 && g < 50 && b < 50 {
            matching_pixels += 1;
        }
    }

    // If more than 10 pixels match your condition, trigger the "copy/save" action
    if matching_pixels > 10 {
        target_detected = true;

        // Save the matched 50x50 area as a PNG file locally
        let cropped_to_save: ImageBuffer<Rgba<u8>, Vec<u8>> = sub_img.to_image();
        let path = "detected_match.png";
        cropped_to_save.save(path).map_err(|e| e.to_string())?;
    }

    Ok(target_detected)
}