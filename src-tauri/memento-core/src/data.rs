//! data.json, the one file the wallpaper, the panel and the MCP server share.
//! The format is defined by src/lib/data.ts; these structs mirror it.

use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};
use std::fs;
use std::io::ErrorKind;
use std::path::{Path, PathBuf};

// Each struct keeps fields it doesn't know in `extra`, so a write from an older
// build never drops what a newer one saved.

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AppData {
    pub version: u32,
    pub profile: Option<Profile>,
    #[serde(default)]
    pub memos: Vec<Memo>,
    #[serde(flatten)]
    pub extra: Map<String, Value>,
}

impl Default for AppData {
    fn default() -> Self {
        Self { version: 1, profile: None, memos: Vec::new(), extra: Map::new() }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Profile {
    /// "YYYY-MM-DD"
    pub birth_date: String,
    pub target_age: i32,
    #[serde(flatten)]
    pub extra: Map<String, Value>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Memo {
    pub id: String,
    pub title: String,
    /// "YYYY-MM-DD". Start and end are always set together, or not at all.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub start: Option<String>,
    /// "YYYY-MM-DD", inclusive.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub end: Option<String>,
    pub color: String,
    #[serde(flatten)]
    pub extra: Map<String, Value>,
}

/// MEMENTO_DATA if set, else com.mementolayer.app/data.json in the user's data folder:
/// %APPDATA%, ~/Library/Application Support or ~/.local/share.
/// Asks the system for the folder instead of reading the APPDATA variable, because
/// some AI clients start their servers with a reduced environment.
pub fn data_path() -> Result<PathBuf, String> {
    if let Some(p) = std::env::var_os("MEMENTO_DATA") {
        return Ok(p.into());
    }
    let dir = dirs::data_dir().ok_or("데이터 폴더를 찾을 수 없어요.")?;
    Ok(dir.join("com.mementolayer.app").join("data.json"))
}

/// No file yet means empty data. A damaged file is an error, unlike in parseData (TS):
/// treating it as empty here would let the next add_memo overwrite every memo.
pub fn read(path: &Path) -> Result<AppData, String> {
    match fs::read_to_string(path) {
        Ok(text) => serde_json::from_str(&text).map_err(|e| format!("data.json을 읽을 수 없어요: {e}")),
        Err(e) if e.kind() == ErrorKind::NotFound && folder_exists(path) => Ok(AppData::default()),
        Err(e) if e.kind() == ErrorKind::NotFound => Err(NO_FOLDER.into()),
        Err(e) => Err(format!("data.json을 읽을 수 없어요: {e}")),
    }
}

/// Writes a temp file and renames it, so a reader never sees half a file.
///
/// Never creates the folder. Claude Desktop is an MSIX app, and Windows redirects an
/// %APPDATA% folder made by it (or by the servers it starts) to a private copy that the
/// wallpaper can't see. Inside a folder that already exists, writes reach the real file.
pub fn write_text(path: &Path, json: &str) -> Result<(), String> {
    if !folder_exists(path) {
        return Err(NO_FOLDER.into());
    }
    // The process id keeps two writers (the app and a server) off the same temp file.
    let tmp = path.with_extension(format!("json.{}.tmp", std::process::id()));
    let result = fs::write(&tmp, json).and_then(|()| fs::rename(&tmp, path));
    if result.is_err() {
        let _ = fs::remove_file(&tmp);
    }
    result.map_err(|e| format!("data.json에 저장할 수 없어요: {e}"))
}

const NO_FOLDER: &str = "데이터 폴더가 없어요. Memento Layer 앱을 먼저 실행해서 생년월일을 저장해 주세요.";

fn folder_exists(path: &Path) -> bool {
    path.parent().is_some_and(Path::is_dir)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;
    use std::path::PathBuf;

    /// A path of its own per test, so parallel tests don't meet. Nothing is created yet.
    fn temp(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("memento-core-{}-{name}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        dir
    }

    #[test]
    fn missing_folder_is_an_error_and_is_not_created() {
        let dir = temp("no-folder");
        let path = dir.join("data.json");
        assert!(read(&path).unwrap_err().contains("Memento Layer"));
        assert!(write_text(&path, "{}").is_err());
        assert!(!dir.exists());
    }

    #[test]
    fn missing_file_in_existing_folder_is_empty_data() {
        let dir = temp("no-file");
        fs::create_dir_all(&dir).unwrap();
        let data = read(&dir.join("data.json")).unwrap();
        assert!(data.profile.is_none());
        assert!(data.memos.is_empty());
        fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn damaged_file_is_an_error() {
        let dir = temp("damaged");
        fs::create_dir_all(&dir).unwrap();
        let path = dir.join("data.json");
        fs::write(&path, "{oops").unwrap();
        assert!(read(&path).unwrap_err().contains("data.json"));
        assert_eq!(fs::read_to_string(&path).unwrap(), "{oops");
        fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn unknown_fields_survive_a_round_trip() {
        let dir = temp("round-trip");
        fs::create_dir_all(&dir).unwrap();
        let path = dir.join("data.json");
        let src = r##"{"version":1,"theme":"dark","profile":{"birthDate":"1998-03-02","targetAge":80,"note":"x"},"memos":[{"id":"a","title":"t","color":"#4f8cff","pinned":true}]}"##;
        fs::write(&path, src).unwrap();

        let data = read(&path).unwrap();
        assert_eq!(data.profile.as_ref().unwrap().target_age, 80);
        write_text(&path, &serde_json::to_string(&data).unwrap()).unwrap();

        let json = |s: &str| serde_json::from_str::<serde_json::Value>(s).unwrap();
        assert_eq!(json(&fs::read_to_string(&path).unwrap()), json(src));
        // The temp file was renamed away, not left behind.
        assert_eq!(fs::read_dir(&dir).unwrap().count(), 1);
        fs::remove_dir_all(&dir).unwrap();
    }
}
