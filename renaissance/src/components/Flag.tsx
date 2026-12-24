/** Private preview only. Public data never carries an unconfirmed flag. */
export function Flag({ show, need }: { show: boolean; need?: string }) {
  if (!show) return null;
  return (
    <span className="flag">
      <b lang="en">Needs confirmation</b>
      {need ? <span>{need}</span> : null}
    </span>
  );
}
