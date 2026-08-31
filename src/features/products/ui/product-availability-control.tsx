"use client";

interface ProductAvailabilityControlProps {
  readonly productId: number;
  readonly productName: string;
  readonly isAvailable: boolean;
  readonly pending: boolean;
  readonly onChange: (isAvailable: boolean) => void;
}

/**
 * An accessible switch that always states availability in words as well as
 * colour, and cannot be double-fired while a mutation is in flight.
 *
 * There is no optimistic flip: the backend returns the authoritative
 * `ProductResponseDto`, and that response is what updates the row.
 */
export function ProductAvailabilityControl({
  productId,
  productName,
  isAvailable,
  pending,
  onChange,
}: ProductAvailabilityControlProps) {
  const label = isAvailable ? "Available" : "Unavailable";

  return (
    <span className="nash-availability">
      <button
        type="button"
        role="switch"
        id={`product-availability-${productId}`}
        aria-checked={isAvailable}
        aria-busy={pending}
        disabled={pending}
        className="nash-switch"
        data-state={isAvailable ? "on" : "off"}
        onClick={() => {
          if (!pending) {
            onChange(!isAvailable);
          }
        }}
      >
        <span className="sr-only">
          {productName} is {label.toLowerCase()}. Mark as{" "}
          {isAvailable ? "unavailable" : "available"}.
        </span>
        <span className="nash-switch__track" aria-hidden="true">
          <span className="nash-switch__thumb" />
        </span>
      </button>
      <span
        className={`nash-availability__label nash-availability__label--${isAvailable ? "on" : "off"}`}
        aria-hidden="true"
      >
        {pending ? "Saving..." : label}
      </span>
    </span>
  );
}
