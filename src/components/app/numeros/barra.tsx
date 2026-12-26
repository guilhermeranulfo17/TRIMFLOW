/** Barra horizontal em SVG (0 a 100%), no tom de destaque, sobre um trilho discreto. */
export function Barra({
  fracao,
  tom = 'primary',
}: {
  fracao: number;
  tom?: 'primary' | 'destaque';
}) {
  const largura = Math.max(0, Math.min(1, fracao)) * 100;
  return (
    <svg
      viewBox="0 0 100 6"
      preserveAspectRatio="none"
      className="h-1.5 w-full rounded-full"
      aria-hidden
    >
      <rect x={0} y={0} width={100} height={6} className="fill-muted" />
      {largura > 0 && (
        <rect
          x={0}
          y={0}
          width={Math.max(largura, 1)}
          height={6}
          className={tom === 'primary' ? 'fill-primary-texto' : 'fill-muted-foreground'}
        />
      )}
    </svg>
  );
}
