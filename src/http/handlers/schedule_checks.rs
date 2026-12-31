use laravel::prelude::*;
use serde::Serialize;

use super::class_sections::MeetingInput;
use crate::academics::timetable::{Slot, Timetable};
use crate::access::{self, Permission};
use crate::models::{Room, User};

#[laravel::input]
#[validate(authenticated)]
pub struct Draft {
    academic_period_id: i64,
    class_id: Option<i64>,
    capacity: i32,
    #[validate(min_value(30), max_value(840))]
    minutes: i32,
    #[serde(default)]
    #[validate(max_items(4))]
    lecturers: Vec<i64>,
    #[serde(default)]
    #[validate(max_items(4))]
    meetings: Vec<MeetingInput>,
}

#[derive(Serialize)]
pub struct Check {
    conflicts: Vec<String>,
    suggestions: Vec<Slot>,
}

/// Pemeriksaan bentrok selagi formulir kelas diisi. Tidak menyimpan apa pun.
pub async fn store(user: Authenticated<User>, draft: Valid<Draft>) -> laravel::Result<Json<Check>> {
    access::of(user.id).await?.authorize(Permission::ManageClasses)?;

    let timetable = Timetable::load(draft.academic_period_id, draft.class_id).await?;
    let rooms = Room::query().get().await?;
    let slots: Vec<Slot> = draft.meetings.iter().map(|meeting| meeting.slot()).collect();

    Ok(Json(Check {
        conflicts: timetable.conflicts(&draft.lecturers, &slots, &rooms),
        // Pertemuan yang sedang diisi tidak dihitung terpakai, karena saran ini untuk menggantikannya...
        suggestions: timetable.free_slots(&draft.lecturers, draft.minutes, draft.capacity, &rooms, &[], 5),
    }))
}
