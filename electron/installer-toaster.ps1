param (
    [Parameter(Mandatory=$true)]
    [string]$InstallerPath,

    [Parameter(Mandatory=$false)]
    [string]$TargetVersion = 'Latest',

    [Parameter(Mandatory=$false)]
    [string]$AppExePath = ''
)

# Ensure WPF assemblies are loaded
Add-Type -AssemblyName PresentationFramework
Add-Type -AssemblyName PresentationCore
Add-Type -AssemblyName WindowsBase
Add-Type -AssemblyName System.Windows.Forms

# Fallback AppExePath from Registry if not provided
if (-not $AppExePath -or -not (Test-Path $AppExePath)) {
    try {
        $regInstall = (Get-ItemProperty -Path 'HKCU:\Software\UpdatePilot' -Name 'InstallLocation' -ErrorAction SilentlyContinue).InstallLocation
        if ($regInstall -and (Test-Path "$regInstall\UpdatePilot.exe")) {
            $AppExePath = "$regInstall\UpdatePilot.exe"
        }
    } catch {}
}

$xaml = @"
<Window xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
        xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml"
        Title="UpdatePilot Installer"
        Width="380" Height="140"
        WindowStyle="None"
        AllowsTransparency="True"
        Background="Transparent"
        Topmost="True"
        ShowInTaskbar="False"
        ResizeMode="NoResize"
        WindowStartupLocation="Manual">
    <Border Background="#091322"
            BorderBrush="#2dd4bf"
            BorderThickness="1.5"
            CornerRadius="12"
            Padding="16"
            Margin="6">
        <Border.Effect>
            <DropShadowEffect Color="#000000" BlurRadius="16" ShadowDepth="4" Opacity="0.8"/>
        </Border.Effect>
        <Grid>
            <Grid.RowDefinitions>
                <RowDefinition Height="Auto"/>
                <RowDefinition Height="*"/>
                <RowDefinition Height="Auto"/>
            </Grid.RowDefinitions>
            <Grid Grid.Row="0">
                <Grid.ColumnDefinitions>
                    <ColumnDefinition Width="Auto"/>
                    <ColumnDefinition Width="*"/>
                    <ColumnDefinition Width="Auto"/>
                </Grid.ColumnDefinitions>
                <Border Grid.Column="0" Width="30" Height="30" CornerRadius="15" Background="#112d3e" BorderBrush="#2dd4bf" BorderThickness="1.2" Margin="0,0,12,0">
                    <TextBlock Text="&#x27F3;" Foreground="#2dd4bf" FontSize="16" FontWeight="Bold" HorizontalAlignment="Center" VerticalAlignment="Center"/>
                </Border>
                <StackPanel Grid.Column="1" VerticalAlignment="Center">
                    <TextBlock Text="UpdatePilot Installer" Foreground="#ffffff" FontSize="13.5" FontWeight="Bold"/>
                    <TextBlock Name="VersionText" Text="Installing update..." Foreground="#94a3b8" FontSize="11.5"/>
                </StackPanel>
                <TextBlock Name="PercentText" Grid.Column="2" Text="0%" Foreground="#2dd4bf" FontSize="13.5" FontWeight="Bold" VerticalAlignment="Center"/>
            </Grid>
            <Grid Grid.Row="1" VerticalAlignment="Center" Margin="0,10,0,8">
                <Border Height="8" CornerRadius="4" Background="#0f1f33">
                    <ProgressBar Name="InstallProgress" Height="8" Minimum="0" Maximum="100" Value="0"
                                 Background="Transparent" Foreground="#2dd4bf" BorderThickness="0"/>
                </Border>
            </Grid>
            <Grid Grid.Row="2">
                <Grid.ColumnDefinitions>
                    <ColumnDefinition Width="*"/>
                    <ColumnDefinition Width="Auto"/>
                </Grid.ColumnDefinitions>
                <TextBlock Name="StatusText" Grid.Column="0" Text="Initializing installation..." Foreground="#94a3b8" FontSize="11"/>
                <TextBlock Name="SubStatusText" Grid.Column="1" Text="Please wait..." Foreground="#64748b" FontSize="11" FontStyle="Italic"/>
            </Grid>
        </Grid>
    </Border>
