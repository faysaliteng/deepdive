# Edge without its welcome pages; the quiet desktop every program gets.
New-Item -Path HKLM:\SOFTWARE\Policies\Microsoft\Edge -Force | Out-Null
Set-ItemProperty -Path HKLM:\SOFTWARE\Policies\Microsoft\Edge -Name HideFirstRunExperience -Value 1 -Type DWord
Stop-Process -Name ServerManager -Force -ErrorAction SilentlyContinue
