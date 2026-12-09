# CLAUDE.md

@AGENTS.md

## Claude Code specifics
The shared rules above apply in full. These notes only add Claude Code workflow details.

- **Plan before architecture or business-rule changes.** Use plan mode and confirm with the user before any decision that changes layers, the API contract, the database schema, or review/import rules.
- **Load docs selectively.** Use the documentation index in AGENTS.md to open only the relevant `AI/Rules/*` and `AI/Features/*` files. Do not read every doc for every task.
- **Shell:** the developer machine is Windows. Commands in the docs work in PowerShell and Git Bash. Use the project folder as the working directory (`Backend/`, `WebApp/` or `MobileApp/`), since there is no root `package.json`. Android tools (`adb`, the emulator) are in the Android SDK under `%LOCALAPPDATA%\Android\Sdk`; `ANDROID_HOME` is not set on this machine.
- **Verification:** after editing, run the affected project's `typecheck` (and `lint` / `test` once they exist). Report the actual command output; never assume success.
- **Dependencies:** before `npm install <pkg>`, check its peer and engine ranges against the constraints in that project's `AI/Rules/dependencies.md`, then record the package and the reason there. In `MobileApp/`, install with `npx expo install <pkg>` so the version matches the Expo SDK.
- **Commits:** only when the user asks. Never commit `.env*` (except `.env.example`), `Backend/storage/`, certificates, or the generated `MobileApp/android/` and `MobileApp/ios/` folders.
