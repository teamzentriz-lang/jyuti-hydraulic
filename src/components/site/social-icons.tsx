export type SocialLink = { network: string; url: string };

export function SocialMark({ network }: { network: string }) {
  const name = network.toLowerCase();
  if (name.includes("youtube")) return <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M23 12.2s0-3.2-.4-4.6c-.2-.9-.9-1.6-1.8-1.8C19.2 5.4 12 5.4 12 5.4s-7.2 0-8.8.4c-.9.2-1.6.9-1.8 1.8C1 9 1 12.2 1 12.2s0 3.2.4 4.6c.2.9.9 1.6 1.8 1.8 1.6.4 8.8.4 8.8.4s7.2 0 8.8-.4c.9-.2 1.6-.9 1.8-1.8.4-1.4.4-4.6.4-4.6ZM9.8 15.5v-6.6l6.2 3.3-6.2 3.3Z" /></svg>;
  if (name.includes("facebook")) return <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M14.5 8.5V6.8c0-.7.5-1 1.2-1H17V3h-2.1C12.2 3 11 4.4 11 6.6v1.9H9v2.8h2V21h3.5v-9.7h2.3l.4-2.8h-2.7Z" /></svg>;
  if (name.includes("instagram")) return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden><rect x="4" y="4" width="16" height="16" rx="4" stroke="currentColor" strokeWidth="2" /><circle cx="12" cy="12" r="3.5" stroke="currentColor" strokeWidth="2" /><circle cx="17.2" cy="6.8" r="1" fill="currentColor" /></svg>;
  if (name.includes("linkedin")) return <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M6.5 9H4V20h2.5V9ZM5.2 4C4.3 4 3.6 4.7 3.6 5.6S4.3 7.2 5.2 7.2 6.8 6.5 6.8 5.6 6.1 4 5.2 4ZM20 20h-2.5v-5.6c0-1.6-.6-2.6-2-2.6-1 0-1.6.7-1.9 1.4-.1.2-.1.6-.1.9V20H11V9h2.4v1.5c.4-.7 1.3-1.8 3.2-1.8 2.3 0 4 1.5 4 4.8V20Z" /></svg>;
  return <span>{network.slice(0, 1)}</span>;
}

export function SocialIcons({ links, className = "" }: { links: SocialLink[]; className?: string }) {
  return <div className={className}>{links.map((item) => <a key={`${item.network}-${item.url}`} href={item.url} target="_blank" rel="noopener noreferrer" aria-label={item.network}><SocialMark network={item.network} /></a>)}</div>;
}
