// SVG files rather than emoji: Windows does not draw flag emoji.
const files = import.meta.glob<string>('../../../node_modules/flag-icons/flags/4x3/??.svg', {
  query: '?url',
  import: 'default',
  eager: true,
});
export const flagUrls = new Map(
  Object.entries(files).map(([path, url]) => [path.slice(-6, -4).toUpperCase(), url]),
);

/** Fills whatever size it is given. Always shown next to the country's name, so it has no alt text. */
export function Flag({ code, className = '' }: { code: string; className?: string }) {
  const url = flagUrls.get(code);
  if (url) return <img src={url} alt="" className={`object-cover ${className}`} />;
  return (
    <span aria-hidden="true" className={`headline grid place-items-center bg-neutral-700 text-white ${className}`}>
      ?
    </span>
  );
}
