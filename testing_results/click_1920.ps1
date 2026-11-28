$code = @'
using System;
using System.Runtime.InteropServices;
public class Inp {
    [DllImport("user32.dll")] public static extern void mouse_event(uint flags, uint dx, uint dy, uint cButtons, uint extra);
    [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
}
'@
Add-Type -TypeDefinition $code
[Inp]::SetCursorPos(525, 425)
Start-Sleep -Milliseconds 150
[Inp]::mouse_event(2, 0, 0, 0, 0)
[Inp]::mouse_event(4, 0, 0, 0, 0)
Start-Sleep -Milliseconds 600
[Inp]::SetCursorPos(1160, 168)
Start-Sleep -Milliseconds 150
[Inp]::mouse_event(2, 0, 0, 0, 0)
[Inp]::mouse_event(4, 0, 0, 0, 0)
