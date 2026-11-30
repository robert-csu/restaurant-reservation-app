import { DibsAnimation } from "./DibsAnimation";

// Full-screen loading screen: the Dibs animation loops until the app is ready,
// then the parent removes this component.
export function Splash() {
  return (
    <div className="splash" role="status">
      <DibsAnimation width={300} label="Loading Dibs" />
    </div>
  );
}
