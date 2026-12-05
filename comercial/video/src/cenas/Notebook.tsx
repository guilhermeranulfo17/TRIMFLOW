import React, { useEffect, useMemo, useState } from 'react';
import { ThreeCanvas } from '@remotion/three';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  AbsoluteFill,
  continueRender,
  delayRender,
  Img,
  interpolate,
  staticFile,
  useCurrentFrame,
} from 'remotion';
import { ALTURA, ARQUIVOS, CENA, COR, FPS, LARGURA, TEXTO } from '../config';
import { lim, mix, mola, prog, suave } from '../pecas/anim';
import { Frase } from '../pecas/Frase';

/*
 * Notebook 3D (@remotion/three) com a tela real do funil (captura B-075) e os cartões
 * flutuantes, todos recortados das capturas reais. Começa colado na tela, como a cena anterior.
 */

const TELA = { largura: 3.0, altura: 3.0 * (9 / 16) };
const INCLINA = -0.2; // a tampa um pouco para trás
const DOBRA = new THREE.Vector3(0, 0.06, -1.12);

function useTextura(caminho: string) {
  const [tex, setTex] = useState<THREE.Texture | null>(null);
  const [espera] = useState(() => delayRender(`textura ${caminho}`));
  useEffect(() => {
    new THREE.TextureLoader().load(staticFile(caminho), (t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      t.generateMipmaps = true;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      setTex(t);
      continueRender(espera);
    });
  }, [caminho, espera]);
  return tex;
}

/** Centro e normal da tela no mundo (a tampa gira na dobradiça). */
function geometriaDaTela() {
  const rot = new THREE.Euler(INCLINA, 0, 0);
  const centro = new THREE.Vector3(0, 0.08 + TELA.altura / 2 + 0.08, 0.036)
    .applyEuler(rot)
    .add(DOBRA);
  const normal = new THREE.Vector3(0, 0, 1).applyEuler(rot);
  return { centro, normal };
}

const Cena: React.FC<{ t: number; textura: THREE.Texture }> = ({ t, textura }) => {
  const { camera } = useThree();
  const { centro, normal } = useMemo(geometriaDaTela, []);

  // câmera: colada na tela (a tela enche o quadro) e recua girando um pouco
  const ini = CENA.notebook[0];
  const recua = prog(t, ini + 0.05, ini + 0.75, suave);
  const deriva = prog(t, ini + 0.6, CENA.notebook[1], (x) => x);
  const distPerto = TELA.altura / 2 / Math.tan(THREE.MathUtils.degToRad(17.5));
  const perto = centro.clone().add(normal.clone().multiplyScalar(distPerto));
  const longe = new THREE.Vector3(
    mix(1.5, 2.3, deriva),
    mix(1.85, 1.65, deriva),
    mix(5.7, 5.45, deriva),
  );
  const alvoLonge = new THREE.Vector3(0.0, 0.98, -0.45);
  const pos = perto.clone().lerp(longe, recua);
  const alvo = centro.clone().lerp(alvoLonge, recua);
  camera.position.copy(pos);
  camera.lookAt(alvo);
  camera.updateProjectionMatrix();

  return (
    <>
      <ambientLight intensity={0.9} />
      <directionalLight position={[3, 6, 5]} intensity={2.2} />
      <directionalLight position={[-5, 3, 2]} intensity={0.8} />
      <directionalLight position={[0, 2, -6]} intensity={0.9} color={COR.limao} />
      {/* base */}
      <mesh position={[0, 0, 0]}>
        <boxGeometry args={[3.5, 0.12, 2.3]} />
        <meshStandardMaterial color="#C9CBCC" metalness={0.55} roughness={0.32} />
      </mesh>
      <mesh position={[0, 0.062, 0.25]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[3.2, 1.35]} />
        <meshStandardMaterial color="#1A1A1A" roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.063, 0.88]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.1, 0.4]} />
        <meshStandardMaterial color="#B5B7B8" metalness={0.5} roughness={0.35} />
      </mesh>
      {/* tampa */}
      <group position={DOBRA.toArray()} rotation={[INCLINA, 0, 0]}>
        <mesh position={[0, 0.08 + TELA.altura / 2 + 0.08, 0]}>
          <boxGeometry args={[3.5, TELA.altura + 0.32, 0.06]} />
          <meshStandardMaterial color="#C9CBCC" metalness={0.55} roughness={0.32} />
        </mesh>
        <mesh position={[0, 0.08 + TELA.altura / 2 + 0.08, 0.0305]}>
          <planeGeometry args={[3.42, TELA.altura + 0.24]} />
          <meshBasicMaterial color="#0E0E0E" />
        </mesh>
        <mesh position={[0, 0.08 + TELA.altura / 2 + 0.08, 0.033]}>
          <planeGeometry args={[TELA.largura, TELA.altura]} />
          <meshBasicMaterial map={textura} toneMapped={false} />
        </mesh>
      </group>
    </>
  );
};

