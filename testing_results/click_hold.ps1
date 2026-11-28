$code = @"
using System;
using System.Runtime.InteropServices;
public class Clicker {
    [DllImport("user32.dll")] public static extern void mouse_event(uint flags, uint dx, uint dy, uint cButtons, uint extra);
    [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
}
"@
Add-Type -TypeDefinition $code

# In the 1918x920 image:
# The window left edge is at x ˜ 449.
# The window top edge is at y ˜ 82.
# "Backup & Restore" menu button:
# Left = 449 + 50 = 500
# Top = 82 + 206 = 288
# Let's double click or click with a 150ms hold:
[Clicker]::SetCursorPos(500, 288)
Start-Sleep -Milliseconds 100
[Clicker]::mouse_event(2, 0, 0, 0, 0) # left down
Start-Sleep -Milliseconds 150
[Clicker]::mouse_event(4, 0, 0, 0, 0) # left up
Start-Sleep -Milliseconds 300
[Clicker]::mouse_event(2, 0, 0, 0, 0)
Start-Sleep -Milliseconds 150
[Clicker]::mouse_event(4, 0, 0, 0, 0)
