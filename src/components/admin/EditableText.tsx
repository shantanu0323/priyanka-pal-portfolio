import { useEffect, useRef, useState } from "react";
import { cx } from "src/lib/cx";
import { useAdmin } from "./AdminContext";
import styles from "./EditableText.module.less";
import { useSiteSettings } from "./SiteSettingsContext";

type Props = {
  copyKey: string;
  fallback: string;
  multiline?: boolean;
  className?: string;
  placeholder?: string;
};

export default function EditableText({
  copyKey,
  fallback,
  multiline = false,
  className,
  placeholder,
}: Props) {
  const { isAdmin, mode, trackSave } = useAdmin();
  const { getCopy, saveCopy } = useSiteSettings();
  const editMode = isAdmin && mode === "edit";

  const value = getCopy(copyKey, fallback);
  const elRef = useRef<HTMLSpanElement | null>(null);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!editMode || focused) return;
    if (elRef.current && elRef.current.textContent !== value) {
      elRef.current.textContent = value;
    }
  }, [value, editMode, focused]);

  if (!editMode) {
    return <>{value}</>;
  }

  const commit = () => {
    setFocused(false);
    const raw = elRef.current?.textContent ?? "";
    const next = multiline ? raw.trim() : raw.replace(/\s+/g, " ").trim();
    if (elRef.current && elRef.current.textContent !== next) {
      elRef.current.textContent = next || fallback;
    }
    if (!next || next === value) return;
    void trackSave("Saving text…", () => saveCopy(copyKey, next));
  };

  return (
    <span
      ref={elRef}
      role="textbox"
      aria-label={`Edit ${copyKey}`}
      aria-multiline={multiline || undefined}
      contentEditable
      suppressContentEditableWarning
      spellCheck
      data-admin-editable-text="true"
      data-placeholder={placeholder || fallback}
      title="Click to edit text (auto-saves when you click away)"
      className={cx(styles.editable, focused && styles.focused, className)}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      onMouseDown={(e) => {
        e.stopPropagation();
      }}
      onFocus={() => setFocused(true)}
      onBlur={commit}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Escape") {
          e.preventDefault();
          if (elRef.current) elRef.current.textContent = value;
          elRef.current?.blur();
        } else if (e.key === "Enter" && !multiline) {
          e.preventDefault();
          elRef.current?.blur();
        }
      }}
    >
      {value}
    </span>
  );
}
