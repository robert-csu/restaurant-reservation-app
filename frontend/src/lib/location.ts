// Asks the browser where the user is. Resolves null if they decline, the browser
// can't tell, or nobody answers the permission prompt within `waitMs`.
import { MOCK } from "../dev/mock";

export function getBrowserLocation(waitMs = 10000): Promise<{ latitude: number; longitude: number } | null> {
  if (MOCK) return Promise.resolve({ latitude: 39.74, longitude: -104.99 });
  return new Promise((resolve) => {
    if (!("geolocation" in navigator)) {
      resolve(null);
      return;
    }

    // The browser's own timeout doesn't count time spent on the permission
    // prompt, so we keep our own timer too.
    const timer = setTimeout(() => resolve(null), waitMs);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        clearTimeout(timer);
        // Rounded to about 1 km: enough to find nearby restaurants.
        resolve({
          latitude: Math.round(pos.coords.latitude * 100) / 100,
          longitude: Math.round(pos.coords.longitude * 100) / 100,
        });
      },
      () => {
        clearTimeout(timer);
        resolve(null);
      },
      { maximumAge: 10 * 60 * 1000, timeout: 8000 },
    );
  });
}
