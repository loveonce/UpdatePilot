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
# "Backup Drivers Now" button is cyan pill at:
# Center is x ˜ 420, y ˜ 442
[Inp]::SetCursorPos(420, 442)
Start-Sleep -Milliseconds 150
[Inp]::mouse_event(2, 0, 0, 0, 0)
Start-Sleep -Milliseconds 150
[Inp]::mouse_event(4, 0, 0, 0, 0)
