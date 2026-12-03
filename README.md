# Afif Roslan · network portfolio

A networking student who keeps packets going where they should. This is my portfolio site: labs, projects, a small console and a few things to play with.

[![Live site](https://img.shields.io/badge/live-afifroslan.vercel.app-4d7c0f)](https://afifroslan.vercel.app/)
![HTML](https://img.shields.io/badge/HTML-e34f26?logo=html5&logoColor=white)
![CSS](https://img.shields.io/badge/CSS-1572b6?logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-f7df1e?logo=javascript&logoColor=black)
![No frameworks](https://img.shields.io/badge/frameworks-none-555)

**Live:** https://afifroslan.vercel.app/

![Hero section of the site](docs/screenshots/hero.png)

| Lab inspector | Fix my network |
|---|---|
| ![Lab topology with the R1 router inspect panel open](docs/screenshots/inspector.png) | ![Console running the fix my network simulation](docs/screenshots/fixnet.png) |
| **NOC view** | **Camera demo** |
| ![NOC wall showing every project as a sensor](docs/screenshots/noc.png) | ![Wave to unlock camera demo with hand tracking](docs/screenshots/camera.png) |

## Things to try

**Console** (the terminal section on the page):

| Command | What it does |
|---|---|
| `help` | Lists everything the console understands |
| `show running-config afif` | My skills and background written as a Cisco-style config |
| `fix my network` | A simulated fault ticket. Connect to R1, SW1 or PC1 and find the problem with a few IOS commands |
| `subnet challenge` | Five subnetting questions against the clock. You can share your score as a link |
| `noc` | Opens the NOC wall view |
| `sign` | Hidden at first. It unlocks after you do the "I love you" sign in the camera demo |

**URL modes:**

- `?mode=recruiter` opens the simple view: one plain page, no animations, quick to skim.
- `?mode=noc` opens the NOC wall, where every lab, project and cert shows as a sensor (up, warning or paused).

**On the page:**

- Click any device in a lab topology (R1, SW1, the Squid server...) to see its role and the config I actually entered in the lab.
- On the final year project card, press "try it with your camera" for the wave-to-unlock demo. It recognises an open palm, a thumbs up and the "I love you" sign.

## How it's built

- Plain HTML, CSS and JavaScript. No framework and no build step: the files in the repo are the files that get served.
- The heavier features (fix my network, NOC view, subnet challenge, camera demo) are separate files in `js/` that only load when you open them.
- UI sounds are generated with the Web Audio API, so there are no audio files. They are off by default if your system asks for reduced motion, and there is a toggle in the header.
- The camera demo uses MediaPipe's gesture recognizer. It only downloads after you press the button and allow the camera. Everything runs in your browser and nothing is uploaded.
- Visitor stats use GoatCounter: no cookies, no personal data.
- `prefers-reduced-motion` turns off the intro animation, scroll reveals and other motion.
- Fonts are self-hosted in `fonts/`.

Design notes, colours and type choices are in [docs/DESIGN.md](docs/DESIGN.md).

## Run it locally

```bash
python -m http.server 8000
```

Then open http://localhost:8000. Opening `index.html` directly mostly works too, but the lab configs and the 404 page need a server.

## Deploying

The site is on Vercel, served from the root. There's no build step: Vercel serves the files as they are.

- `vercel.json` turns on clean URLs and caches fonts for a year. Files in `images/` and `js/` are also cached for a year, but only when the URL has a `?v=` hash.
- `.vercelignore` keeps repo-only files (`tools/`, `docs/`, this README) off the live site.
- `404.html` is the not-found page. It uses root-relative paths, so it works at any depth.

After you change anything in `js/`, run:

```bash
python tools/stamp-versions.py
```

It updates the `?v=` hashes in `index.html` and `main.js`, so visitors get the new file instead of a cached copy.

## Adding photos

Original photos go in `photos/<entry-id>/` (this folder is git-ignored; only the resized copies get published).

1. Put the photos in the entry's folder, e.g. `photos/huawei-sales-elite/`. Start file names with `01-`, `02-` to set the order.
2. Run `python tools/build-gallery.py` (needs Pillow: `pip install pillow`). It writes resized `.webp` files to `images/gallery/` and updates `images/gallery.js`.
3. Reload the site.

The first run creates a `captions.txt` in each folder. Edit it to set the exact caption, then run the script again:

```
01-award-ceremony.jpg = Award ceremony: 1st runner-up in B2B | focus 50% 55%
01-rack.jpg = Cisco router and switch rack | node r1
```

- `| focus x% y%` picks which part of the photo stays visible when a tile crops it (`focus top` and `focus bottom` work too).
- `| node <id>` is for lab photos. It links the photo to a device in that lab's topology, so the device's inspect panel gets a "view photo" button. Node ids are in each lab's `diagram.nodes` in `main.js`.

## Project structure

```
index.html            the whole site
404.html
styles.css
main.js               core: console, labs, views, gallery
js/                   features loaded on demand (fixnet, noc, subnetq, wave, sfx)
labs/                 config text shown in the lab inspect panels
images/               photos, icons, gallery.js (generated)
fonts/                self-hosted fonts
files/                CV
tools/                build-gallery.py, stamp-versions.py
docs/                 design notes and README screenshots
vercel.json           clean URLs and cache headers
```

## Contact

- Email: muhammadafif.roslan@gmail.com
- LinkedIn: [linkedin.com/in/afif-roslan-8891bb380](https://www.linkedin.com/in/afif-roslan-8891bb380)
- GitHub: [github.com/muhdafif0508](https://github.com/muhdafif0508)
