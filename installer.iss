; =====================================================================
; UpdatePilot - Inno Setup Script
; Author: Love Malhotra
; Description: High-performance Windows update manager installer
; Designer Themed UI with Cyberpunk Midnight Teal Aesthetics
; =====================================================================

#define MyAppName "UpdatePilot"
#define MyAppVersion "1.0.5"
#define MyAppPublisher "Love Malhotra"
#define MyAppExeName "UpdatePilot.exe"
#define MyAppAssocName MyAppName + " File"
#define MyAppAssocExt ".upilot"
#define MyAppAssocKey StringChange(MyAppAssocName, " ", "") + MyAppAssocExt
#define MyWebsiteUrl "https://updatepilot.io"
#define MyHelpUrl "https://updatepilot.io/help"
#define MyUpdateCheckUrl "https://raw.githubusercontent.com/lovemalhotra/UpdatePilot/main/release/manifest.json"
#define MyUpdateDownloadUrl "https://github.com/lovemalhotra/UpdatePilot/releases/latest"

[Setup]
; Unique AppId for UpdatePilot
AppId={{9AF3A363-AF0D-4BF1-94A6-6242849119EB}}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppVerName={#MyAppName} {#MyAppVersion}
AppPublisher={#MyAppPublisher}
DefaultDirName={autopf}\UpdatePilot
DefaultGroupName=UpdatePilot
DisableProgramGroupPage=yes
OutputDir=release
OutputBaseFilename=UpdatePilot-1.0.5-InnoSetup-x64
SetupIconFile=src\logo.ico
Compression=lzma2/ultra64
SolidCompression=yes
LZMADictionarySize=131072
LZMANumFastBytes=273
UsedUserAreasWarning=no
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
PrivilegesRequired=admin
PrivilegesRequiredOverridesAllowed=commandline
DisableWelcomePage=no
DisableDirPage=no
DisableReadyPage=yes
CloseApplications=force
CloseApplicationsFilter=*.exe
RestartApplications=no
UninstallDisplayIcon={app}\{#MyAppExeName}
UninstallDisplayName=UpdatePilot

; =====================================================================
; DESIGNER THEME UI CONFIGURATION (INNO SETUP 7)
; =====================================================================
WizardStyle=modern dark includetitlebar hidebevels
WizardBackColor=#070d18
WizardBackImageFile=build\installer-bg.png
WizardBackImageFileDynamicDark=build\installer-bg.png
WizardImageFile=
WizardSmallImageFile=
WizardSizePercent=120,120

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Messages]
UninstalledAll=%1 was successfully removed from your computer.
UninstalledMost=%1 was successfully removed from your computer.

[UninstallDelete]
Type: filesandordirs; Name: "{app}"
Type: filesandordirs; Name: "{userappdata}\UpdatePilot"
Type: filesandordirs; Name: "{userappdata}\updatepilot"
Type: filesandordirs; Name: "{userappdata}\updatepilot\download"
Type: filesandordirs; Name: "{userappdata}\UpdatePilot\download"
Type: filesandordirs; Name: "{userappdata}\updatepilot\backup"
Type: filesandordirs; Name: "{userappdata}\UpdatePilot\backup"
Type: filesandordirs; Name: "{localappdata}\updatepilot-updater"
Type: filesandordirs; Name: "{localappdata}\UpdatePilot"
Type: filesandordirs; Name: "{localappdata}\updatepilot"

[Files]
; Copy all unpacked Electron files from release\win-unpacked
Source: "release\win-unpacked\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs; Excludes: "*.pdb,*.map,*.obj,*.tmp,*.log,*.blockmap,builder-debug.yml,builder-effective-config.yaml"

[Icons]
Name: "{autoprograms}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; Check: ShouldCreateStartMenuIcon
Name: "{autodesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; Check: ShouldCreateDesktopIcon

[Registry]
; Current User registry settings (accessible to app without elevation)
Root: HKCU; Subkey: "Software\UpdatePilot"; Flags: uninsdeletekeyifempty
Root: HKCU; Subkey: "Software\UpdatePilot"; ValueType: string; ValueName: "WebsiteUrl"; ValueData: "{#MyWebsiteUrl}"; Flags: uninsdeletevalue
Root: HKCU; Subkey: "Software\UpdatePilot"; ValueType: string; ValueName: "HelpUrl"; ValueData: "{#MyHelpUrl}"; Flags: uninsdeletevalue
Root: HKCU; Subkey: "Software\UpdatePilot"; ValueType: string; ValueName: "UpdateCheckUrl"; ValueData: "{#MyUpdateCheckUrl}"; Flags: uninsdeletevalue
Root: HKCU; Subkey: "Software\UpdatePilot"; ValueType: string; ValueName: "UpdateDownloadUrl"; ValueData: "{#MyUpdateDownloadUrl}"; Flags: uninsdeletevalue
Root: HKCU; Subkey: "Software\UpdatePilot"; ValueType: string; ValueName: "InstallLocation"; ValueData: "{app}"; Flags: uninsdeletevalue
Root: HKCU; Subkey: "Software\UpdatePilot"; ValueType: string; ValueName: "Version"; ValueData: "{#MyAppVersion}"; Flags: uninsdeletevalue

; Local Machine registry settings (system-wide when installed as administrator)
Root: HKLM; Subkey: "Software\UpdatePilot"; Flags: uninsdeletekeyifempty; Check: IsAdminInstallMode
Root: HKLM; Subkey: "Software\UpdatePilot"; ValueType: string; ValueName: "WebsiteUrl"; ValueData: "{#MyWebsiteUrl}"; Flags: uninsdeletevalue; Check: IsAdminInstallMode
Root: HKLM; Subkey: "Software\UpdatePilot"; ValueType: string; ValueName: "HelpUrl"; ValueData: "{#MyHelpUrl}"; Flags: uninsdeletevalue; Check: IsAdminInstallMode
Root: HKLM; Subkey: "Software\UpdatePilot"; ValueType: string; ValueName: "UpdateCheckUrl"; ValueData: "{#MyUpdateCheckUrl}"; Flags: uninsdeletevalue; Check: IsAdminInstallMode
Root: HKLM; Subkey: "Software\UpdatePilot"; ValueType: string; ValueName: "UpdateDownloadUrl"; ValueData: "{#MyUpdateDownloadUrl}"; Flags: uninsdeletevalue; Check: IsAdminInstallMode
Root: HKLM; Subkey: "Software\UpdatePilot"; ValueType: string; ValueName: "InstallLocation"; ValueData: "{app}"; Flags: uninsdeletevalue; Check: IsAdminInstallMode
Root: HKLM; Subkey: "Software\UpdatePilot"; ValueType: string; ValueName: "Version"; ValueData: "{#MyAppVersion}"; Flags: uninsdeletevalue; Check: IsAdminInstallMode

[Run]
Filename: "{app}\{#MyAppExeName}"; Description: "{cm:LaunchProgram,{#StringChange(MyAppName, '&', '&&')}}"; Flags: nowait postinstall skipifsilent

; =====================================================================
; PASCAL SCRIPT: DESIGNER EXPRESS SETUP WORKFLOW & CUSTOM CONTROLS
; =====================================================================
[Code]
var
  CustomDirEdit: TNewEdit;
  BrowseBtn: TNewButton;
  CustomDesktopCheck: TNewCheckBox;
  CustomStartMenuCheck: TNewCheckBox;
  NoticeLabel: TLabel;
  CreateDesktopIconFlag: Boolean;
  CreateStartMenuIconFlag: Boolean;

procedure BrowseBtnOnClick(Sender: TObject);
var
  SelectedDir: String;
begin
  SelectedDir := CustomDirEdit.Text;
  if BrowseForFolder('Select Installation Directory for UpdatePilot:', SelectedDir, True) then
  begin
    CustomDirEdit.Text := SelectedDir;
    WizardForm.DirEdit.Text := SelectedDir;
  end;
end;

function ShouldCreateDesktopIcon: Boolean;
begin
  Result := CreateDesktopIconFlag;
end;

function ShouldCreateStartMenuIcon: Boolean;
begin
  Result := CreateStartMenuIconFlag;
end;

procedure InitializeWizard;
var
  DirLabel: TLabel;
begin
  // Set window dimensions and title
  WizardForm.ClientWidth := ScaleX(720);
  WizardForm.ClientHeight := ScaleY(480);
  WizardForm.Caption := '{#MyAppName} Setup';
  
  // Hide standard top panels and bevels so custom background art shows 100% cleanly
  WizardForm.MainPanel.Visible := False;
  if WizardForm.Bevel <> nil then WizardForm.Bevel.Visible := False;
  if WizardForm.Bevel1 <> nil then WizardForm.Bevel1.Visible := False;
  
  // Initialize shortcut flags
  CreateDesktopIconFlag := True;
  CreateStartMenuIconFlag := True;
  
  // Hide standard plain welcome labels
  if WizardForm.WelcomeLabel1 <> nil then WizardForm.WelcomeLabel1.Visible := False;
  if WizardForm.WelcomeLabel2 <> nil then WizardForm.WelcomeLabel2.Visible := False;
  if WizardForm.WizardBitmapImage <> nil then WizardForm.WizardBitmapImage.Visible := False;
  
  // Directory Label
  DirLabel := TLabel.Create(WizardForm);
  DirLabel.Parent := WizardForm.WelcomePage;
  DirLabel.Caption := 'Installation Folder:';
  DirLabel.Font.Name := 'Segoe UI';
  DirLabel.Font.Size := 9;
  DirLabel.Font.Style := [fsBold];
  DirLabel.Font.Color := $E2E8F0;
  DirLabel.Left := ScaleX(36);
  DirLabel.Top := ScaleY(218);
  
  // Custom Directory Edit Box
  CustomDirEdit := TNewEdit.Create(WizardForm);
  CustomDirEdit.Parent := WizardForm.WelcomePage;
  CustomDirEdit.Left := ScaleX(36);
  CustomDirEdit.Top := ScaleY(240);
  CustomDirEdit.Width := ScaleX(540);
  CustomDirEdit.Height := ScaleY(26);
  CustomDirEdit.Text := ExpandConstant('{autopf}\{#MyAppName}');
  CustomDirEdit.Font.Name := 'Segoe UI';
  CustomDirEdit.Font.Size := 9;
  CustomDirEdit.Color := $182234;
  CustomDirEdit.Font.Color := $F8FAFC;
  CustomDirEdit.SelStart := 0;
  CustomDirEdit.SelLength := 0;
  
  // Browse Button
  BrowseBtn := TNewButton.Create(WizardForm);
  BrowseBtn.Parent := WizardForm.WelcomePage;
  BrowseBtn.Left := CustomDirEdit.Left + CustomDirEdit.Width + ScaleX(8);
  BrowseBtn.Top := CustomDirEdit.Top - ScaleY(1);
  BrowseBtn.Width := ScaleX(96);
  BrowseBtn.Height := ScaleY(28);
  BrowseBtn.Caption := 'Browse...';
  BrowseBtn.Font.Name := 'Segoe UI';
  BrowseBtn.OnClick := @BrowseBtnOnClick;
  
  // Desktop Shortcut Checkbox
  CustomDesktopCheck := TNewCheckBox.Create(WizardForm);
  CustomDesktopCheck.Parent := WizardForm.WelcomePage;
  CustomDesktopCheck.Left := ScaleX(36);
  CustomDesktopCheck.Top := ScaleY(280);
  CustomDesktopCheck.Width := ScaleX(240);
  CustomDesktopCheck.Height := ScaleY(22);
  CustomDesktopCheck.Caption := 'Create a desktop shortcut';
  CustomDesktopCheck.Font.Name := 'Segoe UI';
  CustomDesktopCheck.Font.Size := 9;
  CustomDesktopCheck.Checked := True;
  
  // Start Menu Checkbox
  CustomStartMenuCheck := TNewCheckBox.Create(WizardForm);
  CustomStartMenuCheck.Parent := WizardForm.WelcomePage;
  CustomStartMenuCheck.Left := ScaleX(290);
  CustomStartMenuCheck.Top := ScaleY(280);
  CustomStartMenuCheck.Width := ScaleX(240);
  CustomStartMenuCheck.Height := ScaleY(22);
  CustomStartMenuCheck.Caption := 'Add to Windows Start Menu';
  CustomStartMenuCheck.Font.Name := 'Segoe UI';
  CustomStartMenuCheck.Font.Size := 9;
  CustomStartMenuCheck.Checked := True;
  
  // Notice / Express Setup tip
  NoticeLabel := TLabel.Create(WizardForm);
  NoticeLabel.Parent := WizardForm.WelcomePage;
  NoticeLabel.Left := ScaleX(36);
  NoticeLabel.Top := ScaleY(314);
  NoticeLabel.Width := ScaleX(640);
  NoticeLabel.Height := ScaleY(20);
  NoticeLabel.Caption := 'Express Setup: Fast 1-click install with automated configuration and system optimization.';
  NoticeLabel.Font.Name := 'Segoe UI';
  NoticeLabel.Font.Size := 8;
  NoticeLabel.Font.Color := $64748B;
  
  // Style NextButton into primary CTA
  WizardForm.NextButton.Caption := 'Install Now  →';
  WizardForm.NextButton.Width := ScaleX(140);
  WizardForm.NextButton.Height := ScaleY(32);
  WizardForm.CancelButton.Height := ScaleY(32);
  WizardForm.BackButton.Visible := False;
end;

function ShouldSkipPage(PageID: Integer): Boolean;
begin
  // Skip standard dialogs and jump straight to installation on Quick Install!
  if (PageID = wpSelectDir) or 
     (PageID = wpSelectProgramGroup) or 
     (PageID = wpSelectTasks) or 
     (PageID = wpReady) or
     (PageID = wpPreparing) then
    Result := True
  else
    Result := False;
end;

function NextButtonClick(CurPageID: Integer): Boolean;
begin
  Result := True;
  if CurPageID = wpWelcome then
  begin
    if Length(Trim(CustomDirEdit.Text)) = 0 then
    begin
      MsgBox('Please select a valid installation directory.', mbError, MB_OK);
      Result := False;
      Exit;
    end;
    WizardForm.DirEdit.Text := CustomDirEdit.Text;
    CreateDesktopIconFlag := CustomDesktopCheck.Checked;
    CreateStartMenuIconFlag := CustomStartMenuCheck.Checked;
  end;
end;

procedure CurPageChanged(CurPageID: Integer);
begin
  WizardForm.MainPanel.Visible := False;
  if WizardForm.Bevel <> nil then WizardForm.Bevel.Visible := False;
  if WizardForm.Bevel1 <> nil then WizardForm.Bevel1.Visible := False;

  if CurPageID = wpWelcome then
  begin
    WizardForm.BackButton.Visible := False;
    
    // Position buttons cleanly with no overlap
    WizardForm.CancelButton.Width := ScaleX(90);
    WizardForm.CancelButton.Height := ScaleY(32);
    WizardForm.CancelButton.Left := WizardForm.ClientWidth - WizardForm.CancelButton.Width - ScaleX(36);
    WizardForm.CancelButton.Top := WizardForm.ClientHeight - WizardForm.CancelButton.Height - ScaleY(12);
    
    WizardForm.NextButton.Caption := 'Install Now  →';
    WizardForm.NextButton.Width := ScaleX(140);
    WizardForm.NextButton.Height := ScaleY(32);
    WizardForm.NextButton.Left := WizardForm.CancelButton.Left - WizardForm.NextButton.Width - ScaleX(10);
    WizardForm.NextButton.Top := WizardForm.CancelButton.Top;
    WizardForm.NextButton.Visible := True;
  end
  else if CurPageID = wpInstalling then
  begin
    WizardForm.BackButton.Visible := False;
    WizardForm.NextButton.Visible := False;
    WizardForm.CancelButton.Visible := True;
    WizardForm.CancelButton.Left := WizardForm.ClientWidth - WizardForm.CancelButton.Width - ScaleX(36);
    WizardForm.CancelButton.Top := WizardForm.ClientHeight - WizardForm.CancelButton.Height - ScaleY(12);
    
    WizardForm.StatusLabel.Parent := WizardForm.InstallingPage;
    WizardForm.StatusLabel.Left := ScaleX(36);
    WizardForm.StatusLabel.Top := ScaleY(225);
    WizardForm.StatusLabel.Font.Name := 'Segoe UI';
    WizardForm.StatusLabel.Font.Size := 10;
    WizardForm.StatusLabel.Font.Style := [fsBold];
    WizardForm.StatusLabel.Font.Color := $2DD4BF;
    
    WizardForm.ProgressGauge.Parent := WizardForm.InstallingPage;
    WizardForm.ProgressGauge.Left := ScaleX(36);
    WizardForm.ProgressGauge.Top := ScaleY(255);
    WizardForm.ProgressGauge.Width := ScaleX(648);
    WizardForm.ProgressGauge.Height := ScaleY(16);
    
    WizardForm.FileNameLabel.Parent := WizardForm.InstallingPage;
    WizardForm.FileNameLabel.Left := ScaleX(36);
    WizardForm.FileNameLabel.Top := ScaleY(282);
    WizardForm.FileNameLabel.Font.Name := 'Segoe UI';
    WizardForm.FileNameLabel.Font.Size := 9;
    WizardForm.FileNameLabel.Font.Color := $94A3B8;
  end
  else if CurPageID = wpFinished then
  begin
    // Finished Heading
    WizardForm.FinishedHeadingLabel.Parent := WizardForm.FinishedPage;
    WizardForm.FinishedHeadingLabel.Left := ScaleX(36);
    WizardForm.FinishedHeadingLabel.Top := ScaleY(218);
    WizardForm.FinishedHeadingLabel.Width := ScaleX(640);
    WizardForm.FinishedHeadingLabel.Caption := 'Installation Complete!';
    WizardForm.FinishedHeadingLabel.Font.Name := 'Segoe UI';
    WizardForm.FinishedHeadingLabel.Font.Color := $2DD4BF;
    WizardForm.FinishedHeadingLabel.Font.Size := 14;
    WizardForm.FinishedHeadingLabel.Font.Style := [fsBold];
    
    // Finished Description Label
    WizardForm.FinishedLabel.Parent := WizardForm.FinishedPage;
    WizardForm.FinishedLabel.AutoSize := False;
    WizardForm.FinishedLabel.WordWrap := True;
    WizardForm.FinishedLabel.Left := ScaleX(36);
    WizardForm.FinishedLabel.Top := ScaleY(248);
    WizardForm.FinishedLabel.Width := ScaleX(640);
    WizardForm.FinishedLabel.Height := ScaleY(44);
    WizardForm.FinishedLabel.Caption := '{#MyAppName} has been successfully installed on your computer.'#13#10'Click Finish to launch UpdatePilot and optimize your PC.';
    WizardForm.FinishedLabel.Font.Name := 'Segoe UI';
    WizardForm.FinishedLabel.Font.Size := 9;
    WizardForm.FinishedLabel.Font.Color := $E2E8F0;
    
    // Reposition the post-install launch checkbox list (RunList) so it never floats over cards
    if WizardForm.RunList <> nil then
    begin
      WizardForm.RunList.Parent := WizardForm.FinishedPage;
      WizardForm.RunList.BorderStyle := bsNone;
      WizardForm.RunList.Left := ScaleX(36);
      WizardForm.RunList.Top := ScaleY(300);
      WizardForm.RunList.Width := ScaleX(420);
      WizardForm.RunList.Height := ScaleY(34);
      WizardForm.RunList.Font.Name := 'Segoe UI';
      WizardForm.RunList.Font.Size := 9;
      WizardForm.RunList.Font.Color := $F8FAFC;
      WizardForm.RunList.Color := $070D18;
    end;
    
    // Clean Finish Button - removed accelerator mnemonic '&' to eliminate the broken '_'
    WizardForm.NextButton.Caption := 'Finish';
    WizardForm.NextButton.Width := ScaleX(110);
    WizardForm.NextButton.Height := ScaleY(32);
    WizardForm.NextButton.Left := WizardForm.ClientWidth - WizardForm.NextButton.Width - ScaleX(36);
    WizardForm.NextButton.Top := WizardForm.ClientHeight - WizardForm.NextButton.Height - ScaleY(12);
    WizardForm.NextButton.Visible := True;
    WizardForm.BackButton.Visible := False;
    WizardForm.CancelButton.Visible := False;
  end;
end;

function InitializeSetup(): Boolean;
var
  ResultCode: Integer;
begin
  Result := True;
  // Silently terminate all running instances of UpdatePilot before setup proceeds
  Exec('taskkill.exe', '/F /T /IM {#MyAppExeName}', '', SW_HIDE, ewWaitUntilTerminated, ResultCode);
  Exec('taskkill.exe', '/F /T /IM updatepilot.exe', '', SW_HIDE, ewWaitUntilTerminated, ResultCode);
  Sleep(400);
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
var
  ResultCode: Integer;
begin
  Result := '';
  // Force termination of any processes locking files right before file extraction
  Exec('taskkill.exe', '/F /T /IM {#MyAppExeName}', '', SW_HIDE, ewWaitUntilTerminated, ResultCode);
  Exec('taskkill.exe', '/F /T /IM updatepilot.exe', '', SW_HIDE, ewWaitUntilTerminated, ResultCode);
  Sleep(300);
end;

procedure CurStepChanged(CurStep: TSetupStep);
var
  ResultCode: Integer;
begin
  if CurStep = ssInstall then
  begin
    // Double-check termination before file extraction begins
    Exec('taskkill.exe', '/F /T /IM {#MyAppExeName}', '', SW_HIDE, ewWaitUntilTerminated, ResultCode);
    Exec('taskkill.exe', '/F /T /IM updatepilot.exe', '', SW_HIDE, ewWaitUntilTerminated, ResultCode);
    Sleep(300);
  end;
end;

function InitializeUninstall(): Boolean;
var
  ResultCode: Integer;
begin
  Result := True;
  // Silently terminate all running instances of UpdatePilot immediately when uninstall starts
  Exec('taskkill.exe', '/F /T /IM {#MyAppExeName}', '', SW_HIDE, ewWaitUntilTerminated, ResultCode);
  Exec('taskkill.exe', '/F /T /IM updatepilot.exe', '', SW_HIDE, ewWaitUntilTerminated, ResultCode);
  Sleep(400);
end;

procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
var
  ResultCode: Integer;
  AppDir: String;
begin
  if CurUninstallStep = usUninstall then
  begin
    // Double-check termination before file deletion
    Exec('taskkill.exe', '/F /T /IM {#MyAppExeName}', '', SW_HIDE, ewWaitUntilTerminated, ResultCode);
    Exec('taskkill.exe', '/F /T /IM updatepilot.exe', '', SW_HIDE, ewWaitUntilTerminated, ResultCode);
    Sleep(300);
  end
  else if CurUninstallStep = usPostUninstall then
  begin
    AppDir := ExpandConstant('{app}');
    // Completely purge the installation folder and all residual files
    if DirExists(AppDir) then
    begin
      DelTree(AppDir, True, True, True);
    end;
    // Purge user data, downloaded setups, backups, caches and logs
    DelTree(ExpandConstant('{userappdata}\UpdatePilot'), True, True, True);
    DelTree(ExpandConstant('{userappdata}\updatepilot'), True, True, True);
    DelTree(ExpandConstant('{localappdata}\updatepilot-updater'), True, True, True);
    DelTree(ExpandConstant('{localappdata}\UpdatePilot'), True, True, True);
    DelTree(ExpandConstant('{localappdata}\updatepilot'), True, True, True);
  end;
end;
