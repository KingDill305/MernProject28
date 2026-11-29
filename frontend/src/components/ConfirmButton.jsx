import { useEffect, useRef, useState } from 'react';

// A danger button that asks "Are you sure?" on the page itself instead of with
// window.confirm(). Browser pop-ups can be blocked (some embedded browsers block them,
// and Chrome offers "prevent this page from creating dialogs"); a blocked pop-up
// counts as "Cancel", so the action silently never happened.
export default function ConfirmButton({
  children,            // button label, e.g. "Delete"
  question,            // e.g. "Delete Jane Doe?"
  confirmLabel = 'Yes, Delete',
  onConfirm,
  disabled,
  className = 'btn btn-danger btn-sm',
}) {
  const [asking, setAsking] = useState(false);
  const yesRef = useRef(null);
  const askRef = useRef(null);
  const wasAsking = useRef(false);

  // Move focus to "Yes" when the question appears, and back to the button after "Cancel",
  // so keyboard and screen-reader users don't lose their place.
  useEffect(() => {
    if (asking) yesRef.current?.focus();
    else if (wasAsking.current) askRef.current?.focus();
    wasAsking.current = asking;
  }, [asking]);

  if (!asking) {
    return (
      <button ref={askRef} type="button" className={className} disabled={disabled} onClick={() => setAsking(true)}>
        {children}
      </button>
    );
  }

  return (
    <span className="confirm-inline" role="group" aria-label={question}>
      <span className="confirm-question">{question}</span>
      <button
        ref={yesRef}
        type="button"
        className="btn btn-danger-solid btn-sm"
        disabled={disabled}
        onClick={() => { setAsking(false); onConfirm(); }}
      >
        {confirmLabel}
      </button>
      <button
        type="button"
        className="btn btn-quiet btn-sm"
        onClick={() => setAsking(false)}
        onKeyDown={(e) => e.key === 'Escape' && setAsking(false)}
      >
        Cancel
      </button>
    </span>
  );
}
