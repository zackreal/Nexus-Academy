use laravel::config;
use laravel::config::cors::{Allowed, Cors};
use laravel::time::ToSpan;

#[config::section]
fn cors() -> Cors {
    Cors {
        // Belum ada API untuk situs lain. Saat ada, daftarkan jalur dan asalnya satu per satu...
        paths: Vec::new(),
        methods: Allowed::Any,
        origins: Allowed::Only(Vec::new()),
        origin_patterns: Vec::new(),
        headers: Allowed::Any,
        exposed_headers: Vec::new(),
        max_age: Some(0.seconds().into()),
        credentials: false,
    }
}
