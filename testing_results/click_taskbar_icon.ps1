$code = @"
using System;
using System.Runtime.InteropServices;
public class Inp {
    [DllImport("user32.dll")] public static extern void mouse_event(uint flags, uint dx, uint dy, uint cButtons, uint extra);
    [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
}
"@
Add-Type -TypeDefinition $code

# In 1918x920, the taskbar is at bottom y ˜ 895.
# UpdatePilot taskbar icon is at x=1115, y=895:
[Inp]::SetCursorPos(1115, 895)
Start-Sleep -Milliseconds 150
[Inp]::mouse_event(2, 0, 0, 0, 0)
[Inp]::mouse_event(4, 0, 0, 0, 0)
