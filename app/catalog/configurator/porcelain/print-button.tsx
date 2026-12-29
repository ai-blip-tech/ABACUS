export default function PrintButton({ onClick }: { onClick: () => void }) {
  return (
    <button className="pc-print" title="Печать" aria-label="Печать" type="button" onClick={onClick}>
        <svg
          width="19"
          height="19"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.65"
          strokeLinejoin="round"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M6 8V3h12v5M6 17H3V8h18v9h-3M6 14h12v7H6zM17 11h1" />
        </svg>
      </button>
  );
}
