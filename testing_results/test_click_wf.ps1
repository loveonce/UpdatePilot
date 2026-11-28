Add-Type -AssemblyName System.Windows.Forms
$code = @"
using System;
using System.Runtime.InteropServices;
public class M {
    [DllImport("user32.dll")] public static extern void mouse_event(uint f, uint dx, uint dy, uint c, uint e);
    [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
}
"@
Add-Type -TypeDefinition $code
[M]::SetCursorPos(520, 425)
Start-Sleep -Milliseconds 150
[M]::mouse_event(2, 0, 0, 0, 0)
[M]::mouse_event(4, 0, 0, 0, 0)
