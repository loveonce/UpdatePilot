# UpdatePilot Project Guidance

- UI stack: React, TypeScript, Vite, and Lucide; desktop shell: Electron.
- Scans use read-only Native Windows Package Catalog and Windows Update Agent searches through Electron main-process IPC; display only live results or clear scan warnings.
- Do not add mock update entries, guest/profile placeholders, demo-mode labels, or expose backend implementation details in the UI.
- Show app, Windows, and driver results in separate filters, with real categories and no invented update rows.
- Keep Node integration disabled, context isolation enabled, and sandboxing enabled in Electron windows.
- Do not add system update execution to the renderer. Future install support needs explicit review, validated IPC, least privilege, and restart safeguards.
- Validate UI changes with `npm run build`; package Windows artifacts with `npm run build:win`.
