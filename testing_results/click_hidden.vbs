Set Inp = CreateObject("WScript.Shell")
Inp.AppActivate "UpdatePilot"
WScript.Sleep 300
' Click Settings (x=280, y=425)
' Using powershell without window to send click:
Inp.Run "powershell -WindowStyle Hidden -Command ""Add-Type -MemberDefinition '[DllImport(\""user32.dll\"")] public static extern void mouse_event(int flags, int dx, int dy, int c, int e); [DllImport(\""user32.dll\"")] public static extern bool SetCursorPos(int x, int y);' -Name U -Namespace W; [W.U]::SetCursorPos(280, 425); Start-Sleep -m 100; [W.U]::mouse_event(2,0,0,0,0); [W.U]::mouse_event(4,0,0,0,0); Start-Sleep -m 500; [W.U]::SetCursorPos(600, 168); Start-Sleep -m 100; [W.U]::mouse_event(2,0,0,0,0); [W.U]::mouse_event(4,0,0,0,0);""", 0, True
