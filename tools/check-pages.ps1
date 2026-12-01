# Renders each page in headless Edge and reports cards, letter-group tiles, silent tiles and console errors.
$e = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
$ud = Join-Path $env:TEMP "kbedge"
$dom = Join-Path $env:TEMP "kb-dom.html"
$log = Join-Path $env:TEMP "kb-edge.log"
foreach ($p in 'alphabet', 'sightwords', 'three-letter', 'four-letter', 'big-words', 'sentences', 'characters') {
  $args = @("--headless", "--disable-gpu", "--user-data-dir=$ud", "--enable-logging=stderr", "--v=0",
            "--virtual-time-budget=4000", "--dump-dom", "http://localhost:8080/$p.html")
  Start-Process -FilePath $e -ArgumentList $args -RedirectStandardOutput $dom -RedirectStandardError $log -Wait -NoNewWindow
  $html = Get-Content $dom -Raw
  if (-not $html) { $html = "" }
  $cards = [regex]::Matches($html, 'class="card"').Count
  $groups = [regex]::Matches($html, 'group-tile').Count
  $silent = [regex]::Matches($html, ' silent"').Count
  $console = (Select-String $log -Pattern 'CONSOLE' | ForEach-Object { $_.Line }) -join " || "
  $rows = [regex]::Matches($html, 'class="rec-row'). Count; $abc = [regex]::Matches($html, 'abc-tile').Count; $sent = [regex]::Matches($html, 'sentence-card').Count; $sw = [regex]::Matches($html, 'class="sword').Count
  Write-Output "$p cards=$cards groupTiles=$groups silent=$silent abcTiles=$abc recRows=$rows sentences=$sent sentWords=$sw"
  if ($console) { Write-Output "  console: $console" }
}



