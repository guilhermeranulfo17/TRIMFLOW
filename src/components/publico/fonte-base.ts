import { Manrope } from 'next/font/google';

/** Texto das páginas do buffet (vitrine, orçamento, proposta e contrato): a mesma fonte do PDF. */
export const manrope = Manrope({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-manrope',
});
