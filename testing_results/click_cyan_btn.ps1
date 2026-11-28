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
# Center of the "Backup Drivers Now" cyan button:
# Left edge of cyan pill is at x=370, right edge is at x=473 -> Center x = 421.
# Top edge is at y=420, bottom edge is at y=460 -> Center y = 440.
# Let's click at x=421, y=440 with absolute mouse_event:
[Inp]::SetCursorPos(421, 440)
Start-Sleep -Milliseconds 100
[Inp]::mouse_event(2, 0, 0, 0, 0)
Start-Sleep -Milliseconds 100
[Inp]::mouse_event(4, 0, 0, 0, 0)
