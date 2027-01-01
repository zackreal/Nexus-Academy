use laravel::db;
use laravel::inertia;
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::validation::invalid;
use serde_json::json;

use super::grade_sheets::{open_sheet, title};
use crate::academics::grading::{components, teaching_position};
use crate::audit::Entry;
use crate::models::{AssessmentComponent, AssessmentScore, ClassSection, User};

#[laravel::input]
pub struct ComponentInput {
    id: Option<i64>,
    #[validate(required, max_length(40), label = "nama komponen")]
    name: String,
    #[validate(min_value(1), max_value(100), label = "bobot")]
    weight: i32,
}

#[laravel::input]
#[validate(authenticated)]
pub struct Composition {
    #[validate(required, max_items(10), label = "komponen")]
    components: Vec<ComponentInput>,
}

pub async fn update(
    user: Authenticated<User>,
    class_section: ClassSection,
    form: Valid<Composition>,
) -> laravel::Result<Redirect> {
    laravel::abort_unless(teaching_position(user.id, class_section.id).await?.is_some(), 404)?;

    let total: i32 = form.components.iter().map(|part| part.weight).sum();
    if total != 100 {
        invalid!(components => format!("Jumlah bobot harus 100%, sekarang {total}%."));
    }

    db::transaction(async |_| {
        open_sheet(&class_section).await?;
        let existing = components(class_section.id).await?;

        for part in &existing {
            if form.components.iter().any(|input| input.id == Some(part.id)) {
                continue;
            }
            if AssessmentScore::query()
                .filter(AssessmentScore::assessment_component_id.eq(part.id))
                .exists()
                .await?
            {
                invalid!(components => format!("{} sudah punya nilai. Kosongkan nilainya dulu sebelum menghapusnya.", part.name));
            }
            AssessmentComponent::query()
                .filter(AssessmentComponent::id.eq(part.id))
                .delete()
                .await?;
        }

        for (input, position) in form.components.iter().zip(1..) {
            match input.id {
                Some(id) => {
                    let Some(part) = existing.iter().find(|part| part.id == id) else {
                        invalid!(components => "Susunan komponen baru saja berubah. Muat ulang halaman.");
                    };
                    let mut part = part.clone();
                    update!(part { name: &input.name, weight: input.weight, position }).await?;
                }
                None => {
                    create!(AssessmentComponent {
                        class_section_id: class_section.id,
                        name: &input.name,
                        weight: input.weight,
                        position,
                    })
                    .await?;
                }
            }
        }

        let describe = |parts: &[AssessmentComponent]| {
            parts
                .iter()
                .map(|part| json!({ "komponen": part.name, "bobot": part.weight }))
                .collect::<Vec<_>>()
        };
        let (before, after) = (describe(&existing), describe(&components(class_section.id).await?));
        if before != after {
            Entry::new(
                &user,
                "nilai.ubah_komponen",
                "nilai",
                class_section.id,
                title(&class_section).await?,
            )
            .change(json!(before), json!(after))
            .record()
            .await?;
        }

        Ok(())
    })
    .await?;

    inertia::flash("toast", "Komponen nilai tersimpan.")?;

    Ok(Redirect::back())
}
