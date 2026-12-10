"use client";

import { Check, ChevronDown } from "lucide-react";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState, type AriaAttributes, type CSSProperties, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

export interface ModernSelectOption<T extends string = string> {
  value: T;
  label: string;
  description?: string;
  disabled?: boolean;
}

interface ModernSelectProps<T extends string = string> {
  options: ModernSelectOption<T>[];
  value: T;
  onValueChange: (value: T) => void;
  id?: string;
  name?: string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: AriaAttributes["aria-invalid"];
  "aria-required"?: AriaAttributes["aria-required"];
}

type MenuPosition = CSSProperties & { left: number; width: number; maxHeight: number };

export function ModernSelect<T extends string = string>({
  options,
  value,
  onValueChange,
  id,
  name,
  placeholder = "Choose an option",
  disabled = false,
  className,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  "aria-required": ariaRequired,
}: ModernSelectProps<T>) {
  const pathname = usePathname();
  const generatedId = useId();
  const triggerId = id ?? `modern-select-${generatedId}`;
  const listboxId = `${triggerId}-listbox`;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [position, setPosition] = useState<MenuPosition | null>(null);
  const selected = options.find((option) => option.value === value);

  const enabledIndex = useCallback((from: number, direction: 1 | -1) => {
    if (!options.length) return -1;
    for (let count = 1; count <= options.length; count += 1) {
      const index = (from + direction * count + options.length * 2) % options.length;
      if (!options[index]?.disabled) return index;
    }
    return -1;
  }, [options]);

  const initialIndex = useCallback(() => {
    const selectedIndex = options.findIndex((option) => option.value === value && !option.disabled);
    return selectedIndex >= 0 ? selectedIndex : options.findIndex((option) => !option.disabled);
  }, [options, value]);

  const updatePosition = useCallback(() => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const gutter = 8;
    const viewportWidth = document.documentElement.clientWidth;
    const viewportHeight = window.innerHeight;
    const availableWidth = Math.max(0, viewportWidth - gutter * 2);
    const width = Math.min(Math.max(rect.width, Math.min(240, availableWidth)), availableWidth);
    const left = Math.max(gutter, Math.min(rect.left, viewportWidth - width - gutter));
    const spaceBelow = viewportHeight - rect.bottom - gutter * 2;
    const spaceAbove = rect.top - gutter * 2;
    const above = spaceBelow < 190 && spaceAbove > spaceBelow;
    const availableHeight = Math.max(44, Math.min(320, above ? spaceAbove : spaceBelow));
    setPosition(above ? {
      left,
      width,
      maxHeight: availableHeight,
      bottom: viewportHeight - rect.top + gutter,
    } : {
      left,
      width,
      maxHeight: availableHeight,
      top: rect.bottom + gutter,
    });
  }, []);

  const openAt = useCallback((index: number) => {
    updatePosition();
    setActiveIndex(index);
    setOpen(true);
  }, [updatePosition]);

  const choose = useCallback((index: number) => {
    const option = options[index];
    if (!option || option.disabled) return;
    onValueChange(option.value);
    setOpen(false);
    triggerRef.current?.focus();
  }, [onValueChange, options]);

  useEffect(() => { setOpen(false); }, [pathname, disabled]);

  useEffect(() => {
    if (!open) return;
    const onOutside = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (target && !triggerRef.current?.contains(target) && !menuRef.current?.contains(target)) setOpen(false);
    };
    const onViewportChange = () => updatePosition();
    document.addEventListener("pointerdown", onOutside);
    window.addEventListener("resize", onViewportChange);
    window.addEventListener("scroll", onViewportChange, true);
    return () => {
      document.removeEventListener("pointerdown", onOutside);
      window.removeEventListener("resize", onViewportChange);
      window.removeEventListener("scroll", onViewportChange, true);
    };
  }, [open, updatePosition]);

  useEffect(() => {
    if (open && activeIndex >= 0) optionRefs.current[activeIndex]?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, open]);

  const onTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (event.key === "Tab") {
      if (open) setOpen(false);
      return;
    }
    if (event.key === "Escape") {
      if (open) {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) openAt(initialIndex());
      else {
        const direction = event.key === "ArrowDown" ? 1 : -1;
        const next = enabledIndex(activeIndex, direction);
        if (next >= 0) setActiveIndex(next);
      }
      return;
    }
    if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      const index = event.key === "Home"
        ? options.findIndex((option) => !option.disabled)
        : options.map((option) => !option.disabled).lastIndexOf(true);
      if (index >= 0) openAt(index);
      return;
    }
    if (event.key === "Enter" || event.key === " " || event.key === "Spacebar") {
      event.preventDefault();
      if (!open) openAt(initialIndex());
      else if (activeIndex >= 0) choose(activeIndex);
    }
  };

  const menu = open && position && typeof document !== "undefined" ? createPortal(
    <div
      ref={menuRef}
      id={listboxId}
      role="listbox"
      aria-label={ariaLabel ?? (ariaLabelledBy ? undefined : placeholder)}
      aria-labelledby={ariaLabelledBy}
      className="modern-select-menu fixed z-[130] overflow-y-auto overscroll-contain rounded-2xl border p-1.5 text-ink"
      style={position}
    >
      {options.length ? options.map((option, index) => {
        const isSelected = option.value === value;
        return <button
          ref={(node) => { optionRefs.current[index] = node; }}
          type="button"
          role="option"
          id={`${listboxId}-option-${index}`}
          key={option.value}
          tabIndex={-1}
          aria-selected={isSelected}
          aria-disabled={option.disabled || undefined}
          disabled={option.disabled}
          data-active={activeIndex === index || undefined}
          className="modern-select-option flex min-h-11 w-full min-w-0 items-start gap-2 rounded-xl px-3 py-2.5 text-left text-sm"
          onMouseDown={(event) => event.preventDefault()}
          onMouseEnter={() => { if (!option.disabled) setActiveIndex(index); }}
          onClick={() => choose(index)}
        >
          <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center text-primary" aria-hidden="true">{isSelected && <Check size={16} strokeWidth={2.5} />}</span>
          <span className="min-w-0 flex-1 break-words"><span className="block font-semibold">{option.label}</span>{option.description && <span className="mt-0.5 block text-xs leading-relaxed text-muted">{option.description}</span>}</span>
        </button>;
      }) : <p className="px-3 py-4 text-center text-sm text-muted">No options available</p>}
    </div>, document.body,
  ) : null;

  return <>
    {name && <input type="hidden" name={name} value={value} disabled={disabled} />}
    <button
      ref={triggerRef}
      id={triggerId}
      type="button"
      role="combobox"
      aria-haspopup="listbox"
      aria-expanded={open}
      aria-controls={listboxId}
      aria-activedescendant={open && activeIndex >= 0 ? `${listboxId}-option-${activeIndex}` : undefined}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      aria-describedby={ariaDescribedBy}
      aria-invalid={ariaInvalid}
      aria-required={ariaRequired}
      disabled={disabled}
      className={cn("modern-select-trigger inline-flex min-h-12 w-full min-w-0 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-sm text-ink", className)}
      onClick={() => open ? setOpen(false) : openAt(initialIndex())}
      onKeyDown={onTriggerKeyDown}
    >
      <span className={cn("min-w-0 flex-1 truncate text-left font-semibold", !selected && "text-muted")} title={selected?.label}>{selected?.label ?? placeholder}</span>
      <ChevronDown className={cn("shrink-0 text-primary transition-transform", open && "rotate-180")} size={18} aria-hidden="true" />
    </button>
    {menu}
  </>;
}
