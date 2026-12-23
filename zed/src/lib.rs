use zed_extension_api::{self as zed, LanguageServerId, Result};

struct UraExtension;

impl zed::Extension for UraExtension {
    fn new() -> Self {
        UraExtension
    }

    fn language_server_command(
        &mut self,
        _language_server_id: &LanguageServerId,
        worktree: &zed::Worktree,
    ) -> Result<zed::Command> {
        let command = worktree
            .which("ura-lsp")
            .unwrap_or_else(|| "ura-lsp".to_string());
        Ok(zed::Command {
            command,
            args: vec![],
            env: Default::default(),
        })
    }
}

zed::register_extension!(UraExtension);
