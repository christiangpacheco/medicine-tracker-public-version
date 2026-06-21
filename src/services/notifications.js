import notifee, {
  AndroidImportance,
  AndroidVisibility,
  AndroidCategory,
  AndroidNotificationSetting,
  TriggerType,
  RepeatFrequency,
} from '@notifee/react-native';
import * as Device from 'expo-device';
import { Platform, PermissionsAndroid } from 'react-native';
import { registradorLog } from './logger';

const canaisAndroid = [
  { id: 'med_default', nome: 'Medicamentos', som: 'default' },
  { id: 'med_vibrar', nome: 'Medicamentos - Apenas vibração', som: null },
  { id: 'med_mixkit_urgent_simple_tone_loop_2976', nome: 'Medicamentos - Alerta urgente', som: 'mixkit_urgent_simple_tone_loop_2976' },
  { id: 'med_mixkit_magic_notification_ring_2344', nome: 'Medicamentos - Notificação mágica', som: 'mixkit_magic_notification_ring_2344' },
  { id: 'med_mixkit_on_hold_ringtone_1361', nome: 'Medicamentos - Chamada em espera', som: 'mixkit_on_hold_ringtone_1361' },
  { id: 'med_mixkit_marimba_waiting_ringtone_1360', nome: 'Medicamentos - Marimba espera', som: 'mixkit_marimba_waiting_ringtone_1360' },
  { id: 'med_mixkit_signal_alert_771', nome: 'Medicamentos - Sinal de alerta', som: 'mixkit_signal_alert_771' },
  { id: 'med_mixkit_marimba_ringtone_1359', nome: 'Medicamentos - Marimba', som: 'mixkit_marimba_ringtone_1359' },
  { id: 'med_mixkit_waiting_ringtone_1354', nome: 'Medicamentos - Toque de espera', som: 'mixkit_waiting_ringtone_1354' },
];

function gerarIdNotificacao(medicamentoId, horario) {
  return `med_${medicamentoId}_${horario.replace(':', '')}`;
}

export async function configurarCanal() {
  if (Platform.OS !== 'android') return;
  try {
    for (const canal of canaisAndroid) {
      await notifee.createChannel({
        id: canal.id,
        name: canal.nome,
        importance: AndroidImportance.HIGH,
        ...(canal.som !== null ? { sound: canal.som } : {}),
        vibration: true,
        vibrationPattern: [300, 500, 300, 500],
        visibility: AndroidVisibility.PUBLIC,
        bypassDnd: true,
      });
    }
  } catch (erro) {
    registradorLog.warn('Falha ao configurar canais Notifee', erro);
  }
}

export async function solicitarPermissao() {
  if (!Device.isDevice) return false;
  try {
    const configuracoes = await notifee.requestPermission({
      ios: {
        alert: true,
        badge: true,
        sound: true,
        criticalAlert: true,
        timeSensitive: true,
      },
    });
    return configuracoes.authorizationStatus >= 1;
  } catch (erro) {
    registradorLog.warn('Falha ao solicitar permissão Notifee', erro);
    return false;
  }
}

export async function configurarCategorias() {}

function proxOcorrencia(hora, minuto) {
  const agora = new Date();
  const proximo = new Date();
  proximo.setHours(hora, minuto, 0, 0);
  if (proximo.getTime() <= agora.getTime()) {
    proximo.setDate(proximo.getDate() + 1);
  }
  return proximo;
}

function calcularProximaOcorrencia(hora, minuto, frequencia, criadoEm) {
  const agora = new Date();
  const base = criadoEm
    ? (criadoEm.length === 10 ? new Date(criadoEm + 'T00:00:00') : new Date(criadoEm))
    : agora;
  const cursor = new Date(base);
  cursor.setHours(hora, minuto, 0, 0);
  while (cursor <= agora) {
    cursor.setDate(cursor.getDate() + frequencia);
  }
  return cursor;
}

