Set WshShell = CreateObject("WScript.Shell")
WshShell.AppActivate "UpdatePilot"
WScript.Sleep 500
' Click Settings: left sidebar is 5th icon. In UpdatePilot window, let's bring it up
WshShell.Run "powershell -WindowStyle Hidden -ExecutionPolicy Bypass -Command ""Add-Type -MemberDefinition '[DllImport(\""""user32.dll\"""")] public static extern void mouse_event(uint f, uint dx, uint dy, uint c, uint e); [DllImport(\""""user32.dll\"""")] public static extern bool SetCursorPos(int x, int y);' -Name M -Namespace W; [W.M]::SetCursorPos(520, 425); Start-Sleep -m 150; [W.M]::mouse_event(2,0,0,0,0); [W.M]::mouse_event(4,0,0,0,0); Start-Sleep -m 700; [W.M]::SetCursorPos(910, 168); Start-Sleep -m 150; [W.M]::mouse_event(2,0,0,0,0); [W.M]::mouse_event(4,0,0,0,0);""", 0, True
