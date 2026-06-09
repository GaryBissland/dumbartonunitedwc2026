# Start Full Dev Environment

Kill any existing processes on ports 5173 (Vite UI) and 4000 (Express backend), run `npm install` to ensure dependencies are up to date, then start both servers silently in the background.

Run the following PowerShell commands:

```powershell
# Kill UI process on 5173
$proc5173 = Get-NetTCPConnection -LocalPort 5173 -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess
if ($proc5173) { Stop-Process -Id $proc5173 -Force; Write-Host "Killed process on port 5173" } else { Write-Host "No process on port 5173" }

# Kill backend process on 4000
$proc4000 = Get-NetTCPConnection -LocalPort 4000 -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess
if ($proc4000) { Stop-Process -Id $proc4000 -Force; Write-Host "Killed process on port 4000" } else { Write-Host "No process on port 4000" }
```

Then run `npm install` to ensure all dependencies and native bindings are correct for this platform:

```powershell
Set-Location 'c:\gitwork\worldcupcompdu'; npm install
```

Then launch both servers in the background with output redirected to log files (no popup windows):

```powershell
Start-Process -FilePath "powershell" -ArgumentList "-NonInteractive", "-Command", "cd 'c:\gitwork\worldcupcompdu'; npm run dev *> C:\gitwork\worldcupcompdu\vite.log 2>&1" -WindowStyle Hidden
Start-Process -FilePath "powershell" -ArgumentList "-NonInteractive", "-Command", "cd 'c:\gitwork\worldcupcompdu'; npm run backend *> C:\gitwork\worldcupcompdu\backend.log 2>&1" -WindowStyle Hidden
```

Wait 8 seconds, then confirm both servers have started by checking ports and log output:

```powershell
Start-Sleep -Seconds 8
Get-NetTCPConnection -LocalPort 5173 -State Listen -ErrorAction SilentlyContinue | Select-Object LocalPort, State
Get-NetTCPConnection -LocalPort 4000 -State Listen -ErrorAction SilentlyContinue | Select-Object LocalPort, State
Get-Content C:\gitwork\worldcupcompdu\vite.log -ErrorAction SilentlyContinue | Select-Object -Last 5
Get-Content C:\gitwork\worldcupcompdu\backend.log -ErrorAction SilentlyContinue | Select-Object -Last 5
```

Confirm both servers have been started: UI at http://localhost:5173 and backend at http://localhost:4000.
