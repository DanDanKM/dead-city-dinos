# Makes the two download packages in release\ (nothing is uploaded).
#   dead-city-dinos-web.zip  for itch.io: "This file will be played in the browser"
#   dead-city-dinos-pc.zip   for a PC: unzip, then open "Play Dead City Dinos.html" (no internet, nothing to install)
# Run after new voices or any change: powershell -ExecutionPolicy Bypass -File tools\Make-Release.ps1
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent; $out = Join-Path $root 'release'; $utf8 = New-Object Text.UTF8Encoding $false
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
New-Item -ItemType Directory -Force $out | Out-Null
$sw = [IO.File]::ReadAllText((Join-Path $root 'sw.js')); $line = ($sw -split "`n" | Where-Object { $_ -match '^const FILES' })
$files = [regex]::Matches($line, "'([^']+)'") | ForEach-Object { $_.Groups[1].Value } | Where-Object { $_ -ne './' }
$idx = [IO.File]::ReadAllText((Join-Path $root 'voice\index.json')); $keys = ($idx | ConvertFrom-Json).PSObject.Properties.Name | Where-Object { $_ -notlike 'local_*' }
$html = [IO.File]::ReadAllText((Join-Path $root 'index.html'))

function New-Pack($name) { $f = Join-Path $out $name; if (Test-Path $f) { Remove-Item $f }; [IO.Compression.ZipFile]::Open($f, 'Create') }
function Add-File($zip, $from, $as) { [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $from, $as, 'Optimal') }
function Add-Text($zip, $text, $as) { $s = $zip.CreateEntry($as, 'Optimal').Open(); $b = $utf8.GetBytes($text); $s.Write($b, 0, $b.Length); $s.Close() }

# 1. the web package: the same files as the live game
$z = New-Pack 'dead-city-dinos-web.zip'
foreach ($f in @($files) + 'sw.js') { Add-File $z (Join-Path $root $f) $f }
foreach ($k in $keys) { Add-File $z (Join-Path $root "voice\$k.mp3") "voice/$k.mp3" }
$z.Dispose()

# 2. the PC package: voices packed into one script, because a page opened from a folder may not fetch files
$sb = New-Object Text.StringBuilder; [void]$sb.Append('window.VOICE_PACK={index:' + $idx.Trim() + ',clips:{'); $first = $true
foreach ($k in $keys) { if (-not $first) { [void]$sb.Append(',') }; $first = $false; [void]$sb.Append('"' + $k + '":"' + [Convert]::ToBase64String([IO.File]::ReadAllBytes((Join-Path $root "voice\$k.mp3"))) + '"') }
[void]$sb.Append('}};')
$tag = '<script src="engine.js"></script>'
if (-not $html.Contains($tag)) { throw 'index.html has no engine.js script tag' }
$pc = $html.Replace($tag, '<script src="voice-pack.js"></script>' + "`n" + $tag)
$z = New-Pack 'dead-city-dinos-pc.zip'; $d = 'Dead City Dinos/'
foreach ($f in $files | Where-Object { $_ -notin 'index.html', 'voice/index.json', 'manifest.webmanifest', 'manifest-friend.webmanifest' }) { Add-File $z (Join-Path $root $f) ($d + $f) }
Add-Text $z $pc ($d + 'Play Dead City Dinos.html'); Add-Text $z $sb.ToString() ($d + 'voice-pack.js')
Add-Text $z @"
DEAD CITY DINOS

1. Unzip the whole folder first (right-click the zip, then Extract All).
2. Open the folder and double-click "Play Dead City Dinos". It opens in Chrome or Edge.

No internet, no sign-up, no ads, nothing to buy. Your progress is saved on this PC.
On an iPad or iPhone play it here instead: https://dandankm.github.io/dead-city-dinos/

Ride: arrow keys or WASD.  Look: mouse.  Shoot: space bar.  Quick run: Q.  Fly (once Blaze has learned it): hold F.  Open: E.
"@.Replace("`r`n", "`n").Replace("`n", "`r`n") ($d + 'READ ME.txt')
$z.Dispose()
Get-ChildItem $out -Filter *.zip | ForEach-Object { '{0}  {1:n1} MB' -f $_.Name, ($_.Length / 1MB) }
