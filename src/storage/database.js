import * as SQLite from 'expo-sqlite';
import { obterDataAtualLocal } from '../utils/datas';

let db = null;

export async function inicializarBancoDeDados() {
  db = await SQLite.openDatabaseAsync('medapp.db');

  await db.execAsync(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS medicamentos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nome VARCHAR(255) NOT NULL,
      dosagem VARCHAR(255) NOT NULL,
      horarios TEXT NOT NULL,
      estoque INTEGER DEFAULT 0,
      estoque_minimo INTEGER DEFAULT 5,
      ativo INTEGER DEFAULT 1,
      criado_em TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS historico_doses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      medicamento_id INTEGER NOT NULL,
      data_hora TEXT NOT NULL,
      horario_previsto TEXT NOT NULL,
      tomado INTEGER DEFAULT 1,
      FOREIGN KEY (medicamento_id) REFERENCES medicamentos(id)
    );

    CREATE TABLE IF NOT EXISTS consultas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      medico VARCHAR(255) NOT NULL,
      especialidade VARCHAR(255),
      data_hora TEXT NOT NULL,
      local VARCHAR(255),
      observacoes VARCHAR(255),
      criado_em TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS anotacoes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      titulo VARCHAR(255) NOT NULL,
      descricao VARCHAR(255),
      data TEXT NOT NULL,
      criado_em TEXT DEFAULT (datetime('now'))
    );
  `);

  try { await db.execAsync('ALTER TABLE medicamentos ADD COLUMN som TEXT'); } catch {}
  try { await db.execAsync('ALTER TABLE medicamentos ADD COLUMN notificacao_ids TEXT'); } catch {}
  try { await db.execAsync('ALTER TABLE consultas ADD COLUMN lembrete_minutos INTEGER'); } catch {}
  try { await db.execAsync('ALTER TABLE medicamentos ADD COLUMN data_aviso_estoque TEXT'); } catch {}
  try { await db.execAsync('ALTER TABLE medicamentos ADD COLUMN frequencia INTEGER DEFAULT 1'); } catch {}
  try { await db.execAsync('ALTER TABLE medicamentos ADD COLUMN inicio_em TEXT'); } catch {}
  try { await db.execAsync('ALTER TABLE consultas ADD COLUMN lembretes_json TEXT'); } catch {}
  try { await db.execAsync('ALTER TABLE medicamentos ADD COLUMN dias_semana TEXT'); } catch {}

  return db;
}

function obterBanco() {
  if (!db) throw new Error('Banco de dados não inicializado. Chame inicializarBancoDeDados() primeiro.');
  return db;
}

function parsearDataLocal(str) {
  if (!str) return new Date();
  return str.length === 10 ? new Date(str + 'T00:00:00') : new Date(str);
}

function obterDataLocalStr(data) {
  const d = data || new Date();
  const ano = d.getFullYear();
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

function obterDataHoraLocalStr(data) {
  const d = data || new Date();
  const ano = d.getFullYear();
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  const hora = String(d.getHours()).padStart(2, '0');
  const minuto = String(d.getMinutes()).padStart(2, '0');
  const segundo = String(d.getSeconds()).padStart(2, '0');
  return `${ano}-${mes}-${dia} ${hora}:${minuto}:${segundo}`;
}

export async function obterMedicamentos() {
  return await obterBanco().getAllAsync(
    'SELECT * FROM medicamentos WHERE ativo = 1 ORDER BY nome'
  );
}

export async function obterMedicamentosHoje() {
  return await obterBanco().getAllAsync(
    `SELECT * FROM medicamentos
     WHERE ativo = 1
       AND (inicio_em IS NULL OR inicio_em <= date('now'))
     ORDER BY nome`
  );
}

export async function inserirMedicamento(med) {
  const resultado = await obterBanco().runAsync(
    `INSERT INTO medicamentos (nome, dosagem, horarios, estoque, estoque_minimo, som, frequencia, inicio_em, dias_semana)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [med.nome, med.dosagem, JSON.stringify(med.horarios), med.estoque, med.estoque_minimo ?? 5, med.som ?? null, med.frequencia ?? 1, med.inicio_em ?? null, med.dias_semana ? JSON.stringify(med.dias_semana) : null]
  );
  return resultado.lastInsertRowId;
}

