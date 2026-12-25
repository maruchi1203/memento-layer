//! Themes the user drops into a folder: every .svg file in `themes` next to data.json.

use crate::data::data_path;
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::time::SystemTime;

/// Written when the folder is first made, so there is something to copy.
const STARTER: &str = include_str!("starter-theme.svg");
/// Larger files are skipped: they would travel to both windows on every change.
const MAX_BYTES: u64 = 2 * 1024 * 1024;

#[derive(Debug, serde::Serialize)]
pub struct ThemeFile {
    pub file: String,
    pub svg: String,
}

pub fn themes_folder() -> Result<PathBuf, String> {
    let data = data_path()?;
    Ok(data.parent().ok_or("데이터 폴더를 찾을 수 없어요.")?.join("themes"))
}

/// Every usable theme, by file name. No folder yet simply means no themes.
pub fn read_themes(dir: &Path) -> Vec<ThemeFile> {
    fingerprint(dir)
        .into_iter()
        // A file that can't be used (too large, not text) must not hide the others.
        .filter(|(path, _)| fs::metadata(path).is_ok_and(|m| m.is_file() && m.len() <= MAX_BYTES))
        .filter_map(|(path, _)| {
            let file = path.file_name()?.to_str()?.to_string();
            Some(ThemeFile { file, svg: fs::read_to_string(&path).ok()? })
        })
        .collect()
}

/// The theme files and when they were saved. Differs after one is added, removed or edited.
pub fn fingerprint(dir: &Path) -> Vec<(PathBuf, Option<SystemTime>)> {
    let Ok(entries) = fs::read_dir(dir) else { return Vec::new() };
    let mut files: Vec<_> = entries
        .flatten()
        .filter(|e| e.path().extension().is_some_and(|x| x.eq_ignore_ascii_case("svg")))
        .map(|e| (e.path(), e.metadata().and_then(|m| m.modified()).ok()))
        .collect();
    files.sort();
    files
}

/// Makes the folder with the starter theme in it. Leaves an existing folder alone,
/// because the user may have deleted the starter on purpose.
pub fn prepare(dir: &Path) -> io::Result<()> {
    if dir.is_dir() {
        return Ok(());
    }
    fs::create_dir_all(dir)?;
    fs::write(dir.join("starter.svg"), STARTER)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("memento-themes-{}-{name}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        dir
    }

    #[test]
    fn missing_folder_has_no_themes() {
        assert!(read_themes(&temp("missing")).is_empty());
    }

    #[test]
    fn prepare_writes_the_starter_only_once() {
        let dir = temp("prepare");
        prepare(&dir).unwrap();
        assert_eq!(read_themes(&dir)[0].file, "starter.svg");
        fs::remove_file(dir.join("starter.svg")).unwrap();
        prepare(&dir).unwrap();
        assert!(read_themes(&dir).is_empty());
        fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn unusable_files_are_skipped() {
        let dir = temp("skip");
        fs::create_dir_all(dir.join("folder.svg")).unwrap();
        fs::write(dir.join("b.SVG"), "<svg/>").unwrap();
        fs::write(dir.join("a.svg"), "<svg/>").unwrap();
        fs::write(dir.join("notes.txt"), "x").unwrap();
        fs::write(dir.join("broken.svg"), [0xff, 0xfe, 0x00]).unwrap();
        fs::write(dir.join("huge.svg"), vec![b' '; MAX_BYTES as usize + 1]).unwrap();
        let names: Vec<_> = read_themes(&dir).into_iter().map(|t| t.file).collect();
        assert_eq!(names, ["a.svg", "b.SVG"]);
        fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn fingerprint_changes_when_a_theme_is_saved() {
        let dir = temp("fingerprint");
        fs::create_dir_all(&dir).unwrap();
        let empty = fingerprint(&dir);
        fs::write(dir.join("a.svg"), "<svg/>").unwrap();
        let added = fingerprint(&dir);
        assert_ne!(empty, added);
        assert_eq!(added, fingerprint(&dir));
        let later = SystemTime::now() + std::time::Duration::from_secs(5);
        fs::File::options().write(true).open(dir.join("a.svg")).unwrap().set_modified(later).unwrap();
        assert_ne!(added, fingerprint(&dir));
        fs::remove_dir_all(&dir).unwrap();
    }
}
