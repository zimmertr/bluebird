// Must trip: a message marked outside the list, and the list's own row
// rendered from somewhere else.
export const Panel = () => (
  <div>
    <p className={MESSAGE_MARK.warn}>Warning</p>
    <MessageRow message={{ key: 'k', text: 't', severity: 'warn' }} sheet={false} onDismiss={() => {}} />
  </div>
)
