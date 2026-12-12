import React, { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, Check } from "lucide-react";

export default function PothikSelect({
  value,
  onChange,
  options = [],
  placeholder = "Select option",
  ariaLabel = "Select option",
  icon: LeadingIcon = null,
  size = "md",
  variant = "default",
  align = "left",
  disabled = false,
  className = "",
  menuClassName = "",
}) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const rootRef = useRef(null);
  const listboxId = useId();

  const normalizedOptions = options.map((opt) =>
    typeof opt === "object" && opt !== null
      ? opt
      : { value: opt, label: String(opt) }
  );

  const selectedIndex = normalizedOptions.findIndex(
    (opt) => String(opt.value) === String(value)
  );
  const selectedOption = selectedIndex >= 0 ? normalizedOptions[selectedIndex] : null;

  useEffect(() => {
    function handleOutside(e) {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    function handleEsc(e) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, []);

  useEffect(() => {
    if (open) {
      setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0);
    }
  }, [open, selectedIndex]);

  function handleSelect(opt) {
    if (disabled || opt.disabled) return;
    onChange?.(opt.value, opt);
    setOpen(false);
  }

  function handleKeyDown(e) {
    if (disabled) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else {
        setActiveIndex((prev) =>
          normalizedOptions.length ? (prev + 1) % normalizedOptions.length : 0
        );
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else {
        setActiveIndex((prev) =>
          normalizedOptions.length
            ? (prev - 1 + normalizedOptions.length) % normalizedOptions.length
            : 0
        );
      }
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else if (activeIndex >= 0 && normalizedOptions[activeIndex]) {
        handleSelect(normalizedOptions[activeIndex]);
      }
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  }

  const triggerBase =
    variant === "ghost"
      ? "rounded-full bg-transparent hover:bg-white/80 text-[#132625] border border-transparent"
      : variant === "pill"
      ? "rounded-full border border-[#132625]/15 bg-white hover:border-[#C97A1B]/60 text-[#132625] shadow-xs"
      : "w-full rounded-xl border border-[#132625]/15 bg-[#FBF9F4] hover:border-[#C97A1B]/60 hover:bg-white text-[#132625]";

  const sizeClass =
    size === "sm"
      ? "min-h-[38px] sm:min-h-[32px] px-2.5 py-1 text-xs font-semibold gap-1.5"
      : "min-h-[44px] px-3.5 py-2.5 text-sm font-medium gap-2";

  return (
    <div ref={rootRef} className={`relative ${variant === "default" ? "w-full" : "inline-block"} ${className}`}>
      <button
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        onKeyDown={handleKeyDown}
        className={`inline-flex items-center justify-between text-left transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C97A1B]/50 disabled:cursor-not-allowed disabled:opacity-55 ${triggerBase} ${sizeClass} ${
          open && variant === "default" ? "border-[#C97A1B] bg-white shadow-sm" : ""
        }`}
      >
        <span className="inline-flex min-w-0 items-center gap-1.5">
          {LeadingIcon ? (
            <LeadingIcon className={`${size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4"} shrink-0 text-[#1B5E3F]`} />
          ) : null}
          {selectedOption?.badge ? (
            <span className="font-mono-num shrink-0 text-[11px] font-semibold text-[#C97A1B]">
              {selectedOption.badge}
            </span>
          ) : null}
          <span className="truncate">
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </span>
        <ChevronDown
          className={`${size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4"} shrink-0 text-[#3B5250] transition-transform duration-200 ${
            open ? "rotate-180 text-[#C97A1B]" : ""
          }`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.ul
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel}
            initial={{ opacity: 0, y: -5, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
            className={`absolute top-full z-50 mt-1.5 max-h-64 min-w-[170px] max-w-[calc(100vw-1.5rem)] overflow-y-auto rounded-2xl border border-[#132625]/15 bg-[#FBF9F4] p-1.5 shadow-[0_18px_42px_rgba(19,38,37,0.18)] backdrop-blur-md ${
              align === "right" ? "right-0" : "left-0"
            } ${variant === "default" ? "w-full" : ""} ${menuClassName}`}
          >
            {normalizedOptions.map((opt, idx) => {
              const isSelected = String(opt.value) === String(value);
              const isHighlighted = idx === activeIndex;
              return (
                <li
                  key={String(opt.value)}
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => handleSelect(opt)}
                  className={`flex min-h-[42px] sm:min-h-0 cursor-pointer items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 sm:py-2 text-left transition-colors duration-100 ${
                    isSelected
                      ? "bg-[#132625] text-[#FBF9F4]"
                      : isHighlighted
                      ? "bg-[#F1ECE1] text-[#132625]"
                      : "text-[#132625] hover:bg-[#F1ECE1]"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      {opt.badge ? (
                        <span
                          className={`font-mono-num shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                            isSelected
                              ? "bg-white/15 text-[#C97A1B]"
                              : "bg-[#132625]/8 text-[#1B5E3F]"
                          }`}
                        >
                          {opt.badge}
                        </span>
                      ) : null}
                      <span className="truncate text-xs font-semibold sm:text-[13px]">
                        {opt.label}
                      </span>
                    </div>
                    {opt.sublabel ? (
                      <div
                        className={`mt-0.5 truncate text-[11px] ${
                          isSelected ? "text-[#FBF9F4]/75" : "text-[#3B5250]"
                        }`}
                      >
                        {opt.sublabel}
                      </div>
                    ) : null}
                  </div>

                  {isSelected && (
                    <Check className="h-3.5 w-3.5 shrink-0 text-[#C97A1B]" />
                  )}
                </li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
