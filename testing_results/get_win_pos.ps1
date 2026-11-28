$code = @"
using System;
using System.Runtime.InteropServices;
public class WinInfo {
    [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);
    [DllImport("user32.dll")] public static extern IntPtr FindWindow(string lpClassName, string lpWindowName);
    [StructLayout(LayoutKind.Sequential)]
    public struct RECT {
        public int Left;
        public int Top;
        public int Right;
        public int Bottom;
    }
}
"@
Add-Type -TypeDefinition $code

$procs = Get-Process UpdatePilot -ErrorAction SilentlyContinue
$out = @()
foreach ($p in $procs) {
    if ($p.MainWindowHandle -ne [IntPtr]::Zero) {
        $rect = New-Object WinInfo+RECT
        [WinInfo]::GetWindowRect($p.MainWindowHandle, [ref]$rect)
        $out += "PID: $($p.Id), Title: $($p.MainWindowTitle), Left: $($rect.Left), Top: $($rect.Top), Right: $($rect.Right), Bottom: $($rect.Bottom)"
    }
}
$out | Set-Content -Path "C:\Users\admin\Desktop\win_pos.txt"
