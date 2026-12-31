use laravel::db;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;
use serde_json::json;

use crate::access::{self, Permission};
use crate::audit::Entry;
use crate::models::{Room, RoomKind, User};

pub async fn index(user: Authenticated<User>) -> laravel::Result<Page> {
    let access = access::of(user.id).await?;
    access.authorize(Permission::ViewClasses)?;

    Ok(inertia::render(
        "Rooms/Index",
        props! {
            rooms => Room::query().order_by(Room::code).get().await?,
            canManage => access.authorize_university(Permission::ManageRooms).is_ok(),
        },
    ))
}

#[laravel::input(fills = Room)]
#[validate(authenticated)]
pub struct NewRoom {
    #[validate(required, max_length(30), unique(Room::code), label = "kode ruang")]
    code: String,
    kind: RoomKind,
    #[validate(min_value(1), max_value(2000), label = "kapasitas")]
    capacity: i32,
}

pub async fn store(user: Authenticated<User>, form: Valid<NewRoom>) -> laravel::Result<Redirect> {
    authorize(&user).await?;

    db::transaction(async |_| {
        let room = create!(Room { ..&*form }).await?;

        Entry::new(&user, "ruang.buat", "ruang", room.id, &room.code)
            .change(json!(null), summary(&room))
            .record()
            .await
    })
    .await?;

    inertia::flash("toast", "Ruang ditambahkan.")?;

    Ok(redirect!(index))
}

#[laravel::input(fills = Room)]
#[validate(authenticated)]
pub struct RoomForm {
    #[validate(
        required,
        max_length(30),
        unique(Room::code, ignore = route("room")),
        label = "kode ruang"
    )]
    code: String,
    kind: RoomKind,
    #[validate(min_value(1), max_value(2000), label = "kapasitas")]
    capacity: i32,
    active: bool,
}

pub async fn update(user: Authenticated<User>, mut room: Room, form: Valid<RoomForm>) -> laravel::Result<Redirect> {
    authorize(&user).await?;

    db::transaction(async |_| {
        let before = summary(&room);

        update!(room { ..&*form }).await?;

        Entry::new(&user, "ruang.ubah", "ruang", room.id, &room.code)
            .change(before, summary(&room))
            .record()
            .await
    })
    .await?;

    inertia::flash("toast", "Ruang tersimpan.")?;

    Ok(redirect!(index))
}

async fn authorize(user: &User) -> laravel::Result<()> {
    access::of(user.id).await?.authorize_university(Permission::ManageRooms)
}

fn summary(room: &Room) -> serde_json::Value {
    json!({ "kode": room.code, "jenis": room.kind, "kapasitas": room.capacity, "dipakai": room.active })
}
