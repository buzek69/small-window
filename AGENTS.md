<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Small Window architecture

- Everything runs in the browser; `src/routes/index.tsx` renders `SmallWindow` inside `<ClientOnly>`. Why: the view depends on the visitor's clock, place and screen, and there is no backend.
- Pure logic lives in `src/lib/window/` (astro, sky, lighting, weather, scene-layout, view, audio) and stays free of React. Why: it is unit-tested in `src/test/window.test.ts`.
- `deriveView()` in `src/lib/window/view.ts` is the single place that turns time + place + weather + debug overrides into what is drawn. Why: real and forced states must follow the same path.
- Scene art colours are daylight values in `palette.ts`, tinted at render time by `Lighting.shade(base, depth)`; never hard-code a lit colour in a layer. UI chrome uses the tokens in `src/styles.css`.
- Layers are stacked elements (`SkyLayer`, `CloudLayer`, `LandLayer`, `FogLayer`, `WeatherCanvas`, `WindowFrame`). Clouds and fog are separate HTML elements moved with CSS transforms. Why: drifting them inside one big SVG repaints the whole scene every frame.
- Every animation class is switched off in the `prefers-reduced-motion` block of `src/styles.css`, and `WeatherCanvas` draws one still frame. Add new animations to that block.
- Wind is signed across the picture (`view.windX`, east is always on the left): smoke, clouds, rain, snow, leaves and tree lean all take it from there. Why: one direction rule for everything.
- Rare delights (shooting star, birds, cat) are scheduled in `useDelights` and each has a manual trigger wired into `DebugPanel`; new scene state gets a debug override in `DebugState`. Why: the owner previews everything from the D panel.
- Rare, moving extras are separate HTML elements animated with CSS transforms (`LifeLayer.tsx`), not canvas loops. Why: they cost nothing while idle.
- Naming "here" goes through `nameForCoordinates` in `weather.ts`: a chain of lookups where each step may fail quietly, and the pure pickers (`mostLocalName`, `localNameFromAddress`) decide which name wins. Why: reverse-geocoders disagree on what is a town and what is a district.
