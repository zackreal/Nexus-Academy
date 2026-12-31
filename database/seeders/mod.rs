mod demo;
mod demo_academics;
mod demo_names;
mod demo_studies;
mod reference;

use laravel::db::seeder;

pub use demo::demo;
pub use reference::reference;

/// Data dasar dan data contoh, hanya untuk pengembangan. Di server sungguhan jalankan `db:seed reference`.
#[seeder(default, without_events)]
pub async fn database() -> laravel::Result<()> {
    reference().await?;
    demo().await
}
