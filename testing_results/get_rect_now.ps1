$code = @'
using System;
using System.Runtime.InteropServices;
public class Inp {
    [DllImport("user32.dll")] public static extern void mouse_event(uint flags, uint dx, uint dy, uint cButtons, uint extra);
    [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
    [DllImport("user32.dll")] public static extern IntPtr FindWindow(string lpClassName, string lpWindowName);
    [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);
    [StructLayout(LayoutKind.Sequential)]
    public struct RECT {
        public int Left;
        public int Top;
        public int Right;
        public int Bottom;
    }
}
'@
Add-Type -TypeDefinition $code
$hwnd = [Inp]::FindWindow($null, "UpdatePilot")
$rect = New-Object Inp+RECT
[Inp]::GetWindowRect($hwnd, [ref]$rect)
"WindowRect: Left=, Top=, Right=, Bottom=" | Out-File -FilePath C:\Users\admin\Desktop\rect.txt
