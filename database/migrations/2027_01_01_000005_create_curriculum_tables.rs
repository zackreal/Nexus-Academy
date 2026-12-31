use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("courses", |table| {
            table.id();
            // Kosong berarti mata kuliah milik universitas...
            table.foreign_id("study_program_id").nullable().constrained().restrict_on_delete();
            table.string("code").length(20).unique();
            table.string("name");
            table.integer("credits");
            table.enumeration("delivery", ["kuliah", "bimbingan"]).default("kuliah");
            table.timestamps();
        })
        .await?;

    tx.schema()
        .create("curricula", |table| {
            table.id();
            table.foreign_id("study_program_id").constrained().restrict_on_delete();
            table.string("name").length(100);
            table.integer("start_year");
            table.integer("elective_credits").default(0);
            table.enumeration("status", ["draf", "berlaku"]).default("draf");
            table.timestamps();

            table.unique(["study_program_id", "start_year"]);
        })
        .await?;

    tx.schema()
        .create("curriculum_courses", |table| {
            table.id();
            table.foreign_id("curriculum_id").references("curricula").cascade_on_delete();
            table.foreign_id("course_id").constrained().restrict_on_delete();
            table.integer("semester");
            table.enumeration("kind", ["wajib_nasional", "wajib_prodi", "pilihan"]);
            table.timestamps();

            table.unique(["curriculum_id", "course_id"]);
            table.unique(["id", "curriculum_id"]);
        })
        .await?;

    tx.schema()
        .create("course_prerequisites", |table| {
            table.id();
            table.foreign_id("curriculum_id").references("curricula").cascade_on_delete();
            table.foreign_id("curriculum_course_id");
            table.foreign_id("prerequisite_id");
            table.timestamps();

            table.unique(["curriculum_course_id", "prerequisite_id"]);
        })
        .await?;

    for statement in [
        "alter table courses add constraint courses_credits check (credits between 1 and 20)",
        "alter table curricula add constraint curricula_values check (start_year between 1950 and 2200 and elective_credits between 0 and 144)",
        "alter table curriculum_courses add constraint curriculum_courses_semester check (semester between 1 and 14)",
        "alter table course_prerequisites add constraint course_prerequisites_not_itself check (curriculum_course_id <> prerequisite_id)",
        // Prasyarat selalu berasal dari kurikulum yang sama...
        "alter table course_prerequisites add foreign key (curriculum_course_id, curriculum_id) \
         references curriculum_courses (id, curriculum_id) on delete cascade",
        "alter table course_prerequisites add foreign key (prerequisite_id, curriculum_id) \
         references curriculum_courses (id, curriculum_id) on delete cascade",
    ] {
        tx.query(statement).statement().await?;
    }

    Ok(())
}
