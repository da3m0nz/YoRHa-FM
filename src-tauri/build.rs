fn main() {
    // The Last.fm secret is compiled in from the environment (see src/lastfm.rs).
    println!("cargo:rerun-if-env-changed=LASTFM_API_SECRET");
    tauri_build::build()
}
