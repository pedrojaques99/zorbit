# Restarts the built app and saves a picture of its window, without touching the screen
# (PrintWindow renders the window into a bitmap; nothing is clicked or focused).
#   pwsh scripts/shot.ps1 [-Out shot.png] [-Build] [-Device 1532:011b]
param([string]$Out = "$PSScriptRoot\..\out\shot.png", [switch]$Build, [int]$Wait = 4, [string]$Device = '', [int]$Settle = 3000)
$ErrorActionPreference = 'Stop'
$root = Resolve-Path "$PSScriptRoot\.."
if ($Build) { Push-Location $root; npx electron-vite build | Out-Null; Pop-Location }

# Only the instances of THIS app (their command line points at this folder).
Get-CimInstance Win32_Process -Filter "Name='electron.exe'" |
  Where-Object { $_.CommandLine -like "*$root*" -or $_.ExecutablePath -like "$root*" } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }

$exe = Join-Path $root 'node_modules\electron\dist\electron.exe'
$env:ORBIT_DEVICE = $Device
$p = Start-Process -FilePath $exe -ArgumentList "`"$root`"" -WorkingDirectory $root -PassThru
$h = [IntPtr]::Zero
for ($i = 0; $i -lt $Wait * 4 -and $h -eq [IntPtr]::Zero; $i++) {
  Start-Sleep -Milliseconds 250
  $h = (Get-Process electron -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowTitle -eq 'orbit-mouse' } | Select-Object -First 1).MainWindowHandle
  if ($null -eq $h) { $h = [IntPtr]::Zero }
}
if ($h -eq [IntPtr]::Zero) { throw 'window did not appear' }
Start-Sleep -Milliseconds $Settle # let React render (a cold start with Tailwind takes ~2 s)

Add-Type -AssemblyName System.Drawing
Add-Type @'
using System; using System.Runtime.InteropServices;
public static class OrbitShot { [StructLayout(LayoutKind.Sequential)] public struct R { public int L, T, Rt, B; }
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out R r);
  [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr dc, uint f); }
'@
$r = New-Object OrbitShot+R
[OrbitShot]::GetWindowRect($h, [ref]$r) | Out-Null
$bmp = New-Object System.Drawing.Bitmap ($r.Rt - $r.L), ($r.B - $r.T)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$dc = $g.GetHdc(); [OrbitShot]::PrintWindow($h, $dc, 2) | Out-Null; $g.ReleaseHdc($dc)
$bmp.Save($Out)
"$Out (pid $($p.Id))"