export async function atualizarMedicamento(med) {
  await obterBanco().runAsync(
    `UPDATE medicamentos
     SET nome = ?, dosagem = ?, horarios = ?, estoque = ?, estoque_minimo = ?, som = ?, frequencia = ?, inicio_em = ?, dias_semana = ?
     WHERE id = ?`,
    [med.nome, med.dosagem, JSON.stringify(med.horarios), med.estoque, med.estoque_minimo ?? 5, med.som ?? null, med.frequencia ?? 1, med.inicio_em ?? null, med.dias_semana ? JSON.stringify(med.dias_semana) : null, med.id]
  );
}

export async function atualizarNotificacaoIds(id, ids) {
  await obterBanco().runAsync(
    'UPDATE medicamentos SET notificacao_ids = ? WHERE id = ?',
    [JSON.stringify(ids), id]
  );
}

export async function excluirMedicamento(id) {
  await obterBanco().runAsync('UPDATE medicamentos SET ativo = 0 WHERE id = ?', [id]);
  await obterBanco().runAsync('DELETE FROM historico_doses WHERE medicamento_id = ?', [id]);
}

export async function medicamentoExiste(nome, dosagem, excluirId = null) {
  let query = `SELECT id FROM medicamentos
               WHERE ativo = 1
                 AND LOWER(nome) = LOWER(?)
                 AND LOWER(dosagem) = LOWER(?)`;
  const parametros = [nome, dosagem];
  if (excluirId !== null) {
    query += ' AND id != ?';
    parametros.push(excluirId);
  }
  const linha = await obterBanco().getFirstAsync(query, parametros);
  return !!linha;
}

export async function atualizarEstoque(id, novoEstoque) {
  await obterBanco().runAsync('UPDATE medicamentos SET estoque = ? WHERE id = ?', [novoEstoque, id]);
}

export async function verificarDoseDuplicada(medicamentoId, horarioPrevisto, data) {
  const linha = await obterBanco().getFirstAsync(
    `SELECT id FROM historico_doses
     WHERE medicamento_id = ? AND horario_previsto = ? AND date(data_hora) = ?`,
    [medicamentoId, horarioPrevisto, data]
  );
  return !!linha;
}

export async function registrarDose(medicamentoId, horarioPrevisto, dataReferencia = null) {
  const agora = new Date();
  const dataBusca = dataReferencia ?? obterDataLocalStr(agora);
  const dataHoraRegistro = dataReferencia
    ? `${dataReferencia} ${String(agora.getHours()).padStart(2, '0')}:${String(agora.getMinutes()).padStart(2, '0')}:${String(agora.getSeconds()).padStart(2, '0')}`
    : obterDataHoraLocalStr(agora);

  const existente = await obterBanco().getFirstAsync(
    `SELECT id FROM historico_doses
     WHERE medicamento_id = ? AND horario_previsto = ? AND date(data_hora) = ? AND tomado = 0`,
    [medicamentoId, horarioPrevisto, dataBusca]
  );

  if (existente) {
    await obterBanco().runAsync(
      'UPDATE historico_doses SET tomado = 1, data_hora = ? WHERE id = ?',
      [dataHoraRegistro, existente.id]
    );
  } else {
    await obterBanco().runAsync(
      `INSERT INTO historico_doses (medicamento_id, data_hora, horario_previsto, tomado)
       VALUES (?, ?, ?, 1)`,
      [medicamentoId, dataHoraRegistro, horarioPrevisto]
    );
  }

  const med = await obterBanco().getFirstAsync(
    'SELECT estoque FROM medicamentos WHERE id = ?',
    [medicamentoId]
  );
  if (med && med.estoque > 0) {
    await obterBanco().runAsync(
      'UPDATE medicamentos SET estoque = estoque - 1 WHERE id = ?',
      [medicamentoId]
    );
  }
}

export async function atualizarOuInserirDose(medicamentoId, horario, data, tomado, doseId = null) {
  if (doseId) {
    await obterBanco().runAsync('UPDATE historico_doses SET tomado = ? WHERE id = ?', [tomado, doseId]);
  } else {
    const existe = await obterBanco().getFirstAsync(
      `SELECT id FROM historico_doses
       WHERE medicamento_id = ? AND horario_previsto = ? AND date(data_hora) = ?`,
      [medicamentoId, horario, data]
    );
    if (existe) {
      await obterBanco().runAsync('UPDATE historico_doses SET tomado = ? WHERE id = ?', [tomado, existe.id]);
    } else {
      await obterBanco().runAsync(
        `INSERT INTO historico_doses (medicamento_id, data_hora, horario_previsto, tomado)
         VALUES (?, ?, ?, ?)`,
        [medicamentoId, `${data} ${horario}:00`, horario, tomado]
      );
    }
  }
}