</Window>
"@

$reader = [System.Xml.XmlReader]::Create([System.IO.StringReader]::new($xaml))
$window = [System.Windows.Markup.XamlReader]::Load($reader)

$versionBlock = $window.FindName('VersionText')
$percentBlock = $window.FindName('PercentText')
$progressBar = $window.FindName('InstallProgress')
$statusBlock = $window.FindName('StatusText')
$subStatusBlock = $window.FindName('SubStatusText')

if ($TargetVersion) {
    $versionBlock.Text = "Installing update v$TargetVersion..."
}

# Position toaster popup at bottom-right of primary screen
$screen = [System.Windows.Forms.Screen]::PrimaryScreen.WorkingArea
$window.Left = $screen.Right - $window.Width - 18
$window.Top = $screen.Bottom - $window.Height - 18

$window.Show()

# Helper function to update UI safely on WPF dispatcher thread
function Update-ToasterProgress {
    param([int]$Percent, [string]$Status, [string]$SubStatus = 'Please wait...')
    $window.Dispatcher.Invoke([Action]{
        $progressBar.Value = $Percent
        $percentBlock.Text = "$Percent%"
        $statusBlock.Text = $Status
        if ($SubStatus) { $subStatusBlock.Text = $SubStatus }
    })
    [System.Windows.Forms.Application]::DoEvents()
}

# Step 1: Wait for main UpdatePilot application to exit completely
Update-ToasterProgress -Percent 10 -Status 'Closing UpdatePilot application...'
Start-Sleep -Milliseconds 600

# Wait for any lingering UpdatePilot.exe processes to fully terminate
$maxWait = 10
while ($maxWait -gt 0) {
    $running = Get-Process -Name 'UpdatePilot' -ErrorAction SilentlyContinue
    if (-not $running) { break }
    Start-Sleep -Milliseconds 400
    $maxWait--
}

# Step 2: Verify installer executable
Update-ToasterProgress -Percent 25 -Status 'Verifying installer package...'
Start-Sleep -Milliseconds 400

if (-not (Test-Path $InstallerPath)) {
    Update-ToasterProgress -Percent 100 -Status 'Error: Installer file not found.' -SubStatus 'Failed'
    Start-Sleep -Seconds 3
    $window.Close()
    exit 1
}

# Step 3: Run Inno Setup installer silently
Update-ToasterProgress -Percent 40 -Status 'Extracting and updating components...'
$silentArgs = '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART'

try {
    $proc = Start-Process -FilePath $InstallerPath -ArgumentList $silentArgs -PassThru

    # Animate progress while installer process is active
    $currentPercent = 45
    while (-not $proc.HasExited) {
        Start-Sleep -Milliseconds 350
        if ($currentPercent -lt 90) {
            $currentPercent += 5
            $statusMsg = 'Writing application files...'
            if ($currentPercent -ge 70) { $statusMsg = 'Configuring registry and associations...' }
            if ($currentPercent -ge 85) { $statusMsg = 'Finalizing installation...' }
            Update-ToasterProgress -Percent $currentPercent -Status $statusMsg
        }
    }

    # Step 4: Installation complete!
    Update-ToasterProgress -Percent 100 -Status 'Installation complete! Launching UpdatePilot...' -SubStatus 'Done'
    Start-Sleep -Milliseconds 800

    # Step 5: Launch updated UpdatePilot
    if ($AppExePath -and (Test-Path $AppExePath)) {
        Start-Process -FilePath $AppExePath
    } else {
        # Check standard install locations or launch shortcut
        $candidateExe = "C:\Program Files\UpdatePilot\UpdatePilot.exe"
        if (Test-Path $candidateExe) {
            Start-Process -FilePath $candidateExe
        } elseif (Test-Path "$env:LOCALAPPDATA\Programs\UpdatePilot\UpdatePilot.exe") {
            Start-Process -FilePath "$env:LOCALAPPDATA\Programs\UpdatePilot\UpdatePilot.exe"
        }
    }

    Start-Sleep -Milliseconds 600
} catch {
    Update-ToasterProgress -Percent 100 -Status "Install error: $_" -SubStatus 'Failed'
    Start-Sleep -Seconds 2
} finally {
    $window.Close()
}
