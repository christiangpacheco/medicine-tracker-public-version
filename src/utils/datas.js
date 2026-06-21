export function formatarDataBr(isoData) {
  if (!isoData) return '';
  const partes = isoData.split('-');
  if (partes.length !== 3) return isoData;
  const [ano, mes, dia] = partes;
  return `${dia}/${mes}/${ano}`;
}

export function formatarDataHoraBr(str) {
  if (!str) return '';
  const [data, hora] = str.split(' ');
  if (!data) return str;
  return hora ? `${formatarDataBr(data)} às ${hora}` : formatarDataBr(data);
}

export function obterDataAtualLocal(data = new Date()) {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

