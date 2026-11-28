$code = @'
using System;
using System.Runtime.InteropServices;
public class Inp {
    [DllImport("user32.dll")] public static extern void mouse_event(uint flags, uint dx, uint dy, uint cButtons, uint extra);
    [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
}
'@
Add-Type -TypeDefinition $code

# 1. Click Settings in sidebar (x=280, y=425)
[Inp]::SetCursorPos(280, 425)
Start-Sleep -Milliseconds 150
[Inp]::mouse_event(2, 0, 0, 0, 0)
[Inp]::mouse_event(4, 0, 0, 0, 0)
Start-Sleep -Milliseconds 600

# 2. Click Logs tab in settings (x=600, y=168)
[Inp]::SetCursorPos(600, 168)
Start-Sleep -Milliseconds 150
[Inp]::mouse_event(2, 0, 0, 0, 0)
[Inp]::mouse_event(4, 0, 0, 0, 0)
