# PRATUL.DEV

PRATUL.DEV is a React and Vite portfolio with an animated skyline, an interactive technology matrix, a project deck, and a terminal-style contact experience.

## Development

Install Node.js 24 and npm. From the repository root in PowerShell, run:

```powershell
cd frontend
npm.cmd ci
npm.cmd run dev
```

Use the URL printed by Vite. On macOS or Linux, use `npm` in place of `npm.cmd`. The portfolio requires no application environment variables.

## Build and deploy

From `frontend/`, run:

```powershell
npm.cmd run build
npm.cmd run preview
```

Use the preview for local checks. Publish the contents of `frontend/dist/` to the root of an HTTPS static site. Section links such as `/#projects` use fragments and work with ordinary static file serving. Revalidate `index.html` on each visit and allow long-lived caching for fingerprinted files under `assets/`. See the [Vite static deployment guide](https://vite.dev/guide/static-deploy.html).

## Contact and checks

Signal Tower validates the message in the browser and prepares an email draft. **Open email app** uses a `mailto:` link. Visitors can also use the public address displayed in the form. The email application handles sending and delivery.

Run `npm.cmd run lint` and `npm.cmd test` from `frontend/`. The regression suite builds and previews the site and drives a local Chromium browser. Set `CHROME_PATH` if the executable is outside the default location. Set `PORTFOLIO_EVIDENCE_DIR` to save screenshots and a JSON report.
