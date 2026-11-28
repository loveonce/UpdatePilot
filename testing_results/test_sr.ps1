try {
    Enable-ComputerRestore -Drive 'C:\' -ErrorAction SilentlyContinue
    vssadmin resize shadowstorage /for=c: /on=c: /maxsize=5% 2>&1 | Out-Null
    Set-ItemProperty -Path 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\SystemRestore' -Name 'SystemRestorePointCreationFrequency' -Value 0 -PropertyType DWord -Force -ErrorAction SilentlyContinue
    Set-ItemProperty -Path 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\SystemRestore' -Name 'DisableSR' -Value 0 -PropertyType DWord -Force -ErrorAction SilentlyContinue
    $res = Checkpoint-Computer -Description "Test Point" -RestorePointType DEVICE_DRIVER_INSTALL -ErrorAction Stop
    [System.IO.File]::WriteAllText("C:\Users\admin\Desktop\sr_test.txt", "SUCCESS")
} catch {
    [System.IO.File]::WriteAllText("C:\Users\admin\Desktop\sr_test.txt", $_.Exception.ToString())
}