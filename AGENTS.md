# Laravel for Rust Application

This is a full-stack Laravel for Rust application with an Inertia + React + TypeScript + Tailwind frontend.

## Project Layout

- `src/app.rs` — Application configuration (`Application::configure()`), migrations, auth, routing, and middleware.
- `src/routes/` — Route definitions (`web.rs`, `api.rs`, `channels.rs`).
- `src/http/handlers/` — Request handlers organized by resource.
- `src/http/middleware/` — Application middleware (including `HandleInertiaRequests`).
- `src/models/` — Database models and factories.
- `src/config/` — Application configuration structs.
- `src/console/` — Console commands.
- `src/events/` & `src/listeners/` — Application events and listeners.
- `database/migrations/` — Database migrations.
- `resources/js/pages/` — Inertia React page components.
- `tests/` — Feature and direct component tests (`#[laravel::test]`).

## NEXUS rules

- User-facing text is Indonesian; code identifiers are English. Do not use em dashes in user-facing text.
- National rules live in `src/academics/national.rs` and must never be editable in the app. Campus rules live in `src/academics/policy.rs` and are versioned.
- Every handler authorizes on the server through `access::of(user.id)`. Limit student queries with `access::visible_students(&user)`; records out of reach answer 404.
- Sensitive changes write an `audit::Entry` inside the same transaction.
- `audit_logs`, `campus_policies`, `student_status_histories`, and `attendance_corrections` are append-only, enforced by database triggers.
- Every class change locks its academic period first (`class_sections::open_period`), then checks conflicts with `Timetable`. Room overlaps are also rejected by the `class_meetings_room_free` constraint; lecturer overlaps rely on the lock.
- Published curricula never change; copy them into a new draft. Prerequisites must sit in an earlier semester, which also rules out cycles.
- Study plan changes lock in one order: academic period (shared), student row, then class rows by id. Class edits take the period lock exclusively, so the two never interleave.
- `class_enrollments` holds seats and participants; `study_plan_items` is only the student's selection. An approved plan keeps its seats until its replacement is approved.
- Submitting a plan secures seats class by class (`study_plan_submissions::secure`). If a class is full and its backup does not fit, the plan stays a draft but keeps the seats it got; it becomes `Diajukan` only when every class has one. A draft can therefore hold `Dipesan` seats, and removing the class releases them.
- Routes that change grades or access sit behind `confirm_identity`, which answers with a `confirmation` error instead of redirecting. `ConfirmIdentity.tsx` asks for the password in place and replays the request, so unsaved input survives. In tests, add `.password_confirmed()`.
- Study plan writes go through `limit_plan_changes` (30 a minute per account).
- Lecturers fill grades from the first day of classes, so coursework can be entered as it happens, until the grading window ends. Sending is limited to the grading window. Every saved change is audited.
- Cross-origin access is closed in `src/config/cors.rs`. Open exact paths and origins only when a real API needs them.
- Attendance is open only while the class's grade sheet is `Terbuka`. Recording, correcting, and deleting all lock the class row first. Changing a saved meeting always needs a reason, and only the last meeting can be deleted so numbers stay gapless.
- `attendance_records` point to the student, not the enrollment, so history survives study plan changes. Recaps count current participants only, from `attendance::tallies`.
- `final_grades` changes only when a program locks a class or a correction is approved. Lecturers never write it directly.
- Compare date windows with `Institution::today()`, never the server date.
- Limit program-owned data with `access.program_ids(permission)` or `access.authorize_program(permission, id)`.
- Use the design tokens in `resources/css/nexus.css` (`--sela`, `--tepi`, `--pinggir`, colors) instead of loose values.

## Commands

- Run tests: `cargo test` (filter by name, e.g. `cargo test posts`)
- Run app commands: `laravel <command>` (e.g. `laravel route:list`, `laravel list`, `laravel migrate`), or `cargo run -- <command>` if the `laravel` CLI is not installed
- Lint Rust: `cargo clippy --all-targets`
- Format Rust: `cargo fmt`
- Typecheck frontend: `npm run types:check`
- Lint/format frontend: `npm run check` / `npm run check:fix`
- Build frontend assets: `npm run build` (or `npm run build:ssr` for SSR)

## Conventions

- Check the installed framework docs first. Never guess Laravel for Rust APIs from Laravel PHP or other Rust frameworks—use the `writing-laravel-rust-apps` skill to locate and read the exact Markdown docs for the installed `laravel-rust` version.
- Check sibling files before adding new code and match the application's existing patterns. Be disciplined about creating new folders—organize cleanly by domain, keep a model's factory and policy in the same file as the model, and group small sets of events or listeners together rather than splitting every type into its own file.
- Keep handlers lean and resource-oriented, using standard CRUD actions (`index`, `show`, `create`, `store`, `edit`, `update`, `destroy`). When an operation doesn't fit those verbs, create a focused sub-resource handler module rather than adding custom verb functions to an existing resource.
- Write expressive, direct, idiomatic Rust. Favor clear domain names, short cohesive functions, and shallow structure over layers of indirection (no speculative repositories or abstract wrappers). Use comments sparingly—only for a non-obvious *why*, never to narrate what the code does.
- Keep tests straightforward and focused on app behavior. Write HTTP feature tests (`app.get`, `app.post`, etc.) with subsystem fakes (`queue::fake`, `mail::fake`, etc.), and test jobs, listeners, and scheduled logic directly in their own test files. Verify changes with real tests rather than throwaway scripts, and do not test framework behavior itself.

## Skills

Load the relevant skill under `.agents/skills/` when working on these areas:

- `writing-laravel-rust-apps` — Locating version-matched framework docs, application structure, resource handlers, action functions, and Rust style.
- `database-and-models` — Models, typed queries, relationships, forward-only migrations, schema builder, and factories.
- `validation-and-input` — Typed request bodies (`Valid<T>`), query structs (`Query<T>`), authorization hooks, and custom rules.
- `auth-and-authorization` — Session/request authentication, two-factor authentication, personal access tokens, password confirmation, auth pages, `#[policy]` structs, and permission checks.
- `queues-and-workflows` — Queued jobs, durable workflows, events, listeners, and scheduled tasks.
- `ai-sdk` — AI agents, tools, structured output, streaming chat, conversations, embeddings, media generation, classification, and AI fakes.
- `testing-laravel-rust-apps` — Writing feature tests, database/factory/seeder setup, faking subsystems, and testing jobs and scheduled code directly.
- `inertia-frontend` — Building Inertia v3 + React + TypeScript pages, forms, shared props, and Vite Plus assets.
- `upgrading-laravel-rust` — Upgrading `laravel-rust` to the latest release and applying applicable changes from the bundled `docs/upgrade.md`.
