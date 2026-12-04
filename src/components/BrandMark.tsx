export const MARK_PATH =
  "M14.8 2.1C4.9 5.1 0 15.8 4.5 24.9C8.5 33 18.3 36.1 26.6 31.8C30.1 30 33.5 25.6 34.6 21.4C36.7 13.2 31.3 4.2 22.8 2.1C20.7 1.5 16.8 1.6 14.8 2.1M76.7 2.3C72.5 3.5 69.6 6 67.1 10.2C66.2 11.6 63.4 16.5 60.7 21C58.1 25.6 54.7 31.3 53.2 33.8C49.6 39.8 39.4 57.1 37.5 60.5C35.4 64 34.9 65.5 34.8 68.5C34.3 77.7 41.2 84.8 50.5 84.8C53.8 84.8 55.3 84.4 57.6 83C61.1 80.9 62.7 79 66.5 72.7C70.1 66.7 91.9 29.7 93.9 26.3C97 20.9 97.4 16.6 95.4 11.4C92.6 4 84.3 0 76.7 2.3";

export function BrandMark({
  tone = "light",
  className = "h-5 w-auto",
}: {
  tone?: "light" | "dark";
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 97.4 84.8"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path d={MARK_PATH} fill={tone === "dark" ? "#9cc6f2" : "#327fd0"} />
    </svg>
  );
}
