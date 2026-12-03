# afif.roslan · network portfolio

Static site: `index.html`, `styles.css`, `main.js`. No build step and no dependencies. Fonts are self-hosted in `fonts/`.

Open `index.html` directly, or serve the folder (needed for the 404 page and the photo silhouette):

```bash
python3 -m http.server 8000
```

To publish on GitHub Pages: Settings → Pages → deploy from branch, root folder.

Design rationale and tokens live in [DESIGN.md](DESIGN.md).

## Files to add

### CV
Put your CV at `files/Afif-Roslan-CV.pdf`. Both "Download CV" buttons and the console `resume` command already point there.

### Photos (projects, competitions, achievements, labs)
Every entry has its own folder in `photos/`. Drop pictures in, run one command, reload.

1. Put photos (jpg, png or webp, straight off your phone is fine) in the entry's folder, e.g. `photos/huawei-sales-elite/`.
2. Name them in the order you want, and describe them in the name. The name becomes the caption and the alt text:
   `01-team-on-stage-after-b2b-result.jpg`, `02-holding-the-runner-up-certificate.jpg`
   (Camera names like `IMG_2041.jpg` work too, they just get no caption.)
3. Run `python tools/build-gallery.py` (needs Pillow: `pip install pillow`).
   It makes a max 1600px `.webp` for the viewer plus a small copy for the page tiles in `images/gallery/`, and writes `images/gallery.js`.
4. Reload the site.

**Exact captions and cropping:** the first run puts a `captions.txt` in each folder, filled in from the file names. Edit it and run the script again:

```
01-award-ceremony.jpg = Award ceremony: 1st runner-up in B2B and 2nd runner-up in B2C | focus 50% 55%
```

Everything after `=` is the caption (capitals, dots and dashes are kept). The optional `| focus x% y%` chooses which part of a photo stays visible when a tile crops it: `50% 0%` is the top, `50% 100%` the bottom (or just write `focus top` / `focus bottom`). Use it for tall phone photos.

**Linking lab photos to the topology (`| node`):** in a lab folder (`photos/lab-*/`) you can add `| node <id>` to tie a photo to a node of that lab's diagram. The node then gets a small lime dot, and its inspect panel (see below) gets a "view photo" button that slides the lab panel over to the photos and opens the first photo linked to it. While a photo shows, the panel header names its node (`photo 3/5 · PRTG`).

```
01-cisco-router-and-switch-rack-cabled-for-the-lab.jpg = Cisco router and switch rack, cabled for the lab | node r1
02-distribution-switch-vlan-10-20-and-99-monitoring.jpg = Distribution switch: VLAN 10, 20 and 99 (monitoring) | focus 50% 45% | node sw
```

- Node ids are the `id` values in that lab's `diagram.nodes` in `main.js` (for lab-prtg: `prtg`, `r1`, `wan`, `py`, `sw`, `lan`).
- `| focus` and `| node` can come in any order. Several photos can link to the same node; clicking the node opens the first one.
- Photos without `| node` still appear in the lab's photos, they just aren't reachable from a node.
- The script warns if a node id isn't in that lab's diagram, and ignores `| node` outside lab folders.
- A lab with no photos shows only its diagram. Add photos and rerun the script, and the `topology | photos` toggle appears by itself.

To remove or reorder photos, change the files in `photos/` and run the script again.

| Folder | Shows on |
|---|---|
| `photos/fyp/` | Final year project |
| `photos/opnet/`, `photos/myfklab/`, `photos/churn/`, `photos/mental-health/` | Networking and coursework projects |
| `photos/ctf-search/`, `photos/kali-lab/`, `photos/gridmind/`, `photos/forex-bot/` | Personal projects |
| `photos/huawei-ict/`, `photos/huawei-sales-elite/`, `photos/hacknyx/` | Competitions |
| `photos/lab-prtg/`, `photos/lab-winserver/`, `photos/lab-squid-vpn/` | Network labs, on a photo layer behind the topology diagram (screenshots work best; see `| node` above) |
| `photos/matriculation/`, `photos/umpsa/`, `photos/suksis/`, `photos/natura-scientia/`, `photos/internship/` | Journey hops, as small thumbnails |

How they show: labs put photos on a layer behind the topology diagram (see `| node` below). Projects become a case study: a numbered list of captions next to a framed photo; click a caption or use the arrow keys to switch, click the photo for the full-size viewer (previous/next, arrow keys, swipe). Journey hops show small thumbnails.

Good picks for a recruiter: you at the venue or on stage, the certificate or result screen, a screenshot of the working system, a lab topology on screen. Landscape photos crop best.

The `photos/` folder holds your originals and is git-ignored; only the resized copies in `images/gallery/` get published.

### Lab device output (inspect panel)
Every device in a lab diagram is clickable and opens a small `show role` readout built from that lab's data in `main.js` (`host`, `dev`, `role` on each diagram node). A node without a `role` only shows the device and the lab, so nothing is guessed.

