import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  Modal,
  TextInput,
  Alert,
  ScrollView,
} from 'react-native';
import { useSafeAreaInsets, SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { Calendar } from 'react-native-calendars';
import { obterConsultas, inserirConsulta, atualizarConsulta, excluirConsulta } from '../storage/database';
import { formatarDataBr, formatarDataHoraBr, obterDataAtualLocal } from '../utils/datas';
import { agendarNotificacaoConsulta, cancelarNotificacaoConsulta } from '../services/notifications';
import ModalSeletorHorario from '../components/ModalSeletorHorario';

const formVazio = {
  medico: '',
  especialidade: '',
  data: '',
  hora: '08:00',
  local: '',
  observacoes: '',
  lembretes: [],
};

export default function TelaConsultas() {
  const insets = useSafeAreaInsets();
  const [consultas, setConsultas] = useState([]);

  const [modalVisivel, setModalVisivel] = useState(false);
  const [modalCalendarioVisivel, setModalCalendarioVisivel] = useState(false);
  const [modalHoraConsultaVisivel, setModalHoraConsultaVisivel] = useState(false);

  const [modalLembreteVisivel, setModalLembreteVisivel] = useState(false);
  const [modalLembreteCalendarioVisivel, setModalLembreteCalendarioVisivel] = useState(false);
  const [modalLembreteHoraVisivel, setModalLembreteHoraVisivel] = useState(false);
  const [lembreteData, setLembreteData] = useState('');
  const [lembreteHora, setLembreteHora] = useState('08:00');

  const [form, setForm] = useState(formVazio);
  const [editando, setEditando] = useState(null);
  const [erroHora, setErroHora] = useState(false);

  const hojeIso = obterDataAtualLocal();

  useFocusEffect(useCallback(() => { carregar(); }, []));

  async function carregar() {
    setConsultas(await obterConsultas());
  }

  function abrirNovo() {
    setErroHora(false);
    setForm({ ...formVazio });
    setEditando(null);
    setModalVisivel(true);
  }

  function abrirEdicao(item) {
    const partes = (item.data_hora ?? '').split(' ');
    const dataIso = partes[0] ?? '';
    const hora = partes[1] ? partes[1].slice(0, 5) : '08:00';
    let lembretes = [];
    try { lembretes = JSON.parse(item.lembretes_json || '[]'); } catch {}
    setErroHora(false);
    setForm({ medico: item.medico, especialidade: item.especialidade ?? '', data: dataIso, hora, local: item.local ?? '', observacoes: item.observacoes ?? '', lembretes });
    setEditando(item.id);
    setModalVisivel(true);
  }

  async function salvar() {
    if (!form.medico.trim() || !form.data || !form.hora) {
      setErroHora(!form.hora);
      Alert.alert('Atenção', 'Médico, data e hora são obrigatórios.');
      return;
    }
    setErroHora(false);

    const dados = {
      medico: form.medico.trim(),
      especialidade: form.especialidade.trim(),
      data_hora: `${form.data} ${form.hora}`,
      local: form.local.trim(),
      observacoes: form.observacoes.trim(),
      lembretes: form.lembretes,
    };

    if (editando) {
      let lembretesAntigos = [];
      try { lembretesAntigos = JSON.parse(consultas.find((c) => c.id === editando)?.lembretes_json || '[]'); } catch {}
      await cancelarNotificacaoConsulta(editando, lembretesAntigos);
      await atualizarConsulta({ ...dados, id: editando });
      await agendarNotificacaoConsulta({ ...dados, id: editando, lembretes_json: JSON.stringify(dados.lembretes) }).catch(() => {});
    } else {
      const id = await inserirConsulta(dados);
      await agendarNotificacaoConsulta({ ...dados, id, lembretes_json: JSON.stringify(dados.lembretes) }).catch(() => {});
    }

    setModalVisivel(false);
    carregar();
  }

  async function confirmarExclusao(item) {
    Alert.alert('Excluir', 'Deseja remover esta consulta?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: async () => {
          let lembretes = [];
          try { lembretes = JSON.parse(item.lembretes_json || '[]'); } catch {}
          await cancelarNotificacaoConsulta(item.id, lembretes);
          await excluirConsulta(item.id);
          carregar();
        },
      },
    ]);
  }

  function abrirNovoLembrete() {
    setLembreteData(form.data || hojeIso);
    setLembreteHora('08:00');
    setModalLembreteVisivel(true);
  }

  function confirmarLembrete() {
    if (!lembreteData) {
      Alert.alert('Atenção', 'Selecione a data do lembrete.');
      return;
    }
    const novoLembrete = `${lembreteData} ${lembreteHora}`;
    if (form.lembretes.includes(novoLembrete)) {
      Alert.alert('Atenção', 'Já existe um lembrete nesse horário.');
      return;
    }
    setForm((f) => ({ ...f, lembretes: [...f.lembretes, novoLembrete].sort() }));
    setModalLembreteVisivel(false);
  }

  function removerLembrete(dataHora) {
    setForm((f) => ({ ...f, lembretes: f.lembretes.filter((l) => l !== dataHora) }));
  }

  function formatarLembrete(dataHora) {
    const [data, hora] = dataHora.split(' ');
    return `${formatarDataBr(data)} às ${hora}`;
  }

  return (
    <SafeAreaView edges={['left', 'right', 'bottom']} style={styles.conteiner}>
      <FlatList
        data={consultas}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.lista}
        ListEmptyComponent={<Text style={styles.vazio}>Nenhuma consulta agendada.</Text>}
        renderItem={({ item }) => {
          let lembretes = [];
          try { lembretes = JSON.parse(item.lembretes_json || '[]'); } catch {}
          return (
            <View style={styles.cartao}>
              <View style={[styles.faixa, { backgroundColor: '#2196F3' }]} />
              <View style={styles.infoCartao}>
                <Text style={styles.medico}>{item.medico}</Text>
                {item.especialidade ? <Text style={styles.especialidade}>{item.especialidade}</Text> : null}
                <Text style={styles.dataHora}>{formatarDataHoraBr(item.data_hora)}</Text>
                {item.local ? <Text style={styles.local}>📍 {item.local}</Text> : null}
                {item.observacoes ? <Text style={styles.obs}>{item.observacoes}</Text> : null}
                {lembretes.map((dataHora) => (
                  <View key={dataHora} style={styles.etiquetaLembrete}>
                    <Ionicons name="alarm-outline" size={12} color="#2196F3" style={{ marginRight: 4 }} />
                    <Text style={styles.etiquetaLembreteTexto}>{formatarLembrete(dataHora)}</Text>
                  </View>
                ))}
              </View>
              <View style={styles.acoes}>
                <TouchableOpacity onPress={() => abrirEdicao(item)} style={styles.botaoIcone}>
                  <Ionicons name="pencil" size={20} color="#2196F3" />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => confirmarExclusao(item)} style={styles.botaoIcone}>
                  <Ionicons name="trash" size={20} color="#F44336" />
                </TouchableOpacity>
              </View>
            </View>
          );
        }}
      />

      <TouchableOpacity style={styles.botaoFlutuante} onPress={abrirNovo}>
        <Ionicons name="add" size={30} color="#fff" />
      </TouchableOpacity>

      <Modal visible={modalVisivel} animationType="slide" onRequestClose={() => setModalVisivel(false)}>
        <SafeAreaView style={styles.modal}>
          <View style={styles.modalCabecalho}>
            <Text style={styles.modalTitulo}>{editando ? 'Editar Consulta' : 'Nova Consulta'}</Text>
            <TouchableOpacity onPress={() => setModalVisivel(false)}>
              <Ionicons name="close" size={24} color="#fff" />
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={[styles.modalCorpo, { paddingBottom: insets.bottom + 32 }]}>
            <Campo rotulo="Médico *" value={form.medico} onChangeText={(v) => setForm((f) => ({ ...f, medico: v }))} maxLength={255} />
            <Campo rotulo="Especialidade" value={form.especialidade} onChangeText={(v) => setForm((f) => ({ ...f, especialidade: v }))} placeholder="Ex: Cardiologia" maxLength={255} />

            <Text style={styles.rotulo}>Data *</Text>
            <TouchableOpacity style={styles.botaoData} onPress={() => setModalCalendarioVisivel(true)}>
              <Ionicons name="calendar-outline" size={18} color="#2196F3" style={{ marginRight: 8 }} />
              <Text style={form.data ? styles.botaoDataTexto : styles.botaoDataPlaceholder}>
                {form.data ? formatarDataBr(form.data) : 'Selecionar data'}
              </Text>
            </TouchableOpacity>

            <Text style={styles.rotulo}>Hora *</Text>
            <TouchableOpacity
              style={[styles.botaoData, erroHora && styles.botaoDataErro]}
              onPress={() => setModalHoraConsultaVisivel(true)}
            >
              <Ionicons name="time-outline" size={18} color={erroHora ? '#F44336' : '#2196F3'} style={{ marginRight: 8 }} />
              <Text style={form.hora ? styles.botaoDataTexto : styles.botaoDataPlaceholder}>
                {form.hora ?? 'Selecionar hora'}
              </Text>
            </TouchableOpacity>

            <Campo rotulo="Local" value={form.local} onChangeText={(v) => setForm((f) => ({ ...f, local: v }))} placeholder="Ex: UBS Centro" maxLength={255} />
            <Text style={styles.rotulo}>Observações</Text>
            <TextInput
              style={[styles.campoEntrada, { height: 100, textAlignVertical: 'top' }]}
              value={form.observacoes}
              onChangeText={(v) => setForm((f) => ({ ...f, observacoes: v }))}
              multiline
              maxLength={255}
              placeholder="Informações adicionais..."
            />

            <Text style={styles.rotulo}>Lembretes</Text>
            {form.lembretes.map((dataHora) => (
              <View key={dataHora} style={styles.lembreteItem}>
                <Ionicons name="alarm-outline" size={16} color="#2196F3" style={{ marginRight: 8 }} />
                <Text style={styles.lembreteItemTexto}>{formatarLembrete(dataHora)}</Text>
                <TouchableOpacity onPress={() => removerLembrete(dataHora)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Ionicons name="close-circle" size={20} color="#F44336" />
                </TouchableOpacity>
              </View>
            ))}
            <TouchableOpacity style={styles.botaoAdicionarLembrete} onPress={abrirNovoLembrete}>
              <Ionicons name="add-circle-outline" size={20} color="#2196F3" />
              <Text style={styles.botaoAdicionarLembreteTexto}>Adicionar lembrete</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.botaoSalvar} onPress={salvar}>
              <Text style={styles.botaoSalvarTexto}>Salvar</Text>
            </TouchableOpacity>
          </ScrollView>
        </SafeAreaView>
      </Modal>

      <Modal visible={modalCalendarioVisivel} animationType="slide" onRequestClose={() => setModalCalendarioVisivel(false)}>
        <SafeAreaView style={styles.modal}>
          <View style={styles.modalCabecalho}>
            <Text style={styles.modalTitulo}>Selecionar Data</Text>
            <TouchableOpacity onPress={() => setModalCalendarioVisivel(false)}>
              <Ionicons name="close" size={24} color="#fff" />
            </TouchableOpacity>
          </View>
          <Calendar
            minDate={editando ? undefined : hojeIso}
            onDayPress={(dia) => { setForm((f) => ({ ...f, data: dia.dateString })); setModalCalendarioVisivel(false); }}
            markedDates={form.data ? { [form.data]: { selected: true, selectedColor: '#2196F3' } } : {}}
            theme={{ calendarBackground: '#F5F5F5', textSectionTitleColor: '#2196F3', monthTextColor: '#212121', arrowColor: '#2196F3', selectedDayBackgroundColor: '#2196F3', todayTextColor: '#2196F3' }}
          />
        </SafeAreaView>
      </Modal>

      <ModalSeletorHorario
        visivel={modalHoraConsultaVisivel}
        valorInicial={form.hora}
        aoConfirmar={(h) => { setForm((f) => ({ ...f, hora: h })); setErroHora(false); setModalHoraConsultaVisivel(false); }}
        aoFechar={() => setModalHoraConsultaVisivel(false)}
      />

      <Modal visible={modalLembreteVisivel} animationType="slide" onRequestClose={() => setModalLembreteVisivel(false)}>
        <SafeAreaView style={styles.modal}>
          <View style={styles.modalCabecalho}>
            <Text style={styles.modalTitulo}>Novo Lembrete</Text>
            <TouchableOpacity onPress={() => setModalLembreteVisivel(false)}>
              <Ionicons name="close" size={24} color="#fff" />
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={[styles.modalCorpo, { paddingBottom: insets.bottom + 32 }]}>
            <Text style={styles.rotulo}>Data</Text>
            <TouchableOpacity style={styles.botaoData} onPress={() => setModalLembreteCalendarioVisivel(true)}>
              <Ionicons name="calendar-outline" size={18} color="#2196F3" style={{ marginRight: 8 }} />
              <Text style={lembreteData ? styles.botaoDataTexto : styles.botaoDataPlaceholder}>
                {lembreteData ? formatarDataBr(lembreteData) : 'Selecionar data'}
              </Text>
            </TouchableOpacity>

            <Text style={styles.rotulo}>Hora</Text>
            <TouchableOpacity style={styles.botaoData} onPress={() => setModalLembreteHoraVisivel(true)}>
              <Ionicons name="time-outline" size={18} color="#2196F3" style={{ marginRight: 8 }} />
              <Text style={styles.botaoDataTexto}>{lembreteHora}</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.botaoSalvar} onPress={confirmarLembrete}>
              <Text style={styles.botaoSalvarTexto}>Confirmar lembrete</Text>
            </TouchableOpacity>
          </ScrollView>
        </SafeAreaView>
      </Modal>

      <ModalSeletorHorario
        visivel={modalLembreteHoraVisivel}
        valorInicial={lembreteHora}
        aoConfirmar={(h) => { setLembreteHora(h); setModalLembreteHoraVisivel(false); }}
        aoFechar={() => setModalLembreteHoraVisivel(false)}
      />

      <Modal visible={modalLembreteCalendarioVisivel} animationType="slide" onRequestClose={() => setModalLembreteCalendarioVisivel(false)}>
        <SafeAreaView style={styles.modal}>
          <View style={styles.modalCabecalho}>
            <Text style={styles.modalTitulo}>Data do Lembrete</Text>
            <TouchableOpacity onPress={() => setModalLembreteCalendarioVisivel(false)}>
              <Ionicons name="close" size={24} color="#fff" />
            </TouchableOpacity>
          </View>
          <Calendar
            onDayPress={(dia) => { setLembreteData(dia.dateString); setModalLembreteCalendarioVisivel(false); }}
            markedDates={lembreteData ? { [lembreteData]: { selected: true, selectedColor: '#2196F3' } } : {}}
            theme={{ calendarBackground: '#F5F5F5', textSectionTitleColor: '#2196F3', monthTextColor: '#212121', arrowColor: '#2196F3', selectedDayBackgroundColor: '#2196F3', todayTextColor: '#2196F3' }}
          />
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

