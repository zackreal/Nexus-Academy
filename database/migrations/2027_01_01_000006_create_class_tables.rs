use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("academic_periods", |table| {
            table.id();
            table.integer("start_year");
            table.enumeration("term", ["ganjil", "genap", "antara"]);
            table.enumeration("status", ["persiapan", "berjalan", "selesai"]).default("persiapan");
            table.date("study_plan_starts_on");
            table.date("study_plan_ends_on");
            table.date("classes_start_on");
            table.date("classes_end_on");
            table.date("grading_starts_on");
            table.date("grading_ends_on");
            table.timestamps();

            table.unique(["start_year", "term"]);
        })
        .await?;

    tx.schema()
        .create("rooms", |table| {
            table.id();
            table.string("code").length(30).unique();
            table.enumeration("kind", ["kelas", "laboratorium"]).default("kelas");
            table.integer("capacity");
            table.boolean("active").default(true);
            table.timestamps();
        })
        .await?;

    tx.schema()
        .create("class_sections", |table| {
            table.id();
            table.foreign_id("academic_period_id").constrained().restrict_on_delete();
            table.foreign_id("study_program_id").constrained().restrict_on_delete();
            table.foreign_id("course_id").constrained().restrict_on_delete();
            table.string("section").length(2);
            table.integer("capacity");
            table.enumeration("status", ["draf", "terbit"]).default("draf");
            table.timestamps();

            table.unique(["academic_period_id", "course_id", "section"]);
            table.unique(["id", "academic_period_id"]);
            table.index(["academic_period_id", "study_program_id"]);
        })
        .await?;

    tx.schema()
        .create("class_lecturers", |table| {
            table.id();
            table.foreign_id("class_section_id").constrained().cascade_on_delete();
            table.foreign_id("lecturer_id").constrained().restrict_on_delete();
            // Urutan pertama adalah koordinator...
            table.integer("position");
            table.timestamps();

            table.unique(["class_section_id", "lecturer_id"]);
        })
        .await?;

    tx.schema()
        .create("class_meetings", |table| {
            table.id();
            table.foreign_id("class_section_id");
            table.foreign_id("academic_period_id");
            table.foreign_id("room_id").nullable().constrained().restrict_on_delete();
            table.integer("day");
            table.integer("starts_at");
            table.integer("ends_at");
            table.timestamps();

            table.index(["class_section_id"]);
        })
        .await?;

    for statement in [
        "create unique index academic_periods_one_running on academic_periods (status) where status = 'berjalan'",
        "alter table academic_periods add constraint academic_periods_dates check ( \
         study_plan_starts_on <= study_plan_ends_on and classes_start_on < classes_end_on \
         and grading_starts_on <= grading_ends_on and study_plan_starts_on < classes_start_on \
         and study_plan_ends_on < classes_end_on and grading_starts_on > classes_start_on \
         and grading_ends_on >= classes_end_on)",
        "alter table rooms add constraint rooms_capacity check (capacity between 1 and 2000)",
        "alter table class_sections add constraint class_sections_capacity check (capacity between 1 and 2000)",
        "alter table class_meetings add foreign key (class_section_id, academic_period_id) \
         references class_sections (id, academic_period_id) on delete cascade",
        // Menit dihitung dari tengah malam, hari 1 adalah Senin...
        "alter table class_meetings add constraint class_meetings_time \
         check (day between 1 and 6 and starts_at >= 0 and ends_at <= 1440 and starts_at < ends_at)",
        "alter table class_meetings add constraint class_meetings_room_free exclude using gist ( \
         int8range(academic_period_id, academic_period_id, '[]') with &&, \
         int8range(room_id, room_id, '[]') with &&, \
         int4range(day * 1440 + starts_at, day * 1440 + ends_at) with &&) where (room_id is not null)",
    ] {
        tx.query(statement).statement().await?;
    }

    Ok(())
}
