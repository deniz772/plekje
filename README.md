# plekje

kentekentje, rondje, kiesje and restje in one app, each in its own place. Dutch and English.
A web app for the Home Screen: no server, no account, no build step. Works offline.

## Put it online (GitHub Pages, browser only)

1. On github.com, make a new **public** repository called `plekje`.
2. Unzip the file. **Add file** > **Upload files**: drag in everything from the folder, including the subfolders. `index.html` must be at the top level.
3. **Settings** > **Pages** > Source: **Deploy from a branch**, branch **main**, folder **/ (root)** > **Save**.
4. After a minute or two, open `https://deniz772.github.io/plekje/` in Safari.
5. **Share** > **Add to Home Screen** > **Add**. Fill things in there, not in Safari: the two don't share data.

New version later: upload the changed files, and raise `CACHE` in `sw.js` so phones pick them up.

## Bring your data along

A new Home Screen app starts empty. In the separate rondje and restje: Settings (rondje: then Your data) > Make a backup. In plekje: open rondje or restje > Settings > Restore a backup.
kentekentje and kiesje have no backup. Remove the separate apps only after you have checked your data in plekje.

## Files

    index.html, hub.css, hub.js   the start screen, and the language and appearance of all apps
    home.css, home.js             the button in each app that goes back to the start screen
    kentekentje/ rondje/ kiesje/ restje/   the apps, as in their own repositories
    figures/                      the four characters on the start screen
    fonts/                        Google Sans (SIL Open Font License), shared by everything
    sw.js                         offline support for everything
    manifest.webmanifest, icons/  for the Home Screen

Data: RDW open data (kentekentje), TMDB and JustWatch (kiesje), Open Food Facts (restje). rondje sends nothing anywhere.
Never put a TMDB key in these files: you fill it in inside the app.
