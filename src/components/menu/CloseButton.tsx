import { CloseIcon } from "@/components/icons/ui";

export function CloseButton({
  onClose,
  className = "",
}: {
  onClose: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClose}
      className={`grid size-10 cursor-pointer place-items-center rounded-full border border-olive/20 bg-cream-soft text-ink shadow-card transition-all duration-400 ease-nash hover:rotate-90 hover:border-olive/50 hover:text-olive-dark active:scale-95 ${className}`}
    >
      <CloseIcon className="size-4.5" />
      <span className="sr-only">Close product details</span>
    </button>
  );
}
