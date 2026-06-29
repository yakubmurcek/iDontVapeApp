/**
 * Pure latch for the one-per-install `app_installed` analytics event. Kept in
 * its own dependency-free module (no store / native imports) so the once-only
 * behaviour is unit-testable under node — see utils/analyticsBootstrap for the
 * store-wired caller (trackInstallOnce) and why the event is emitted here rather
 * than from Superwall's pre-consent `appInstall`.
 */
export function emitInstallOnce(deps: {
  alreadyTracked: boolean
  fire: () => void
  markTracked: () => void
}): void {
  if (deps.alreadyTracked) return
  deps.fire()
  deps.markTracked()
}
