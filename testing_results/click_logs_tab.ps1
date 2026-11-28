Add-Type @"
using System;
using System.Runtime.InteropServices;
public class Clicker {
    [DllImport("user32.dll")] public static extern void mouse_event(uint flags, uint dx, uint dy, uint cButtons, uint extra);
    [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
}
"@
# Click Settings menu item (x=280, y=425)
[Clicker]::SetCursorPos(280, 425)
Start-Sleep -Milliseconds 200
[Clicker]::mouse_event(2, 0, 0, 0, 0)
[Clicker]::mouse_event(4, 0, 0, 0, 0)
Start-Sleep -Milliseconds 600

# Click Logs tab (x=625, y=155)
[Clicker]::SetCursorPos(625, 155)
Start-Sleep -Milliseconds 200
[Clicker]::mouse_event(2, 0, 0, 0, 0)
[Clicker]::mouse_event(4, 0, 0, 0, 0)
Start-Sleep -Milliseconds 500
