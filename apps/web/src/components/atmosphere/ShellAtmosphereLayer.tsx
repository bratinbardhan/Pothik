import { SmoothScrollProvider } from "@/components/shell/SmoothScrollProvider";
import { CherryBlossomBg } from "./CherryBlossomBg";
import { MountainFooter } from "./MountainFooter";

/**
 * Single lazy-loaded atmospheric bundle for non-/live routes.
 * Keeps Lenis, blossom keyframes, and the heritage skyline footer completely
 * outside the initial JS entry chunk and off the /live map cockpit.
 */
export function ShellAtmosphereLayer() {
  return (
    <>
      <SmoothScrollProvider />
      <CherryBlossomBg />
      <MountainFooter />
    </>
  );
}

export default ShellAtmosphereLayer;
