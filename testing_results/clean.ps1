# Cleanup desktop
Get-ChildItem -Path "C:\Users\admin\Desktop" -Filter "*.ps1" | Remove-Item -Force -ErrorAction SilentlyContinue
Get-ChildItem -Path "C:\Users\admin\Desktop" -Filter "*.txt" | Remove-Item -Force -ErrorAction SilentlyContinue
