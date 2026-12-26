import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Orkestra', template: '%s · Orkestra' },
  description: 'Orçamento self-service para buffets de festas.',
  // painel instalável (PWA): no iPhone, o push só funciona com o app na tela inicial
  appleWebApp: { capable: true, title: 'Orkestra', statusBarStyle: 'black-translucent' },
  // verificação do domínio no Google Search Console e no Gerenciador de Negócios da Meta (§98)
  verification: verificacaoDoDominio(),
};

function verificacaoDoDominio(): Metadata['verification'] {
  const google = process.env.GOOGLE_SITE_VERIFICATION?.trim();
  const meta = process.env.META_DOMAIN_VERIFICATION?.trim();
  if (!google && !meta) return undefined;
  return {
    ...(google && { google }),
    ...(meta && { other: { 'facebook-domain-verification': meta } }),
  };
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0D0E0D',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body className="min-h-dvh font-sans">{children}</body>
    </html>
  );
}
