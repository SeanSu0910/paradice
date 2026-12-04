# Build-a-Baby: Designer Babies in Oryx and Crake

ENG4U literature circle (Sean, Amir, Matthew, Ylon). A presentation website where a baby is built on a blank canvas slide by slide, followed by a live class discussion that classmates join on their phones.

- Presenter: open `index.html` (the site's main page) on the classroom computer. Arrow keys or Space to move, N for notes, F for fullscreen, L for low power.
- Phones: scan the QR code on the "Grab your phone" slide, or open `join.html` and type the room code.
- Live relay: Firebase Realtime Database. Put its URL in `js/config.js`; paste `database.rules.json` into the database's Rules tab.
- Slide text, discussion questions and notes: `js/content.js`.
- 3D scene: `js/baby.js` (three.js r160, bundled in `vendor/`).
