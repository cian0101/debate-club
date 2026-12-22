import type { Country } from '@shared';

// SVG files rather than emoji: Windows does not draw flag emoji.
const files = import.meta.glob<string>('../../../node_modules/flag-icons/flags/4x3/??.svg', {
  query: '?url',
  import: 'default',
  eager: true,
});
const urls = new Map(
  Object.entries(files).map(([path, url]) => [path.slice(-6, -4).toUpperCase(), url]),
);

/** `country` is null for an opponent who has not been found yet. */
export function Flag({ country, className = '' }: { country: Country | null; className?: string }) {
  const url = country && urls.get(country.code);
  const shape = `aspect-[4/3] shrink-0 overflow-hidden rounded-sm ring-1 ring-white/40 ${className}`;
  if (url) return <img src={url} alt="" className={`${shape} object-cover`} />;
  return (
    <span aria-hidden="true" className={`${shape} grid place-items-center bg-white/15 font-bold`}>
      <span className="text-[1.6em]">?</span>
    </span>
  );
}
