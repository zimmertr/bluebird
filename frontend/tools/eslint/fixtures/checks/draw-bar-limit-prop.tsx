// Must trip: a draw bar that takes no area cap.
interface Props {
  drawPointCount: number
}
export default function MapDrawBar({ drawPointCount }: Props) {
  return <p>{drawPointCount}</p>
}
