// Must trip: a split module that mounts no live region.
export function MessageRegion() {
  return <div className={SR_ONLY} />
}
