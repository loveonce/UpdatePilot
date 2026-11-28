$code = @"
using System;
using System.Runtime.InteropServices;
public class WinUtil {
    [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT rect);
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
    [StructLayout(LayoutKind.Sequential)]
    public struct RECT { public int Left, Top, Right, Bottom; }
}
"@
Add-Type -TypeDefinition $code

$p = Get-Process UpdatePilot -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1
if ($p) {
    [WinUtil]::SetForegroundWindow($p.MainWindowHandle)
    $r = New-Object WinUtil+RECT
    [WinUtil]::GetWindowRect($p.MainWindowHandle, [ref]$r)
    "Window found: Left=$($r.Left), Top=$($r.Top), Right=$($r.Right), Bottom=$($r.Bottom)" | Out-File -FilePath C:\win_rect.txt
} else {
    "No MainWindowHandle found." | Out-File -FilePath C:\win_rect.txt
}