export async function agendarNotificacao(medicamento, horario, somArquivo = null) {
  try {
    const [hora, minuto] = horario.split(':').map(Number);
    const idCanal = somArquivo === 'vibrar'
      ? 'med_vibrar'
      : somArquivo
        ? `med_${somArquivo.replace('.wav', '')}`
        : 'med_default';
    const id = gerarIdNotificacao(medicamento.id, horario);
    const frequencia = medicamento.frequencia ?? 1;

    const ancoragem = medicamento.inicio_em || medicamento.criado_em;
    const dataAncoragem = ancoragem
      ? (ancoragem.length === 10 ? new Date(ancoragem + 'T00:00:00') : new Date(ancoragem))
      : new Date();
    const inicioFuturo = dataAncoragem > new Date();

    const dadosNotificacao = {
      medicamentoId: String(medicamento.id),
      horario,
      medicamentoNome: medicamento.nome,
      medicamentoDosagem: medicamento.dosagem,
      som: somArquivo ?? '',
      frequencia: String(frequencia),
      criadoEm: ancoragem ?? '',
    };

    let gatilho;
    if (frequencia === 1) {
      gatilho = {
        type: TriggerType.TIMESTAMP,
        timestamp: inicioFuturo
          ? calcularProximaOcorrencia(hora, minuto, 1, ancoragem).getTime()
          : proxOcorrencia(hora, minuto).getTime(),
        repeatFrequency: RepeatFrequency.DAILY,
        ...(Platform.OS === 'android' && { alarmManager: { allowWhileIdle: true } }),
      };
    } else if (frequencia === 7) {
      gatilho = {
        type: TriggerType.TIMESTAMP,
        timestamp: inicioFuturo
          ? calcularProximaOcorrencia(hora, minuto, 7, ancoragem).getTime()
          : proxOcorrencia(hora, minuto).getTime(),
        repeatFrequency: RepeatFrequency.WEEKLY,
        ...(Platform.OS === 'android' && { alarmManager: { allowWhileIdle: true } }),
      };
    } else {
      gatilho = {
        type: TriggerType.TIMESTAMP,
        timestamp: calcularProximaOcorrencia(hora, minuto, frequencia, ancoragem).getTime(),
        ...(Platform.OS === 'android' && { alarmManager: { allowWhileIdle: true } }),
      };
    }

    await notifee.createTriggerNotification(
      {
        id,
        title: 'Hora do medicamento',
        body: `${medicamento.nome} ${medicamento.dosagem} — ${horario}`,
        data: dadosNotificacao,
        android: {
          channelId: idCanal,
          importance: AndroidImportance.HIGH,
          visibility: AndroidVisibility.PUBLIC,
          category: AndroidCategory.ALARM,
          fullScreenAction: { id: 'default' },
          actions: [
            { title: '✅ Administrada', pressAction: { id: 'tomei' } },
            { title: '⏰ Adiar 5 min', pressAction: { id: 'snooze' } },
          ],
        },
        ios: {
          ...(somArquivo !== 'vibrar' ? { sound: somArquivo ?? 'default' } : {}),
          interruptionLevel: 'timeSensitive',
          categoryId: 'DOSE',
        },
      },
      gatilho
    );

    return id;
  } catch (erro) {
    registradorLog.warn(`Falha ao agendar notificação para ${medicamento.nome} às ${horario}`, erro);
    return null;
  }
}

export async function reagendarAlarmeNaoRepetivel(dadosNotificacao) {
  try {
    const frequencia = parseInt(dadosNotificacao.frequencia ?? '1');
    if (frequencia <= 7) return;
    const [hora, minuto] = dadosNotificacao.horario.split(':').map(Number);
    const proximo = calcularProximaOcorrencia(hora, minuto, frequencia, dadosNotificacao.criadoEm);
    const id = gerarIdNotificacao(dadosNotificacao.medicamentoId, dadosNotificacao.horario);
    const idCanal = dadosNotificacao.som === 'vibrar'
      ? 'med_vibrar'
      : dadosNotificacao.som
        ? `med_${dadosNotificacao.som.replace('.wav', '')}`
        : 'med_default';

    await notifee.createTriggerNotification(
      {
        id,
        title: 'Hora do medicamento',
        body: `${dadosNotificacao.medicamentoNome} ${dadosNotificacao.medicamentoDosagem} — ${dadosNotificacao.horario}`,
        data: dadosNotificacao,
        android: {
          channelId: idCanal,
          importance: AndroidImportance.HIGH,
          visibility: AndroidVisibility.PUBLIC,
          category: AndroidCategory.ALARM,
          fullScreenAction: { id: 'default' },
          actions: [
            { title: '✅ Administrada', pressAction: { id: 'tomei' } },
            { title: '⏰ Adiar 5 min', pressAction: { id: 'snooze' } },
          ],
        },
        ios: {
          ...(dadosNotificacao.som !== 'vibrar' ? { sound: dadosNotificacao.som || 'default' } : {}),
          interruptionLevel: 'timeSensitive',
          categoryId: 'DOSE',
        },
      },
      {
        type: TriggerType.TIMESTAMP,
        timestamp: proximo.getTime(),
        ...(Platform.OS === 'android' && { alarmManager: { allowWhileIdle: true } }),
      }
    );
  } catch (erro) {
    registradorLog.warn('Falha ao reagendar alarme não-repetível', erro);
  }
}

