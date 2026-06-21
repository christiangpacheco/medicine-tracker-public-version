import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Modal, Alert, AppState } from 'react-native';
import { LocaleConfig } from 'react-native-calendars';

LocaleConfig.locales['pt-br'] = {
  monthNames: ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'],
  monthNamesShort: ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'],
  dayNames: ['Domingo','Segunda-feira','Terça-feira','Quarta-feira','Quinta-feira','Sexta-feira','Sábado'],
  dayNamesShort: ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'],
  today: 'Hoje',
};
LocaleConfig.defaultLocale = 'pt-br';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import notifee, { EventType } from '@notifee/react-native';
import {
  inicializarBancoDeDados,
  verificarDosesPerdidas,
  registrarDose as registrarDoseBD,
  obterDosesNaoDisparadasUltimas14h,
  obterConsultasPendentesNaoNotificadas,
  obterMedicamentos,
  exibirAvisosEstoqueInicializacao,
  obterConsultas,
} from './src/storage/database';
import {
  configurarCategorias,
  solicitarPermissao,
  configurarCanal,
  agendarSoneca,
  agendarNotificacao,
  reagendarAlarmeNaoRepetivel,
  verificarPermissaoAlarme,
  abrirConfiguracoesAlarme,
  verificarPermissaoTelaCheia,
  abrirConfiguracoesTelaCheia,
  notificarConsultaImediata,
  sincronizarNotificacoesEstoque,
  notificarEstoqueImediato,
  agendarNotificacoesDiasSemana,
  agendarNotificacaoConsulta,
} from './src/services/notifications';
import { provedorDoses as ProvedorDoses } from './src/context/DosesContext';
import NavegadorApp from './src/navigation/AppNavigator';
import TelaAlarme from './src/screens/AlarmeScreen';
import { registradorLog } from './src/services/logger';

notifee.onBackgroundEvent(async ({ type, detail }) => {
  const data = detail.notification?.data;
  if (!data?.medicamentoId) return;

  if (type === EventType.ACTION_PRESS) {
    if (detail.pressAction?.id === 'tomei') {
      await inicializarBancoDeDados();
      await registrarDoseBD(Number(data.medicamentoId), data.horario, data.dataRef ?? null);
      await reagendarAlarmeNaoRepetivel(data);
      const meds = await obterMedicamentos();
      await sincronizarNotificacoesEstoque(meds);
      await notifee.cancelNotification(detail.notification.id);
    }
    if (detail.pressAction?.id === 'snooze') {
      await agendarSoneca(data, data.horario);
      await notifee.cancelNotification(detail.notification.id);
    }
  }
});

const tratadorGlobal = ErrorUtils.getGlobalHandler();
ErrorUtils.setGlobalHandler((erro, fatal) => {
  registradorLog.error(`[${fatal ? 'FATAL' : 'UNCAUGHT'}] ${erro.message}`, erro);
  tratadorGlobal(erro, fatal);
});

