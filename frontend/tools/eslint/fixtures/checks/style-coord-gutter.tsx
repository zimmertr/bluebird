// Must trip: a bare status colour and a live region in the coordinates box,
// and a gutter that lost its flag.
export default function CoordinateBox() {
  return <p role="status" className={STATUS.error} />
}
