# Build-a-Baby: Designer Babies in Oryx and Crake

ENG4U literature circle (Sean, Amir, Matthew, Ylan). A presentation website where a baby is built on a blank canvas slide by slide, followed by a live class discussion that classmates join on their phones.

- Presenter: open `index.html` (the site's main page) on the classroom computer. Arrow keys or Space to move, N for notes, F for fullscreen, L for low power.
- Phones: scan the QR code on the "Grab your phone" slide, or open `join.html` and type the room code. Phones only tap and slide; nobody types.
- Editing slides: open `edit.html`. Change text, reorder (drag or ↑ ↓), add or delete slides, preview, then Publish. Publishing needs a one-time GitHub fine-grained token (Contents: Read and write on this repo only). The live site picks up the change in about a minute, and always loads the newest `content.json`.
- Without the editor: edit `content.json` on GitHub directly.
- Live relay: Firebase Realtime Database. Its URL is in `js/config.js`; `database.rules.json` is pasted into the database's Rules tab.
- 3D scene: `js/baby.js` (three.js r160, bundled in `vendor/`).
