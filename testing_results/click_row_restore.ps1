$code = @"
using System;
using System.Runtime.InteropServices;
public class Inp {
    [DllImport("user32.dll")] public static extern void mouse_event(uint flags, uint dx, uint dy, uint cButtons, uint extra);
    [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
}
"@
Add-Type -TypeDefinition $code

# In the 1918x920 screenshot:
# First row "Restore" button is at:
# x ˜ 1120, y ˜ 596
[Inp]::SetCursorPos(1120, 596)
Start-Sleep -Milliseconds 150
[Inp]::mouse_event(2, 0, 0, 0, 0)
Start-Sleep -Milliseconds 150
[Inp]::mouse_event(4, 0, 0, 0, 0)
