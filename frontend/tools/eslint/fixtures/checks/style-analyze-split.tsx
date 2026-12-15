// Must trip: a split with no live region, no list to open, and a blocker
// that disables Analyze instead of greying it.
export default function AnalyzeSplit({ blocked }: { blocked: boolean }) {
  return (
    <button onClick={onAnalyze} disabled={blocked}>
      Analyze
    </button>
  )
}
