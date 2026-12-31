use laravel::config::Section;

#[derive(Debug, Clone, Section)]
pub struct Security {
    #[env("LOCAL_SKIP_TWO_FACTOR", default = false)]
    pub skip_two_factor_locally: bool,
}
