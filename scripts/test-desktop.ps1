$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $root
New-Item -ItemType Directory -Path '.work' -Force | Out-Null
if (Get-Process -Name SensLab -ErrorAction SilentlyContinue) {throw 'Please close SensLab before testing'}
$env:SENSLAB_SMOKE='1'
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS='--remote-debugging-port=39615'
$env:WEBVIEW2_USER_DATA_FOLDER=Join-Path $root ('用户数据\smoke-'+[Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $env:WEBVIEW2_USER_DATA_FOLDER | Out-Null
$app=Start-Process -FilePath "$root\SensLab.exe" -WindowStyle Hidden -PassThru
try {
  $ready=$false
  for($attempt=0;$attempt -lt 90;$attempt++){
    Start-Sleep -Milliseconds 900
    $app.Refresh()
    if($app.HasExited){throw "early exit $($app.ExitCode)"}
    if($attempt%10 -eq 0){Write-Output "Waiting for desktop host: $($app.MainWindowTitle) $($app.Id)"}
    try {
      $check=Invoke-RestMethod -Uri 'http://127.0.0.1:39615/json/list' -TimeoutSec 1
      if ($check.url -contains 'https://app.senslab.invalid/index.html'){ $ready=$true; break }
    } catch {}
  }
  if(!$ready){throw "Desktop startup timeout $($app.MainWindowTitle)"}
  Start-Sleep -Milliseconds 500
  $app.Refresh()
  if($app.HasExited){throw "early exit $($app.ExitCode)"}
  node tests/desktop.cjs
  if($LASTEXITCODE -ne 0){throw "Desktop test failed"}
} finally {
  if(!$app.HasExited) {
    [void]$app.CloseMainWindow()
    if(!$app.WaitForExit(2200)){$app.Kill()}
  }
}