export async function agendarSoneca(dadosNotificacao, horario) {
  try {
    const id = `snooze_${dadosNotificacao.medicamentoId}_${Date.now()}`;
    const idCanal = dadosNotificacao.som === 'vibrar'
      ? 'med_vibrar'
      : dadosNotificacao.som
        ? `med_${dadosNotificacao.som.replace('.wav', '')}`
        : 'med_default';

    await notifee.createTriggerNotification(
      {
        id,
        title: 'Lembrete: medicamento pendente',
        body: `${dadosNotificacao.medicamentoNome} ${dadosNotificacao.medicamentoDosagem}`,
        data: dadosNotificacao,
        android: {
          channelId: idCanal,
          importance: AndroidImportance.HIGH,
          actions: [
            { title: '✅ Administrada', pressAction: { id: 'tomei' } },
          ],
        },
        ios: {
          ...(dadosNotificacao.som !== 'vibrar' ? { sound: dadosNotificacao.som || 'default' } : {}),
          interruptionLevel: 'timeSensitive',
        },
      },
      {
        type: TriggerType.TIMESTAMP,
        timestamp: Date.now() + 5 * 60 * 1000,
        ...(Platform.OS === 'android' && {
          alarmManager: { allowWhileIdle: true },
        }),
      }
    );

    return id;
  } catch (erro) {
    registradorLog.warn('Falha ao agendar snooze', erro);
    return null;
  }
}

function proxOcorrenciaDiaSemana(hora, minuto, diaSemana) {
  const agora = new Date();
  const alvo = new Date();
  alvo.setHours(hora, minuto, 0, 0);
  const diasAte = (diaSemana - agora.getDay() + 7) % 7;
  if (diasAte === 0 && alvo.getTime() <= agora.getTime()) {
    alvo.setDate(alvo.getDate() + 7);
  } else {
    alvo.setDate(alvo.getDate() + diasAte);
  }
  return alvo;
}

export async function agendarNotificacoesDiasSemana(medicamento, horario, somArquivo, diasSemana) {
  try {
    const [hora, minuto] = horario.split(':').map(Number);
    const idCanal = somArquivo === 'vibrar'
      ? 'med_vibrar'
      : somArquivo
        ? `med_${somArquivo.replace('.wav', '')}`
        : 'med_default';

    for (const dia of diasSemana) {
      const id = `med_${medicamento.id}_${horario.replace(':', '')}_d${dia}`;
      const carimboTempo = proxOcorrenciaDiaSemana(hora, minuto, dia).getTime();

      await notifee.createTriggerNotification(
        {
          id,
          title: 'Hora do medicamento',
          body: `${medicamento.nome} ${medicamento.dosagem} — ${horario}`,
          data: {
            medicamentoId: String(medicamento.id),
            horario,
            medicamentoNome: medicamento.nome,
            medicamentoDosagem: medicamento.dosagem,
            som: somArquivo ?? '',
            frequencia: '0',
            criadoEm: medicamento.criado_em ?? '',
          },
          android: {
            channelId: idCanal,
            importance: AndroidImportance.HIGH,
            visibility: AndroidVisibility.PUBLIC,
            category: AndroidCategory.ALARM,
            fullScreenAction: { id: 'default' },
            actions: [
              { title: '✅ Administrada', pressAction: { id: 'tomei' } },
              { title: '⏰ Adiar 5 min', pressAction: { id: 'snooze' } },
            ],
          },
          ios: {
            ...(somArquivo !== 'vibrar' ? { sound: somArquivo ?? 'default' } : {}),
            interruptionLevel: 'timeSensitive',
            categoryId: 'DOSE',
          },
        },
        {
          type: TriggerType.TIMESTAMP,
          timestamp: carimboTempo,
          repeatFrequency: RepeatFrequency.WEEKLY,
          ...(Platform.OS === 'android' && { alarmManager: { allowWhileIdle: true } }),
        }
      );
    }
  } catch (erro) {
    registradorLog.warn(`Falha ao agendar notificações por dia da semana para ${medicamento.nome}`, erro);
  }
}

