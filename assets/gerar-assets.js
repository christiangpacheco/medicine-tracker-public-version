/**
 * Execute com: node assets/gerar-assets.js
 * Gera PNGs placeholder (fundo azul com cruz branca) para icon, splash e adaptive-icon.
 * Requer: npm install canvas  (apenas para geração, não vai para o app)
 */
const { createCanvas } = require('canvas');
const fs = require('fs');
const path = require('path');

function gerarPNG(largura, altura, arquivo) {
  const canvas = createCanvas(largura, altura);
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#2196F3';
  ctx.fillRect(0, 0, largura, altura);

  const cx = largura / 2;
  const cy = altura / 2;
  const tamanho = Math.min(largura, altura) * 0.35;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(cx - tamanho * 0.15, cy - tamanho * 0.5, tamanho * 0.3, tamanho);
  ctx.fillRect(cx - tamanho * 0.5, cy - tamanho * 0.15, tamanho, tamanho * 0.3);

  const buffer = canvas.toBuffer('image/png');
  fs.writeFileSync(path.join(__dirname, arquivo), buffer);
  console.log(`Gerado: ${arquivo}`);
}

gerarPNG(1024, 1024, 'icon.png');
gerarPNG(1284, 2778, 'splash-icon.png');
gerarPNG(1024, 1024, 'adaptive-icon.png');
gerarPNG(48, 48, 'favicon.png');

console.log('Assets gerados com sucesso!');