export async function registrarDosePerdidaExplicita(medicamentoId, horarioPrevisto) {
  const hoje = obterDataLocalStr();
  await obterBanco().runAsync(
    `INSERT INTO historico_doses (medicamento_id, data_hora, horario_previsto, tomado)
     VALUES (?, ?, ?, 0)`,
    [medicamentoId, `${hoje} ${horarioPrevisto}:00`, horarioPrevisto]
  );
}

export async function obterDosesHoje(data) {
  return await obterBanco().getAllAsync(
    `SELECT h.*, m.nome, m.dosagem FROM historico_doses h
     JOIN medicamentos m ON h.medicamento_id = m.id
     WHERE date(h.data_hora) = ?
       AND m.ativo = 1
     ORDER BY h.horario_previsto ASC`,
    [data]
  );
}

export async function verificarDosesPerdidas() {
  const meds = await obterBanco().getAllAsync(
    `SELECT id, horarios, criado_em, frequencia, inicio_em FROM medicamentos WHERE ativo = 1`
  );

  const agora = new Date();
  const hoje = new Date(agora);
  hoje.setHours(0, 0, 0, 0);
  const ontemStr = obterDataLocalStr(new Date(hoje.getTime() - 86400000));
  const limitePassado = new Date(hoje);
  limitePassado.setDate(hoje.getDate() - 30);

  for (const med of meds) {
    const horarios = JSON.parse(med.horarios || '[]');
    if (horarios.length === 0) continue;

    const frequencia = med.frequencia ?? 1;
    if (frequencia <= 0) continue;

    const dataCriacao = parsearDataLocal(med.inicio_em ?? med.criado_em);
    dataCriacao.setHours(0, 0, 0, 0);
    const inicio = dataCriacao > limitePassado ? dataCriacao : limitePassado;
    const inicioStr = obterDataLocalStr(inicio);

    for (const horario of horarios) {
      const [h, m] = horario.split(':').map(Number);
      const cursor = new Date(dataCriacao);
      cursor.setHours(h, m, 0, 0);

      while (obterDataLocalStr(cursor) < inicioStr) {
        cursor.setDate(cursor.getDate() + frequencia);
      }

      while (obterDataLocalStr(cursor) <= ontemStr) {
        const dataStr = obterDataLocalStr(cursor);
        const existe = await obterBanco().getFirstAsync(
          `SELECT id FROM historico_doses
           WHERE medicamento_id = ? AND horario_previsto = ? AND date(data_hora) = ?`,
          [med.id, horario, dataStr]
        );
        if (!existe) {
          await obterBanco().runAsync(
            `INSERT INTO historico_doses (medicamento_id, data_hora, horario_previsto, tomado)
             VALUES (?, ?, ?, 0)`,
            [med.id, `${dataStr} ${horario}:00`, horario]
          );
        }
        cursor.setDate(cursor.getDate() + frequencia);
      }
    }
  }
}

export async function obterHistoricoMes(ano, mes) {
  const inicio = `${ano}-${String(mes).padStart(2, '0')}-01`;
  const fim = `${ano}-${String(mes).padStart(2, '0')}-31`;
  return await obterBanco().getAllAsync(
    `SELECT date(h.data_hora) as data, h.tomado
     FROM historico_doses h
     JOIN medicamentos m ON h.medicamento_id = m.id
     WHERE h.data_hora BETWEEN ? AND ?
       AND m.ativo = 1`,
     [inicio, fim + ' 23:59:59']
  );
}

export async function obterConsultas() {
  return await obterBanco().getAllAsync(
    'SELECT * FROM consultas ORDER BY data_hora ASC'
  );
}

export async function obterConsultasMes(ano, mes) {
  const todas = await obterBanco().getAllAsync('SELECT data_hora FROM consultas');
  const prefIso = `${ano}-${String(mes).padStart(2, '0')}`;
  const mesBR = String(mes).padStart(2, '0');
  const anoBR = String(ano);
  const resultado = [];
  for (const { data_hora } of todas) {
    if (!data_hora) continue;
    if (data_hora.startsWith(prefIso)) {
      resultado.push({ data: data_hora.slice(0, 10) });
    } else if (data_hora.slice(3, 5) === mesBR && data_hora.slice(6, 10) === anoBR) {
      const [dd, mm, aaaa] = data_hora.split(' ')[0].split('/');
      if (dd && mm && aaaa) resultado.push({ data: `${aaaa}-${mm}-${dd}` });
    }
  }
  return resultado;
}

