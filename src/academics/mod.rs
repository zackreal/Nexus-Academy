pub mod attendance;
pub mod curriculum;
pub mod grading;
pub mod national;
mod policy;
pub mod results;
pub mod study_plan;
pub mod timetable;

pub use policy::{CampusRules, CreditTier, GradeStep, RepeatRule, credit_limit};
