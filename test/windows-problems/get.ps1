# Fetches one program at the same commit that ran in the race on the Mac, and builds it by its own instructions.
param($name)
$ErrorActionPreference = 'Stop'
$at = @{ 'freefall' = 'walidboulanouar/freefall 88520b21c6afdb85ad616d3486ca6cf988a40eeb'; 'open-skydive' = 'Anil-matcha/open-skydive 061c545af7d18f804624154cb82cfec1610f1580'; 'localdive' = 'EschatiaLabs/localdive d7b161f789077078527242b2f942d705ac7f26b2'; 'deskdive' = 'lymvista/DeskDive 2320d68f77058261735b6211170a01c660d8c362'; 'opensky' = 'saadkamal/opensky cd7a42fbcec160da5ec389bbd5d0257eb46ffa70' }
function Must { if ($LASTEXITCODE) { throw "exit code $LASTEXITCODE" } }
if ($name -eq 'swoopdive') { git clone -q --depth 1 https://github.com/faysaliteng/swoopdive swoopdive; Must; Push-Location swoopdive; npm ci --no-audit --no-fund; Must; Pop-Location; exit 0 }
$repo, $sha = $at[$name].Split(' '); New-Item -ItemType Directory -Force rivals | Out-Null
git init -q "rivals\$name"; Must; git -C "rivals\$name" fetch -q --depth 1 "https://github.com/$repo" $sha; Must; git -C "rivals\$name" checkout -q FETCH_HEAD; Must
switch ($name) {
  { $_ -in 'freefall', 'open-skydive', 'localdive' } { python -m venv "venv\$name"; Must; & "venv\$name\Scripts\python.exe" -m pip install -q ".\rivals\$name"; Must }
  'localdive' { $d = & venv\localdive\Scripts\python.exe -c "import platformdirs; print(platformdirs.user_config_dir('localdive'))"; New-Item -ItemType Directory -Force $d | Out-Null; Copy-Item set\ld.toml "$d\config.toml"; Write-Host "settings in $d" }
  'deskdive' { Push-Location rivals\deskdive; cargo build --release --locked; Must; Pop-Location }
  'opensky' { Push-Location rivals\opensky; npm ci --no-audit --no-fund; Must; node node_modules/electron/install.js; Must; if (-not (Test-Path node_modules\electron\dist\electron.exe)) { throw 'no electron' }; node scripts/windows-helper.js; Must; Pop-Location }
}
exit 0
