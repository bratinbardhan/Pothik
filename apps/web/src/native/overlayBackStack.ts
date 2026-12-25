export type OverlayBackHandler = () => void;

const stack: OverlayBackHandler[] = [];

export function registerOverlayBackHandler(
  handler: OverlayBackHandler
): () => void {
  stack.push(handler);
  return () => {
    const idx = stack.lastIndexOf(handler);
    if (idx !== -1) {
      stack.splice(idx, 1);
    }
  };
}

export function dismissTopOverlay(): boolean {
  const top = stack[stack.length - 1];
  if (!top) {
    return false;
  }
  top();
  return true;
}

export function getOpenOverlayCount(): number {
  return stack.length;
}

export function clearOverlayBackStackForTests(): void {
  stack.length = 0;
}