function Campo({ rotulo, ...props }) {
  return (
    <>
      <Text style={styles.rotulo}>{rotulo}</Text>
      <TextInput style={styles.campoEntrada} {...props} />
    </>
  );
}

const styles = StyleSheet.create({
  conteiner: { flex: 1, backgroundColor: '#F5F5F5' },
  lista: { padding: 12, paddingBottom: 80 },
  cartao: { backgroundColor: '#fff', borderRadius: 12, marginVertical: 5, flexDirection: 'row', elevation: 2, overflow: 'hidden' },
  faixa: { width: 5 },
  infoCartao: { flex: 1, padding: 12 },
  medico: { fontSize: 15, fontWeight: 'bold', color: '#212121' },
  especialidade: { fontSize: 13, color: '#2196F3', marginTop: 2 },
  dataHora: { fontSize: 13, color: '#616161', marginTop: 4 },
  local: { fontSize: 12, color: '#757575', marginTop: 2 },
  obs: { fontSize: 12, color: '#9E9E9E', marginTop: 4, fontStyle: 'italic' },
  etiquetaLembrete: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  etiquetaLembreteTexto: { fontSize: 11, color: '#2196F3' },
  acoes: { flexDirection: 'row', gap: 8 },
  botaoIcone: { padding: 6 },
  botaoFlutuante: { position: 'absolute', bottom: 24, right: 24, backgroundColor: '#2196F3', width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', elevation: 6 },
  vazio: { textAlign: 'center', marginTop: 60, color: '#9E9E9E', fontSize: 15 },
  modal: { flex: 1, backgroundColor: '#F5F5F5' },
  modalCabecalho: { backgroundColor: '#2196F3', padding: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  modalTitulo: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  modalCorpo: { padding: 16 },
  rotulo: { fontSize: 13, color: '#616161', marginTop: 12, marginBottom: 4 },
  campoEntrada: { backgroundColor: '#fff', borderRadius: 8, padding: 12, fontSize: 15, borderWidth: 1, borderColor: '#E0E0E0' },
  botaoData: { backgroundColor: '#fff', borderRadius: 8, padding: 12, borderWidth: 1, borderColor: '#E0E0E0', flexDirection: 'row', alignItems: 'center' },
  botaoDataErro: { borderColor: '#F44336' },
  botaoDataTexto: { fontSize: 15, color: '#212121' },
  botaoDataPlaceholder: { fontSize: 15, color: '#9E9E9E' },
  lembreteItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#E3F2FD', borderRadius: 8, padding: 10, marginBottom: 6, borderWidth: 1, borderColor: '#BBDEFB' },
  lembreteItemTexto: { flex: 1, fontSize: 14, color: '#424242' },
  botaoAdicionarLembrete: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8, marginBottom: 4 },
  botaoAdicionarLembreteTexto: { color: '#2196F3', fontSize: 14 },
  botaoSalvar: { backgroundColor: '#2196F3', borderRadius: 10, padding: 14, alignItems: 'center', marginTop: 24 },
  botaoSalvarTexto: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
});
