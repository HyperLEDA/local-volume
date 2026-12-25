import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

export type CoordinateCopyOption = {
  label: string;
  value: string | null;
};

type Props = {
  label: string;
  options: CoordinateCopyOption[];
};

export function CoordinateCopyButton({ label, options }: Props) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ left: 0, top: 0 });
  const [status, setStatus] = useState("");
  const available = options.filter((option) => option.value !== null);

  function cancelClose() {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  }

  function show() {
    cancelClose();
    const rect = trigger.current?.getBoundingClientRect();
    if (!rect || available.length === 0) return;

    const width = Math.min(288, window.innerWidth - 16);
    const height = 44 + available.length * 52;

    setPosition({
      left: Math.max(
        8,
        Math.min(rect.right - width, window.innerWidth - width - 8),
      ),
      top:
        rect.bottom + height + 8 < window.innerHeight
          ? rect.bottom + 4
          : Math.max(8, rect.top - height - 4),
    });

    setStatus("");
    setOpen(true);
  }

  function scheduleClose() {
    cancelClose();
    timer.current = setTimeout(() => {
      setOpen(false);
      setStatus("");
    }, 240);
  }

  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
    },
    [],
  );

  useEffect(() => {
    if (!open) return;

    function closeOutside(event: PointerEvent) {
      const target = event.target as Node;
      if (
        !trigger.current?.contains(target) &&
        !panel.current?.contains(target)
      ) {
        setOpen(false);
      }
    }

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    }

    function close() {
      setOpen(false);
    }

    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);

    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [open]);

  async function copy(value: string | null) {
    if (value === null) return;

    try {
      await navigator.clipboard.writeText(value);
      setStatus("Copied");
    } catch {
      setStatus("Copy failed");
    }
  }

  return (
    <span className="coordinate-copy-control">
      <button
        ref={trigger}
        type="button"
        className="coordinate-copy-button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        disabled={available.length === 0}
        onPointerEnter={show}
        onPointerLeave={scheduleClose}
        onClick={() => {
          show();
          requestAnimationFrame(() => {
            panel.current?.querySelector("button")?.focus();
          });
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") {
            event.preventDefault();
            show();
            requestAnimationFrame(() => {
              panel.current?.querySelector("button")?.focus();
            });
          }
        }}
      >
        <svg
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="8" y="8" width="12" height="12" rx="2" />
          <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
        </svg>
      </button>

      {open &&
        createPortal(
          <div
            ref={panel}
            id={id}
            role="group"
            aria-label={label}
            className="coordinate-copy-menu"
            style={position}
            onPointerEnter={cancelClose}
            onPointerLeave={scheduleClose}
            onFocus={cancelClose}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) {
                scheduleClose();
              }
            }}
          >
            <div className="coordinate-copy-menu-heading">
              <span>{label}</span>
              <span role="status">{status}</span>
            </div>

            {available.map((option) => (
              <button
                type="button"
                key={option.label}
                className="coordinate-copy-option"
                onClick={() => void copy(option.value)}
              >
                <span>{option.label}</span>
                <code>{option.value}</code>
              </button>
            ))}
          </div>,
          document.body,
        )}
    </span>
  );
}
