vim.bo.commentstring = "// %s"
vim.bo.shiftwidth = 4
vim.bo.tabstop = 4
vim.bo.softtabstop = 4
vim.bo.expandtab = true

local function uraLsp()
    if vim.fn.executable("ura-lsp") == 1 then return "ura-lsp" end
    local unix = vim.fn.expand("~/.local/bin/ura-lsp")
    if vim.fn.executable(unix) == 1 then return unix end
    local win = vim.fn.expand("~/.local/bin/ura-lsp.cmd")
    if vim.fn.executable(win) == 1 then return win end
    return nil
end

local lsp = uraLsp()
if lsp then
    vim.lsp.start({
        name = "ura-lsp",
        cmd = { lsp },
        root_dir = vim.fs.root(0, { "ura.lock", ".git" }) or vim.fn.getcwd(),
    })
end
