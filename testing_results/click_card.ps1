$code = @"
using System;
using System.Runtime.InteropServices;
public class Clicker {
    [DllImport("user32.dll")] public static extern void mouse_event(uint flags, uint dx, uint dy, uint cButtons, uint extra);
    [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
    [DllImport("user32.dll")] public static extern IntPtr FindWindow(string lpClassName, string lpWindowName);
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
}
"@
Add-Type -TypeDefinition $code

# Overview "Restore Drivers" card is around:
# Left edge of card: x ˜ 570 in window
# Card box: x=725, y=720 in screen coordinates
[Clicker]::SetCursorPos(725, 720)
Start-Sleep -Milliseconds 200
[Clicker]::mouse_event(2, 0, 0, 0, 0)
[Clicker]::mouse_event(4, 0, 0, 0, 0)
