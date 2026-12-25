;;; ura-mode.el --- major mode for the Ura language  -*- lexical-binding: t; -*-

;; Keywords stay in sync with syntaxes/ura.tmLanguage.json.

(defconst ura-font-lock-keywords
  `(("\\_<\\(fn\\|proto\\|struct\\|enum\\|spec\\|mod\\|template\\|operator\\|pub\\|from\\|use\\|link\\|type\\)\\_>"
     . font-lock-keyword-face)
    ("\\_<\\(if\\|elif\\|else\\|while\\|for\\|in\\|break\\|continue\\|return\\|match\\|case\\|default\\|and\\|or\\|not\\|is\\|as\\)\\_>"
     . font-lock-keyword-face)
    ("\\_<\\(bool\\|i1\\|char\\|unic\\|i8\\|i16\\|i32\\|i64\\|i128\\|i256\\|u8\\|u16\\|u32\\|u64\\|u128\\|u256\\|f16\\|f32\\|f64\\|f80\\|f128\\|void\\)\\_>"
     . font-lock-type-face)
    ("\\_<\\(True\\|False\\)\\_>" . font-lock-constant-face)
    ("\\_<self\\_>" . font-lock-variable-name-face)
    ("\\_<\\(sizeof\\|typeof\\|assert\\|clean\\|isZero\\|memory_alloc\\|memory_copy\\|memory_free\\)\\_>"
     . font-lock-builtin-face)
    ("@\\(if\\|elif\\|else\\|end\\|error\\|name\\|version\\|main\\|entry\\|script\\|cmd\\|dep\\|url\\|path\\|heap\\|run\\)\\_>"
     . font-lock-preprocessor-face)
    ("\\_<\\(fn\\|proto\\)\\s-+\\([A-Za-z_][A-Za-z0-9_]*\\)"
     2 font-lock-function-name-face)
    ("\\_<\\(struct\\|enum\\|spec\\|mod\\|type\\)\\s-+\\([A-Za-z_][A-Za-z0-9_]*\\)"
     2 font-lock-type-face)
    ("\\?" . font-lock-keyword-face)))

(defvar ura-mode-syntax-table
  (let ((table (make-syntax-table)))
    (modify-syntax-entry ?/ ". 124b" table)
    (modify-syntax-entry ?* ". 23" table)
    (modify-syntax-entry ?\n "> b" table)
    (modify-syntax-entry ?\" "\"" table)
    (modify-syntax-entry ?' "\"" table)
    table)
  "Syntax table for `ura-mode'.")

;;;###autoload
(define-derived-mode ura-mode prog-mode "Ura"
  "Major mode for Ura source files."
  :syntax-table ura-mode-syntax-table
  (setq-local comment-start "// ")
  (setq-local comment-end "")
  (setq-local indent-tabs-mode nil)
  (setq-local tab-width 4)
  (setq-local font-lock-defaults '(ura-font-lock-keywords)))

;;;###autoload
(add-to-list 'auto-mode-alist '("\\.ura\\'" . ura-mode))
;;;###autoload
(add-to-list 'auto-mode-alist '("ura\\.lock\\'" . ura-mode))

(defun ura-lsp-command ()
  (or (executable-find "ura-lsp")
      (let ((unix (expand-file-name "~/.local/bin/ura-lsp"))
            (win (expand-file-name "~/.local/bin/ura-lsp.cmd")))
        (cond
         ((file-executable-p unix) unix)
         ((file-executable-p win) win)))))

(when (and (fboundp 'lsp) (ura-lsp-command))
  (add-hook 'ura-mode-hook #'lsp-deferred))

(when (fboundp 'eglot-ensure)
  (add-hook 'ura-mode-hook #'eglot-ensure)
  (with-eval-after-load 'eglot
    (add-to-list 'eglot-server-programs
                 `(ura-mode . (,(or (ura-lsp-command) "ura-lsp"))))))

(provide 'ura-mode)
;;; ura-mode.el ends here
