# HoonFCA Personal Manager

A personal, local-only Android-friendly web dashboard for importing and inspecting your own HoonFCA session.

## Requirements
- Node.js >= 20.18.1
- npm
- Android terminal environment such as Termux or UserLAnd

## Run
```bash
git clone https://github.com/cexyhoon/hoonfca-personal-manager.git
cd hoonfca-personal-manager
npm install
npm start
``
Open **http://127.0.0.1:8787** in your Android browser.

## Current features
- Import FBState JSON or Cookie Header
- Validate the session through `@cexi/hoonfca`
- Display and export Cookie Header / FBState when exposed by the installed HoonFCA API
- Clear the in-memory session

## Security model
- The server binds only to `127.0.0.1`; it is not a public web service.
- Session data is held in process memory only and is not written to disk.
- The session is cleared when the Node.js process exits.
- Never commit, paste into chat, or share your Facebook Cookie / FBState.
- Use only sessions you own. Complete CAPTCHA, checkpoint and two-factor verification through Facebook's official flows. This tool does not bypass those checks.
- HoonFCA is an unofficial session-emulation library; use may be restricted by Meta's terms.

## Important
This is an initial MVP. Password login and interactive CAPTCHA handling are intentionally not included. Android secure encrypted backup and app-style launcher are planned for a later stage.
