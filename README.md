# Dibs

Dibs is a personalized restaurant discovery app developed for CSU CIS 360. It combines saved dining preferences with live Google Places data to rank nearby restaurants, surface reservation availability, and keep a user's favorites and hidden places.

## Features

- Amazon Cognito sign-up, sign-in, account deletion, and authenticated API requests
- Saved location, party size, budget, cuisine tastes, and dietary restrictions
- Personalized restaurant ranking based on cuisine matches, dietary needs, and ratings
- Text and map-area searches using the Google Places API (New)
- Separate recommendations for reservable and non-reservable restaurants
- Interactive Google Maps view, restaurant details, favorites, and hidden restaurants
- DynamoDB-backed profiles and saved-place lists

## Architecture

- `frontend/` — React 19, TypeScript, Vite, AWS Amplify, and Google Maps
- `backend/` — Node.js and TypeScript AWS Lambda
- Amazon API Gateway — REST routes protected by a Cognito authorizer
- Amazon DynamoDB — User profiles and saved restaurant lists
- Google Places — Restaurant search, details, photos, and reservation links
- AWS Systems Manager — Backend Google Places credentials
- GitHub Actions and GitHub Pages — Frontend build and deployment

## Run the frontend locally

Node.js 24 and npm are recommended.

```sh
cd frontend
cp .env.example .env
npm install
npm run dev
```

Fill in the Google Maps variables in `.env`. The AWS values in `.env.example` identify the project's existing development resources and should be replaced when deploying a separate environment.

## Build and validate

Frontend:

```sh
cd frontend
npm run build
npm run lint
```

Backend:

```sh
cd backend
npm run typecheck
npm run build
```

The backend requires AWS credentials and environment variables for its DynamoDB tables and Google Places configuration. See `backend/src/lib/env.ts` and `backend/src/lib/db.ts` for the runtime settings.

## Deployment

Pushing to `main` runs `.github/workflows/deploy-pages.yml`, which builds `frontend/` and publishes it to GitHub Pages. Configure the following in **Settings → Secrets and variables → Actions**:

| Name | Kind |
|---|---|
| `VITE_AWS_REGION`, `VITE_USER_POOL_ID`, `VITE_USER_POOL_CLIENT_ID`, `VITE_API_URL`, `VITE_GOOGLE_MAP_ID` | Variables |
| `VITE_GOOGLE_MAPS_KEY` | Secret |

## Security and scope

- The backend Google Places key is stored in AWS Systems Manager Parameter Store, not in the repository or browser.
- The browser Maps key is public by nature and should be restricted to the deployed site and Maps JavaScript API in Google Cloud.
- Cognito pool and app client identifiers are public configuration, not secrets.
- Every backend route is intended to require a valid Cognito token.
- `.env` files are ignored by Git; only `.env.example` is committed.
- This repository is an educational full-stack application and is not configured as a production service.
