import { Config } from '@remotion/cli/config';

// Navegador já instalado no ambiente (Playwright); WebGL por software para o notebook 3D.
Config.setBrowserExecutable(
  process.env.REMOTION_CHROME ??
    '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell',
);
Config.setChromiumOpenGlRenderer('swangle');
Config.setVideoImageFormat('jpeg');
Config.setJpegQuality(95);
Config.setCrf(14);
Config.setPixelFormat('yuv420p');
Config.setConcurrency(2);
