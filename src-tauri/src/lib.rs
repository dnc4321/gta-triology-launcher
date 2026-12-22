use std::process::Command;
use tauri::AppHandle;
use tauri::Manager;

const GAME_CONFIG_FILE: &str = "gta-launcher-games.xml";

fn game_executable(game: &str) -> Result<&'static str, String> {
    match game {
        "gta3" => Ok(
            "GTA III - Definitive Edition\\Gameface\\Binaries\\Win64\\LibertyCity.exe",
        ),
        "vice-city" => Ok(
            "GTA Vice City - Definitive Edition\\Gameface\\Binaries\\Win64\\ViceCity.exe",
        ),
        "san-andreas" => Ok(
            "GTA San Andreas - Definitive Edition\\Gameface\\Binaries\\Win64\\SanAndreas.exe",
        ),
        _ => Err(format!("Unknown game selection: {game}")),
    }
}

fn launcher_directory() -> Result<std::path::PathBuf, String> {
    let launcher_path = std::env::current_exe()
        .map_err(|error| format!("Could not locate the launcher executable: {error}"))?;
    launcher_path
        .parent()
        .map(std::path::Path::to_path_buf)
        .ok_or_else(|| "Could not determine the launcher directory.".to_string())
}

fn xml_unescape(value: &str) -> String {
    value
        .replace("&amp;", "&")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&quot;", "\"")
        .replace("&apos;", "'")
}

fn xml_escape(value: &str) -> String {
    value
        .replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&apos;")
}

fn saved_game_path(game: &str) -> Result<Option<std::path::PathBuf>, String> {
    let config_path = launcher_directory()?.join(GAME_CONFIG_FILE);
    if !config_path.is_file() {
        return Ok(None);
    }

    let contents = std::fs::read_to_string(&config_path)
        .map_err(|error| format!("Could not read {}: {error}", config_path.display()))?;
    let game_start = format!(r#"<game id="{game}">"#);
    let Some(block_start) = contents.find(&game_start) else {
        return Ok(None);
    };
    let block = &contents[block_start + game_start.len()..];
    let Some(path_start) = block.find("<path>") else {
        return Ok(None);
    };
    let path_value = &block[path_start + "<path>".len()..];
    let Some(path_end) = path_value.find("</path>") else {
        return Ok(None);
    };

    Ok(Some(std::path::PathBuf::from(xml_unescape(
        &path_value[..path_end],
    ))))
}

fn save_game_path(game: &str, path: &std::path::Path) -> Result<(), String> {
    let config_path = launcher_directory()?.join(GAME_CONFIG_FILE);
    let mut contents = if config_path.is_file() {
        std::fs::read_to_string(&config_path)
            .map_err(|error| format!("Could not read {}: {error}", config_path.display()))?
    } else {
        "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<launcher>\n</launcher>\n".to_string()
    };

    let game_start = format!(r#"<game id="{game}">"#);
    let game_block_end = "</game>";
    if let Some(block_start) = contents.find(&game_start) {
        let after_start = block_start + game_start.len();
        if let Some(relative_end) = contents[after_start..].find(game_block_end) {
            let block_end = after_start + relative_end + game_block_end.len();
            contents.replace_range(
                block_start..block_end,
                &format!(
                    r#"{game_start}<path>{}</path></game>"#,
                    xml_escape(&path.to_string_lossy().to_string())
                ),
            );
        }
    } else if let Some(close) = contents.find("</launcher>") {
        let entry = format!(
            r#"  {game_start}<path>{}</path></game>"#,
            xml_escape(&path.to_string_lossy().to_string())
        );
        contents.insert_str(close, &format!("{entry}\n"));
    }

    std::fs::write(
        &config_path,
        contents,
    )
    .map_err(|error| format!("Could not write {}: {error}", config_path.display()))
}

fn resolved_game_path(game: &str) -> Result<std::path::PathBuf, String> {
    let exe_dir = launcher_directory()?;
    let default_path = exe_dir.join(game_executable(game)?);
    if default_path.is_file() {
        return Ok(default_path);
    }
    if let Some(saved_path) = saved_game_path(game)? {
        if saved_path.is_file() {
            return Ok(saved_path);
        }
    }
    Err(format!(
        "Game not found. Use LOCATE GAME."
    ))
}

#[tauri::command]
fn check_game(game: String) -> Result<bool, String> {
    Ok(resolved_game_path(&game).is_ok())
}

#[tauri::command]
fn launch_game(app: AppHandle, game: String) -> Result<(), String> {
    let exe_dir = launcher_directory()?;
    let game_path = resolved_game_path(&game)?;

    let window = app.get_webview_window("main").ok_or_else(|| {
        "Could not access the launcher window.".to_string()
    })?;
    window
        .minimize()
        .map_err(|error| format!("Could not minimize launcher: {error}"))?;

    let mut process = Command::new(&game_path)
        .current_dir(exe_dir)
        .spawn()
        .map_err(|error| format!("Could not launch {}: {error}", game_path.display()))?;

    std::thread::spawn(move || {
        let _ = process.wait();
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    });

    Ok(())
}

#[tauri::command]
fn locate_game(game: String) -> Result<Option<String>, String> {
    game_executable(&game)?;
    let exe_dir = launcher_directory()?;
    let default_path = exe_dir.join(game_executable(&game)?);
    let start_directory = default_path
        .parent()
        .filter(|path| path.is_dir())
        .unwrap_or(&exe_dir);

    let selected = rfd::FileDialog::new()
        .set_title("Select game executable")
        .add_filter("Executable", &["exe"])
        .set_directory(start_directory)
        .pick_file();

    match selected {
        Some(path) => {
            if path.is_file() {
                save_game_path(&game, &path)?;
                Ok(Some(path.to_string_lossy().into_owned()))
            } else {
                Err("Selected path is not a file.".to_string())
            }
        }
        None => Ok(None),
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![launch_game, locate_game, check_game])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