export async function cancelarNotificacao(notificacaoId) {
  try {
    await notifee.cancelNotification(notificacaoId);
  } catch (erro) {
    registradorLog.warn(`Falha ao cancelar notificação ${notificacaoId}`, erro);
  }
}

export async function cancelarNotificacoesMedicamento(medicamentoId, horarios) {
  for (const horario of horarios) {
    await cancelarNotificacao(gerarIdNotificacao(medicamentoId, horario));
    for (let d = 0; d < 7; d++) {
      await cancelarNotificacao(`med_${medicamentoId}_${horario.replace(':', '')}_d${d}`);
    }
  }

  await cancelarNotificacao(`estoque_${medicamentoId}`);

  try {
    const pendentes = await notifee.getTriggerNotifications();
    for (const n of pendentes) {
      const id = n.notification.id;
      if (id && (id.startsWith(`med_${medicamentoId}_`) || id.startsWith(`snooze_${medicamentoId}_`))) {
        await cancelarNotificacao(id);
      }
    }
  } catch (erro) {
    registradorLog.warn(`Falha ao cancelar agendamentos remanescentes para medicamento ${medicamentoId}`, erro);
  }
}

function gerarIdNotificacaoConsulta(consultaId, lembreteDataHora) {
  return `consulta_${consultaId}_${lembreteDataHora.replace(/[: -]/g, '')}`;
}

export async function agendarNotificacaoConsulta(consulta) {
  const lembretes = JSON.parse(consulta.lembretes_json || consulta.lembretes_raw || '[]');
  if (lembretes.length === 0) return [];

  const [, horaParte] = (consulta.data_hora ?? '').split(' ');
  const rotuloEspecialidade = consulta.especialidade ? ` — ${consulta.especialidade}` : '';
  const rotuloHora = horaParte?.slice(0, 5) ?? '';
  const agendados = [];

  for (const lembreteDataHora of lembretes) {
    try {
      const partes = lembreteDataHora.split(' ');
      if (partes.length < 2) continue;
      const [lAno, lMes, lDia] = partes[0].split('-').map(Number);
      const [lHora, lMinuto] = partes[1].split(':').map(Number);
      if ([lAno, lMes, lDia, lHora, lMinuto].some(isNaN)) continue;

      const carimboTempo = new Date(lAno, lMes - 1, lDia, lHora, lMinuto, 0, 0).getTime();
      if (carimboTempo <= Date.now()) continue;

      const id = gerarIdNotificacaoConsulta(consulta.id, lembreteDataHora);

      await notifee.createTriggerNotification(
        {
          id,
          title: 'Consulta médica',
          body: `${consulta.medico}${rotuloEspecialidade} às ${rotuloHora}`,
          android: {
            channelId: 'med_default',
            importance: AndroidImportance.HIGH,
            visibility: AndroidVisibility.PUBLIC,
            category: AndroidCategory.ALARM,
          },
          ios: {
            sound: 'default',
            interruptionLevel: 'timeSensitive',
          },
        },
        {
          type: TriggerType.TIMESTAMP,
          timestamp: carimboTempo,
          ...(Platform.OS === 'android' && {
            alarmManager: { allowWhileIdle: true },
          }),
        }
      );
      agendados.push(id);
    } catch (erro) {
      registradorLog.warn('Falha ao agendar lembrete de consulta', erro);
    }
  }

  return agendados;
}

export async function cancelarNotificacaoConsulta(consultaId, lembretes = []) {
  await cancelarNotificacao(`consulta_${consultaId}`);
  try {
    const pendentes = await notifee.getTriggerNotifications();
    for (const n of pendentes) {
      const id = n.notification.id;
      if (id && id.startsWith(`consulta_${consultaId}_`)) {
        await cancelarNotificacao(id);
      }
    }
  } catch (erro) {
    registradorLog.warn(`Falha ao cancelar lembretes de consulta pelo prefixo ${consultaId}`, erro);
  }

  if (lembretes && lembretes.length > 0) {
    for (const dataHora of lembretes) {
      await cancelarNotificacao(gerarIdNotificacaoConsulta(consultaId, dataHora));
    }
  }
}

export async function notificarEstoqueImediato(medicamento) {
  try {
    const horarios = Array.isArray(medicamento.horarios)
      ? medicamento.horarios
      : JSON.parse(medicamento.horarios || '[]');
    const dosesPorDia = horarios.length || 1;
    const diasRestantes = Math.floor(medicamento.estoque / dosesPorDia);

    await notifee.displayNotification({
      id: `estoque_startup_${medicamento.id}`,
      title: 'Estoque baixo',
      body: `${medicamento.nome} está acabando. Restam ~${diasRestantes} dia(s) de estoque.`,
      android: {
        channelId: 'med_default',
        importance: AndroidImportance.DEFAULT,
        visibility: AndroidVisibility.PUBLIC,
      },
      ios: { sound: 'default' },
    });
  } catch (erro) {
    registradorLog.warn(`Falha ao exibir aviso de estoque para ${medicamento.nome}`, erro);
  }
}

