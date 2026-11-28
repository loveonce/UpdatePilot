try {
    # 1. Enable System Protection on C:\
    Enable-ComputerRestore -Drive 'C:\' -ErrorAction SilentlyContinue

    # 2. Allocate shadow copy space if 0
    cmd.exe /c "vssadmin resize shadowstorage /for=C: /on=C: /maxsize=5%" 2>&1 | Out-Null

    # 3. Enable services
    Set-Service -Name srservice -StartupType Automatic -ErrorAction SilentlyContinue
    Start-Service -Name srservice -ErrorAction SilentlyContinue
    Set-Service -Name vss -StartupType Manual -ErrorAction SilentlyContinue
    Start-Service -Name vss -ErrorAction SilentlyContinue

    # 4. Remove DisableSR and creation frequency limits
    Set-ItemProperty -Path 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\SystemRestore' -Name 'SystemRestorePointCreationFrequency' -Value 0 -Type DWord -Force -ErrorAction SilentlyContinue
    Set-ItemProperty -Path 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\SystemRestore' -Name 'DisableSR' -Value 0 -Type DWord -Force -ErrorAction SilentlyContinue
    Remove-ItemProperty -Path 'HKLM:\SOFTWARE\Policies\Microsoft\Windows NT\CurrentVersion\SystemRestore' -Name 'DisableSR' -Force -ErrorAction SilentlyContinue
    Remove-ItemProperty -Path 'HKLM:\SOFTWARE\Policies\Microsoft\Windows NT\CurrentVersion\SystemRestore' -Name 'DisableConfig' -Force -ErrorAction SilentlyContinue

    # 5. Create restore point
    $res = Checkpoint-Computer -Description "UpdatePilot Safe Checkpoint" -RestorePointType DEVICE_DRIVER_INSTALL -ErrorAction Stop
    [System.IO.File]::WriteAllText("C:\Users\admin\Desktop\sr_test.txt", "SUCCESS")
} catch {
    [System.IO.File]::WriteAllText("C:\Users\admin\Desktop\sr_test.txt", $_.Exception.ToString())
}