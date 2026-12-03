# DESIGN.md · Afif Roslan network portfolio

Source of truth for the site's look. If the code drifts from this file, this file wins.

## Discovery
- **What:** personal portfolio for a final-year Networking & Computer Systems student (UMPSA).
- **Who / why:** recruiters and network engineers hiring an intern for Feb 2027 (Selangor or Penang).
- **Primary action:** email Afif. Secondary: look at the network labs.
- **Words:** technical, kinetic, confident, precise, a little playful.
- **Essence:** *live network console.*
- **Origin:** polished from the "Portfolio · desktop" mockup. Its content, sections, copy and interactions are kept. Type, colour, layout and craft were pushed further.

## Aesthetic and signature move
- Near-black terminal ground, one acid-lime signal colour, heavy wide grotesque headlines against a mono UI layer.
- **Signature move:** the hero topology is alive. Packets keep moving between the core and the six section nodes, and clicking a node fires a ping burst and prints a real-looking `ping` reply that links into that section.
- Supporting moves, all from the networking metaphor:
  - The sections are numbered as hops 01 to 07. On wide screens the fixed hop rail is a cable with a packet travelling down it (see "Cinematic moves" below).
  - The lab diagrams relight per OSI layer (L3 or L7).
  - The subnet calculator draws the 32-bit mask.
  - The journey section plays a traceroute when it scrolls into view.
  - The page ends in a full-bleed lime "destination reached" block.

## Type
| Role | Family | Notes |
|---|---|---|
| Display | Archivo (variable, `wdth` 108 to 118, weight 750 to 900) | wide and heavy, tracking -0.02em |
| Body | IBM Plex Sans 400/500/600 | carried over from the mockup |
| UI / data | IBM Plex Mono 400/500 | labels, terminal, numbers |

Scale: base 16px, ratio 1.333 (13 · 15 · 16 · 21 · 28 · fluid 2xl · fluid hero).

## Colour (dark default, light designed separately)
| Token | Dark | Light |
|---|---|---|
| bg | #0A0E0D | #EFF2EC |
| surface | #111816 | #FFFFFF |
| surface-2 | #18211E | #E4E9E1 |
| line | #25312D | #CFD7CC |
| fg | #E7EEEA | #0E1311 |
| muted | #9AA9A2 | #4E5B55 |
| signal (fills) | #C6F432 | #C6F432 |
| signal-ink (accent text) | #C6F432 | #3B6600 |
| on-signal | #0A0E0D | #0A0E0D |
| warn / err | #FFB547 / #FF8A7A | #9A5B00 / #B42318 |

The lime is the only accent, used for the selected state, the primary button, live links and the contact block. The terminal stays dark in both themes.

