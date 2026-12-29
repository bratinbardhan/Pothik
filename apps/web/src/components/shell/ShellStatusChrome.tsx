import { InstallAppPrompt } from "./InstallAppPrompt";
import { NetworkStatusBanner } from "./NetworkStatusBanner";
import { StorageNoticeBanner } from "./StorageNoticeBanner";

/**
 * Single lazy wrapper for calm shell status chrome.
 * Mounted across all routes (including /live) while keeping status banners
 * and install logic outside the initial JS entry chunk.
 */
export function ShellStatusChrome() {
  return (
    <>
      <NetworkStatusBanner />
      <StorageNoticeBanner />
      <InstallAppPrompt />
    </>
  );
}

export default ShellStatusChrome;
