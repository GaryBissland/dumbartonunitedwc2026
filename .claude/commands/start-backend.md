# Start Backend Server

Kill any existing process on port 4000, then start the Express backend server.

Run the following PowerShell commands:

```powershell
$proc = Get-NetTCPConnection -LocalPort 4000 -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess
if ($proc) { Stop-Process -Id $proc -Force; Write-Host "Killed process on port 4000" } else { Write-Host "No process on port 4000" }
```

Then start the backend server in the background:

```powershell
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd 'c:\gitwork\worldcupcompdu'; npm run backend" -WindowStyle Normal
```

Confirm the backend server has been started.