import * as FileSystem from 'expo-file-system';

export const caminhoLog = FileSystem.documentDirectory + 'app.log';
const maxBytes = 200 * 1024;

async function escrever(nivel, mensagem, erro) {
  const dataHora = new Date().toISOString();
  const detalhe = erro
    ? `\n  ${erro.stack || erro.message || String(erro)}`
    : '';
  const linha = `[${dataHora}] [${nivel}] ${mensagem}${detalhe}\n`;

  try {
    const informacoes = await FileSystem.getInfoAsync(caminhoLog);
    let conteudo = informacoes.exists ? await FileSystem.readAsStringAsync(caminhoLog) : '';
    if (conteudo.length > maxBytes) {
      conteudo = conteudo.slice(conteudo.length - 150 * 1024);
    }
    await FileSystem.writeAsStringAsync(caminhoLog, conteudo + linha);
  } catch (erroGravacao) {
    console.warn('[Logger] Falha ao gravar log:', erroGravacao);
  }
}

export const registradorLog = {
  info: (mensagem) => { console.log(mensagem); escrever('INFO', mensagem); },
  warn: (mensagem, erro) => { console.warn(mensagem, erro); escrever('WARN', mensagem, erro); },
  error: (mensagem, erro) => { console.error(mensagem, erro); escrever('ERROR', mensagem, erro); },
};

