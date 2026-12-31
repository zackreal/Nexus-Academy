use laravel::prelude::*;
use serde::Serialize;

use crate::models::{ClassLecturer, ClassSection, Room};

/// Lama tatap muka per SKS yang lazim dipakai. Hanya untuk mengisi jam selesai otomatis, bukan batas.
pub const MINUTES_PER_CREDIT: i32 = 50;
pub const OPENS_AT: i32 = 7 * 60;
pub const CLOSES_AT: i32 = 21 * 60;

const DAYS: [&str; 6] = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
/// Saran slot hanya memakai jam kerja Senin sampai Jumat.
const SUGGESTED_DAYS: i32 = 5;
const SUGGESTED_UNTIL: i32 = 18 * 60;
const SUGGESTED_STEP: usize = 30;

#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
pub struct Slot {
    pub day: i32,
    pub starts_at: i32,
    pub ends_at: i32,
    pub room_id: Option<i64>,
}

impl Slot {
    pub fn overlaps(&self, other: &Slot) -> bool {
        self.day == other.day && self.starts_at < other.ends_at && other.starts_at < self.ends_at
    }

    pub fn label(&self) -> String {
        format!(
            "{} {} sampai {}",
            DAYS[(self.day - 1).clamp(0, 5) as usize],
            clock(self.starts_at),
            clock(self.ends_at)
        )
    }
}

pub fn clock(minutes: i32) -> String {
    format!("{:02}.{:02}", minutes / 60, minutes % 60)
}

struct Booking {
    class: String,
    slot: Slot,
    lecturers: Vec<(i64, String)>,
}

/// Semua pertemuan dalam satu periode, dipakai untuk mencari bentrok dan slot kosong.
pub struct Timetable {
    bookings: Vec<Booking>,
}

impl Timetable {
    /// `except` adalah kelas yang sedang diubah, supaya tidak dianggap bentrok dengan dirinya sendiri.
    pub async fn load(period_id: i64, except: Option<i64>) -> laravel::Result<Timetable> {
        let classes = ClassSection::query()
            .filter(ClassSection::academic_period_id.eq(period_id))
            .with((
                ClassSection::course,
                ClassSection::meetings,
                ClassSection::lecturers.with(ClassLecturer::lecturer),
            ))
            .get()
            .await?;
        let bookings = classes
            .iter()
            .filter(|class| Some(class.id) != except)
            .flat_map(|class| {
                class.meetings.iter().map(|meeting| Booking {
                    class: class.label(),
                    slot: meeting.slot(),
                    lecturers: class
                        .lecturers
                        .iter()
                        .map(|row| (row.lecturer_id, row.lecturer.name.clone()))
                        .collect(),
                })
            })
            .collect();

        Ok(Timetable { bookings })
    }

    pub fn conflicts(&self, lecturers: &[i64], slots: &[Slot], rooms: &[Room]) -> Vec<String> {
        let mut found = Vec::new();

        for (index, slot) in slots.iter().enumerate() {
            if slots[..index].iter().any(|other| slot.overlaps(other)) {
                found.push(format!("Dua pertemuan kelas ini bertumpuk pada {}.", slot.label()));
            }

            for booking in self.bookings.iter().filter(|booking| slot.overlaps(&booking.slot)) {
                if let Some(room) = rooms
                    .iter()
                    .find(|room| slot.room_id == Some(room.id) && booking.slot.room_id == slot.room_id)
                {
                    found.push(format!(
                        "Ruang {} dipakai {} pada {}.",
                        room.code,
                        booking.class,
                        booking.slot.label()
                    ));
                }
                for (_, name) in booking.lecturers.iter().filter(|(id, _)| lecturers.contains(id)) {
                    found.push(format!(
                        "{name} mengajar {} pada {}.",
                        booking.class,
                        booking.slot.label()
                    ));
                }
            }
        }

        found
    }

    /// Slot tanpa bentrok, paling banyak satu per hari. `rooms` adalah ruang yang boleh dipakai.
    pub fn free_slots(
        &self,
        lecturers: &[i64],
        minutes: i32,
        capacity: i32,
        rooms: &[Room],
        taken: &[Slot],
        limit: usize,
    ) -> Vec<Slot> {
        let mut rooms: Vec<&Room> = rooms
            .iter()
            .filter(|room| room.active && room.capacity >= capacity)
            .collect();
        rooms.sort_by_key(|room| (room.capacity, room.id));

        (1..=SUGGESTED_DAYS)
            .filter_map(|day| {
                (OPENS_AT..=SUGGESTED_UNTIL - minutes)
                    .step_by(SUGGESTED_STEP)
                    .find_map(|starts_at| {
                        let slot = |room_id| Slot {
                            day,
                            starts_at,
                            ends_at: starts_at + minutes,
                            room_id,
                        };

                        if taken.iter().any(|other| other.overlaps(&slot(None))) {
                            return None;
                        }

                        rooms
                            .iter()
                            .map(|room| slot(Some(room.id)))
                            .find(|slot| self.is_free(lecturers, slot))
                    })
            })
            .take(limit)
            .collect()
    }

    fn is_free(&self, lecturers: &[i64], slot: &Slot) -> bool {
        self.bookings
            .iter()
            .filter(|booking| slot.overlaps(&booking.slot))
            .all(|booking| {
                booking.slot.room_id != slot.room_id && booking.lecturers.iter().all(|(id, _)| !lecturers.contains(id))
            })
    }
}
