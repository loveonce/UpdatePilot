$code = @'
using System;
using System.Runtime.InteropServices;
public class Inp {
    [DllImport("user32.dll")] public static extern void mouse_event(uint flags, uint dx, uint dy, uint cButtons, uint extra);
    [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
    [DllImport("user32.dll")] public static extern bool GetCursorPos(out POINT lpPoint);
    [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X; public int Y; }
}
'@
Add-Type -TypeDefinition $code
[Inp]::SetCursorPos(520, 425)
$pt = New-Object Inp+POINT
[Inp]::GetCursorPos([ref]$pt)
"Cursor moved to: , " | Out-File -FilePath C:\cursor.txt
