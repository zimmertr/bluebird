// Must trip: a status colour in the list body, a live region of its own, no
// MessageRow at all, no <MessageRow> rendered, and no Menu under the list.
export default function MessageList() {
  return (
    <div role="status" className={STATUS.warn}>
      Warning
    </div>
  )
}
