/** Texto con relleno de cromo (degradado clip-text). `animated` hace correr el reflejo. */
export function ChromeText({
  children,
  className = '',
  animated = false,
  as: Tag = 'span',
}: {
  children: React.ReactNode;
  className?: string;
  animated?: boolean;
  as?: 'span' | 'h1' | 'h2' | 'h3' | 'p' | 'strong';
}) {
  return (
    <Tag className={`text-chrome ${animated ? 'text-chrome--animated' : ''} ${className}`}>{children}</Tag>
  );
}
