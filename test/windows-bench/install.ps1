# Everything the comparison needs, on a machine that is thrown away afterwards. No keys, no accounts, no models.
$ErrorActionPreference = 'Stop'
New-Item -ItemType Directory -Force out | Out-Null
./prepare.ps1
Set-DisplayResolution -Width 1920 -Height 1080 -Force
Push-Location deepdive; npm ci --no-audit --no-fund; Pop-Location
python -m venv C:\stormrider; C:\stormrider\Scripts\pip install -q "stormrider-mcp==$env:STORMRIDER_VERSION"
# The installer the README names; without the parts that change other programs or start with Windows.
& ([scriptblock]::Create((Invoke-RestMethod https://cua.ai/driver/install.ps1))) -NoAutoStart -NoConnect -NoTest
$cua = "$env:LOCALAPPDATA\Programs\Cua\cua-driver\bin\cua-driver.exe"
& $cua telemetry disable
@{
  deepdive = (git -C deepdive rev-parse HEAD); cua = (& $cua --version | Out-String).Trim(); cuaSha256 = (Get-FileHash $cua).Hash
  stormrider = (C:\stormrider\Scripts\pip show stormrider-mcp | Select-String '^Version').ToString()
  windows = (Get-CimInstance Win32_OperatingSystem).Caption + ' ' + [Environment]::OSVersion.Version; cpu = (Get-CimInstance Win32_Processor | Select-Object -First 1).Name; cores = [Environment]::ProcessorCount
  memoryGB = [math]::Round((Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory / 1GB); image = "$env:ImageOS $env:ImageVersion"; node = (node --version); python = (python --version)
} | ConvertTo-Json | Tee-Object out\machine.json
$global:LASTEXITCODE = 0