export async function agendarNotificacaoEstoque(medicamento) {
  try {
    const id = `estoque_${medicamento.id}`;
    const horarios = Array.isArray(medicamento.horarios)
      ? medicamento.horarios
      : JSON.parse(medicamento.horarios || '[]');
    const dosesPorDia = horarios.length || 1;
    const diasRestantes = Math.floor(medicamento.estoque / dosesPorDia);

    const meiaNoite = new Date();
    meiaNoite.setDate(meiaNoite.getDate() + 1);
    meiaNoite.setHours(0, 0, 0, 0);

    await notifee.createTriggerNotification(
      {
        id,
        title: 'Estoque baixo',
        body: `${medicamento.nome} está acabando. Restam ~${diasRestantes} dia(s) de estoque.`,
        android: {
          channelId: 'med_default',
          importance: AndroidImportance.DEFAULT,
          visibility: AndroidVisibility.PUBLIC,
        },
        ios: { sound: 'default' },
      },
      {
        type: TriggerType.TIMESTAMP,
        timestamp: meiaNoite.getTime(),
        repeatFrequency: RepeatFrequency.DAILY,
        ...(Platform.OS === 'android' && { alarmManager: { allowWhileIdle: true } }),
      }
    );
  } catch (erro) {
    registradorLog.warn(`Falha ao agendar notificação de estoque para ${medicamento.nome}`, erro);
  }
}

export async function cancelarNotificacaoEstoque(medicamentoId) {
  await cancelarNotificacao(`estoque_${medicamentoId}`);
}

export async function sincronizarNotificacoesEstoque(medicamentos) {
  for (const med of medicamentos) {
    const estoqueBaixo = med.estoque <= med.estoque_minimo;
    if (estoqueBaixo) {
      await agendarNotificacaoEstoque(med);
    } else {
      await cancelarNotificacaoEstoque(med.id);
    }
  }
}

export async function notificarConsultaImediata(consulta) {
  try {
    const [, horaParte] = (consulta.data_hora ?? '').split(' ');
    const rotuloEspecialidade = consulta.especialidade ? ` — ${consulta.especialidade}` : '';
    await notifee.displayNotification({
      id: `consulta_${consulta.id}`,
      title: 'Consulta médica (lembrete atrasado)',
      body: `${consulta.medico}${rotuloEspecialidade} às ${horaParte?.slice(0, 5) ?? ''}`,
      android: {
        channelId: 'med_default',
        importance: AndroidImportance.HIGH,
        visibility: AndroidVisibility.PUBLIC,
      },
      ios: { sound: 'default', interruptionLevel: 'timeSensitive' },
    });
  } catch (erro) {
    registradorLog.warn('Falha ao notificar consulta pendente', erro);
  }
}

export async function cancelarTodasNotificacoes() {
  try {
    await notifee.cancelAllNotifications();
  } catch (erro) {
    registradorLog.warn('Falha ao cancelar todas as notificações', erro);
  }
}

export async function verificarPermissaoAlarme() {
  if (Platform.OS !== 'android') return true;
  try {
    const configuracoes = await notifee.getNotificationSettings();
    return configuracoes.android?.alarm === AndroidNotificationSetting.ENABLED;
  } catch (erro) {
    return true;
  }
}

export async function abrirConfiguracoesAlarme() {
  try {
    await notifee.openAlarmPermissionSettings();
  } catch (erro) {
    registradorLog.warn('Não foi possível abrir configurações de alarme', erro);
  }
}

export async function verificarPermissaoTelaCheia() {
  if (Platform.OS !== 'android') return true;
  if ((Platform.Version ?? 0) < 34) return true;
  try {
    const concedido = await PermissionsAndroid.check(
      'android.permission.USE_FULL_SCREEN_INTENT'
    );
    return concedido;
  } catch (erro) {
    return true;
  }
}

export async function abrirConfiguracoesTelaCheia() {
  try {
    await notifee.openNotificationSettings();
  } catch (erro) {
    registradorLog.warn('Não foi possível abrir configurações de notificação', erro);
  }
}
