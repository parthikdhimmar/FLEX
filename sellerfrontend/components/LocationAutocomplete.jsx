"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { INDIAN_CITIES, INDIAN_STATES } from "../lib/indianCities";

const POPULAR_CITIES = [
  "Mumbai", "Delhi", "Bengaluru", "Ahmedabad", "Hyderabad",
  "Chennai", "Kolkata", "Pune", "Jaipur", "Surat", "Lucknow", "Navsari"
];

export function CityAutocomplete({
  label = "City",
  value = "",
  stateValue = "",
  onSelect,
  onChange,
  required = false,
  className = "",
  placeholder = "Enter your city (e.g. Navsari)"
}) {
  const [open, setOpen] = useState(false);
  const [highlightIndex, setHighlightIndex] = useState(-1);
  const containerRef = useRef(null);
  const listRef = useRef(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Filter suggestions
  const suggestions = useMemo(() => {
    const q = (value || "").trim().toLowerCase();
    const activeState = (stateValue || "").trim().toLowerCase();

    // If city input is empty
    if (!q) {
      if (activeState) {
        // Show cities belonging to the chosen state
        return INDIAN_CITIES.filter(
          c => c.state.trim().toLowerCase() === activeState
        ).slice(0, 40);
      }
      // Or show popular cities across India
      return INDIAN_CITIES.filter(c =>
        POPULAR_CITIES.includes(c.name)
      ).slice(0, 15);
    }

    // Filter matching cities
    let matches = [];
    if (activeState) {
      // Prioritize or filter by selected state
      const stateCities = INDIAN_CITIES.filter(
        c => c.state.trim().toLowerCase() === activeState
      );
      const starts = stateCities.filter(c => c.name.toLowerCase().startsWith(q));
      const contains = stateCities.filter(
        c => !c.name.toLowerCase().startsWith(q) && c.name.toLowerCase().includes(q)
      );
      matches = [...starts, ...contains];
      // If none found in selected state, look across all cities
      if (matches.length === 0) {
        const allStarts = INDIAN_CITIES.filter(c => c.name.toLowerCase().startsWith(q));
        const allContains = INDIAN_CITIES.filter(
          c => !c.name.toLowerCase().startsWith(q) && c.name.toLowerCase().includes(q)
        );
        matches = [...allStarts, ...allContains];
      }
    } else {
      const starts = INDIAN_CITIES.filter(c => c.name.toLowerCase().startsWith(q));
      const contains = INDIAN_CITIES.filter(
        c => !c.name.toLowerCase().startsWith(q) && c.name.toLowerCase().includes(q)
      );
      matches = [...starts, ...contains];
    }

    return matches.slice(0, 35);
  }, [value, stateValue]);

  function handleSelect(item) {
    onSelect(item.name, item.state);
    setOpen(false);
    setHighlightIndex(-1);
  }

  function handleKeyDown(e) {
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        setOpen(true);
        e.preventDefault();
      }
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightIndex(prev => (prev < suggestions.length - 1 ? prev + 1 : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightIndex(prev => (prev > 0 ? prev - 1 : suggestions.length - 1));
    } else if (e.key === "Enter") {
      if (highlightIndex >= 0 && highlightIndex < suggestions.length) {
        e.preventDefault();
        handleSelect(suggestions[highlightIndex]);
      }
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  // Scroll active item into view
  useEffect(() => {
    if (highlightIndex >= 0 && listRef.current) {
      const activeEl = listRef.current.children[highlightIndex];
      if (activeEl) {
        activeEl.scrollIntoView({ block: "nearest" });
      }
    }
  }, [highlightIndex]);

  return (
    <div
      ref={containerRef}
      className={`onboarding-field location-autocomplete ${className}`}
      style={{ position: "relative" }}
    >
      <span className="onboarding-field-label">{label}</span>
      <input
        type="text"
        value={value}
        required={required}
        placeholder={placeholder}
        autoComplete="off"
        onFocus={() => {
          setOpen(true);
          setHighlightIndex(-1);
        }}
        onChange={e => {
          onChange(e.target.value);
          setOpen(true);
          setHighlightIndex(-1);
        }}
        onKeyDown={handleKeyDown}
      />

      {open && suggestions.length > 0 && (
        <div
          ref={listRef}
          className="location-dropdown"
          role="listbox"
          style={{
            position: "absolute",
            top: "calc(100% + 4px)",
            left: 0,
            right: 0,
            zIndex: 1000,
            background: "#ffffff",
            border: "1px solid #ccd7da",
            borderRadius: "6px",
            boxShadow: "0 12px 28px rgba(16, 26, 28, 0.16)",
            maxHeight: "240px",
            overflowY: "auto",
            padding: "4px 0"
          }}
        >
          {suggestions.map((item, index) => {
            const isHighlighted = index === highlightIndex;
            return (
              <div
                key={`${item.name}-${item.state}-${index}`}
                role="option"
                aria-selected={isHighlighted}
                onMouseDown={() => handleSelect(item)}
                onMouseEnter={() => setHighlightIndex(index)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "9px 14px",
                  cursor: "pointer",
                  background: isHighlighted ? "#edf4f2" : "transparent",
                  color: isHighlighted ? "#15332e" : "#183238",
                  fontFamily: '"IBM Plex Serif", Georgia, serif',
                  fontSize: "15px",
                  transition: "background 100ms ease"
                }}
              >
                <span style={{ fontWeight: isHighlighted ? 600 : 500 }}>
                  {item.name}
                </span>
                <span
                  style={{
                    fontSize: "12px",
                    fontWeight: 500,
                    color: "#526c67",
                    background: isHighlighted ? "#dce8e5" : "#e9f0ee",
                    padding: "2px 8px",
                    borderRadius: "4px",
                    letterSpacing: "0.02em"
                  }}
                >
                  {item.state}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function StateAutocomplete({
  label = "State",
  value = "",
  onSelect,
  onChange,
  required = false,
  className = "",
  placeholder = "Enter your state (e.g. Gujarat)"
}) {
  const [open, setOpen] = useState(false);
  const [highlightIndex, setHighlightIndex] = useState(-1);
  const containerRef = useRef(null);
  const listRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const suggestions = useMemo(() => {
    const q = (value || "").trim().toLowerCase();
    if (!q) {
      return INDIAN_STATES;
    }
    const starts = INDIAN_STATES.filter(s => s.toLowerCase().startsWith(q));
    const contains = INDIAN_STATES.filter(
      s => !s.toLowerCase().startsWith(q) && s.toLowerCase().includes(q)
    );
    return [...starts, ...contains];
  }, [value]);

  function handleSelect(state) {
    onSelect(state);
    setOpen(false);
    setHighlightIndex(-1);
  }

  function handleKeyDown(e) {
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        setOpen(true);
        e.preventDefault();
      }
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightIndex(prev => (prev < suggestions.length - 1 ? prev + 1 : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightIndex(prev => (prev > 0 ? prev - 1 : suggestions.length - 1));
    } else if (e.key === "Enter") {
      if (highlightIndex >= 0 && highlightIndex < suggestions.length) {
        e.preventDefault();
        handleSelect(suggestions[highlightIndex]);
      }
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  useEffect(() => {
    if (highlightIndex >= 0 && listRef.current) {
      const activeEl = listRef.current.children[highlightIndex];
      if (activeEl) {
        activeEl.scrollIntoView({ block: "nearest" });
      }
    }
  }, [highlightIndex]);

  return (
    <div
      ref={containerRef}
      className={`onboarding-field location-autocomplete ${className}`}
      style={{ position: "relative" }}
    >
      <span className="onboarding-field-label">{label}</span>
      <input
        type="text"
        value={value}
        required={required}
        placeholder={placeholder}
        autoComplete="off"
        onFocus={() => {
          setOpen(true);
          setHighlightIndex(-1);
        }}
        onChange={e => {
          onChange(e.target.value);
          setOpen(true);
          setHighlightIndex(-1);
        }}
        onKeyDown={handleKeyDown}
      />

      {open && suggestions.length > 0 && (
        <div
          ref={listRef}
          className="location-dropdown"
          role="listbox"
          style={{
            position: "absolute",
            top: "calc(100% + 4px)",
            left: 0,
            right: 0,
            zIndex: 1000,
            background: "#ffffff",
            border: "1px solid #ccd7da",
            borderRadius: "6px",
            boxShadow: "0 12px 28px rgba(16, 26, 28, 0.16)",
            maxHeight: "240px",
            overflowY: "auto",
            padding: "4px 0"
          }}
        >
          {suggestions.map((state, index) => {
            const isHighlighted = index === highlightIndex;
            return (
              <div
                key={`${state}-${index}`}
                role="option"
                aria-selected={isHighlighted}
                onMouseDown={() => handleSelect(state)}
                onMouseEnter={() => setHighlightIndex(index)}
                style={{
                  padding: "9px 14px",
                  cursor: "pointer",
                  background: isHighlighted ? "#edf4f2" : "transparent",
                  color: isHighlighted ? "#15332e" : "#183238",
                  fontFamily: '"IBM Plex Serif", Georgia, serif',
                  fontSize: "15px",
                  fontWeight: isHighlighted ? 600 : 500,
                  transition: "background 100ms ease"
                }}
              >
                {state}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
