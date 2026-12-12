import { useRef, useState, useCallback, useLayoutEffect } from "react";
import { contactEmail } from "../../content/contact";

const C = {
  bg: "#0a0405",
  panel: "#120607",
  orange: "#ff8a1f",
  ember: "#ff4d2e",
  amber: "#ffb347",
  dim: "#7a2a1a",
};

const MAX_LEN = 600;
const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const EMPTY_DRAFT = { name: "", email: "", message: "" };
const prefersReducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function SignalRings({ active }) {
  return (
    <div className="relative h-24 w-24">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="sc-ring absolute inset-0 rounded-full border-2"
          style={{
            borderColor: C.orange,
            animationDelay: `${i * 0.6}s`,
            animationPlayState: active ? "running" : "paused",
            opacity: active ? undefined : 0.15,
          }}
        />
      ))}
      <span
        className="absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2"
        style={{ background: C.orange, boxShadow: `0 0 14px ${C.orange}` }}
      />
    </div>
  );
}

function Field({ id, label, error, children }) {
  return (
    <div className="sc-field">
      <div className="mb-1 flex items-center justify-between gap-2 text-xs" style={{ color: C.amber }}>
        <label htmlFor={id}>&gt; {label}</label>
        {error && (
          <span id={`${id}-error`} style={{ color: C.ember }}>{error}</span>
        )}
      </div>
      {children}
    </div>
  );
}

