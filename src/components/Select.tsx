import * as RadixSelect from "@radix-ui/react-select";
import type { CSSProperties } from "react";

export interface SelectOption {
  value: string;
  label: string;
  description?: string;
  dotColor?: string;
}

interface SelectProps {
  id?: string;
  value: string;
  onValueChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  ariaLabel?: string;
  size?: "default" | "sm";
  disabled?: boolean;
  className?: string;
  style?: CSSProperties;
}

function ChevronDownIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="pp-select-chevron"
    >
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

/**
 * Accessible custom dropdown built on Radix UI Select.
 * Provides consistent styling across macOS, Windows, and Linux WebViews
 * with full keyboard navigation, typeahead, and portal positioning.
 */
export function Select({
  id,
  value,
  onValueChange,
  options,
  placeholder = "Select…",
  ariaLabel,
  size = "default",
  disabled = false,
  className = "",
  style,
}: SelectProps) {
  const selected = options.find((opt) => opt.value === value);

  return (
    <RadixSelect.Root
      value={value}
      onValueChange={onValueChange}
      disabled={disabled}
    >
      <RadixSelect.Trigger
        id={id}
        aria-label={ariaLabel}
        className={`pp-select-trigger ${size === "sm" ? "pp-select-trigger-sm" : ""} ${className}`}
        style={style}
      >
        <span className="pp-select-value-wrap">
          {selected?.dotColor && (
            <span
              className="pp-select-dot"
              style={{ backgroundColor: selected.dotColor }}
              aria-hidden="true"
            />
          )}
          <RadixSelect.Value placeholder={placeholder} />
        </span>
        <RadixSelect.Icon asChild>
          <ChevronDownIcon />
        </RadixSelect.Icon>
      </RadixSelect.Trigger>

      <RadixSelect.Portal>
        <RadixSelect.Content
          className="pp-select-content"
          position="popper"
          sideOffset={6}
          align="start"
        >
          <RadixSelect.Viewport className="pp-select-viewport">
            {options.map((opt) => (
              <RadixSelect.Item
                key={opt.value}
                value={opt.value}
                className="pp-select-item"
              >
                <span className="pp-select-item-body">
                  {opt.dotColor && (
                    <span
                      className="pp-select-dot"
                      style={{ backgroundColor: opt.dotColor }}
                      aria-hidden="true"
                    />
                  )}
                  <span className="pp-select-item-text">
                    <RadixSelect.ItemText>{opt.label}</RadixSelect.ItemText>
                    {opt.description && (
                      <span className="pp-select-item-desc">{opt.description}</span>
                    )}
                  </span>
                </span>
                <RadixSelect.ItemIndicator className="pp-select-check">
                  <CheckIcon />
                </RadixSelect.ItemIndicator>
              </RadixSelect.Item>
            ))}
          </RadixSelect.Viewport>
        </RadixSelect.Content>
      </RadixSelect.Portal>
    </RadixSelect.Root>
  );
}
