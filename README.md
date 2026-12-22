# Wevir Web

English · [简体中文](README.zh-CN.md)

The [Wevir](https://github.com/marvinli001/wevir) desktop interface as a static site, connected to a computer running Wevir through a relay. The computer runs the agents and stores the projects and sessions. The browser caches drafts and conversations locally for offline access.

Hosted at **https://web.wevir.si**; self-hosting supported.

## Usage

1. On the computer, open **Settings → Devices**, enable **Remote access**, then select **Pair a browser**. Choose a relay if prompted to get the pairing link and QR code.
2. Open the link in the browser, or choose **Add computer** in the computer list to scan the QR code or paste the link; then choose **Pair**.
3. Approve the request on the computer.

Paired computers reconnect automatically. Select the computer name in the sidebar to switch, rename, or remove computers. **Offline library** below it opens cached sessions and drafts even when disconnected.

On a paired computer with file attachment support, session and assistant messages accept files from the browser, including HEIC photos for image-capable models. With project write access, you can also create a project or clone a repository inside a registered project folder.

### Desktop-only features

- Opening the computer's files in local apps, Finder, or an editor; previews that need a local streaming URL
- Adding an existing folder from the computer as a project
- Selecting file and folder paths on the paired computer in the composer
- Built-in browser, computer use, sleep prevention, app updates, and the storage page

Device permissions set on the computer further limit access. Defaults: read and work in sessions, read projects. Computer settings, model providers, approval rules, and the terminal require permissions granted under **Settings → Devices**. Features without permission are hidden or read-only.

## Trust model

- **End-to-end encryption.** Browser and computer communicate over a [Noise](https://noiseprotocol.org) channel: `XXpsk2` for pairing, `IK` for reconnects, pinned to the computer's public key. The relay forwards encrypted frames only; it observes the route, timing, and traffic volume of each connection, never the content.
- **Pairing link.** The secret is in the URL fragment (after `#`), which browsers never send to a server, and is removed from the address bar and history on load. Each link is single-use and short-lived, and still requires approval on the computer.
- **Device key.** Each browser generates its own *non-extractable* X25519 key with WebCrypto, stored in the site's IndexedDB. Page scripts can use the key but cannot export it. Clearing site data deletes it and requires pairing again.
- **Computer-side authorization.** Each device has its own permissions, checked by the computer on every request. Removing a device closes its connections and rejects it permanently.
- **Site integrity.** The page's code holds the device key and sees all activity in it, so a hosted copy is only as trustworthy as its operator. No backend, analytics, or third-party scripts. The Content Security Policy allows scripts from the site's own origin only, and connections to itself and `wss://` relays only. Self-host to remove that dependency (below); pairing is per origin, so a self-hosted copy pairs separately.

## Self-hosting

The build output is a folder of static files. Host requirements:

- `index.html` served for unknown paths (`/pair`, `/computers`)
- The headers in [`public/_headers`](public/_headers), in particular the Content Security Policy

```sh
git clone --recurse-submodules https://github.com/marvinli001/wevir-web.git
cd wevir-web
pnpm run setup
pnpm run build      # → dist/
```

- **Cloudflare**: [`wrangler.jsonc`](wrangler.jsonc) deploys one Worker that serves `dist/` as static assets and runs the relay (wevir's `apps/relay-worker`, from the pinned commit) on `/v1/*` and `/healthz`, so one domain is both the site and a relay. Set `name` and the `routes` domain, build the relay (`pnpm --filter "@wevir/relay-worker..." build` in `wevir/`), set the `SOURCE_TAG_KEY` secret, then run `.wevir/apps/relay-worker/node_modules/.bin/wrangler deploy`. Headers come from `_headers` in `dist/`.
- **Vercel**: [`vercel.json`](vercel.json) defines the build command, SPA rewrite, and the same headers.
- **Other hosts**: copy the CSP and other headers from `public/_headers` into the host configuration.

Pairing links point to the official site. For a self-hosted copy, set its address on the computer (**Settings → Devices → Web devices**), use **Add computer** on the copy (it accepts links from any address), or keep everything from `#` onward and replace the preceding part with your address, e.g. `https://wevir.example.com/pair#v=1&k=…`.

The relay is configured on the computer, not on the site: the official relay (`wss://web.wevir.si`, the same Worker as the site), or one built from wevir's `apps/relay` or `apps/relay-worker`. Self-hosted relays require `wss://`; the production CSP blocks `ws://`.

## Development

Requirements: Node 24.22.1+ and pnpm 12.6.0 (the versions required by the shared Desktop checkout).

The renderer comes from wevir, included as a git submodule (`wevir/`); the site builds against the pinned commit. `pnpm run setup` installs both repositories from their lockfiles, then links Desktop's dependencies into the browser shell, so React, Vite, Tailwind, and other shared dependencies match Desktop's versions. Only browser-specific QR scanning dependencies are declared here. Use `pnpm run setup` rather than `pnpm install` alone.

Desktop is the source of truth for the app UI, styles, translations, and interaction logic. Web imports its `embed.ts` and `index.css` directly; changes belong in Desktop rather than browser-specific copies. This repository supplies pairing, the computer list, and browser platform APIs. Device permissions and browser capabilities still determine which features are available.

```sh
git submodule update --init
pnpm run setup                          # uses ./wevir
WEVIR_DIR=../wevir pnpm run setup       # or another wevir checkout
pnpm dev                                # http://localhost:5173
```

| Command | |
|---|---|
| `pnpm dev` | Dev server; the CSP also allows Vite's HMR and `ws://` relays |
| `pnpm build` | Production build into `dist/` |
| `pnpm preview` | Serves `dist/` with the production CSP (plus `ws://` for a local relay) |
| `pnpm lint` / `pnpm typecheck` / `pnpm test` | Biome, TypeScript and Vitest, using wevir's toolchain |

Local end-to-end testing:

1. Run wevir's relay locally (`apps/relay`).
2. In the desktop app, set the relay to `ws://127.0.0.1:<port>`.
3. Create a pairing link and replace its address with `http://localhost:5173/pair`.

### Layout

| Path | |
|---|---|
| `src/main.tsx` | Page selection: pairing link, computer list, or the app for the current computer |
| `src/platform.ts` | Browser implementation of the renderer's platform interface; relay connection |
| `src/pairing.ts`, `src/pair-page.tsx` | Pairing link parsing and pairing |
| `src/add-computer-dialog.tsx`, `src/qr-scan.ts` | Add computer: QR scan (Barcode Detection API, ZXing WebAssembly fallback) or pasted link |
| `src/store.ts`, `src/device-key.ts` | Paired computers and device keys in IndexedDB |
| `src/computers-page.tsx`, `src/computer-slot.tsx` | Computer list; current computer in the sidebar |
| `src/csp.ts` | Content Security Policy and security headers (tests keep `_headers` and `vercel.json` in sync) |
| `.github/workflows/web.yml` | Checks and builds the shared renderer, site, and relay; deploys `main` to Cloudflare and synchronizes Desktop updates hourly |

On `main`, the Web workflow checks Desktop's `master` every hour. When it changes, the workflow checks and builds that exact commit, deploys with the existing Cloudflare secrets, then records the new submodule pin with `GITHUB_TOKEN`. A failed check leaves the pin and deployed site unchanged. No new secret is required; the pin-writing job needs repository contents write access. With no upstream change, scheduled runs skip the build and deployment.

For an immediate update, run the **Web** workflow with **Sync Desktop** enabled (the default). Turn it off to rebuild the current pin. Pushes and pull requests always test the committed pin. Local updates remain available: check out a commit in `wevir/`, run `pnpm run setup` and the checks, then commit the new pin.

## License

[MIT](LICENSE)