export default function SignalContact() {
  const wrapRef = useRef(null);
  const tiltRef = useRef(null);
  const nameRef = useRef(null);
  const submitRef = useRef(null);
  const mailLinkRef = useRef(null);
  const moveFaceFocus = useRef(false);

  const [values, setValues] = useState(EMPTY_DRAFT);
  const [errors, setErrors] = useState({});
  const [draftLink, setDraftLink] = useState("");
  const [ripple, setRipple] = useState(null);
  const flipped = Boolean(draftLink);

  useLayoutEffect(() => {
    if (!moveFaceFocus.current) return;
    moveFaceFocus.current = false;
    (flipped ? mailLinkRef : nameRef).current?.focus({ preventScroll: true });
  }, [flipped]);

  const addRipple = (e) => {
    if (prefersReducedMotion() || !e.detail) return;
    const r = e.currentTarget.getBoundingClientRect();
    setRipple({ id: e.timeStamp, x: e.clientX - r.left, y: e.clientY - r.top, size: Math.max(r.width, r.height) * 2.2 });
  };

  const handleMove = useCallback(
    (e) => {
      if (flipped || !tiltRef.current || !wrapRef.current) return;
      if (e.pointerType === "touch" || prefersReducedMotion()) return;
      const r = wrapRef.current.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      tiltRef.current.style.transform = `rotateX(${(-y * 9).toFixed(2)}deg) rotateY(${(x * 12).toFixed(2)}deg)`;
    },
    [flipped]
  );

  const resetTilt = useCallback(() => {
    if (tiltRef.current) tiltRef.current.style.transform = "rotateX(0deg) rotateY(0deg)";
  }, []);
  const onChange = (e) => {
    const { name, value } = e.target;
    setValues((v) => ({ ...v, [name]: value }));
    if (errors[name]) setErrors((er) => ({ ...er, [name]: undefined }));
  };

  const shake = () => {
    if (!prefersReducedMotion()) {
      submitRef.current?.animate(
        [0, -6, 6, -4, 3, 0].map((x) => ({ translate: `${x}px` })),
        { duration: 450 }
      );
    }
  };

  const validate = (form) => {
    const er = {};
    if (values.name.trim().length < 2) er.name = "Enter your name";
    if (!emailOk(values.email.trim())) er.email = "Enter a valid email";
    if (values.message.trim().length < 10) er.message = "Write at least 10 characters";
    setErrors(er);
    const [firstError] = Object.keys(er);
    if (!firstError) return true;
    form.elements.namedItem(firstError)?.focus();
    shake();
    return false;
  };

  const onSubmit = (e) => {
    e.preventDefault();
    if (flipped || !validate(e.currentTarget)) return;

    const subject = encodeURIComponent("PRATUL.DEV inquiry");
    const message = values.message.trim().replace(/\r\n?|\n/g, "\r\n");
    const body = `Name: ${values.name.trim()}\r\nReply email: ${values.email.trim()}\r\n\r\n${message}`;
    resetTilt();
    moveFaceFocus.current = true;
    setDraftLink(`mailto:${contactEmail}?subject=${subject}&body=${encodeURIComponent(body.toWellFormed())}`);
  };

  const editDraft = () => {
    moveFaceFocus.current = true;
    setRipple(null);
    setDraftLink("");
  };

  return (
    <section
      id="signal"
      className="relative flex min-h-screen items-center justify-center px-4 py-28 font-mono"
      style={{ color: C.orange }}
    >
      <style>{`
        .sc-ring { animation: sc-ping 1.8s cubic-bezier(.2,.6,.3,1) infinite; }
        @keyframes sc-ping { 0% { transform: scale(.15); opacity: .9; } 100% { transform: scale(1.5); opacity: 0; } }
        .sc-caret { animation: sc-blink 1s steps(1) infinite; }
        @keyframes sc-blink { 50% { opacity: 0; } }
        .sc-scan { background: repeating-linear-gradient(0deg, rgba(255,138,31,.05) 0 1px, transparent 1px 3px); }
        .sc-sweep { animation: sc-sweep 5s linear infinite; }
        @keyframes sc-sweep { 0% { transform: translateY(-120%); } 100% { transform: translateY(1100%); } }
        .sc-input { background: rgba(255,138,31,.04); border: 1px solid ${C.dim}; color: ${C.amber};
          outline: none; transition: border-color .2s, box-shadow .2s, background .2s; }
        .sc-input::placeholder { color: ${C.dim}; }
        .sc-input:focus { border-color: ${C.orange}; background: rgba(255,138,31,.09);
          box-shadow: 0 0 0 1px ${C.orange}, 0 0 18px rgba(255,138,31,.35); }
        .sc-input[aria-invalid="true"] { border-color: ${C.ember}; }
        .sc-btn { transition: transform .15s, box-shadow .2s; }
        .sc-btn:hover { transform: translateZ(46px) translateY(-2px); box-shadow: 0 8px 28px rgba(255,138,31,.45); }
        .sc-btn:active { transform: translateZ(30px) translateY(1px); }
        .sc-flip > [inert] { pointer-events: none; }
        .sc-btn:focus-visible, .sc-link:focus-visible { outline: 2px solid ${C.amber}; outline-offset: 3px; }
        .sc-shine { position: absolute; inset: 0; pointer-events: none; overflow: hidden; }
        .sc-shine::after { content: ""; position: absolute; top: 0; bottom: 0; width: 40%; left: -60%;
          background: linear-gradient(100deg, transparent, rgba(255,255,255,.45), transparent);
          transform: skewX(-20deg); animation: sc-shine 3.6s ease-in-out infinite; }
        @keyframes sc-shine { 0%, 55% { left: -60%; } 80%, 100% { left: 130%; } }

        .sc-corner { position: absolute; width: 8px; height: 8px; border: 2px solid ${C.amber};
          transition: transform .25s, opacity .25s; opacity: 0; pointer-events: none; }
        .sc-btn:hover .sc-corner { opacity: 1; transform: translate(0,0); }
        .sc-corner.tl { top: 3px; left: 3px; border-right: 0; border-bottom: 0; transform: translate(4px,4px); }
        .sc-corner.tr { top: 3px; right: 3px; border-left: 0; border-bottom: 0; transform: translate(-4px,4px); }
        .sc-corner.bl { bottom: 3px; left: 3px; border-right: 0; border-top: 0; transform: translate(4px,-4px); }
        .sc-corner.br { bottom: 3px; right: 3px; border-left: 0; border-top: 0; transform: translate(-4px,-4px); }
        .sc-plane { transition: transform .35s cubic-bezier(.4,0,.2,1); }
        .sc-btn:hover .sc-plane { transform: translate(5px,-5px) rotate(-8deg); }

        .sc-ripple { position: absolute; border-radius: 9999px; background: rgba(255,255,255,.55); pointer-events: none;
          transform: translate(-50%,-50%) scale(0); animation: sc-ripple .6s ease-out forwards; }
        @keyframes sc-ripple { to { transform: translate(-50%,-50%) scale(1); opacity: 0; } }

        @media (prefers-reduced-motion: reduce) {
          .sc-shine::after, .sc-ripple, .sc-ring, .sc-caret, .sc-sweep { animation: none !important; }
          .sc-tilt, .sc-flip { transition: none !important; }
        }
      `}</style>

      <div
        ref={wrapRef}
        onPointerMove={handleMove}
        onPointerLeave={resetTilt}
        className="w-full max-w-xl"
        style={{ perspective: "1400px" }}
      >
        <div
          ref={tiltRef}
          className="sc-tilt relative"
          style={{
            transformStyle: "preserve-3d",
            transition: "transform .18s ease-out",
          }}
        >
          {[-18, -36].map((z, i) => (
            <div
              key={z}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                transform: `translateZ(${z}px)`,
                border: `1px solid ${C.dim}`,
                background: i === 0 ? "rgba(255,77,46,.05)" : "transparent",
                opacity: 0.7 - i * 0.3,
              }}
            />
          ))}

          <div
            className="sc-flip relative"
            style={{
              transformStyle: "preserve-3d",
              transition: "transform .9s cubic-bezier(.5,-0.1,.2,1.1)",
              transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)",
            }}
          >
            <form
              onSubmit={onSubmit}
              noValidate
              inert={flipped}
              className="relative overflow-hidden"
              style={{
                backfaceVisibility: "hidden",
                WebkitBackfaceVisibility: "hidden",
                background: C.panel,
                border: `1px solid ${C.orange}`,
                boxShadow: `0 0 40px rgba(255,138,31,.18), inset 0 0 40px rgba(255,77,46,.06)`,
              }}
            >
              <div className="sc-scan pointer-events-none absolute inset-0" />
              <div
                className="sc-sweep pointer-events-none absolute left-0 right-0 h-8"
                style={{ background: "linear-gradient(transparent, rgba(255,138,31,.10), transparent)" }}
              />

              <div
                className="flex items-center justify-between px-5 py-3 text-xs"
                style={{ borderBottom: `1px solid ${C.dim}`, color: C.amber }}
              >
                <span>&gt; OPEN_CHANNEL</span>
                <span className="flex items-center gap-2">
                  <span
                    className="inline-block h-2 w-2 rounded-full"
                    style={{ background: C.amber }}
                  />
                  EMAIL
                </span>
              </div>

              <div className="relative space-y-5 p-6 sm:p-8" style={{ transformStyle: "preserve-3d" }}>
                <div style={{ transform: "translateZ(38px)" }}>
                  <h2 className="text-2xl font-bold sm:text-3xl" style={{ color: C.orange, textShadow: `0 0 14px rgba(255,138,31,.55)` }}>
                    Compose a message<span aria-hidden="true" className="sc-caret ml-1 inline-block h-6 w-3 align-middle" style={{ background: C.orange }} />
                  </h2>
                  <p className="mt-2 text-sm" style={{ color: C.amber }}>
                    Prepare a draft for your email app, or email{" "}
                    <a href={`mailto:${contactEmail}`} className="sc-link break-all underline underline-offset-4">{contactEmail}</a>.
                  </p>
                </div>

                <div style={{ transform: "translateZ(22px)" }} className="space-y-5">
                  <Field id="sc-name" label="name" error={errors.name}>
                    <input
                      ref={nameRef}
                      id="sc-name"
                      name="name"
                      autoComplete="name"
                      value={values.name}
                      onChange={onChange}
                      maxLength={120}
                      aria-invalid={!!errors.name}
                      aria-describedby={errors.name ? "sc-name-error" : undefined}
                      placeholder="Your name"
                      className="sc-input w-full px-3 py-2.5 text-sm"
                    />
                  </Field>

                  <Field id="sc-email" label="email" error={errors.email}>
                    <input
                      id="sc-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      value={values.email}
                      onChange={onChange}
                      maxLength={254}
                      aria-invalid={!!errors.email}
                      aria-describedby={errors.email ? "sc-email-error" : undefined}
                      placeholder="you@example.com"
                      className="sc-input w-full px-3 py-2.5 text-sm"
                    />
                  </Field>

                  <Field id="sc-message" label="message" error={errors.message}>
                    <textarea
                      id="sc-message"
                      name="message"
                      rows={5}
                      value={values.message}
                      onChange={onChange}
                      maxLength={MAX_LEN}
                      aria-invalid={!!errors.message}
                      aria-describedby={errors.message ? "sc-message-error" : undefined}
                      placeholder="What are you building?"
                      className="sc-input w-full resize-none px-3 py-2.5 text-sm"
                    />
                    <div className="mt-1 text-right text-[11px]" style={{ color: values.message.length > MAX_LEN - 50 ? C.ember : C.dim }}>
                      {values.message.length}/{MAX_LEN}
                    </div>
                  </Field>

                </div>

                <div style={{ transform: "translateZ(30px)", transformStyle: "preserve-3d" }}>
                  <button
                    ref={submitRef}
                    type="submit"
                    onClick={addRipple}
                    className="sc-btn relative w-full overflow-hidden px-6 py-3.5 text-sm font-bold"
                    style={{
                      background: `linear-gradient(135deg, ${C.orange}, ${C.ember})`,
                      color: C.bg,
                      boxShadow: `0 4px 20px rgba(255,138,31,.3)`,
                    }}
                  >
                    <span className="sc-shine" />

                    <span className="sc-corner tl" />
                    <span className="sc-corner tr" />
                    <span className="sc-corner bl" />
                    <span className="sc-corner br" />

                    {ripple && (
                      <span key={ripple.id} className="sc-ripple" onAnimationEnd={() => setRipple(null)}
                        style={{ left: ripple.x, top: ripple.y, width: ripple.size, height: ripple.size }} />
                    )}

                    <span className="relative flex items-center justify-center gap-2">
                      Prepare email draft
                      <svg aria-hidden="true" className="sc-plane" width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M2 21l21-9L2 3v7l15 2-15 2z" />
                      </svg>
                    </span>
                  </button>
                </div>
              </div>
            </form>

            <div
              inert={!flipped}
              className="absolute inset-0 flex flex-col items-center justify-center gap-6 overflow-hidden px-8 text-center"
              style={{
                backfaceVisibility: "hidden",
                WebkitBackfaceVisibility: "hidden",
                transform: "rotateY(180deg)",
                background: C.panel,
                border: `1px solid ${C.orange}`,
                boxShadow: `0 0 50px rgba(255,138,31,.25)`,
              }}
            >
              <div className="sc-scan pointer-events-none absolute inset-0" />
              <SignalRings active={flipped} />
              <div className="relative">
                <h3 className="text-2xl font-bold" style={{ textShadow: `0 0 14px rgba(255,138,31,.55)` }}>
                  Email draft ready
                </h3>
                <p className="mt-3 text-sm" style={{ color: C.amber }}>
                  Open your email app to review and send the draft.
                </p>
              </div>
              <div className="relative flex flex-wrap justify-center gap-3">
                <a
                  ref={mailLinkRef}
                  href={draftLink || undefined}
                  className="sc-link inline-flex min-h-11 items-center px-5 py-2 text-sm font-bold hover:brightness-110"
                  style={{ background: `linear-gradient(135deg, ${C.orange}, ${C.ember})`, color: C.bg }}
                >
                  Open email app
                </a>
                <button
                  type="button"
                  onClick={editDraft}
                  className="sc-link min-h-11 px-5 py-2 text-sm transition-colors hover:bg-[rgba(255,138,31,.12)]"
                  style={{ border: `1px solid ${C.orange}`, color: C.orange }}
                >
                  Edit draft
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="sr-only" role="status">
        {flipped ? "Email draft ready" : ""}
      </div>
    </section>
  );
}