export default function App() {
  const [pronto, setPronto] = useState(false);
  const [erro, setErro] = useState(null);
  const [filaAlarmes, setFilaAlarmes] = useState([]);

  const alarmeAtual = filaAlarmes[0] ?? null;

  function adicionarAFila(prev, data) {
    const jaExiste = prev.some(
      (item) => item.medicamentoId === data.medicamentoId && item.horario === data.horario
    );
    if (jaExiste) return prev;
    return [...prev, data];
  }

  useEffect(() => {
    async function inicializar() {
      try {
        await inicializarBancoDeDados();

        const dosesNaoDisparadas = await obterDosesNaoDisparadasUltimas14h();
        const consultasPendentes = await obterConsultasPendentesNaoNotificadas();

        await verificarDosesPerdidas();
        await configurarCanal();
        await solicitarPermissao();
        await configurarCategorias();

        const permissaoAlarmeOk = await verificarPermissaoAlarme();
        if (!permissaoAlarmeOk) {
          Alert.alert(
            'Permissão de alarmes',
            'Para que os alertas funcionem com o app fechado, permita o agendamento de alarmes exatos.',
            [
              { text: 'Agora não', style: 'cancel' },
              { text: 'Abrir configurações', onPress: abrirConfiguracoesAlarme },
            ]
          );
        }
        const permissaoTelaCheiaOk = await verificarPermissaoTelaCheia();
        if (!permissaoTelaCheiaOk) {
          Alert.alert(
            'Permissão de tela cheia',
            'Para que o alerta apareça na tela de bloqueio, permita notificações em tela cheia.',
            [
              { text: 'Agora não', style: 'cancel' },
              { text: 'Abrir configurações', onPress: abrirConfiguracoesTelaCheia },
            ]
          );
        }

        const todosOsMeds = await obterMedicamentos();
        await sincronizarNotificacoesEstoque(todosOsMeds);

        const pendentes = await notifee.getTriggerNotifications();
        const temAlarmeMed = pendentes.some((n) => n.notification.id?.startsWith('med_'));

        if (todosOsMeds.length > 0 && !temAlarmeMed) {
          registradorLog.info('Nenhum alarme de medicamento encontrado no sistema operacional. Reagendando todos...');
          for (const med of todosOsMeds) {
            const frequencia = med.frequencia ?? 1;
            if (frequencia <= 7) {
              const horarios = JSON.parse(med.horarios || '[]');
              for (const horario of horarios) {
                if (frequencia === 0) {
                  const dias = med.dias_semana ? JSON.parse(med.dias_semana) : [];
                  await agendarNotificacoesDiasSemana(med, horario, med.som, dias).catch(() => {});
                } else {
                  await agendarNotificacao(med, horario, med.som).catch(() => {});
                }
              }
            }
          }
        }

        const temAlarmeConsulta = pendentes.some((n) => n.notification.id?.startsWith('consulta_'));
        const todasConsultas = await obterConsultas();
        const consultasComLembretes = todasConsultas.filter((c) => {
          try {
            const lembretes = JSON.parse(c.lembretes_json || '[]');
            return lembretes.length > 0;
          } catch {
            return false;
          }
        });

        if (consultasComLembretes.length > 0 && !temAlarmeConsulta) {
          registradorLog.info('Nenhum lembrete de consulta encontrado no sistema operacional. Reagendando todos...');
          for (const consulta of consultasComLembretes) {
            await agendarNotificacaoConsulta(consulta).catch(() => {});
          }
        }

        for (const med of todosOsMeds) {
          const frequencia = med.frequencia ?? 1;
          if (frequencia <= 7) continue;
          const horarios = JSON.parse(med.horarios || '[]');
          for (const horario of horarios) {
            await agendarNotificacao(med, horario, med.som).catch(() => {});
          }
        }

        const medsAvisoImediato = await exibirAvisosEstoqueInicializacao();
        for (const med of medsAvisoImediato) {
          await notificarEstoqueImediato(med).catch(() => {});
        }

        if (dosesNaoDisparadas.length > 0) {
          setFilaAlarmes(dosesNaoDisparadas);
        }

        for (const consulta of consultasPendentes) {
          await notificarConsultaImediata(consulta).catch(() => {});
        }

        setPronto(true);
      } catch (erroInicializacao) {
        registradorLog.error('Falha na inicialização do app', erroInicializacao);
        setErro(erroInicializacao.message);
      }
    }
    inicializar();
  }, []);

  useEffect(() => {
    if (!pronto) return;

    notifee.getInitialNotification().then((notif) => {
      const data = notif?.notification?.data;
      if (data?.medicamentoId) {
        setFilaAlarmes((prev) => adicionarAFila(prev, data));
      }
    }).catch(() => {});

    const cancelar = notifee.onForegroundEvent(async ({ type, detail }) => {
      const data = detail.notification?.data;
      if (!data?.medicamentoId) return;

      if (type === EventType.DELIVERED) {
        await notifee.cancelNotification(detail.notification.id);
        setFilaAlarmes((prev) => adicionarAFila(prev, data));
      }

      if (type === EventType.PRESS) {
        setFilaAlarmes((prev) => adicionarAFila(prev, data));
      }

      if (type === EventType.ACTION_PRESS) {
        if (detail.pressAction?.id === 'tomei') {
          await registrarDoseBD(Number(data.medicamentoId), data.horario, data.dataRef ?? null);
          await notifee.cancelNotification(detail.notification.id);
        }
        if (detail.pressAction?.id === 'snooze') {
          await agendarSoneca(data, data.horario);
          await notifee.cancelNotification(detail.notification.id);
        }
      }
    });

    const assinatura = AppState.addEventListener('change', async (estado) => {
      if (estado !== 'active') return;
      try {
        const exibidas = await notifee.getDisplayedNotifications();
        const notifsMed = exibidas.filter((n) => n.notification?.data?.medicamentoId);
        for (const notifMed of notifsMed) {
          const data = notifMed.notification.data;
          await notifee.cancelNotification(notifMed.notification.id);
          setFilaAlarmes((prev) => adicionarAFila(prev, data));
        }
      } catch (_) {}
    });

    return () => {
      cancelar();
      assinatura.remove();
    };
  }, [pronto]);

  if (erro) {
    return (
      <View style={styles.centro}>
        <Text style={styles.erro}>Erro ao inicializar: {erro}</Text>
      </View>
    );
  }

  if (!pronto) {
    return (
      <View style={styles.centro}>
        <ActivityIndicator size="large" color="#2196F3" />
        <Text style={styles.carregando}>Carregando...</Text>
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <ProvedorDoses>
        <NavigationContainer>
          <NavegadorApp />
        </NavigationContainer>

        <Modal
          visible={filaAlarmes.length > 0}
          animationType="slide"
          presentationStyle="fullScreen"
          onRequestClose={() => setFilaAlarmes((prev) => prev.slice(1))}
        >
          {alarmeAtual && (
            <TelaAlarme
              key={`${alarmeAtual.medicamentoId}_${alarmeAtual.horario}`}
              dados={alarmeAtual}
              aoTomei={async () => {
                await registrarDoseBD(Number(alarmeAtual.medicamentoId), alarmeAtual.horario, alarmeAtual.dataRef ?? null);
                await reagendarAlarmeNaoRepetivel(alarmeAtual);
                const meds = await obterMedicamentos();
                await sincronizarNotificacoesEstoque(meds);
                setFilaAlarmes((prev) => prev.slice(1));
              }}
              aoAdiar={async () => {
                await agendarSoneca(alarmeAtual, alarmeAtual.horario);
                setFilaAlarmes((prev) => prev.slice(1));
              }}
            />
          )}
        </Modal>
      </ProvedorDoses>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  centro: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F5F5F5' },
  carregando: { marginTop: 12, color: '#757575', fontSize: 14 },
  erro: { color: '#F44336', fontSize: 14, textAlign: 'center', padding: 24 },
});
