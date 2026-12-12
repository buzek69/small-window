# Small Window

Build "Small Window": a calm, beautiful single-page web app (client-side only, no backend, no login, no database) that shows a full-screen illustrated view through a window, and the view matches the visitor's real local time of day and real current weather. Concept: you open the page and it feels like looking out of a cozy window at a small hillside village with a few houses, trees and distant mountains. Draw the scene procedurally with layered SVG or canvas (no stock photos): window frame in the foreground with a small plant on the sill, then village, hills, mountains, sky. Sky and light follow the real sun position for the visitor's location: night with stars and moon, blue hour, sunrise, day, golden hour, sunset, with smooth color transitions. House windows light up warmly after dusk. Weather from the free Open-Meteo API (no API key): clear, clouds (drifting), rain (animated drops on the glass and in the scene), snow (falling, slowly gathering on the sill), fog, thunderstorm (rare soft flashes), wind (trees sway with real wind speed). Location: ask for browser geolocation; if refused, show a small search box that uses the Open-Meteo geocoding API, default to Poliakovce, Slovakia (Bardejov district). Show a tiny unobtrusive caption in a corner: place name, local time, temperature, weather in words. Optional soft ambient sound toggle (rain, wind, night crickets) generated with the Web Audio API, off by default. Refresh weather every 15 minutes. Respect prefers-reduced-motion. Works well on phone and desktop, landscape and portrait. Warm, painterly, slightly storybook style, soft gradients, no harsh UI. A hidden debug panel (press D) lets me force any time of day and weather to preview all states. Footer link text: "made by Claude, with credits gifted by Matej Buzek". Keep code clean and componentized.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/20665c98-141b-4495-8934-bf25d1c26538).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
