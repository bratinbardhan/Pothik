import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { User } from "lucide-react";
import { useAuthSession, validateStoredSession } from "./authClient";
import { ProfileMenu } from "./ProfileMenu";

const AuthModal = lazy(() => import("./AuthModal"));

/**
 * Single lazy header utility slot mounted by AppShell.
 * Renders Sign In / ProfileMenu and defers AuthModal until opened.
 */
export function HeaderAuthSlot() {
  const session = useAuthSession();
  const [modalOpen, setModalOpen] = useState(false);
  const validatedRef = useRef(false);

  useEffect(() => {
    if (validatedRef.current) {
      return;
    }
    if (!session?.token) {
      return;
    }
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      return;
    }
    validatedRef.current = true;
    void validateStoredSession();
  }, [session?.token]);

  if (session?.user) {
    return <ProfileMenu user={session.user} />;
  }

  return (
    <>
      <button
        type="button"
        data-testid="header-auth-signin-btn"
        aria-label="Sign in with Trail Pass"
        onClick={() => setModalOpen(true)}
        className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[color:var(--pothik-hairline)] bg-[var(--pothik-surface)] px-2.5 text-xs font-medium text-[#132625] transition-colors duration-150 hover:border-[color:var(--pothik-hairline-strong)] hover:bg-[#F1ECE1]/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] cursor-pointer sm:px-3 lg:px-2.5 xl:px-3"
      >
        <User
          className="h-4 w-4 shrink-0 text-[#1B5E3F]"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <span className="hidden sm:inline lg:hidden xl:inline">Sign In</span>
      </button>

      {modalOpen ? (
        <Suspense fallback={null}>
          <AuthModal
            open={modalOpen}
            onClose={() => setModalOpen(false)}
          />
        </Suspense>
      ) : null}
    </>
  );
}

export default HeaderAuthSlot;
