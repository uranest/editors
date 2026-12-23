@echo off
set ROOT=%USERPROFILE%\.local\share\ura\lsp
set NODE_PATH=%ROOT%\extension\node_modules
node "%ROOT%\extension\out\server\src\server.js" --stdio
