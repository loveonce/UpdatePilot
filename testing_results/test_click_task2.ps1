$code = @'
using System;
using System.Runtime.InteropServices;
public class Inp {
    [DllImport("user32.dll")] public static extern void mouse_event(uint flags, uint dx, uint dy, uint cButtons, uint extra);
    [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
    [DllImport("user32.dll")] public static extern IntPtr FindWindow(string lpClassName, string lpWindowName);
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
}
'@
Add-Type -TypeDefinition $code

$hwnd = [Inp]::FindWindow($null, "UpdatePilot")
if ($hwnd -ne [IntPtr]::Zero) {
    [Inp]::SetForegroundWindow($hwnd)
    Start-Sleep -Milliseconds 400
}

# Now click Settings at x=520, y=425
[Inp]::SetCursorPos(520, 425)
Start-Sleep -Milliseconds 200
[Inp]::mouse_event(2, 0, 0, 0, 0)
[Inp]::mouse_event(4, 0, 0, 0, 0)
Start-Sleep -Milliseconds 800

# Now click Logs tab in Settings:
# Settings tabs start around x=650.
# Tabs: General (~700), Scan (~770), Drivers (~840), Logs (~910)
[Inp]::SetCursorPos(910, 168)
Start-Sleep -Milliseconds 200
[Inp]::mouse_event(2, 0, 0, 0, 0)
[Inp]::mouse_event(4, 0, 0, 0, 0)
