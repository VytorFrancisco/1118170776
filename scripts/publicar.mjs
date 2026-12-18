// Publica o estado atual do projeto no GitHub: add → commit → push → confere o SHA remoto.
// Uso: npm run publicar -- "mensagem do commit"
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const RAIZ = path.resolve(fileURLToPath(import.meta.url), '..', '..');
const ARGOS = process.argv.slice(2);

function git(...args) {
  try {
    return execFileSync('git', args, { cwd: RAIZ, encoding: 'utf8' }).trim();
  } catch (e) {
    const saida = [e.stdout, e.stderr].filter(Boolean).join('\n').trim();
    throw new Error(saida || `git ${args.join(' ')} falhou`);
  }
}

const mensagem = ARGOS.join(' ').trim();
if (!mensagem) {
  console.error('Falta a mensagem do commit. Exemplo: npm run publicar -- "ajusta o pomodoro para 30min"');
  process.exit(1);
}

// O repositório precisa ser esta pasta. Sem essa checagem, um `git` herdado da pasta do
// usuário comitaria metade da máquina junto.
const topo = git('rev-parse', '--show-toplevel').replace(/\\/g, '/');
if (topo.toLowerCase() !== RAIZ.replace(/\\/g, '/').toLowerCase()) {
  console.error(`O git desta pasta aponta para ${topo}, não para o projeto. Pare e confira o repositório.`);
  process.exit(1);
}

if (!git('status', '--porcelain')) {
  console.log('Nada mudou desde o último commit — não há o que publicar.');
  process.exit(0);
}

const ramo = git('rev-parse', '--abbrev-ref', 'HEAD');
git('add', '-A');

// Arquivos de credencial nunca vão para o remoto: o repositório é público.
const ARQUIVOS = git('diff', '--cached', '--name-only').split('\n').filter(Boolean);
const suspeitos = ARQUIVOS.filter((f) => /(^|\/)\.env(\.|$)|credential|id_rsa|\.pem$/i.test(f));
if (suspeitos.length) {
  git('reset');
  console.error('Não publiquei nada. Estes arquivos parecem guardar segredo:\n' + suspeitos.map((f) => `  ${f}`).join('\n'));
  console.error('Remova-os do git (ou do projeto) e rode de novo.');
  process.exit(1);
}

const resumo = git('diff', '--cached', '--stat').split('\n').pop() ?? '';
console.log(`${ARQUIVOS.length} arquivo(s): ${resumo.trim()}`);
git('commit', '-m', mensagem);
git('push', 'origin', ramo);

const local = git('rev-parse', 'HEAD');
const remoto = git('ls-remote', 'origin', `refs/heads/${ramo}`).split('\t')[0] ?? '';
if (remoto !== local) {
  console.error(`Push não conferiu: local ${local.slice(0, 7)} × remoto ${remoto.slice(0, 7) || 'ausente'}.`);
  process.exit(1);
}
console.log(`Publicado em ${ramo} @ ${local.slice(0, 7)} — https://github.com/VytorFrancisco/1118170776`);
