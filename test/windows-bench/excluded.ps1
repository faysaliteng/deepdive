# Can Freefall and Opensky carry out direct steps on Windows without a model? Each is asked to, on a machine without any key.
$ErrorActionPreference = 'Continue'
New-Item -ItemType Directory -Force out | Out-Null
Start-Process calc.exe; Start-Sleep 2
git clone -q --depth 1 --branch v0.3.0 https://github.com/walidboulanouar/freefall freefall
git clone -q --depth 1 --branch v0.9.11 https://github.com/saadkamal/opensky opensky
"freefall $(git -C freefall rev-parse HEAD)`nopensky $(git -C opensky rev-parse HEAD)"
python -m venv C:\freefall; C:\freefall\Scripts\pip install -q ./freefall
Push-Location opensky; npm ci --no-audit --no-fund --ignore-scripts; Pop-Location
node bench/excluded.js 2>&1
'--- opensky-cli "click 7"'
Push-Location opensky; node bin/opensky-cli.js "click 7" 2>&1 | Out-String; "exit $LASTEXITCODE"
'--- opensky-cli "click the 7 button"'
node bin/opensky-cli.js "click the 7 button" 2>&1 | Out-String; "exit $LASTEXITCODE"
'--- opensky: files that speak MCP as a server'
git grep -il "modelcontextprotocol\|tools/call" -- app bin scripts | Out-String; Pop-Location
$global:LASTEXITCODE = 0
