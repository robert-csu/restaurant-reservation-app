interface ImportMetaEnv {
  readonly VITE_AWS_REGION: string;
  readonly VITE_USER_POOL_ID: string;
  readonly VITE_USER_POOL_CLIENT_ID: string;
  readonly VITE_API_URL: string;
  /** Browser key for the Google map (Maps JavaScript API only, restricted to our site). */
  readonly VITE_GOOGLE_MAPS_KEY?: string;
  /** Optional Map ID; Google's DEMO_MAP_ID is used when empty. */
  readonly VITE_GOOGLE_MAP_ID?: string;
}
