export function HeartIcon({
  filled,
  size = 16,
  tone = "rose",
}: {
  filled: boolean;
  size?: number;
  tone?: "rose" | "ink";
}) {
  const color = tone === "ink" ? "#3b2f24" : "#a2423a";
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? color : "none"}
      stroke={color}
      strokeWidth="2"
      aria-hidden="true"
    >
      <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" />
    </svg>
  );
}
