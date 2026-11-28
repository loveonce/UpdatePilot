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
# Window top-left is x ˜ 449, y ˜ 82.
# "Backup & Restore" menu item in the left sidebar:
# x ˜ 449 + 75 = 524
# y ˜ 82 + 206 = 288
[Inp]::SetCursorPos(524, 288)
Start-Sleep -Milliseconds 100
[Inp]::mouse_event(2, 0, 0, 0, 0)
Start-Sleep -Milliseconds 100
[Inp]::mouse_event(4, 0, 0, 0, 0)
Start-Sleep -Milliseconds 800

# Now click "Backup Drivers Now" button on the Backup Drivers tab:
# Center of "Backup Drivers Now" button:
# x ˜ 449 + 250 = 699
# y ˜ 82 + 312 = 394
[Inp]::SetCursorPos(699, 394)
Start-Sleep -Milliseconds 100
[Inp]::mouse_event(2, 0, 0, 0, 0)
Start-Sleep -Milliseconds 100
[Inp]::mouse_event(4, 0, 0, 0, 0)
