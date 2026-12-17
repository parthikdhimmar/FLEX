"use client";

import { Children, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

function getOptions(children) {
  return Children.toArray(children)
    .filter((child) => child?.type === "option")
    .map((child) => ({
      value: String(child.props.value ?? child.props.children ?? ""),
      label: child.props.children,
      disabled: Boolean(child.props.disabled),
    }));
}

export default function FlexSelect({
  children,
  value,
  defaultValue,
  onChange,
  className = "",
  style,
  disabled = false,
  name,
  id,
  required = false,
  "aria-label": ariaLabel,
  ...rest
}) {
  const options = useMemo(() => getOptions(children), [children]);
  const initialValue = String(value ?? defaultValue ?? options[0]?.value ?? "");
  const [selectedValue, setSelectedValue] = useState(initialValue);
  const [open, setOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState(null);
  const [highlightedIndex, setHighlightedIndex] = useState(() => {
    const index = options.findIndex((option) => option.value === initialValue);
    return index >= 0 ? index : 0;
  });
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const menuRef = useRef(null);
  const listId = useId();
  const controlled = value !== undefined;

  useEffect(() => {
    if (controlled) setSelectedValue(String(value ?? ""));
  }, [controlled, value]);

  useEffect(() => {
    const nextIndex = options.findIndex((option) => option.value === selectedValue);
    if (nextIndex >= 0) setHighlightedIndex(nextIndex);
  }, [options, selectedValue]);

  useEffect(() => {
    if (!open) return undefined;
    const closeOnOutsidePress = (event) => {
      if (rootRef.current?.contains(event.target) || menuRef.current?.contains(event.target)) return;
      setOpen(false);
    };
    document.addEventListener("mousedown", closeOnOutsidePress);
    return () => document.removeEventListener("mousedown", closeOnOutsidePress);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const updateMenuPosition = () => {
      const rect = buttonRef.current?.getBoundingClientRect();
      if (!rect) return;
      const estimatedHeight = Math.min(280, Math.max(72, options.length * 40 + 8));
      const openAbove = window.innerHeight - rect.bottom < estimatedHeight && rect.top > estimatedHeight;
      const left = Math.max(8, Math.min(rect.left, window.innerWidth - rect.width - 8));
      const top = openAbove ? Math.max(8, rect.top - estimatedHeight - 6) : rect.bottom + 6;
      setMenuPosition({ top, left, width: rect.width, maxHeight: Math.max(72, Math.min(280, openAbove ? rect.top - 14 : window.innerHeight - rect.bottom - 14)) });
    };
    updateMenuPosition();
    window.addEventListener("resize", updateMenuPosition);
    window.addEventListener("scroll", updateMenuPosition, true);
    return () => {
      window.removeEventListener("resize", updateMenuPosition);
      window.removeEventListener("scroll", updateMenuPosition, true);
    };
  }, [open, options.length]);

  const selectedOption = options.find((option) => option.value === selectedValue);
  const selectedLabel = selectedOption?.label ?? selectedValue;

  function emitChange(nextValue) {
    if (!controlled) setSelectedValue(nextValue);
    onChange?.({ target: { value: nextValue }, currentTarget: { value: nextValue } });
  }

  function chooseOption(option, index) {
    if (disabled || option.disabled) return;
    emitChange(option.value);
    setHighlightedIndex(index);
    setOpen(false);
    buttonRef.current?.focus();
  }

  function moveHighlight(direction) {
    if (!options.length) return;
    let next = highlightedIndex;
    for (let step = 0; step < options.length; step += 1) {
      next = (next + direction + options.length) % options.length;
      if (!options[next].disabled) {
        setHighlightedIndex(next);
        return;
      }
    }
  }

  function handleKeyDown(event) {
    if (disabled) return;
    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      return;
    }
    if (!open && ["Enter", " ", "ArrowDown", "ArrowUp"].includes(event.key)) {
      event.preventDefault();
      setOpen(true);
      return;
    }
    if (!open) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      moveHighlight(1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      moveHighlight(-1);
    } else if (event.key === "Home") {
      event.preventDefault();
      setHighlightedIndex(options.findIndex((option) => !option.disabled));
    } else if (event.key === "End") {
      event.preventDefault();
      setHighlightedIndex([...options].reverse().findIndex((option) => !option.disabled));
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      const option = options[highlightedIndex];
      if (option) chooseOption(option, highlightedIndex);
    }
  }

  function openMenu() {
    if (disabled) return;
    const selectedIndex = options.findIndex((option) => option.value === selectedValue);
    setHighlightedIndex(selectedIndex >= 0 ? selectedIndex : 0);
    setOpen((current) => !current);
  }

  const menu = open ? (
    <div ref={menuRef} id={listId} className="flex-select__menu" role="listbox" aria-label={ariaLabel} style={menuPosition || undefined}>
      {options.map((option, index) => (
        <button
          className={`flex-select__option${index === highlightedIndex ? " is-highlighted" : ""}${option.value === selectedValue ? " is-selected" : ""}`}
          disabled={option.disabled}
          id={`${listId}-option-${index}`}
          key={`${option.value}-${index}`}
          onClick={() => chooseOption(option, index)}
          onMouseEnter={() => setHighlightedIndex(index)}
          role="option"
          aria-selected={option.value === selectedValue}
          type="button"
        >
          {option.label}
        </button>
      ))}
    </div>
  ) : null;

  return (
    <div className={`flex-select ${className}`.trim()} ref={rootRef} {...rest}>
      <button
        aria-activedescendant={open ? `${listId}-option-${highlightedIndex}` : undefined}
        aria-controls={listId}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={ariaLabel}
        aria-required={required || undefined}
        className={`flex-select__trigger ${className}`.trim()}
        disabled={disabled}
        id={id}
        onClick={openMenu}
        onKeyDown={handleKeyDown}
        ref={buttonRef}
        style={style}
        type="button"
      >
        <span className="flex-select__value">{selectedLabel}</span>
        <span aria-hidden="true" className="flex-select__chevron" />
      </button>
      {name ? <input className="flex-select__hidden-value" name={name} type="hidden" value={selectedValue} readOnly /> : null}
      {typeof document !== "undefined" && open ? createPortal(menu, document.body) : null}
    </div>
  );
}
