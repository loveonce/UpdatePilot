$code = @"
using System;
using System.Runtime.InteropServices;
public class Inp {
    [DllImport("user32.dll")] public static extern void mouse_event(uint flags, uint dx, uint dy, uint cButtons, uint extra);
    [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
}
"@
Add-Type -TypeDefinition $code

# In the 1918x920 screenshot:
# Restore button is the cyan pill with "Restore" text on row 1:
# The table row 1 is at y ˜ 596.
# The "Restore" button is right after "Browse":
# Browse is at x ˜ 675, Restore is at x ˜ 715 in window -> screen x ˜ 1165, y ˜ 596
[Inp]::SetCursorPos(1165, 596)
Start-Sleep -Milliseconds 150
[Inp]::mouse_event(2, 0, 0, 0, 0)
Start-Sleep -Milliseconds 150
[Inp]::mouse_event(4, 0, 0, 0, 0)
