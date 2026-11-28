$code = @"
using System;
using System.Runtime.InteropServices;
public class Inp {
    [DllImport("user32.dll")] public static extern void mouse_event(uint flags, uint dx, uint dy, uint cButtons, uint extra);
    [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
}
"@
Add-Type -TypeDefinition $code

# In 1920x1080 resolution, taskbar icon for UpdatePilot is at bottom center:
# Taskbar icons are centered in Windows 11:
# Start is at x=830, Search=865, TaskView=900, Widgets=935, Edge=970, Explorer=1005, Store=1040, UpdatePilot=1075
# Let's click UpdatePilot taskbar icon to bring it to foreground:
[Inp]::SetCursorPos(1115, 975)
Start-Sleep -Milliseconds 200
[Inp]::mouse_event(2, 0, 0, 0, 0)
[Inp]::mouse_event(4, 0, 0, 0, 0)
Start-Sleep -Milliseconds 600

# Now click on "Backup & Restore" in left sidebar (x=500, y=288)
[Inp]::SetCursorPos(500, 288)
Start-Sleep -Milliseconds 200
[Inp]::mouse_event(2, 0, 0, 0, 0)
[Inp]::mouse_event(4, 0, 0, 0, 0)