To show real command output or config text under a device:

1. Copy the text from your own lab report (never retype it from a screenshot). Remove keys, passwords and certificates.
2. Save it as `labs/<lab-id>/<node-id>.txt`, e.g. `labs/lab-squid-vpn/sq.txt`.
3. List the node in `LAB_OUTPUT` near the top of `main.js` with a label and a source line:
   `'lab-squid-vpn': { sq: { name: 'squid.conf', src: 'from my BCN3043 project report (NSA project, p.24)' } }`

Only listed nodes are fetched, so unlisted ones never cause a 404. The text types in quickly (instantly with reduced motion) and has a copy button.

## Views: simple view and NOC wall
- **Simple view** (nav button, `?mode=recruiter`, console `simple view`; `tldr` still works): one screen with name, target role and date, location, the three labs (one line each from `tldr` on each lab in `LABS`), top results (`RESULTS` near the end of `main.js`), certs, CV and email. The choice is remembered in localStorage (`view`). Printing the page always prints this view.
- **NOC** (nav button, `?mode=noc`, console `noc`): loads `js/noc.js` on demand and shows every lab, project, competition and cert as a sensor tile. Status comes from the data: `stage: 'paused'` on a project is grey (nothing built), any other `stage` or a `status` is amber, everything else is up. Clicking a tile goes to that item on the page. Esc closes it.

## UI sounds
`js/sfx.js` (deferred, about 3.4 KB) makes short blips with the Web Audio API: a soft tick on hover (buttons, links and the tool tiles) or keyboard focus, a blip on click or tap, and special sounds for the CV download, a fix-my-network solve, subnet challenge right/wrong answers and the camera unlock. Nothing plays before the first click or key press. The speaker button in the header or `sound on` / `sound off` in the console toggles it (saved in localStorage as `sound`). It defaults to off for visitors with reduced motion and mutes while the tab is hidden.

Volume: change `VOL` at the top of `js/sfx.js` (peak gain, default `0.05`; `0.1` is about twice as loud). Other scripts can trigger a sound with `document.dispatchEvent(new CustomEvent('sfx', { detail: 'ok' }))`.

## Visitor stats (GoatCounter)
No cookies, loaded async, and off until you set it up:

1. Sign up free at https://www.goatcounter.com and pick a code, e.g. `afif` (your dashboard is then https://afif.goatcounter.com).
2. Put that code in `GOATCOUNTER` near the top of `main.js`: `const GOATCOUNTER = 'afif';`

Left empty, no script loads. Page views are counted automatically; these events are counted too: `cv-download`, `email-copy`, `recruiter-on`, `noc-on`, `challenge-solved` (fix my network), `subnet-challenge` (finished), `camera-demo` (camera started).

## Subnet challenge
"challenge me" on the subnet calculator (or `subnet challenge` in the console) loads `js/subnetq.js` and asks five random questions against the clock: network address, broadcast, usable hosts, mask from CIDR, and which subnet an IP is in. Private address ranges only. The best score is kept in localStorage (`subnet-best`). "share score" copies a link like `?subnet=4of5-38s`; opening it shows a "beat 4/5 in 38s" banner that starts the challenge.

## Camera demo (FYP card)
"try it with your camera" sits in the FYP card (`camera: true` on the project). Nothing loads until it's pressed: then the browser asks for the camera, and only after that `js/wave.js` loads MediaPipe Tasks Vision 1.2.3 (GestureRecognizer, default model, about 23 MB the first time) from jsDelivr and Google's model storage. Open palm = hello, thumbs up = nice, thumb + index + pinky = i love you, which unlocks the hidden console command `sign` (stored in localStorage as `wave-unlocked`). The camera stops on close, when the tab is hidden and when the panel scrolls out of view. The button is hidden where the browser has no camera API, which includes plain http (it works on https and on localhost).

## Console extras
- `show running-config afif`, `show ip interface brief`, `show version`: your profile as Cisco-style output, built from the data in `main.js` (plus `PROFILE` for the CGPA and links). The running config has a download link.
- `noc`: opens the NOC wall view. `simple view` (or `simple`, `tldr`, `recruiter`): opens the one-page summary.
- `fix my network`: loads `js/fixnet.js` (only when typed) and starts a simulated troubleshooting challenge with three faults. The solved count is kept in the visitor's localStorage under `fixnet-solved`.

### Certification badges and Credly links
In `main.js`, each entry in `CERTS` has two empty fields:

```js
{ name: 'Cisco CyberOps Associate', date: 'Oct 2026', iso: '2026-10', credly: '', badge: '' },
```

- `credly`: paste the Credly badge URL and a "verify on Credly" link appears.
- `badge`: a small square image, e.g. `images/certs/cyberops.webp`, shown next to the name.
