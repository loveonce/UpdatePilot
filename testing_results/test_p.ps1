Get-Process UpdatePilot | ForEach-Object { "$($_.Id): $($_.MainWindowTitle)" } | Out-File -FilePath "C:\win_pos.txt"
