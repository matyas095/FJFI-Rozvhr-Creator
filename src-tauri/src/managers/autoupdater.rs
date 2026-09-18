use arboard::Clipboard;
use serde::Deserialize;
use tauri::AppHandle;
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons, MessageDialogKind};

#[derive(Deserialize, Debug)]
struct GitHubRelease {
    tag_name: String,
}

#[tauri::command]
pub async fn check_and_apply_update(app: AppHandle) -> Result<String, String> {
    const OWNER: &str = "matyas095";
    const REPO: &str = "FJFI-Rozvhr-Creator";

    let url = format!("https://api.github.com/repos/{}/{}/releases/latest", OWNER, REPO);

    let client = reqwest::Client::new();
    let res = client
        .get(&url)
        .header("User-Agent", "Tauri-Custom-Updater")
        .send()
        .await
        .map_err(|e| format!("Failed to reach GitHub API: {}", e))?;

    if !res.status().is_success() {
        return Err(format!("GitHub API returned status: {}", res.status()));
    }

    let release: GitHubRelease = res
        .json()
        .await
        .map_err(|e| format!("Failed to parse release JSON: {}", e))?;

    let current_version = app.package_info().version.to_string();
    let latest_version = if release.tag_name.as_str().starts_with('v') {
        &release.tag_name[1..]
    } else {
        &release.tag_name
    };

    if latest_version == current_version {
        return Ok("App is already up to date.".to_string());
    }

    if let Ok(mut clipboard) = Clipboard::new() {
        let _ = clipboard.set_text("https://github.com/matyas095/FJFI-Rozvhr-Creator/releases/latest");
    }

    app.dialog()
        .message(format!(
            "Nová verze ({}) je k dispozici!\n\nOdkaz ke stažení byl zkopírován do schránky.",
            latest_version
        ))
        .title("Dostupná aktualizace")
        .kind(MessageDialogKind::Info)
        .buttons(MessageDialogButtons::Ok)
        .blocking_show();

    Ok(format!(
        "Nová verze ({}) je k dispozici!",
        latest_version
    ))
}