const CARTOES = [
  { arq: 'cartoes/proposta-celular.jpg', w: 270, x: 90, y: 230, r: 18, em: 0.3 },
  { arq: 'cartoes/proposta-pdf.jpg', w: 280, x: 270, y: 560, r: 14, em: 0.42 },
  { arq: 'cartoes/avisos.jpg', w: 360, x: 1480, y: 210, r: -18, em: 0.36 },
  { arq: 'cartoes/agenda-dia-19.jpg', w: 340, x: 1540, y: 600, r: -14, em: 0.48 },
  { arq: 'cartoes/card-ana-reservada.jpg', w: 330, x: 1180, y: 900, r: -6, em: 0.56 },
];

export const Notebook: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  const [ini, fim] = CENA.notebook;
  const frases = TEXTO.notebook;
  const entra = interpolate(t, [ini, ini + 0.12], [0, 1], lim);
  const textura = useTextura(`capturas/${ARQUIVOS['B-075']}`);
  return (
    <AbsoluteFill style={{ background: COR.preto, opacity: entra }}>
      <AbsoluteFill
        style={{
          background: 'radial-gradient(55% 60% at 50% 62%, rgba(192,240,90,.16), transparent 70%)',
        }}
      />
      {textura ? (
        <ThreeCanvas
          width={LARGURA}
          height={ALTURA}
          camera={{ fov: 35, near: 0.05, far: 100 }}
          gl={{ antialias: true }}
        >
          <Cena t={t} textura={textura} />
        </ThreeCanvas>
      ) : null}
      {CARTOES.map((c, i) => {
        const p = mola(t, ini + c.em + 0.35, 0.6);
        if (p <= 0) return null;
        const flutua = Math.sin((t - ini) * 2.2 + i * 1.3) * 10;
        return (
          <div
            key={c.arq}
            style={{
              position: 'absolute',
              zIndex: 5,
              left: c.x,
              top: c.y + flutua + (1 - Math.min(p, 1)) * 80,
              width: c.w,
              transform: `perspective(1400px) rotateY(${c.r}deg) scale(${0.7 + 0.3 * Math.min(p, 1.04)})`,
              opacity: Math.min(1, p * 1.5),
              borderRadius: 22,
              overflow: 'hidden',
              border: '3px solid rgba(255,255,255,.9)',
              boxShadow: '0 40px 80px rgba(0,0,0,.55)',
              background: COR.branco,
            }}
          >
            <Img src={staticFile(c.arq)} style={{ display: 'block', width: '100%' }} />
          </div>
        );
      })}
      {frases.map((f, i) => {
        const proxima = frases[i + 1];
        if (t < f.inicio - 0.05) return null;
        return (
          <div key={i} style={{ position: 'absolute', top: 64, left: 0, right: 0, zIndex: 10 }}>
            <Frase
              t={t}
              inicio={Math.max(f.inicio, ini + 0.42)}
              antes={f.antes}
              destaque={f.destaque}
              tamanho={104}
              cor={COR.gelo}
              corDestaque={COR.limao}
              saidaEm={proxima ? proxima.inicio - 0.1 : fim + 1}
              style={{ textShadow: '0 6px 40px rgba(0,0,0,.65)' }}
            />
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
