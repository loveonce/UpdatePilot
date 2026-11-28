try {
    Add-Type @"
    using System;
    using System.Runtime.InteropServices;
    public class Inp {
        [DllImport("user32.dll")] public static extern void mouse_event(uint f, uint x, uint y, uint c, uint e);
        [DllImport("user32.dll")] public static extern bool SetCursorPos(int X, int Y);
    }
"@
    [Inp]::SetCursorPos(430, 200)
    Start-Sleep -Milliseconds 200
    [Inp]::mouse_event(6, 0, 0, 0, 0)
    [System.IO.File]::WriteAllText("C:\Users\admin\Desktop\err.txt", "SUCCESS")
} catch {
    [System.IO.File]::WriteAllText("C:\Users\admin\Desktop\err.txt", $_.Exception.ToString())
}