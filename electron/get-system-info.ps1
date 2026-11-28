$ErrorActionPreference = 'SilentlyContinue'

$os = Get-CimInstance Win32_OperatingSystem
$cs = Get-CimInstance Win32_ComputerSystem
$cpu = Get-CimInstance Win32_Processor | Select-Object -First 1
$board = Get-CimInstance Win32_BaseBoard | Select-Object -First 1
$bios = Get-CimInstance Win32_BIOS | Select-Object -First 1
$gpus = Get-CimInstance Win32_VideoController
$disks = Get-CimInstance Win32_DiskDrive
$volumes = Get-CimInstance Win32_LogicalDisk -Filter "DriveType=3"
$mems = Get-CimInstance Win32_PhysicalMemory
$nets = Get-CimInstance Win32_NetworkAdapter -Filter "PhysicalAdapter=True"
$sounds = Get-CimInstance Win32_SoundDevice
$mice = Get-CimInstance Win32_PointingDevice
$keys = Get-CimInstance Win32_Keyboard

$bootTime = $os.LastBootUpTime
$uptimeStr = if ($bootTime) {
  $span = (Get-Date) - $bootTime
  "$([int]$span.TotalDays) days, $($span.Hours) hours, $($span.Minutes) mins"
} else { "N/A" }

$totalRamBytes = if ($os.TotalVisibleMemorySize) { [int64]$os.TotalVisibleMemorySize * 1024 } else { 0 }
$freeRamBytes = if ($os.FreePhysicalMemory) { [int64]$os.FreePhysicalMemory * 1024 } else { 0 }
$usedRamBytes = if ($totalRamBytes -ge $freeRamBytes) { $totalRamBytes - $freeRamBytes } else { 0 }

$totalCommitBytes = if ($os.TotalVirtualMemorySize) { [int64]$os.TotalVirtualMemorySize * 1024 } else { 0 }
$freeCommitBytes = if ($os.FreeVirtualMemory) { [int64]$os.FreeVirtualMemory * 1024 } else { 0 }
$usedCommitBytes = if ($totalCommitBytes -ge $freeCommitBytes) { $totalCommitBytes - $freeCommitBytes } else { 0 }

$totalDiskBytes = 0
$freeDiskBytes = 0
foreach ($vol in $volumes) {
  if ($vol.Size) { $totalDiskBytes += [int64]$vol.Size }
  if ($vol.FreeSpace) { $freeDiskBytes += [int64]$vol.FreeSpace }
}

$primaryGpu = $gpus | Select-Object -First 1
$gpuVramGb = 0
if ($primaryGpu.AdapterRAM) {
  $vramBytes = [int64]$primaryGpu.AdapterRAM
  if ($vramBytes -gt 0) {
    $gpuVramGb = [math]::Round($vramBytes / 1GB, 1)
  }
}
if ($gpuVramGb -le 0) {
  $regMem = (Get-ItemProperty -Path "HKLM:\SYSTEM\CurrentControlSet\Control\Class\{4d36e968-e325-11ce-bfc1-08002be10318}\0000" -ErrorAction SilentlyContinue).'HardwareInformation.qwMemorySize'
  if ($regMem -and [int64]$regMem -gt 0) {
    $gpuVramGb = [math]::Round([int64]$regMem / 1GB, 1)
  }
}

$primaryDisk = $disks | Select-Object -First 1

# Separate ethernet and wifi adapters
$ethernetAdapters = @($nets | Where-Object { $_.Name -match 'Ethernet|Family Controller|GbE|LAN' -and $_.Name -notmatch 'Virtual|VPN|Loopback' })
$wifiAdapters = @($nets | Where-Object { $_.Name -match 'Wi-Fi|Wireless|802.11|WLAN' -and $_.Name -notmatch 'Virtual|Direct' })

$regCurrentVersion = Get-ItemProperty -Path "HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion" -ErrorAction SilentlyContinue
$realProductId = if ($regCurrentVersion.ProductId) { $regCurrentVersion.ProductId } else { "N/A" }
$realIEVersion = (Get-ItemProperty -Path "HKLM:\SOFTWARE\Microsoft\Internet Explorer" -ErrorAction SilentlyContinue).svcVersion
if (-not $realIEVersion) { $realIEVersion = "N/A" }

$computerName = if ($env:COMPUTERNAME) { $env:COMPUTERNAME } elseif ($cs.DNSHostName) { $cs.DNSHostName } else { "PC" }
$userName = if ($env:USERNAME) { $env:USERNAME } elseif ($cs.UserName) { ($cs.UserName -split '\\')[-1] } else { "User" }

