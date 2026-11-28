//! Reading and writing backup files picked in a save/open dialog.

#[tauri::command]
pub fn write_text_file(path: String, contents: String) -> Result<(), String> {
    std::fs::write(path, contents).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn read_text_file(path: String) -> Result<String, String> {
    let meta = std::fs::metadata(&path).map_err(|e| e.to_string())?;
    // Backups are small; refuse anything that clearly isn't one.
    if meta.len() > 20 * 1024 * 1024 {
        return Err("file too large".into());
    }
    std::fs::read_to_string(path).map_err(|e| e.to_string())
}
