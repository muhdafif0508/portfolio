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
  - The sections are numbered as hops 01 to 07, and a fixed hop rail on wide screens tracks your position like a traceroute.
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
- Motion: ease `cubic-bezier(0.16,1,0.3,1)`, 150 to 350ms, and only transform and opacity animate. All motion is disabled under `prefers-reduced-motion`; the ambient packets stop, and the traceroute doesn't auto-run.

## Craft decisions
- The mockup's marquee was dropped: a scrolling strip of static content is noise. The filterable tool grid carries the same information.
- The mockup's "[Topology screenshot]" placeholders were replaced with SVG topology diagrams drawn from the lab descriptions. Swap in real screenshots later if wanted.
- Projects are an editorial list, with the FYP featured larger, rather than identical cards.
- Placeholders still open: the resume link (copy currently says "available on request") and the internship company (last traceroute hop, marked TODO in `main.js`).

## Audit (2026-12-02)
- No horizontal scroll at 1440 or 390. No console errors.
- Ping, layer tabs, tool filter, console (history, tab completion), subnet calculator (valid and invalid) and the theme toggle were all exercised in Chromium.
- The banned faces (Inter and similar) aren't used. There is no indigo, no gradient text, no glass, and no glow shadows.
