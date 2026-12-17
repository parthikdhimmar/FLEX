import { cx } from "@/lib/utils";

export function Button({ className, variant = "primary", ...props }) {
  return (
    <button
      className={cx(
        variant === "secondary" ? "secondary-button" : "primary-button",
        className,
      )}
      type={props.type || "button"}
      {...props}
    />
  );
}
