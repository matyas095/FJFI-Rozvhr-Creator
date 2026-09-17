use image::ImageFormat;
use serde::Deserialize;

#[derive(Deserialize)]
#[allow(dead_code)]
pub struct Bounds {
    x: u32,
    y: u32,
    width: u32,
    height: u32,
}

#[tauri::command]
pub fn save_native_crop(_bounds: Bounds) -> Result<(), String> {
    // Bind _bounds to bounds so you can use it normally below
    let bounds = _bounds;

    #[cfg(target_os = "windows")]
    {
        return windows_save_crop(bounds);
    }

    #[cfg(target_os = "linux")]
    {
        return linux_save_crop(bounds);
    }

    // Fallback if compiled on macOS or unsupported OS
    #[cfg(not(any(target_os = "windows", target_os = "linux")))]
    {
        Err("Unsupported operating system for native crop".into())
    }
}

// --- Windows Implementation ---
#[cfg(target_os = "windows")]
fn windows_save_crop(bounds: Bounds) -> Result<(), String> {
    let monitors = xcap::Monitor::all().map_err(|e| format!("Failed to get monitors: {}", e))?;
    let monitor = monitors.first().ok_or("No monitor found")?;
    let image_buffer = monitor.capture_image().map_err(|e| format!("Capture failed: {}", e))?;

    let dynamic_img = image::DynamicImage::ImageRgba8(image_buffer);
    process_and_save(dynamic_img, bounds)
}

// --- Linux Implementation ---
#[cfg(target_os = "linux")]
fn linux_save_crop(bounds: Bounds) -> Result<(), String> {
    // If you are on Linux, you can try xcap, or fallback to another method,
    // or return a friendly message if Wayland screencopy isn't supported.
    let monitors = xcap::Monitor::all().map_err(|e| {
        format!("Failed to get monitors. Note: Linux Wayland sessions require wlroots/wlr-screencopy protocol: {}", e)
    })?;

    let monitor = monitors.first().ok_or("No monitor found")?;
    let image_buffer = monitor.capture_image().map_err(|e| {
        format!("Failed to capture screen. If using Wayland GNOME, try running with GDK_BACKEND=x11: {}", e)
    })?;

    let dynamic_img = image::DynamicImage::ImageRgba8(image_buffer);
    process_and_save(dynamic_img, bounds)
}

#[allow(dead_code)]
// --- Shared Helper for Saving ---
fn process_and_save(dynamic_img: image::DynamicImage, bounds: Bounds) -> Result<(), String> {
    let img_width = dynamic_img.width();
    let img_height = dynamic_img.height();

    let x = bounds.x.min(img_width);
    let y = bounds.y.min(img_height);
    let w = bounds.width.min(img_width - x);
    let h = bounds.height.min(img_height - y);

    if w == 0 || h == 0 {
        return Err("Invalid crop dimensions".into());
    }

    let cropped = dynamic_img.crop_imm(x, y, w, h);

    let path = rfd::FileDialog::new()
        .set_title("Save Schedule Screenshot")
        .set_file_name("fjfi_rozvrh.png")
        .add_filter("PNG Image", &["png"])
        .save_file()
        .ok_or("File dialog cancelled")?;

    cropped
        .save_with_format(&path, ImageFormat::Png)
        .map_err(|e| format!("Failed to save cropped image: {}", e))?;

    Ok(())
}