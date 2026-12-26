import { Instrument_Sans } from 'next/font/google';

/*
 * Fontes da interface (§101), hospedadas pelo próprio site. O layout que importa e usa a
 * `.variable` declara e pré-carrega a fonte; o globals.css (--fonte-ui) escolhe qual vale pelo
 * nome, para alcançar também os diálogos e menus que abrem no body.
 */

/** Orkestra: site, telas de acesso, painel, documentos e /interno. Tem algarismos tabulares. */
export const fonteUi = Instrument_Sans({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-instrument',
});
