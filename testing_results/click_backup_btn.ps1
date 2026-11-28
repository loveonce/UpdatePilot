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
# Available Updates is active.
# "Backup & Restore" menu button is 1 slot below Available Updates:
# Overview is at y ˜ 195.
# Available Updates is at y ˜ 242.
# Backup & Restore is at y ˜ 290.
# Left coordinate is x ˜ 524.
[Inp]::SetCursorPos(524, 290)
Start-Sleep -Milliseconds 150
[Inp]::mouse_event(2, 0, 0, 0, 0)
Start-Sleep -Milliseconds 150
[Inp]::mouse_event(4, 0, 0, 0, 0)
Start-Sleep -Milliseconds 1000

# Now on Backup screen, click "Backup Drivers Now" button (x ˜ 449 + 250 = 699, y ˜ 82 + 315 = 397):
[Inp]::SetCursorPos(699, 397)
Start-Sleep -Milliseconds 150
[Inp]::mouse_event(2, 0, 0, 0, 0)
Start-Sleep -Milliseconds 150
[Inp]::mouse_event(4, 0, 0, 0, 0)