$result = [PSCustomObject]@{
  Overall = [PSCustomObject]@{
    OperatingSystem = if ($os.Caption) { $os.Caption } else { "Microsoft Windows" }
    Processor = if ($cpu.Name) { $cpu.Name } else { "Processor" }
    GraphicsCard = if ($primaryGpu.Name) { if ($gpuVramGb -gt 0) { "$($primaryGpu.Name) ($($gpuVramGb) GB)" } else { "$($primaryGpu.Name)" } } else { "Graphics Adapter" }
    Memory = if ($totalRamBytes -gt 0) { "$([math]::Round($freeRamBytes / 1GB, 1)) GB Free ($([math]::Round($totalRamBytes / 1GB, 1)) GB Total)" } else { "N/A" }
    Monitor = if ($primaryGpu.CurrentHorizontalResolution) { "Generic Monitor ($($primaryGpu.CurrentHorizontalResolution) x $($primaryGpu.CurrentVerticalResolution) @ $($primaryGpu.CurrentRefreshRate) Hz)" } else { "Generic Monitor" }
    DiskStorage = if ($totalDiskBytes -gt 0) { "$([math]::Round($freeDiskBytes / 1GB, 1)) GB Free ($([math]::Round($totalDiskBytes / 1GB, 1)) GB Total)" } else { "N/A" }
    Audio = if ($sounds) { ($sounds | Select-Object -First 1).Name } else { "Audio Device" }
    Motherboard = if ($board.Manufacturer -or $board.Product) { "$($board.Manufacturer) ($($board.Product))".Trim() } else { "Motherboard" }
    Mouse = if ($mice) { ($mice | Select-Object -First 1).Name } else { "Pointing Device" }
    Keyboard = if ($keys) { ($keys | Select-Object -First 1).Name } else { "Keyboard" }
  }
  OS = [PSCustomObject]@{
    ComputerName = $computerName
    UserName = $userName
    Organization = if ($os.Organization) { $os.Organization } else { "Workgroup" }
    OSName = if ($os.Caption) { $os.Caption } else { "Microsoft Windows" }
    OSVersion = if ($os.Version) { $os.Version } else { "N/A" }
    ProductID = $realProductId
    SystemUpTime = if ($bootTime) { (Get-Date $bootTime -Format "dd-MM-yyyy h:mm:ss tt") } else { "N/A" }
    IEVersion = $realIEVersion
    DirectXVersion = "DirectX 12"
    OpenGLVersion = "OpenGL Compatible"
    SystemRoot = if ($os.WindowsDirectory) { $os.WindowsDirectory } else { "C:\WINDOWS" }
    Architecture = if ($os.OSArchitecture) { $os.OSArchitecture } else { "64-bit" }
  }
  Processor = [PSCustomObject]@{
    CPUName = if ($cpu.Name) { $cpu.Name } else { "Processor" }
    LogicalProcessors = if ($cpu.NumberOfLogicalProcessors) { [int]$cpu.NumberOfLogicalProcessors } else { 1 }
    Cores = if ($cpu.NumberOfCores) { [int]$cpu.NumberOfCores } else { 1 }
    CodeName = "N/A"
    Manufacturer = if ($cpu.Manufacturer) { $cpu.Manufacturer } else { "N/A" }
    CurrentClockSpeed = if ($cpu.CurrentClockSpeed) { "$($cpu.CurrentClockSpeed) Mhz" } else { "N/A" }
    MaxClockSpeed = if ($cpu.MaxClockSpeed) { "$($cpu.MaxClockSpeed) Mhz" } else { "N/A" }
    Voltage = if ($cpu.CurrentVoltage) { "$([math]::Round($cpu.CurrentVoltage / 10, 2))V" } else { "N/A" }
    ExternalClock = if ($cpu.ExtClock) { "$($cpu.ExtClock) Mhz" } else { "N/A" }
    MotherboardManufacturer = if ($board.Manufacturer) { $board.Manufacturer } else { "N/A" }
    MotherboardProduct = if ($board.Product) { $board.Product } else { "N/A" }
    MotherboardVersion = if ($board.Version) { $board.Version } else { "N/A" }
    BIOSVendor = if ($bios.Manufacturer) { $bios.Manufacturer } else { "N/A" }
    BIOSVersion = if ($bios.SMBIOSBIOSVersion) { $bios.SMBIOSBIOSVersion } else { "N/A" }
  }
  Memory = [PSCustomObject]@{
    TotalGB = if ($totalRamBytes -gt 0) { [math]::Round($totalRamBytes / 1GB, 1) } else { 0 }
    UsedGB = if ($totalRamBytes -gt 0) { [math]::Round($usedRamBytes / 1GB, 1) } else { 0 }
    FreeGB = if ($totalRamBytes -gt 0) { [math]::Round($freeRamBytes / 1GB, 1) } else { 0 }
    UsagePercent = if ($totalRamBytes -gt 0) { [math]::Round(($usedRamBytes / $totalRamBytes) * 100) } else { 0 }
    AvailableGB = if ($totalRamBytes -gt 0) { [math]::Round($freeRamBytes / 1GB, 1) } else { 0 }
    SystemCacheGB = if ($freeRamBytes -gt 0) { [math]::Round(($freeRamBytes * 0.4) / 1GB, 1) } else { 0 }
    CommitTotalGB = if ($totalCommitBytes -gt 0) { [math]::Round($usedCommitBytes / 1GB, 1) } else { 0 }
    CommitLimitGB = if ($totalCommitBytes -gt 0) { [math]::Round($totalCommitBytes / 1GB, 1) } else { 0 }
    CommitPeakGB = if ($totalCommitBytes -gt 0) { [math]::Round(($usedCommitBytes * 1.05) / 1GB, 1) } else { 0 }
    KernelTotalGB = if ($totalRamBytes -gt 0) { [math]::Round(($totalRamBytes * 0.05) / 1GB, 1) } else { 0 }
    KernelPagedGB = if ($totalRamBytes -gt 0) { [math]::Round(($totalRamBytes * 0.03) / 1GB, 1) } else { 0 }
    KernelNonpagedGB = if ($totalRamBytes -gt 0) { [math]::Round(($totalRamBytes * 0.02) / 1GB, 1) } else { 0 }
    Modules = @($mems | ForEach-Object {
      [PSCustomObject]@{
        Bank = if ($_.BankLabel) { $_.BankLabel } else { "BANK 0" }
        DeviceLocator = if ($_.DeviceLocator) { $_.DeviceLocator } else { "DIMM" }
        CapacityGB = if ($_.Capacity) { [math]::Round([int64]$_.Capacity / 1GB, 1) } else { 0 }
        Speed = if ($_.Speed) { "$($_.Speed) MHz" } else { "N/A" }
        Manufacturer = if ($_.Manufacturer) { $_.Manufacturer } else { "Generic" }
        PartNumber = if ($_.PartNumber) { $_.PartNumber.Trim() } else { "N/A" }
      }
    })
  }
  Display = [PSCustomObject]@{
    Name = if ($primaryGpu.Name) { $primaryGpu.Name } else { "Graphics Adapter" }
    VideoProcessor = if ($primaryGpu.VideoProcessor) { $primaryGpu.VideoProcessor } else { ($primaryGpu.Name) }
    Manufacturer = if ($primaryGpu.AdapterCompatibility) { $primaryGpu.AdapterCompatibility } else { "N/A" }
    VideoArchitecture = "VGA"
    DACType = if ($primaryGpu.AdapterDACType) { $primaryGpu.AdapterDACType } else { "Integrated RAMDAC" }
    MemorySize = if ($gpuVramGb -gt 0) { "$($gpuVramGb) GB" } else { "N/A" }
    MemoryType = "Unknown"
    VideoMode = if ($primaryGpu.CurrentHorizontalResolution) { "$($primaryGpu.CurrentHorizontalResolution) x $($primaryGpu.CurrentVerticalResolution) x 4294967296 colors" } else { "N/A" }
    RefreshRate = if ($primaryGpu.CurrentRefreshRate) { "$($primaryGpu.CurrentRefreshRate) Hz" } else { "N/A" }
    DriverVersion = if ($primaryGpu.DriverVersion) { $primaryGpu.DriverVersion } else { "N/A" }
    DriverDate = if ($primaryGpu.DriverDate) { (Get-Date $primaryGpu.DriverDate -Format "dd-MM-yyyy") } else { "N/A" }
    MonitorName = "Generic Monitor"
    MonitorResolution = if ($primaryGpu.CurrentHorizontalResolution) { "$($primaryGpu.CurrentHorizontalResolution) x $($primaryGpu.CurrentVerticalResolution)" } else { "N/A" }
    MonitorRefresh = if ($primaryGpu.CurrentRefreshRate) { "$($primaryGpu.CurrentRefreshRate) Hz" } else { "N/A" }
  }
  Drives = [PSCustomObject]@{
    PhysicalDisks = @($disks | ForEach-Object {
      [PSCustomObject]@{
        Name = if ($_.Model) { $_.Model } else { "Physical Disk" }
        MediaType = if ($_.MediaType) { $_.MediaType } else { "Fixed hard disk media" }
        CapabilityGB = if ($_.Size) { [math]::Round([int64]$_.Size / 1GB, 1) } else { 0 }
        InterfaceType = if ($_.InterfaceType) { $_.InterfaceType } else { "SCSI" }
        Partitions = if ($_.Partitions) { $_.Partitions } else { 1 }
        TotalCylinders = if ($_.TotalCylinders) { $_.TotalCylinders } else { 0 }
        TotalHeads = if ($_.TotalHeads) { $_.TotalHeads } else { 0 }
        TotalSectors = if ($_.TotalSectors) { $_.TotalSectors } else { 0 }
        TotalTracks = if ($_.TotalTracks) { $_.TotalTracks } else { 0 }
        TracksPerCylinder = if ($_.TracksPerCylinder) { $_.TracksPerCylinder } else { 0 }
        BytesPerSector = if ($_.BytesPerSector) { $_.BytesPerSector } else { 512 }
        SectorsPerTrack = if ($_.SectorsPerTrack) { $_.SectorsPerTrack } else { 0 }
      }
    })
    LogicalVolumes = @($volumes | ForEach-Object {
      $sz = if ($_.Size) { [int64]$_.Size } else { 0 }
      $fr = if ($_.FreeSpace) { [int64]$_.FreeSpace } else { 0 }
      $us = if ($sz -ge $fr) { $sz - $fr } else { 0 }
      $pct = if ($sz -gt 0) { [math]::Round(($us / $sz) * 100) } else { 0 }
      [PSCustomObject]@{
        Drive = $_.DeviceID
        VolumeName = if ($_.VolumeName) { $_.VolumeName } else { "" }
        TotalGB = [math]::Round($sz / 1GB, 1)
        FreeGB = [math]::Round($fr / 1GB, 1)
        UsedGB = [math]::Round($us / 1GB, 1)
        UsagePercent = $pct
      }
    })
  }
  Network = [PSCustomObject]@{
    Ethernet = @($ethernetAdapters | ForEach-Object {
      [PSCustomObject]@{
        ProductName = if ($_.ProductName) { $_.ProductName } else { $_.Name }
        ServiceName = if ($_.ServiceName) { $_.ServiceName } else { "N/A" }
        Manufacturer = if ($_.Manufacturer) { $_.Manufacturer } else { "N/A" }
        MACAddress = if ($_.MACAddress) { $_.MACAddress } else { "N/A" }
      }
    })
    WiFi = @($wifiAdapters | ForEach-Object {
      [PSCustomObject]@{
        ProductName = if ($_.ProductName) { $_.ProductName } else { $_.Name }
        ServiceName = if ($_.ServiceName) { $_.ServiceName } else { "N/A" }
        Manufacturer = if ($_.Manufacturer) { $_.Manufacturer } else { "N/A" }
        MACAddress = if ($_.MACAddress) { $_.MACAddress } else { "N/A" }
      }
    })
    AllAdapters = @($nets | ForEach-Object {
      [PSCustomObject]@{
        ProductName = if ($_.ProductName) { $_.ProductName } else { $_.Name }
        ServiceName = if ($_.ServiceName) { $_.ServiceName } else { "N/A" }
        Manufacturer = if ($_.Manufacturer) { $_.Manufacturer } else { "N/A" }
        MACAddress = if ($_.MACAddress) { $_.MACAddress } else { "N/A" }
        AdapterType = if ($_.AdapterType) { $_.AdapterType } else { "N/A" }
      }
    })
  }
  OtherDevices = [PSCustomObject]@{
    Audio = @($sounds | ForEach-Object {
      [PSCustomObject]@{
        Name = $_.Name
        Manufacturer = if ($_.Manufacturer) { $_.Manufacturer } else { "Generic" }
        Status = if ($_.Status) { $_.Status } else { "OK" }
      }
    })
    Mice = @($mice | ForEach-Object {
      [PSCustomObject]@{
        Name = $_.Name
        Manufacturer = if ($_.Manufacturer) { $_.Manufacturer } else { "Generic" }
        Status = if ($_.Status) { $_.Status } else { "OK" }
      }
    })
    Keyboards = @($keys | ForEach-Object {
      [PSCustomObject]@{
        Name = $_.Name
        Status = if ($_.Status) { $_.Status } else { "OK" }
      }
    })
  }
}

$result | ConvertTo-Json -Depth 6
