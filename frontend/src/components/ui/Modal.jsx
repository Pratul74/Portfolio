import { useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";

export default function Modal({ label, onClose, onKeyDown, className, children }) {
  const dialogRef = useRef(null);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = "hidden";
    dialog.querySelector("[data-initial-focus]")?.focus({ preventScroll: true });

    return () => {
      dialog.close();
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus({ preventScroll: true });
    };
  }, []);

  const handleKeyDown = (event) => {
    if (event.key === "Tab") {
      const controls = dialogRef.current.querySelectorAll("a[href], button:not([disabled])");
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }
    onKeyDown?.(event);
  };

  return createPortal(
    <dialog
      ref={dialogRef}
      aria-label={label}
      aria-modal="true"
      className={`fixed inset-0 m-0 h-full max-h-none w-full max-w-none bg-transparent backdrop:bg-transparent ${className}`}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      onKeyDown={handleKeyDown}
    >
      {children}
    </dialog>,
    document.body
  );
}
