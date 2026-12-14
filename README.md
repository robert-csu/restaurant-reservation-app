# Dibs: restaurant recommendations

CIS 360 class project. Dibs gives signed-in users personalized restaurant recommendations from their saved preferences, using the Google Places API (New).

- `frontend/`: React + TypeScript (Vite), hosted on GitHub Pages
- `backend/`: one AWS Lambda behind API Gateway with a Cognito authorizer; data in DynamoDB

## Running the frontend locally

```bash
cd frontend
cp .env.example .env    # then fill in VITE_GOOGLE_MAPS_KEY and VITE_GOOGLE_MAP_ID
npm install
npm run dev
```

## Deploying

Pushing to `main` runs `.github/workflows/deploy-pages.yml`, which builds `frontend/` and publishes it to GitHub Pages. It reads its settings from **Settings → Secrets and variables → Actions**:

| Name | Kind |
|---|---|
| `VITE_AWS_REGION`, `VITE_USER_POOL_ID`, `VITE_USER_POOL_CLIENT_ID`, `VITE_API_URL`, `VITE_GOOGLE_MAP_ID` | Variables |
| `VITE_GOOGLE_MAPS_KEY` | Secret |

## Security notes

- The Google Places key used by the backend lives only in AWS SSM Parameter Store. It is never in this repo or sent to the browser.
- The Maps JavaScript key (`VITE_GOOGLE_MAPS_KEY`) ends up in the public site's JavaScript, like any browser Maps key. It is restricted in Google Cloud to this site's address and to the Maps JavaScript API only.
- The Cognito pool ID, app client ID and API URL are public identifiers, not secrets. Every API route requires a valid Cognito token.
- `.env` files are ignored by Git. Only `.env.example` is committed.