export async function inserirConsulta(consulta) {
  const resultado = await obterBanco().runAsync(
    `INSERT INTO consultas (medico, especialidade, data_hora, local, observacoes, lembretes_json)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [consulta.medico, consulta.especialidade, consulta.data_hora, consulta.local, consulta.observacoes, JSON.stringify(consulta.lembretes ?? [])]
  );
  return resultado.lastInsertRowId;
}

export async function atualizarConsulta(consulta) {
  await obterBanco().runAsync(
    `UPDATE consultas SET medico = ?, especialidade = ?, data_hora = ?, local = ?, observacoes = ?, lembretes_json = ?
     WHERE id = ?`,
    [consulta.medico, consulta.especialidade, consulta.data_hora, consulta.local, consulta.observacoes, JSON.stringify(consulta.lembretes ?? []), consulta.id]
  );
}

export async function obterConsultasHoje(dataStr) {
  const todas = await obterBanco().getAllAsync('SELECT * FROM consultas ORDER BY data_hora ASC');
  const [yy, mm, dd] = dataStr.split('-');
  return todas.filter((c) => {
    const dh = c.data_hora ?? '';
    return dh.startsWith(dataStr) || dh.startsWith(`${dd}/${mm}/${yy}`);
  });
}

export async function excluirConsulta(id) {
  await obterBanco().runAsync('DELETE FROM consultas WHERE id = ?', [id]);
}

export async function obterAnotacoes() {
  return await obterBanco().getAllAsync(
    'SELECT * FROM anotacoes ORDER BY data DESC'
  );
}

export async function obterAnotacaoPorId(id) {
  return await obterBanco().getFirstAsync('SELECT * FROM anotacoes WHERE id = ?', [id]);
}

export async function obterAnotacoesMes(ano, mes) {
  const prefixo = `${ano}-${String(mes).padStart(2, '0')}`;
  return await obterBanco().getAllAsync(
    'SELECT data FROM anotacoes WHERE data LIKE ?',
    [`${prefixo}-%`]
  );
}

export async function obterAnotacoesDia(dataStr) {
  return await obterBanco().getAllAsync(
    'SELECT * FROM anotacoes WHERE data = ? ORDER BY criado_em ASC',
    [dataStr]
  );
}

export async function inserirAnotacao(anotacao) {
  const resultado = await obterBanco().runAsync(
    'INSERT INTO anotacoes (titulo, descricao, data) VALUES (?, ?, ?)',
    [anotacao.titulo, anotacao.descricao, anotacao.data]
  );
  return resultado.lastInsertRowId;
}

export async function atualizarAnotacao(anotacao) {
  await obterBanco().runAsync(
    'UPDATE anotacoes SET titulo = ?, descricao = ?, data = ? WHERE id = ?',
    [anotacao.titulo, anotacao.descricao, anotacao.data, anotacao.id]
  );
}

export async function excluirAnotacao(id) {
  await obterBanco().runAsync('DELETE FROM anotacoes WHERE id = ?', [id]);
}

export async function exibirAvisosEstoqueInicializacao() {
  const hoje = obterDataLocalStr();
  const meds = await obterBanco().getAllAsync(
    `SELECT * FROM medicamentos
     WHERE ativo = 1
       AND estoque <= estoque_minimo
       AND (data_aviso_estoque IS NULL OR data_aviso_estoque < ?)`,
    [hoje]
  );

  for (const med of meds) {
    await obterBanco().runAsync(
      'UPDATE medicamentos SET data_aviso_estoque = ? WHERE id = ?',
      [hoje, med.id]
    );
  }

  return meds;
}

export async function obterDosesNaoDisparadasUltimas14h() {
  const meds = await obterBanco().getAllAsync(
    'SELECT id, nome, dosagem, horarios, som, frequencia, criado_em, inicio_em FROM medicamentos WHERE ativo = 1'
  );
  const agora = new Date();
  const limite14h = new Date(agora.getTime() - 14 * 60 * 60 * 1000);
  const resultado = [];

  for (const med of meds) {
    const horarios = JSON.parse(med.horarios || '[]');
    const frequencia = med.frequencia ?? 1;
    if (frequencia <= 0) continue;

    const ancoragem = parsearDataLocal(med.inicio_em ?? med.criado_em);
    const inicioStr = obterDataLocalStr(ancoragem);

    for (const horario of horarios) {
      const [h, m] = horario.split(':').map(Number);

      const cursor = new Date(ancoragem);
      cursor.setHours(h, m, 0, 0);
      while (cursor <= agora) cursor.setDate(cursor.getDate() + frequencia);
      const ultimaOcorrencia = new Date(cursor);
      ultimaOcorrencia.setDate(ultimaOcorrencia.getDate() - frequencia);

      if (obterDataLocalStr(ultimaOcorrencia) < inicioStr) continue;

      if (ultimaOcorrencia < limite14h || ultimaOcorrencia > agora) continue;

      const dataStr = obterDataLocalStr(ultimaOcorrencia);
      const existe = await obterBanco().getFirstAsync(
        `SELECT id FROM historico_doses
         WHERE medicamento_id = ? AND horario_previsto = ? AND date(data_hora) = ?`,
        [med.id, horario, dataStr]
      );
      if (!existe) {
        resultado.push({
          medicamentoId: String(med.id),
          medicamentoNome: med.nome,
          medicamentoDosagem: med.dosagem,
          horario,
          som: med.som ?? '',
          dataRef: dataStr,
        });
      }
    }
  }
  return resultado;
}

export async function obterConsultasPendentesNaoNotificadas() {
  const agora = new Date();
  const limite14h = new Date(agora.getTime() - 14 * 60 * 60 * 1000);
  const consultas = await obterBanco().getAllAsync(
    'SELECT * FROM consultas WHERE lembrete_minutos IS NOT NULL'
  );

  return consultas.filter((c) => {
    const partes = (c.data_hora ?? '').split(' ');
    if (!partes[0]?.includes('-') || !partes[1]) return false;
    const [ano, mes, dia] = partes[0].split('-').map(Number);
    const [hora, minuto] = partes[1].split(':').map(Number);
    if ([ano, mes, dia, hora, minuto].some(isNaN)) return false;

    const marcaTempoConsulta = new Date(ano, mes - 1, dia, hora, minuto).getTime();
    const marcaTempoLembrete = marcaTempoConsulta - (c.lembrete_minutos ?? 0) * 60 * 1000;

    return (
      marcaTempoLembrete >= limite14h.getTime() &&
      marcaTempoLembrete <= agora.getTime() &&
      marcaTempoConsulta > agora.getTime()
    );
  });
}

async function calcularDataFimEstoque(dbInstance, med, hojeStr) {
  if (med.estoque <= 0) {
    return hojeStr;
  }

  const horarios = JSON.parse(med.horarios || '[]');
  if (horarios.length === 0) return hojeStr;

  const frequencia = med.frequencia ?? 1;
  const inicioEm = med.inicio_em ? parsearDataLocal(med.inicio_em) : null;
  if (inicioEm) inicioEm.setHours(0, 0, 0, 0);

  const dosesHoje = await dbInstance.getAllAsync(
    'SELECT horario_previsto FROM historico_doses WHERE medicamento_id = ? AND date(data_hora) = ?',
    [med.id, hojeStr]
  );
  const horariosLogadosHoje = dosesHoje.map((d) => d.horario_previsto);

  let estoqueRestante = med.estoque;
  const cursor = parsearDataLocal(hojeStr);
  cursor.setHours(0, 0, 0, 0);

  const limiteSegurancaDias = 365;
  let diasBuscados = 0;

  while (estoqueRestante > 0 && diasBuscados < limiteSegurancaDias) {
    const dataStr = obterDataLocalStr(cursor);

    let elegivel = false;
    if (frequencia > 0) {
      if (inicioEm) {
        const diferencaTempo = cursor.getTime() - inicioEm.getTime();
        const diferencaDias = Math.round(diferencaTempo / (1000 * 60 * 60 * 24));
        elegivel = diferencaDias >= 0 && diferencaDias % frequencia === 0;
      } else {
        elegivel = true;
      }
    } else if (frequencia === 0) {
      const diasSemana = med.dias_semana ? JSON.parse(med.dias_semana) : [];
      elegivel = diasSemana.includes(cursor.getDay());
    }

    if (elegivel) {
      if (dataStr === hojeStr) {
        for (const horario of horarios) {
          if (!horariosLogadosHoje.includes(horario)) {
            estoqueRestante--;
            if (estoqueRestante === 0) {
              return dataStr;
            }
          }
        }
      } else {
        for (const horario of horarios) {
          estoqueRestante--;
          if (estoqueRestante === 0) {
            return dataStr;
          }
        }
      }
    }

    cursor.setDate(cursor.getDate() + 1);
    diasBuscados++;
  }

  return obterDataLocalStr(cursor);
}

export async function obterMedicamentosVencendoDia(dataStr) {
  const meds = await obterBanco().getAllAsync(
    'SELECT id, nome, dosagem, horarios, estoque, frequencia, inicio_em, dias_semana FROM medicamentos WHERE ativo = 1 AND estoque >= 0'
  );
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  const hojeStr = obterDataLocalStr(hoje);

  const resultado = [];
  for (const med of meds) {
    const dataFim = await calcularDataFimEstoque(obterBanco(), med, hojeStr);
    if (dataFim === dataStr) {
      resultado.push(med);
    }
  }
  return resultado;
}

export async function obterDosesFuturasProximosDias() {
  const meds = await obterBanco().getAllAsync(
    'SELECT id, horarios, frequencia, criado_em, inicio_em FROM medicamentos WHERE ativo = 1'
  );
  const agora = new Date();
  const hoje = obterDataLocalStr(agora);
  const limite = new Date(agora);
  limite.setDate(limite.getDate() + 120);
  const diasFuturos = new Set();

  for (const med of meds) {
    const horarios = JSON.parse(med.horarios || '[]');
    const frequencia = med.frequencia ?? 1;
    const dataCriacao = parsearDataLocal(med.inicio_em ?? med.criado_em);
    dataCriacao.setHours(0, 0, 0, 0);

    for (const horario of horarios) {
      const [h, m] = horario.split(':').map(Number);
      const cursor = new Date(dataCriacao);
      cursor.setHours(h, m, 0, 0);

      while (cursor <= agora) cursor.setDate(cursor.getDate() + frequencia);

      while (cursor <= limite) {
        const dataStr = obterDataLocalStr(cursor);
        if (dataStr >= hoje) {
          const existe = await obterBanco().getFirstAsync(
            `SELECT id FROM historico_doses
             WHERE medicamento_id = ? AND horario_previsto = ? AND date(data_hora) = ?`,
            [med.id, horario, dataStr]
          );
          if (!existe) diasFuturos.add(dataStr);
        }
        cursor.setDate(cursor.getDate() + frequencia);
      }
    }
  }
  return Array.from(diasFuturos).map((data) => ({ data }));
}

export async function obterDosesFuturasDia(dataStr) {
  const meds = await obterBanco().getAllAsync(
    'SELECT id, nome, dosagem, horarios, frequencia, criado_em, inicio_em FROM medicamentos WHERE ativo = 1'
  );
  const resultado = [];

  for (const med of meds) {
    const horarios = JSON.parse(med.horarios || '[]');
    const frequencia = med.frequencia ?? 1;
    const ancoragem = parsearDataLocal(med.inicio_em ?? med.criado_em);
    ancoragem.setHours(0, 0, 0, 0);

    for (const horario of horarios) {
      const [h, m] = horario.split(':').map(Number);
      const cursor = new Date(ancoragem);
      cursor.setHours(h, m, 0, 0);

      while (obterDataLocalStr(cursor) < dataStr) {
        cursor.setDate(cursor.getDate() + frequencia);
      }

      if (obterDataLocalStr(cursor) !== dataStr) continue;

      const existe = await obterBanco().getFirstAsync(
        `SELECT id FROM historico_doses
         WHERE medicamento_id = ? AND horario_previsto = ? AND date(data_hora) = ?`,
        [med.id, horario, dataStr]
      );
      if (!existe) {
        resultado.push({
          id: `${med.id}-${horario}`,
          medicamento_id: med.id,
          nome: med.nome,
          dosagem: med.dosagem,
          horario_previsto: horario,
        });
      }
    }
  }

  resultado.sort((a, b) => a.horario_previsto.localeCompare(b.horario_previsto));
  return resultado;
}

export async function obterEstoqueZeroMes(ano, mes) {
  const meds = await obterBanco().getAllAsync(
    'SELECT id, horarios, estoque, frequencia, inicio_em, dias_semana FROM medicamentos WHERE ativo = 1'
  );

  const diasComZero = new Set();
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  const hojeStr = obterDataLocalStr(hoje);

  for (const med of meds) {
    const dataFim = await calcularDataFimEstoque(obterBanco(), med, hojeStr);
    const [anoFim, mesFim] = dataFim.split('-').map(Number);
    if (anoFim === ano && mesFim === mes) {
      diasComZero.add(dataFim);
    }
  }

  return Array.from(diasComZero).map((data) => ({ data }));
}
