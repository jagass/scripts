# Pornește pachetul complet pe Windows și verifică prin WebView2 că se vede catalogul și că se deschide playerul.
$ErrorActionPreference = 'Stop'
$zip = Get-ChildItem "$PSScriptRoot\..\descarcari\*complet.zip" | Sort-Object Name | Select-Object -Last 1
New-Item -ItemType Directory -Force proba | Out-Null
Expand-Archive $zip.FullName proba\app -Force
Get-ChildItem proba\app -Recurse -File | ForEach-Object { Set-Content -Path $_.FullName -Stream Zone.Identifier -Value "[ZoneTransfer]`r`nZoneId=3" }   # ca după descărcare
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = '--remote-debugging-port=9333'
$p = Start-Process proba\app\DrameScurte\DrameScurte.exe -PassThru
function Js($potrivire, $js) {
  $t = (Invoke-RestMethod http://127.0.0.1:9333/json) | Where-Object { $_.type -eq 'page' -and $_.url -match $potrivire } | Select-Object -First 1
  if (-not $t) { return $null }
  $ws = [Net.WebSockets.ClientWebSocket]::new(); $c = [Threading.CancellationToken]::None
  $ws.ConnectAsync($t.webSocketDebuggerUrl, $c).Wait()
  $m = [Text.Encoding]::UTF8.GetBytes((@{ id = 1; method = 'Runtime.evaluate'; params = @{ expression = $js; returnByValue = $true; awaitPromise = $true } } | ConvertTo-Json -Depth 5))
  $ws.SendAsync($m, 'Text', $true, $c).Wait(); $b = [byte[]]::new(65536); $s = ''
  do { $r = $ws.ReceiveAsync($b, $c).Result; $s += [Text.Encoding]::UTF8.GetString($b, 0, $r.Count) } until ($r.EndOfMessage)
  $ws.Dispose(); ($s | ConvertFrom-Json).result.result.value
}
function Poza($n) { Add-Type -AssemblyName System.Windows.Forms, System.Drawing; $e = [Windows.Forms.Screen]::PrimaryScreen.Bounds; $i = [Drawing.Bitmap]::new($e.Width, $e.Height); [Drawing.Graphics]::FromImage($i).CopyFromScreen(0, 0, 0, 0, $i.Size); $i.Save("$PWD\proba\$n.png") }
$a = $null
foreach ($k in 1..25) { Start-Sleep 2; if ($p.HasExited) { throw "S-a inchis, cod $($p.ExitCode)" }; try { $a = Js 'drame.example' "document.title+'|'+!document.getElementById('bunvenit').hidden+'|'+!document.getElementById('cont').hidden+'|'+getComputedStyle(document.body).backgroundColor+'|'+typeof deschideTriere" } catch { }; if ($a) { break } }
Poza catalog; "Catalog: $a"
if ($a -ne 'Drame Scurte|true|true|rgb(23, 18, 27)|function') { throw 'Catalogul nu s-a incarcat corect' }
"Salvare: " + (Js 'drame.example' "(async()=>{filme['aaaaaaaaaaa']={t:'Proba',c:'C',h:'UCx',d:5400,p:Date.now(),v:1,a:1,k:Date.now()};await salveaza();await incarca();return Object.keys(filme).length})()")
Js 'drame.example' "reda('Xg6pNbuldGI')" | Out-Null
foreach ($k in 1..15) { Start-Sleep 2; try { $y = Js 'youtube.com' "location.hostname+location.pathname+'|css='+!!document.getElementById('doar-film-css')" } catch { }; if ($y -match 'css=true') { break } }
Poza player; "Player: $y"
if ($y -notmatch 'youtube.com.*css=true') { throw 'Playerul nu s-a deschis' }
$p.CloseMainWindow() | Out-Null; $p.WaitForExit(10000) | Out-Null; "Inchis normal: $($p.HasExited)"
