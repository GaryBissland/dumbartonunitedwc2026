# Start UI Dev Server

Kill any existing process on port 5173, then start the Vite frontend dev server.

Run the following PowerShell commands:

```powershell
$proc = Get-NetTCPConnection -LocalPort 5173 -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess
if ($proc) { Stop-Process -Id $proc -Force; Write-Host "Killed process on port 5173" } else { Write-Host "No process on port 5173" }
```

Then start the dev server in the background:

```powershell
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd 'c:\gitwork\worldcupcompdu'; npm run dev" -WindowStyle Normal
```

Confirm the UI server has been started.