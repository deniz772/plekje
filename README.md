# plekje

kentekentje, rondje, kiesje, restje, buitje and tripje in one app, each in its own place. Dutch and English.
A web app for the Home Screen: no server, no account, no build step. Works offline.

## Put it online (GitHub Pages, browser only)

1. On github.com, make a new **public** repository called `plekje`.
2. Unzip the file. **Add file** > **Upload files**: drag in everything from the folder, including the subfolders. `index.html` must be at the top level.
3. **Settings** > **Pages** > Source: **Deploy from a branch**, branch **main**, folder **/ (root)** > **Save**.
4. After a minute or two, open `https://deniz772.github.io/plekje/` in Safari.
5. **Share** > **Add to Home Screen** > **Add**. Fill things in there, not in Safari: the two don't share data.

New version later: upload the changed files, and raise `CACHE` in `sw.js` so phones pick them up.

## Backup, and bringing your data along

On the start screen: Settings > Make a backup. One file holds everything from the apps; Settings > Restore a backup puts it back.
The file is not encrypted and holds rondje's data and the TMDB key, so never put it in this repository.
A new Home Screen icon starts empty: make the backup in the old one, restore it in the new one, and only then remove the old icon.
A backup made in the separate rondje or restje can be restored there too. The separate kentekentje and kiesje have no backup.

## buitje in plekje

The weather comes from KNMI's model through Open-Meteo. On the map, rain is KNMI's radar forecast (radar_forecast 2.0, CC BY 4.0) from its open map service, which allows one picture per second and has a quota shared by everyone; snow and wind come from Open-Meteo. The base map is the BRT Achtergrondkaart (Kadaster, CC BY 4.0) through PDOK. KNMI's written report and the measured temperature are left out: they need the small server of the separate buitje on Cloudflare Pages.

The buitje tile shows rain within the hour. For that, the start screen asks KNMI's radar (or else Open-Meteo) about the place that buitje shows, rounded to about a kilometre.

## Files

    index.html, hub.css, hub.js   the start screen, and the language and appearance of all apps
    backup.js                     the backup of all apps
    rain.js                       rain within the hour, for the buitje tile
    home.css, home.js             the button in each app that goes back to the start screen
    kentekentje/ rondje/ kiesje/ restje/ buitje/ tripje/   the apps
    figures/                      the symbols on the start screen
    fonts/                        Google Sans (SIL Open Font License), shared by everything
    sw.js                         offline support for everything
    manifest.webmanifest, icons/  for the Home Screen

Data: RDW open data (kentekentje), TMDB and JustWatch (kiesje), Open Food Facts (restje), KNMI via Open-Meteo (CC BY 4.0) and PDOK (buitje). tripje sends nothing anywhere. rondje sends nothing anywhere.
Never put a TMDB key in these files: you fill it in inside the app.
