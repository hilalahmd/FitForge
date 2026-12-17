# End-to-end checks

These scripts run against a local FitForge only: the API from `npm run dev:local`, which uses a throwaway MongoDB and no paid services, and the Vite dev server. Never point them at production.

## Setup

```bash
cd e2e && npm install          # playwright-core, axe-core, socket.io-client
```

The scripts drive an installed Chrome (`channel: 'chrome'`). Set `BROWSER_CHANNEL=msedge` or `CHROME_PATH=/path/to/chrome` to use another browser.

## Run

Terminal 1 starts the API. Its output goes to `e2e/api.log`, because the journeys read sign-up OTPs from it.

```bash
cd backend
DEV_LOCAL_DB_DIR=/tmp/fitforge-e2e-db SEED_PASSWORD='Choose-a-Str0ng-one' npm run dev:local > ../e2e/api.log 2>&1
```

Terminal 2 starts the web app:

```bash
cd frontend && VITE_API_URL=/api npm run dev
```

In Git Bash, put `MSYS_NO_PATHCONV=1` in front of that command. Otherwise Git Bash rewrites `/api` as a Windows path.

Terminal 3 runs the checks:

```bash
cd e2e
export SEED_PASSWORD='Choose-a-Str0ng-one'
npm run attacks     # first, on a fresh database: replays the security findings (the journeys approve the seeded pending coach)
npm run journeys    # visitor, client, trainer, free-client upgrade, admin and manager journeys
npm run pages       # opens every page of every role at 1440 and 390 px; reports failed calls, crashes and overflow
npm run a11y        # the same pages with an axe-core scan (WCAG 2.0, 2.1 and 2.2, levels A and AA)
```

To start again from a clean database, stop the API, delete `DEV_LOCAL_DB_DIR`, and start it again. It re-seeds itself.

Environment variables:

| Variable | Default |
|---|---|
| `WEB_URL` | `http://localhost:5173` |
| `API_URL` | `http://localhost:5001` |
| `API_LOG` | `api.log` |
| `OUT_DIR` | `out/` |

Screenshots and reports are written to `out/`, which git ignores.
