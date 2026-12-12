import { useEffect, useState } from "react";
import Modal from "../ui/Modal";

const nodes = [
  { icon: "🌐", title: "Browser", subtitle: "Client" },
  { icon: "⚡", title: "FastAPI", subtitle: "Backend" },
  { icon: "🟠", title: "Redis", subtitle: "Cache" },
  { icon: "🐘", title: "PostgreSQL", subtitle: "Database" },
];

const services = ["API", "Redis", "RabbitMQ", "Database"];


function StatusPanel({ onClose }) {
  const [activeNode, setActiveNode] = useState(0);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const interval = setInterval(() => {
      setActiveNode((prev) => (prev + 1) % nodes.length);
    }, 800);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="w-full border-2 border-orange-600 bg-[#1a0908] shadow-[0_0_30px_rgba(255,120,0,0.2)]">
      <div className="flex items-center justify-between border-b border-orange-600 px-5 py-3">
        <h2 className="text-sm font-bold tracking-wide">SYSTEM STATUS</h2>
        <button
          type="button"
          data-initial-focus
          onClick={onClose}
          aria-label="Close system status"
          className="min-h-11 min-w-11 text-sm text-orange-500 transition hover:text-white focus-visible:outline-2 focus-visible:outline-orange-300"
        >
          [X]
        </button>
      </div>

      <div className="px-5 py-5">
        {nodes.map((node, index) => (
          <div key={node.title}>
            <div className="flex items-center gap-4">
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border text-xl transition-all duration-500 ${
                  activeNode === index
                    ? "border-orange-400 bg-orange-500/20 shadow-[0_0_20px_#f97316]"
                    : "border-orange-700"
                }`}
              >
                {node.icon}
              </div>

              <div>
                <h3 className="text-sm font-bold leading-tight">{node.title}</h3>
                <p className="text-xs text-gray-400">{node.subtitle}</p>
              </div>
            </div>

            {index !== nodes.length - 1 && (
              <div className="relative ml-[21px] h-6 border-l-2 border-dashed border-orange-700">
                {activeNode === index && (
                  <div className="absolute left-[-7px] top-1/2 h-3 w-3 -translate-y-1/2 rounded-full bg-orange-500 shadow-[0_0_12px_#f97316] motion-safe:animate-bounce" />
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="border-t border-orange-600 px-5 py-4">
        <h3 className="mb-3 text-sm text-orange-500">ILLUSTRATIVE SERVICES</h3>

        <div className="space-y-2 text-sm">
          {services.map((name) => (
            <div key={name} className="flex items-center justify-between">
              <span>{name}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function SystemStatusModal({ onClose }) {
  return (
    <Modal
      label="System status"
      onClose={onClose}
      className="open:grid place-items-center overflow-auto bg-black/70 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md text-white">
        <StatusPanel onClose={onClose} />
      </div>
    </Modal>
  );
}

function SysButton({ onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-11 items-center gap-2 border border-orange-900 bg-orange-950/40 px-3 py-1.5 font-mono text-xs text-orange-400 transition hover:border-orange-500 focus-visible:outline-2 focus-visible:outline-orange-300"
      aria-label="Open system status"
    >
      <span className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full motion-safe:animate-ping rounded-full bg-orange-400 opacity-75" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-orange-500" />
      </span>
      SYS
    </button>
  );
}

export default function SystemStatus() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <SysButton onClick={() => setOpen(true)} />
      {open && <SystemStatusModal onClose={() => setOpen(false)} />}
    </>
  );
}
