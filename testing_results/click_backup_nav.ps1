$code = @"
using System;
using System.Runtime.InteropServices;
public class Clicker {
    [DllImport("user32.dll")] public static extern void mouse_event(uint flags, uint dx, uint dy, uint cButtons, uint extra);
    [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
}
"@
Add-Type -TypeDefinition $code

# In the 1920x1080 screen:
# Window top-left is x=450, y=80.
# "Backup & Restore" menu button is around x=300 in window (screen x = 450 + 75 = 525, y = 80 + 208 = 288).
# But let's click the "Backup Drivers" quick action card on the Overview dashboard:
# Center of "Backup Drivers" card is around x = 415 in window (screen x = 450 + 415 = 865, y = 80 + 710 = 790)
# Or let's click directly on the "Backup & Restore" nav item in the sidebar:
# Window is from x=450 to 1470, y=80 to 800.
# Sidebar is x=450 to 650.
# Overview: y ˜ 195
# Available Updates: y ˜ 242
# Backup & Restore: y ˜ 290
# Let's activate window first:
[Clicker]::SetCursorPos(800, 100)
Start-Sleep -Milliseconds 200
[Clicker]::mouse_event(2, 0, 0, 0, 0)
[Clicker]::mouse_event(4, 0, 0, 0, 0)
Start-Sleep -Milliseconds 200

# Now click Backup & Restore in sidebar:
[Clicker]::SetCursorPos(540, 290)
Start-Sleep -Milliseconds 200
[Clicker]::mouse_event(2, 0, 0, 0, 0)
[Clicker]::mouse_event(4, 0, 0, 0, 0)
