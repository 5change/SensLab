$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $root
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path -LiteralPath $compiler)) { throw 'Use 64-bit Windows with .NET Framework 4.8.' }
New-Item -ItemType Directory -Path '.work' -Force | Out-Null
$version = '1.0.2903.40'
$uri = "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$version/microsoft.web.webview2.$version.nupkg"
$zip = Join-Path $root '.work\webview.zip'
$hash = 'EF128016DD1E51C59178C827ED5B8AA3322C57AFA8675D930F8109505542AD74'
if (-not (Test-Path -LiteralPath $zip)) {
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    Invoke-WebRequest -Uri $uri -OutFile $zip -UseBasicParsing
}
if ((Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash -ne $hash) { throw 'WebView2 SDK checksum failed.' }
$sdk = Join-Path $root ".work\webview-$version"
if (-not (Test-Path -LiteralPath "$sdk\ready")) {
    Expand-Archive -LiteralPath $zip -DestinationPath $sdk -Force
    New-Item -ItemType File -Path "$sdk\ready" | Out-Null
}
$opts = @('/nologo','/target:winexe','/platform:x64','/codepage:65001','/optimize+',
    '/out:SensLab.exe','/win32icon:desktop\SensLab.ico',
    '/reference:System.dll','/reference:System.Core.dll','/reference:System.Drawing.dll','/reference:System.Windows.Forms.dll')
foreach ($lib in 'Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll') {
    $opts += "/reference:$sdk\lib\net462\$lib"
    $opts += "/resource:$sdk\lib\net462\$lib,$lib"
}
$opts += "/resource:$sdk\runtimes\win-x64\native\WebView2Loader.dll,WebView2Loader.dll"
foreach ($notice in 'NOTICE.txt','LICENSE.txt') { $opts += "/resource:$sdk\$notice,$notice" }
Get-ChildItem -LiteralPath desktop\ui -File -Recurse | Where-Object Extension -In '.view','.css','.js','.svg','.webp' | ForEach-Object {
    $name = $_.FullName.Substring($root.Length + 9).Replace('\','/')
    $opts += "/resource:$($_.FullName),$name"
}
& $compiler @opts desktop\SensLab.cs desktop\Mouse.cs
if ($LASTEXITCODE -ne 0) { throw 'Windows build failed.' }
Get-Item -LiteralPath 'SensLab.exe' | Select-Object FullName,Length