## Tokens
- Spacing base 8px (4 to 128).
- Radius: two values, 6px for controls and 14px for panels. Pills only on filter chips.
- Shadows: none. Elevation is by surface lightness and 1px lines only.
- Glass: one deliberate exception, the header (owner's call, 2026-12-02). On landing it is a full-width glass bar with a 1px bottom edge. Once you scroll, the bar shrinks and fades while a floating rounded pill grows into place, inset 16px past the content, with a 1px gradient rim lit from above (brighter on the top edge in dark, darker on the bottom edge in light), an inner top highlight (not a glow), and in light the same soft elevation the cards use. Without a defined edge the glass melted into both backgrounds. On narrower screens a faint track runs along the pill's bottom edge and the lime scroll progress fills it, so the pill always reads as complete. The change is an opacity and transform crossfade. The glass is mostly see-through (42% tint in dark, 48% in light, blur 20px, saturate 180%). To keep the nav text at AA over anything underneath, the backdrop itself is adjusted: dimmed in dark (brightness .6), flattened towards mid-tone in light (contrast .6, brightness 1.3), and nav links use 80 to 84% of the text colour instead of the muted grey. The phone menu opens as a matching, slightly denser glass card. Without backdrop-filter support it falls back to the solid surface colour. Nowhere else uses glass.
- Motion: ease `cubic-bezier(0.16,1,0.3,1)`, 150 to 350ms for UI, up to 900ms for the one-off moments below. Only transform and opacity animate. Scroll-linked motion runs from one passive scroll listener and one requestAnimationFrame per frame, with page positions cached on resize, and never takes over native scrolling.
- Reduced motion (`prefers-reduced-motion`): the ambient packets stop, the traceroute doesn't auto-run, the rail packet is hidden (hops still light up), the giant words stand still, the link-down moment skips the flicker but still flips the theme, nav links jump instantly with no curtain, section entrances are off, and counters show their final value.

## Craft decisions
- The mockup's marquee was dropped: a scrolling strip of static content is noise. The filterable tool grid carries the same information. The giant kinetic words below are different: they carry no information, move only when you scroll, and exist to pace the page.
- The mockup's "[Topology screenshot]" placeholders were replaced with SVG topology diagrams drawn from the lab descriptions. Real screenshots now sit above them when the files exist (see README).
- Projects are an editorial list, with the FYP featured larger, rather than identical cards.
- Placeholders still open: the CV PDF (`files/Afif-Roslan-CV.pdf`), photos (see README), Credly links, and the internship company (last traceroute hop, marked TODO in `main.js`).
- The music player was removed: the tracks were copyrighted and can't be hosted on a public site.

## Cinematic moves (added 2026-12-02)
Reference point: a portfolio with a parallax hero, giant sliding text and a dark-to-light flip. Its visitors reported lag and broken scrolling on iPhone, so every move here is transform and opacity only, scroll-linked through one rAF loop, and native scroll is never hijacked.

| Move | What it does | Why it exists |
|---|---|---|
| Scroll-driven packet | On wide screens the hop rail is a 2px cable. A lime packet travels down it in step with the scroll, and each hop it reaches lights up and stays lit. On narrower screens a 2px progress line runs under the header instead. | It is the traceroute metaphor made physical: you can see how far through the "route" you are, and which hops you've already passed. |
| Arrival at hop 07 | When the packet reaches contact for the first time, a dark line sweeps across the top of the lime block and it pulses once. | The page's goal is the email. Marking the arrival makes the last hop feel like a destination, not just more page. |
| Contact session card | Next to the email and buttons, a dark mono card shows the contact block as a TCP handshake: SYN (you, 7 hops), SYN-ACK (open to a network internship), and ACK "waiting on you" with a blinking cursor. The lines come in one by one when the packet arrives. Emailing, copying the address, downloading the CV or opening LinkedIn/GitHub completes the ACK and flips the badge from half-open to established. Under it: start date with a live day count, location, live Malaysia time and where the CV is. A copy button sits next to the email when the clipboard is available. The block itself is a muted lime (#A9C34A dark theme, #C9DA86 light) rather than the full signal lime, with a faint 48px graph-paper grid, and two thin cable runs (gi0/1 uplink, gi0/2 backup) come in from the right edge and plug into the top of the card, fading in after the handshake lines. Below 1100px the card stacks under the buttons and the cables are dropped, so they never collide with the headline. Hidden in print. | The old block was a headline and links with nothing to look at. The card turns "get in touch" into the last step of the network story the page tells, and the facts in it (time zone, start date) are what a recruiter checks before writing. |
| Giant kinetic words | PING before the labs, TRACE before the journey, CONNECT before contact. Outlined Archivo at up to 15rem, sliding sideways slower than the scroll. Decorative and `aria-hidden`, with a fixed height so nothing shifts. | Pacing. They split the long page into acts and name what each act is in network terms, without adding content anyone has to read. |
| Link down / up | Once per visit, when the console scrolls in: two dim flickers (well under three flashes a second), the log `%LINK-3-UPDOWN: Interface Gi0/1, changed state to down`, then `...to up`, and console to journey switch to the opposite theme until contact. About 0.9s. | A mood change halfway down, told the way a network engineer would recognise it. The opposite theme also marks the hands-on stretch (console, certs, journey) as its own zone. |
| Photos | Any lab, project, competition or journey hop can have photos. They're built from `photos/<id>/` by `tools/build-gallery.py` into resized webp files plus `images/gallery.js`, so the page only ever requests files that exist. Tiles load a small copy (480px short edge) through `srcset`, and the full 1600px file loads only in the viewer, which keeps a full scroll at about 1.5 MB of photos. Captions and an optional crop focus point per photo come from `photos/<id>/captions.txt`. Gallery boxes keep a fixed ratio whatever the photo shape, so a tall phone photo never stretches the layout. In the viewer the entry title and the caption sit on separate lines, and the caption wraps on phones. Projects with photos are laid out as a case study: text on the left, a 16:10 media frame on the right (the final year project gets 45/55, the rest 50/50). Under the text, a numbered mono "shots" list of caption buttons picks the photo; the current line is in the signal colour with a left rule, hover only underlines, and past 5 shots the rest sit behind a "+n more" line. The frame has a title bar (three muted dots, a file name like fyp/01-full-sentence-built.webp, 01/08, expand) and shows the whole photo (contain) over a blurred, darkened copy of the small tile, the only blur outside the header. Changing shot is a 200ms cross-fade with a 4px nudge, instant with reduced motion. Arrow keys work on the list and the frame, the frame swipes, and clicking it opens the full-size viewer, which hands the shot back on close. On phones the frame comes first, then a scrolling row of numbered chips, the active caption, then the text. Projects without photos stay the plain two-column row. Earlier versions were dropped: tilted fanned cards read as decoration, a single large panel took too much of the page, and a peeking filmstrip looked templated. Labs and projects share one script for the current photo, keys, swipe and the viewer hand-back. Journey hops keep small thumbnails. The lightbox has previous/next, arrow keys and swipe, Escape closes and focus returns to the photo. Certs keep an optional badge image and Credly link. | Recruiters trust real photos and screenshots more than drawings. A script instead of hand-edited paths means adding a photo is "drop it in a folder", and no entry ever shows a broken image or an empty "photo here" box. |
| Lab photo layer | In a lab card, the photos sit on a layer behind the topology. 24px of the first photo peeks in at the right edge; a `topology \| photos (n)` toggle in the panel header, the "view photo" button in a node's inspector, the peek itself or a swipe slides the panel across (one transform, 400ms). The photo layer shows one photo at a time, cropped to fill with its focus point, with a mono caption, ← topology, previous/next, dots and arrow keys; clicking it opens the full-size viewer. The header reads "photo 3/5 · PRTG" so you can see which node the photo belongs to, that node stays outlined in the diagram, and going back rings it once. The hidden layer is inert. A lab with no photos is exactly the plain diagram, no toggle. Reduced motion cross-fades the layers instead of sliding. On phones both layers share a 300px minimum height so switching never jumps. | The diagram explains the lab and the photos prove it was built. Putting them on the same panel, joined through the nodes, ties each screenshot to the device it shows instead of leaving photos as decoration above the diagram. |
| Device inspector | Every node in a lab diagram is a button. Clicking one opens a small terminal readout under the diagram: `R1#show role` with device, role, OSI layer and lab, built only from the lab data (nodes without a stated role show device and lab only). The node stays outlined, even when the layer filter dims its layer. Escape or the close button shuts it and returns focus to the node. Nodes with photos keep the lime dot and get a "view photo" button instead of jumping straight to the photos. Real config text from my reports can sit under it (see README, `LAB_OUTPUT`); it types in over about 0.6s, instantly with reduced motion. | The diagrams were pictures you could only look at. Inspecting a device is what a network engineer would do first, and it turns "write-up and configs: coming soon" into something you can use now. |
| Wave to unlock | A small "try it with your camera" button (red recording dot) in the FYP card opens a terminal-coloured panel inside the card: mirrored camera preview with the hand drawn in lime lines and red joints, a caption bar for the recognised word, and a side list of the three gestures that highlights the one seen. Two plain lines say what it is: built-in MediaPipe gestures, not my FYP model, and nothing leaves the browser. Signing "i love you" unlocks a short message and the hidden `sign` console command. Errors (blocked permission, no camera, model failed) replace the preview with a sentence and a retry button. | The FYP is about reading hands from a camera; letting a visitor try a hand demo says more than a screenshot, and the honesty line keeps it from passing for the real model. |
| tl;dr view | A nav toggle ("tl;dr view", "tl;dr" on phones) swaps the page for one screen: name, role and start date, location, three labs with a line each, top results, certs, CV and email. Remembered in localStorage, `?mode=recruiter` opens it, and print always uses it. Exit with "full site" or the toggle; lab links land on that lab with a short lime ring. | A recruiter skimming for 30 seconds shouldn't have to scroll through the playful parts. The playful site stays the default. |
| NOC wall | A PRTG-style dashboard of everything (labs, projects, competitions, certs) as sensor tiles: green up = done, amber warning = in progress, grey paused = nothing built yet, with a "sensors: X up / Y warning" bar and a live poll clock. Dark, dense, mono; forced dark with existing tokens. Each tile ends in a plain status line ("up since Oct 2026", "in progress", "paused"), no graphs, so nothing looks like made-up metrics. Loaded only when opened (nav, `noc`, `?mode=noc`). | A network student's portfolio read the way a NOC reads a network: status at a glance, then drill in. |
| Fix my network | A mode inside the console rather than a new section: `fix my network` (or the quick button) loads `js/fixnet.js` on demand and swaps the subnet calculator's column for a ticket, a small topology (wide on desktop, stacked on phones), connect buttons for R1, SW1 and PC1, three hint levels, "new fault", and a solved counter. One of three faults is picked at random: wrong access VLAN, an ACL line blocking HTTP, a wrong default gateway. Visitors diagnose with real IOS and Packet Tracer commands (abbreviations work) and fix it with real config commands; the path turns lime when PC1 can load the page, and "How I'd troubleshoot this" opens up. Marked "simulated network" in the panel. IOS tables keep their columns and the terminal scrolls sideways instead of wrapping. | It reuses the console people already know is there (history, tab completion), adds no hop or page length, and shows troubleshooting method, which a recruiter can't see in a list of labs. |
| Photo crossfade | When the scratch reaches its threshold, or on skip, the encrypted silhouette fades and scales off the real photo (opacity and transform, no blur). | It finishes the decrypt idea cleanly while staying within the motion rules. |
| Nav mascot | A small packet sits under the active nav item, slides as sections change, and blinks once when a topology node is pinged or a console command runs. | It ties the header to the interactive parts: every action you take "sends a packet". |
| Route curtain | Clicking a nav link (or `cd /x` in the hero) raises a terminal-coloured curtain with a lime leading edge, the target name in big Archivo and the hops it passes ticked off. The page jumps instantly behind it, then the curtain lifts. About 0.65s. | The old smooth scroll dragged you through every section in between, which is slow and is the kind of scroll motion that feels laggy on phones. The curtain is faster and reads as a route, not a scroll. |
| Section entrances | Each section heading (hop label, title, intro) comes in as a staggered group when the section arrives; lab cards, project rows, the console, cert list and traceroute come in on their own as they reach the viewport. They replay in both directions: once something is fully off-screen it resets unseen, and it comes back from below when you scroll down or from above when you scroll up. The counters recount the same way. The route curtain replays the target's entrance as it lifts. | Gives each hop an arrival every time you pass it, not just the first time, using only opacity and transform. Resetting only when fully off-screen means nothing ever disappears while you're looking at it. |
| Counters | Projects, certifications, awards and hops, counted from the data in `main.js`. They count up each time the row comes into view, and screen readers get the final number. | Quick proof of volume for a skimming recruiter. Computed, never typed in, so they can't drift from the content. |

The other theme is drawn as a sheet laid over the page, not a hard full-width edge: it sits a clear gap below the tools grid, has rounded top corners, fades in at the flip, and widens from 94% to full bleed as you scroll into it (a scaleX transform from the scroll loop). A flat colour change across the whole screen width read as a rendering glitch; a sheet reads as a new layer arriving.

The flip zone re-scopes the colour tokens by setting `data-theme` on its wrapper, so every component inside uses the same tested light or dark values. Contrast is the same as the normal themes. The hop rail takes the zone's theme while it is over it.

## Audit (2026-12-02, after the cinematic moves)
- No horizontal scroll at 390, 768 or 1440. No script errors and no console messages (photos are only requested when they exist).
- Checked in headless Edge: the rail packet and lit hops, the arrival pulse, the link flip timing (down at 0ms, flip at about 310ms, up at about 650ms), the theme toggle while flipped, counters (12, 4, 3, 7), the lightbox with keyboard (Escape and focus return), and reduced motion.

## Audit (2026-12-02)
- No horizontal scroll at 1440 or 390. No console errors.
- Ping, layer tabs, tool filter, console (history, tab completion), subnet calculator (valid and invalid) and the theme toggle were all exercised in Chromium.
- The banned faces (Inter and similar) aren't used. There is no indigo, no gradient text and no glow shadows. Glass appears only in the header (see Tokens).
