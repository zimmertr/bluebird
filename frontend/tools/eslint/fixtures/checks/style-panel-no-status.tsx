// Must trip: a message mark, a status colour and a live region outside the
// list.
export const Row = () => <p role="status" className={`${MESSAGE_MARK.warn} ${STATUS.warn}`} />
