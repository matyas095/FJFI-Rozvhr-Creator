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
#[allow(unused_variables)]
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
    let monitor = monitors.get(0).ok_or("No monitor found")?;
    let image_buffer = monitor.capture_image().map_err(|e| format!("Capture failed: {}", e))?;

    let dynamic_img = image::DynamicImage::ImageRgba8(image_buffer);
    process_and_save(dynamic_img, bounds)
}

// --- Linux Implementation ---
#[cfg(target_os = "linux")]
fn linux_save_crop(bounds: Bounds) -> Result<(), String> {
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
fn process_and_save(dynamic_img: image::DynamicImage, bounds: Bounds) -> Result<(), String> {
    let img_width = dynamic_img.width();
    let img_height = dynamic_img.height();

    let x = if bounds.x < img_width { bounds.x } else { img_width };
    let y = if bounds.y < img_height { bounds.y } else { img_height };

    let max_w = img_width - x;
    let w = if bounds.width < max_w { bounds.width } else { max_w };

    let max_h = img_height - y;
    let h = if bounds.height < max_h { bounds.height } else { max_h };

    if w == 0 || h == 0 {
        return Err("Invalid crop dimensions".into());
    }

    let cropped = dynamic_img.crop_imm(x, y, w, h);

    let path = rfd::FileDialog::new()
        .set_title("Save Schedule Screenshot")
        .set_file_name("fjfi_rozvrh.png")
        .add_filter("PNG Image", &["png".to_string()])
        .save_file()
        .ok_or("File dialog cancelled")?;

    cropped
        .save_with_format(path, ImageFormat::Png)
        .map_err(|e| format!("Failed to save cropped image: {}", e))?;

    Ok(())
}