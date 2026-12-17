/**
 * Gera os ícones PWA sem nenhuma dependência externa: PNG é montado chunk por
 * chunk com zlib + CRC32 e o desenho é feito por distância de campo (com
 * antialiasing), então o resultado é idêntico em qualquer máquina.
 *
 *   npm run icons
 */
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const saida = join(raiz, 'public', 'icons');
mkdirSync(saida, { recursive: true });

// ── PNG ────────────────────────────────────────────────────────────────────
const TABELA_CRC = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();

function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i += 1) c = TABELA_CRC[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

function chunk(tipo, dados) {
  const corpo = Buffer.concat([Buffer.from(tipo, 'ascii'), dados]);
  const len = Buffer.alloc(4);
  len.writeUInt32BE(dados.length, 0);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(corpo), 0);
  return Buffer.concat([len, corpo, crc]);
}

function paraPNG(largura, altura, rgba) {
  const IHDR = Buffer.alloc(13);
  IHDR.writeUInt32BE(largura, 0);
  IHDR.writeUInt32BE(altura, 4);
  IHDR[8] = 8; // profundidade de bits
  IHDR[9] = 6; // RGBA
  const bruto = Buffer.alloc((largura * 4 + 1) * altura);
  for (let y = 0; y < altura; y += 1) {
    const inicio = y * (largura * 4 + 1);
    bruto[inicio] = 0; // filtro "none"
    rgba.copy(bruto, inicio + 1, y * largura * 4, (y + 1) * largura * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', IHDR),
    chunk('IDAT', deflateSync(bruto, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ── desenho por campo de distância ─────────────────────────────────────────
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const TOPO = hex('#6366f1');
const BASE = hex('#4338ca');
const BRANCO = hex('#ffffff');
const ACENTO = hex('#fbbf24');

const suave = (dist, raio, aresta) => Math.max(0, Math.min(1, (raio + aresta - dist) / (2 * aresta)));
/** 1 dentro da borda, 0 fora; `d` é a distância assinada até o contorno (negativo = dentro). */
const borda = (d, aresta) => Math.max(0, Math.min(1, (aresta - d) / (2 * aresta)));

function desenhar(size, { fullBleed }) {
  const px = Buffer.alloc(size * size * 4);
  const c = size / 2;
  const raioCard = size * 0.24;
  const meia = size / 2 - size * 0.02;
  const escala = fullBleed ? 0.78 : 1;
  const anelExterno = size * 0.285 * escala;
  const anelInterno = size * 0.185 * escala;
  const nucleo = size * 0.082 * escala;
  const aresta = Math.max(1.2, size / 192);

  // retângulo arredondado: distância aproximada até a borda do "squircle"
  function coberturaCard(x, y) {
    if (fullBleed) return 1;
    const dx = Math.abs(x - c) - (meia - raioCard);
    const dy = Math.abs(y - c) - (meia - raioCard);
    const mx = Math.max(dx, 0);
    const my = Math.max(dy, 0);
    const d = Math.hypot(mx, my) + Math.min(Math.max(dx, dy), 0) - raioCard;
    return borda(d, aresta);
  }

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const card = coberturaCard(x, y);
      if (card <= 0) continue;

      // fundo em gradiente vertical
      const t = y / (size - 1);
      let r = TOPO[0] + (BASE[0] - TOPO[0]) * t;
      let g = TOPO[1] + (BASE[1] - TOPO[1]) * t;
      let b = TOPO[2] + (BASE[2] - TOPO[2]) * t;
      let a = 255 * card;

      const dx = x + 0.5 - c;
      const dy = y + 0.5 - c;
      const dist = Math.hypot(dx, dy);

      const compor = (cor, cobertura) => {
        if (cobertura <= 0) return;
        const al = cobertura;
        r = r * (1 - al) + cor[0] * al;
        g = g * (1 - al) + cor[1] * al;
        b = b * (1 - al) + cor[2] * al;
      };

      // anel alvo
      const dentroAnel = suave(dist, anelExterno, aresta) * (1 - suave(dist, anelInterno, aresta));
      compor(BRANCO, dentroAnel * 0.95);

      // arco de progresso no quadrante superior direito
      const ang = Math.atan2(dy, dx);
      const noArco = ang >= -1.95 && ang <= -0.42;
      if (noArco) {
        const arco = suave(dist, anelExterno + size * 0.022, aresta) * (1 - suave(dist, anelExterno - size * 0.022, aresta));
        compor(ACENTO, arco);
      }

      // núcleo
      compor(BRANCO, suave(dist, nucleo, aresta));

      const i = (y * size + x) * 4;
      px[i] = Math.round(r);
      px[i + 1] = Math.round(g);
      px[i + 2] = Math.round(b);
      px[i + 3] = Math.round(a);
    }
  }
  return px;
}

const casos = [
  ['icon-192.png', 192, { fullBleed: false }],
  ['icon-512.png', 512, { fullBleed: false }],
  ['icon-maskable-512.png', 512, { fullBleed: true }],
];

for (const [nome, tam, opts] of casos) {
  const buf = paraPNG(tam, tam, desenhar(tam, opts));
  writeFileSync(join(saida, nome), buf);
  console.log(`${nome} -> ${buf.length} bytes`);
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="f" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#6366f1"/><stop offset="1" stop-color="#4338ca"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="120" fill="url(#f)"/>
  <circle cx="256" cy="258" r="146" fill="none" stroke="#fff" stroke-width="34" opacity=".95"/>
  <path d="M256 112a146 146 0 0 1 126 74" fill="none" stroke="#fbbf24" stroke-width="38" stroke-linecap="round"/>
  <circle cx="256" cy="258" r="42" fill="#fff"/>
</svg>
`;
writeFileSync(join(saida, 'icon.svg'), svg);
console.log('icon.svg gerado');
