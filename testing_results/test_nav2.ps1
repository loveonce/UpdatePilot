$code = @"
using System;
using System.Runtime.InteropServices;
public class Clicker {
    [DllImport("user32.dll")] public static extern void mouse_event(uint flags, uint dx, uint dy, uint cButtons, uint extra);
    [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern IntPtr FindWindow(string lpClassName, string lpWindowName);
}
"@
Add-Type -TypeDefinition $code

# Try to bring window to front
$h = [Clicker]::FindWindow($null, "UpdatePilot")
if ($h -ne [IntPtr]::Zero) {
    [Clicker]::SetForegroundWindow($h)
    Start-Sleep -Milliseconds 200
}

# The desktop resolution is 1920x1080. UpdatePilot window is centered at approx x=450 to 1470, y=80 to 800.
# Left sidebar "Settings" button:
# In the 1920x1080 screen:
# Window top-left is around x=450, y=80.
# Sidebar width is around 220px. Settings button is near bottom of sidebar list:
# x ˜ 520, y ˜ 500
[Clicker]::SetCursorPos(520, 500)
Start-Sleep -Milliseconds 300
[Clicker]::mouse_event(2, 0, 0, 0, 0)
[Clicker]::mouse_event(4, 0, 0, 0, 0)
Start-Sleep -Milliseconds 800

# Logs Tab:
# In settings, tabs are General, Scan, Drivers, Logs...
# Logs tab header is around x ˜ 865, y ˜ 235
[Clicker]::SetCursorPos(865, 235)
Start-Sleep -Milliseconds 300
[Clicker]::mouse_event(2, 0, 0, 0, 0)
[Clicker]::mouse_event(4, 0, 0, 0, 0)
