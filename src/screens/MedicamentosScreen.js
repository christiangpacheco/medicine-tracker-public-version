import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  Pressable,
  Modal,
  TextInput,
  Alert,
  ScrollView,
} from 'react-native';
import { useSafeAreaInsets, SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { Audio } from 'expo-av';
import ModalSeletorHorario from '../components/ModalSeletorHorario';
import {
  obterMedicamentos,
  inserirMedicamento,
  atualizarMedicamento,
  excluirMedicamento,
  medicamentoExiste,
} from '../storage/database';
import { agendarNotificacao, agendarNotificacoesDiasSemana, cancelarNotificacoesMedicamento, sincronizarNotificacoesEstoque } from '../services/notifications';
import SeloEstoque from '../components/EstoqueBadge';
import { registradorLog } from '../services/logger';
import { sons } from '../constants/sons';
import { formatarDataBr, obterDataAtualLocal } from '../utils/datas';
import { Calendar } from 'react-native-calendars';

const opcoesFrequencia = [
  { label: 'Diária',             valor: 1,    chave: 'diaria' },
  { label: 'Dias da semana',     valor: null, chave: 'diasSemana' },
  { label: 'Semanal',            valor: 7,    chave: 'semanal' },
  { label: 'Quinzenal',          valor: 15,   chave: 'quinzenal' },
  { label: 'Periódico (30 dias)', valor: 30,   chave: 'mensal' },
  { label: 'Personalizada',      valor: null, chave: 'personalizada' },
];

const rotulosDiasSemana = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

const formVazio = {
  nome: '',
  dosagem: '',
  estoque: '',
  estoque_minimo: '5',
  horarios: ['08:00'],
  errosHorario: [],
  somSelecionado: null,
  destacarEstoque: false,
  frequenciaSelecionada: 'diaria',
  frequenciaPersonalizada: '',
  diasSemana: [],
  inicioTipo: 'hoje',
  inicioData: '',
};

function ordenarHorariosCrescente(lista) {
  return [...lista].sort();
}

export default function TelaMedicamentos({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const [medicamentos, setMedicamentos] = useState([]);
  const [modalVisivel, setModalVisivel] = useState(false);
  const [modalSomVisivel, setModalSomVisivel] = useState(false);
  const [modalFrequenciaVisivel, setModalFrequenciaVisivel] = useState(false);
  const [modalInicioCalendarioVisivel, setModalInicioCalendarioVisivel] = useState(false);
  const [modalSeletorHorarioVisivel, setModalSeletorHorarioVisivel] = useState(false);
  const [horarioEditandoIndex, setHorarioEditandoIndex] = useState(0);
  const hojeIso = obterDataAtualLocal();
  const [form, setForm] = useState(formVazio);
  const [editando, setEditando] = useState(null);
  const [erroInicioData, setErroInicioData] = useState(false);
  const refSom = useRef(null);

  useEffect(() => {
    const abrirEdicaoId = route.params?.abrirEdicaoId;
    if (!abrirEdicaoId) return;
    const destacar = route.params?.destacarEstoque ?? false;
    navigation.setParams({ abrirEdicaoId: undefined, destacarEstoque: undefined });

    obterMedicamentos().then((lista) => {
      const meds = lista.map((m) => ({ ...m, horarios: ordenarHorariosCrescente(JSON.parse(m.horarios)) }));
      setMedicamentos(meds);
      const med = meds.find((m) => m.id === abrirEdicaoId);
      if (med) abrirEdicao(med, destacar);
    });
  }, [route.params?.abrirEdicaoId]);

  useFocusEffect(
    useCallback(() => {
      carregar();
    }, [])
  );

  async function carregar() {
    const lista = await obterMedicamentos();
    setMedicamentos(lista.map((m) => ({ ...m, horarios: ordenarHorariosCrescente(JSON.parse(m.horarios)) })));
  }

  function abrirNovo() {
    setForm(formVazio);
    setEditando(null);
    setModalVisivel(true);
  }

  function abrirEdicao(med, destacarEstoque = false) {
    const somSalvo = sons.find((s) => s.arquivo === med.som) ?? (med.som === 'vibrar' ? { id: 'vibrar', nome: 'Apenas vibração', arquivo: 'vibrar' } : null);
    const freqNumerica = med.frequencia ?? 1;
    const isDiasSemana = freqNumerica === 0;
    const opcaoExistente = isDiasSemana
      ? opcoesFrequencia.find((o) => o.chave === 'diasSemana')
      : opcoesFrequencia.find((o) => o.valor === freqNumerica && o.chave !== 'personalizada' && o.chave !== 'diasSemana');
    const frequenciaSelecionada = opcaoExistente?.chave ?? 'personalizada';
    const frequenciaPersonalizada = (!opcaoExistente && !isDiasSemana) ? String(freqNumerica) : '';
    const diasSemana = med.dias_semana ? JSON.parse(med.dias_semana) : [];

    setForm({
      nome: med.nome,
      dosagem: med.dosagem,
      estoque: String(med.estoque),
      estoque_minimo: String(med.estoque_minimo),
      horarios: med.horarios,
      errosHorario: [],
      somSelecionado: somSalvo,
      destacarEstoque: destacarEstoque,
      frequenciaSelecionada,
      frequenciaPersonalizada,
      diasSemana,
    });
    setEditando(med.id);
    setModalVisivel(true);
  }

  async function fecharFormulario() {
    await pararSom();
    setModalVisivel(false);
  }

  async function pararSom() {
    if (refSom.current) {
      await refSom.current.unloadAsync().catch(() => {});
      refSom.current = null;
    }
  }

  async function tocarPrevia(recurso) {
    try {
      await pararSom();
      await Audio.setAudioModeAsync({ playsInSilentModeIOS: true });
      const { sound } = await Audio.Sound.createAsync(recurso, { shouldPlay: true });
      refSom.current = sound;
    } catch (erro) {
      registradorLog.warn('Falha ao reproduzir preview de som', erro);
    }
  }

  async function fecharModalSom() {
    await pararSom();
    setModalSomVisivel(false);
  }

  function selecionarSom(som) {
    setForm((f) => ({ ...f, somSelecionado: som }));
    fecharModalSom();
  }

  async function salvar() {
    if (!form.nome.trim() || !form.dosagem.trim()) {
      Alert.alert('Atenção', 'Nome e dosagem são obrigatórios.');
      return;
    }

    const horariosValidos = ordenarHorariosCrescente(form.horarios.filter(Boolean));
    if (horariosValidos.length === 0) {
      Alert.alert('Atenção', 'Informe pelo menos um horário válido.');
      return;
    }

    const duplicados = new Set();
    const vistos = new Set();
    horariosValidos.forEach((h) => {
      if (vistos.has(h)) duplicados.add(h);
      vistos.add(h);
    });
    if (duplicados.size > 0) {
      setForm((f) => ({
        ...f,
        errosHorario: f.horarios.map((h) => (duplicados.has(h) ? 'Horário duplicado' : null)),
      }));
      return;
    }

    const estoqueTexto = form.estoque.trim();
    if (estoqueTexto === '' || isNaN(Number(estoqueTexto)) || parseInt(estoqueTexto) < 0) {
      Alert.alert('Atenção', 'Informe um estoque válido.');
      return;
    }

    const existe = await medicamentoExiste(form.nome.trim(), form.dosagem.trim(), editando ?? null);
    if (existe) {
      Alert.alert('Atenção', 'Já existe um medicamento com este nome e dosagem.');
      return;
    }

    const frequenciaValor =
      form.frequenciaSelecionada === 'diasSemana'
        ? 0
        : form.frequenciaSelecionada === 'personalizada'
          ? parseInt(form.frequenciaPersonalizada) || 1
          : opcoesFrequencia.find((o) => o.chave === form.frequenciaSelecionada)?.valor ?? 1;

    if (form.frequenciaSelecionada === 'diasSemana' && form.diasSemana.length === 0) {
      Alert.alert('Atenção', 'Selecione pelo menos um dia da semana.');
      return;
    }

    if (!editando && form.inicioTipo === 'data' && !form.inicioData) {
      Alert.alert('Atenção', 'Selecione a data de início do tratamento.');
      return;
    }

    if (form.inicioTipo === 'data' && form.inicioData && form.inicioData < hojeIso) {
      setErroInicioData(true);
      return;
    }
    setErroInicioData(false);

    const inicioEm = editando
      ? (medicamentos.find((m) => m.id === editando)?.inicio_em ?? null)
      : (form.inicioTipo === 'data' && form.inicioData
          ? form.inicioData
          : obterDataAtualLocal());

    const dados = {
      nome: form.nome.trim(),
      dosagem: form.dosagem.trim(),
      estoque: parseInt(estoqueTexto),
      estoque_minimo: parseInt(form.estoque_minimo) || 5,
      horarios: horariosValidos,
      som: form.somSelecionado?.arquivo ?? null,
      frequencia: frequenciaValor,
      inicio_em: inicioEm,
      dias_semana: form.frequenciaSelecionada === 'diasSemana' ? form.diasSemana : null,
    };

    try {
      if (editando) {
        const medAtual = medicamentos.find((m) => m.id === editando);
        const criadoEm = medAtual?.criado_em ?? new Date().toISOString();
        await cancelarNotificacoesMedicamento(editando, medAtual?.horarios ?? []);
        await atualizarMedicamento({ ...dados, id: editando });
        for (const horario of dados.horarios) {
          if (form.frequenciaSelecionada === 'diasSemana') {
            await agendarNotificacoesDiasSemana({ ...dados, id: editando, criado_em: criadoEm }, horario, dados.som, form.diasSemana).catch((erro) => console.warn('Falha ao agendar notificação:', erro));
          } else {
            await agendarNotificacao({ ...dados, id: editando, criado_em: criadoEm }, horario, dados.som).catch((erro) => console.warn('Falha ao agendar notificação:', erro));
          }
        }
      } else {
        const id = await inserirMedicamento(dados);
        const criadoEm = new Date().toISOString();
        for (const horario of dados.horarios) {
          if (form.frequenciaSelecionada === 'diasSemana') {
            await agendarNotificacoesDiasSemana({ ...dados, id, criado_em: criadoEm }, horario, dados.som, form.diasSemana).catch((erro) => console.warn('Falha ao agendar notificação:', erro));
          } else {
            await agendarNotificacao({ ...dados, id, criado_em: criadoEm }, horario, dados.som).catch((erro) => console.warn('Falha ao agendar notificação:', erro));
          }
        }
      }
    } catch (erro) {
      registradorLog.error('Falha ao salvar medicamento', erro);
      Alert.alert('Erro', 'Não foi possível salvar o medicamento.');
      return;
    }

    const medsAtualizados = await obterMedicamentos();
    await sincronizarNotificacoesEstoque(medsAtualizados);

    setModalVisivel(false);
    carregar();
  }

  async function confirmarExclusao(med) {
    Alert.alert('Excluir', `Deseja remover "${med.nome}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: async () => {
          await cancelarNotificacoesMedicamento(med.id, med.horarios);
          await excluirMedicamento(med.id);
          carregar();
        },
      },
    ]);
  }

  function adicionarHorario() {
    setForm((f) => ({ ...f, horarios: [...f.horarios, '08:00'], errosHorario: [...f.errosHorario, null] }));
  }

  function removerHorario(index) {
    setForm((f) => ({
      ...f,
      horarios: f.horarios.filter((_, i) => i !== index),
      errosHorario: f.errosHorario.filter((_, i) => i !== index),
    }));
  }

  function atualizarHorario(index, valor) {
    setForm((f) => {
      const novos = [...f.horarios];
      const erros = [...f.errosHorario];
      novos[index] = valor;
      erros[index] = valor === null ? 'Horário inválido' : null;
      return { ...f, horarios: novos, errosHorario: erros };
    });
  }

  return (
    <SafeAreaView edges={['left', 'right', 'bottom']} style={styles.conteiner}>
      <FlatList
        data={medicamentos}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.lista}
        ListEmptyComponent={
          <View style={styles.vazio}>
            <Text style={styles.vazioTexto}>Nenhum medicamento cadastrado.</Text>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            style={({ pressed }) => [styles.cartao, pressed && styles.cartaoPressionado]}
            onPress={() => abrirEdicao(item)}
            android_ripple={{ color: 'rgba(33,150,243,0.08)', borderless: false }}
          >
            <View style={styles.infoCartao}>
              <Text style={styles.nome}>{item.nome}</Text>
              <Text style={styles.dosagem}>{item.dosagem}</Text>
              <Text style={styles.horarios}>{item.horarios.join(' · ')}</Text>
              <SeloEstoque estoque={item.estoque} minimo={item.estoque_minimo} />
            </View>
            <View style={styles.acoes}>
              <TouchableOpacity onPress={() => abrirEdicao(item)} style={styles.botaoIcone}>
                <Ionicons name="pencil" size={20} color="#2196F3" />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => confirmarExclusao(item)}
                style={styles.botaoIcone}
              >
                <Ionicons name="trash" size={20} color="#F44336" />
              </TouchableOpacity>
            </View>
          </Pressable>
        )}
      />

      <TouchableOpacity style={styles.fab} onPress={abrirNovo}>
        <Ionicons name="add" size={30} color="#fff" />
      </TouchableOpacity>

      <Modal visible={modalVisivel} animationType="slide" onRequestClose={fecharFormulario}>
        <SafeAreaView style={styles.modal}>
          <View style={styles.modalCabecalho}>
            <Text style={styles.modalTitulo}>
              {editando ? 'Editar Medicamento' : 'Novo Medicamento'}
            </Text>
            <TouchableOpacity onPress={fecharFormulario}>
              <Ionicons name="close" size={24} color="#fff" />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={[styles.modalCorpo, { paddingBottom: insets.bottom + 32 }]}>
            <Campo rotulo="Nome *" value={form.nome} onChangeText={(v) => setForm((f) => ({ ...f, nome: v }))} maxLength={255} />
            <Campo rotulo="Dosagem *" value={form.dosagem} onChangeText={(v) => setForm((f) => ({ ...f, dosagem: v }))} placeholder="Ex: 500mg" maxLength={255} />
            <Campo
              rotulo="Estoque (unidades) *"
              value={form.estoque}
              onChangeText={(v) => setForm((f) => ({ ...f, estoque: v, destacarEstoque: false }))}
              keyboardType="numeric"
              style={form.destacarEstoque ? styles.inputDestacado : undefined}
            />
            <Campo rotulo="Alertar estoque abaixo de (unidades)" value={form.estoque_minimo} onChangeText={(v) => setForm((f) => ({ ...f, estoque_minimo: v }))} keyboardType="numeric" />

            <Text style={styles.rotulo}>Horários</Text>
            {form.horarios.map((h, i) => (
              <View key={i} style={styles.linhaHorario}>
                <TouchableOpacity
                  style={[styles.botaoHorario, form.errosHorario[i] && styles.botaoHorarioErro]}
                  onPress={() => { setHorarioEditandoIndex(i); setModalSeletorHorarioVisivel(true); }}
                >
                  <Ionicons name="time-outline" size={18} color="#2196F3" style={{ marginRight: 8 }} />
                  <Text style={styles.botaoHorarioTexto}>{h ?? '--:--'}</Text>
                </TouchableOpacity>
                {form.errosHorario[i] ? (
                  <Text style={styles.erroHorarioTexto}>{form.errosHorario[i]}</Text>
                ) : null}
                {form.horarios.length > 1 && (
                  <TouchableOpacity onPress={() => removerHorario(i)} style={{ marginLeft: 8 }}>
                    <Ionicons name="remove-circle" size={26} color="#F44336" />
                  </TouchableOpacity>
                )}
              </View>
            ))}
            <TouchableOpacity style={styles.botaoAdicionarHorario} onPress={adicionarHorario}>
              <Ionicons name="add-circle" size={20} color="#2196F3" />
              <Text style={styles.botaoAdicionarHorarioTexto}>Adicionar horário</Text>
            </TouchableOpacity>

            {!editando && (
              <>
                <Text style={styles.rotulo}>Início do tratamento</Text>
                <TouchableOpacity
                  style={styles.somItem}
                  onPress={() => setForm((f) => ({ ...f, inicioTipo: 'hoje', inicioData: '' }))}
                >
                  <View style={styles.somInfo}>
                    <Ionicons
                      name={form.inicioTipo === 'hoje' ? 'radio-button-on' : 'radio-button-off'}
                      size={18}
                      color="#2196F3"
                      style={{ marginRight: 10 }}
                    />
                    <Text style={styles.somNome}>Hoje</Text>
                  </View>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.somItem}
                  onPress={() => setForm((f) => ({ ...f, inicioTipo: 'data' }))}
                >
                  <View style={styles.somInfo}>
                    <Ionicons
                      name={form.inicioTipo === 'data' ? 'radio-button-on' : 'radio-button-off'}
                      size={18}
                      color="#2196F3"
                      style={{ marginRight: 10 }}
                    />
                    <Text style={styles.somNome}>Data específica</Text>
                  </View>
                </TouchableOpacity>
                {form.inicioTipo === 'data' && (
                  <View>
                    <TouchableOpacity
                      style={[styles.botaoData, erroInicioData && styles.botaoDataErro]}
                      onPress={() => setModalInicioCalendarioVisivel(true)}
                    >
                      <Ionicons
                        name="calendar-outline"
                        size={18}
                        color={erroInicioData ? '#F44336' : '#2196F3'}
                        style={{ marginRight: 8 }}
                      />
                      <Text style={form.inicioData ? styles.botaoDataTexto : styles.botaoDataPlaceholder}>
                        {form.inicioData ? formatarDataBr(form.inicioData) : 'Selecionar data'}
                      </Text>
                    </TouchableOpacity>
                    {erroInicioData && (
                      <Text style={styles.erroTexto}>A data de início não pode ser no passado.</Text>
                    )}
                  </View>
                )}
              </>
            )}

            <Text style={styles.rotulo}>Frequência</Text>
            <TouchableOpacity style={styles.seletorSom} onPress={() => setModalFrequenciaVisivel(true)}>
              <View style={styles.seletorSomEsquerda}>
                <Ionicons name="repeat-outline" size={20} color="#2196F3" style={{ marginRight: 8 }} />
                <Text style={styles.seletorSomTexto}>
                  {form.frequenciaSelecionada === 'diasSemana' && form.diasSemana.length > 0
                    ? rotulosDiasSemana.filter((_, i) => form.diasSemana.includes(i)).join(', ')
                    : opcoesFrequencia.find((o) => o.chave === form.frequenciaSelecionada)?.label ?? 'Diária'}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#9E9E9E" />
            </TouchableOpacity>
            {form.frequenciaSelecionada === 'diasSemana' && (
              <View style={styles.diasSemanaContainer}>
                {rotulosDiasSemana.map((label, i) => {
                  const selecionado = form.diasSemana.includes(i);
                  return (
                    <TouchableOpacity
                      key={i}
                      style={[styles.diaChip, selecionado && styles.diaChipSelecionado]}
                      onPress={() =>
                        setForm((f) => ({
                          ...f,
                          diasSemana: selecionado
                            ? f.diasSemana.filter((d) => d !== i)
                            : [...f.diasSemana, i].sort((a, b) => a - b),
                        }))
                      }
                    >
                      <Text style={[styles.diaChipTexto, selecionado && styles.diaChipTextoSelecionado]}>
                        {label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
            {form.frequenciaSelecionada === 'personalizada' && (
              <TextInput
                style={[styles.campoEntrada, { marginTop: 8 }]}
                value={form.frequenciaPersonalizada}
                onChangeText={(v) => setForm((f) => ({ ...f, frequenciaPersonalizada: v.replace(/\D/g, '') }))}
                keyboardType="numeric"
                maxLength={3}
                placeholder="Número de dias entre doses"
              />
            )}

            <Text style={styles.rotulo}>Som do alarme</Text>
            <TouchableOpacity style={styles.seletorSom} onPress={() => setModalSomVisivel(true)}>
              <View style={styles.seletorSomEsquerda}>
                <Ionicons name="musical-notes-outline" size={20} color="#2196F3" style={{ marginRight: 8 }} />
                <Text style={styles.seletorSomTexto}>
                  {form.somSelecionado ? form.somSelecionado.nome : 'Padrão do sistema'}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#9E9E9E" />
            </TouchableOpacity>

            <TouchableOpacity style={styles.botaoSalvar} onPress={salvar}>
              <Text style={styles.botaoSalvarTexto}>Salvar</Text>
            </TouchableOpacity>
          </ScrollView>
        </SafeAreaView>
      </Modal>

      <Modal visible={modalFrequenciaVisivel} animationType="slide" onRequestClose={() => setModalFrequenciaVisivel(false)}>
        <SafeAreaView style={styles.modal}>
          <View style={styles.modalCabecalho}>
            <Text style={styles.modalTitulo}>Frequência</Text>
            <TouchableOpacity onPress={() => setModalFrequenciaVisivel(false)}>
              <Ionicons name="close" size={24} color="#fff" />
            </TouchableOpacity>
          </View>
          <ScrollView style={styles.modalCorpo}>
            {opcoesFrequencia.map((op) => (
              <TouchableOpacity
                key={op.chave}
                style={styles.somItem}
                onPress={() => {
                  setForm((f) => ({ ...f, frequenciaSelecionada: op.chave, frequenciaPersonalizada: '' }));
                  setModalFrequenciaVisivel(false);
                }}
              >
                <View style={styles.somInfo}>
                  <Ionicons
                    name={form.frequenciaSelecionada === op.chave ? 'radio-button-on' : 'radio-button-off'}
                    size={18}
                    color="#2196F3"
                    style={{ marginRight: 10 }}
                  />
                  <Text style={styles.somNome}>{op.label}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </SafeAreaView>
      </Modal>

      <Modal visible={modalInicioCalendarioVisivel} animationType="slide" onRequestClose={() => setModalInicioCalendarioVisivel(false)}>
        <SafeAreaView style={styles.modal}>
          <View style={styles.modalCabecalho}>
            <Text style={styles.modalTitulo}>Data de início</Text>
            <TouchableOpacity onPress={() => setModalInicioCalendarioVisivel(false)}>
              <Ionicons name="close" size={24} color="#fff" />
            </TouchableOpacity>
          </View>
          <Calendar
            minDate={hojeIso}
            onDayPress={(dia) => {
              setForm((f) => ({ ...f, inicioData: dia.dateString }));
              setErroInicioData(false);
              setModalInicioCalendarioVisivel(false);
            }}
            markedDates={
              form.inicioData
                ? { [form.inicioData]: { selected: true, selectedColor: '#2196F3' } }
                : {}
            }
            theme={{
              calendarBackground: '#F5F5F5',
              textSectionTitleColor: '#2196F3',
              monthTextColor: '#212121',
              arrowColor: '#2196F3',
              selectedDayBackgroundColor: '#2196F3',
              todayTextColor: '#2196F3',
            }}
          />
        </SafeAreaView>
      </Modal>

      <ModalSeletorHorario
        visivel={modalSeletorHorarioVisivel}
        valorInicial={form.horarios[horarioEditandoIndex]}
        aoConfirmar={(horario) => {
          atualizarHorario(horarioEditandoIndex, horario);
          setModalSeletorHorarioVisivel(false);
        }}
        aoFechar={() => setModalSeletorHorarioVisivel(false)}
      />

      <Modal visible={modalSomVisivel} animationType="slide" onRequestClose={fecharModalSom}>
        <SafeAreaView style={styles.modal}>
          <View style={styles.modalCabecalho}>
            <Text style={styles.modalTitulo}>Escolher Som</Text>
            <TouchableOpacity onPress={fecharModalSom}>
              <Ionicons name="close" size={24} color="#fff" />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalCorpo}>
            <TouchableOpacity style={styles.somItem} onPress={() => selecionarSom(null)}>
              <View style={styles.somInfo}>
                <Ionicons
                  name={!form.somSelecionado ? 'radio-button-on' : 'radio-button-off'}
                  size={18}
                  color="#2196F3"
                  style={{ marginRight: 10 }}
                />
                <Text style={styles.somNome}>Padrão do sistema</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.somItem}
              onPress={() => selecionarSom({ id: 'vibrar', nome: 'Apenas vibração', arquivo: 'vibrar' })}
            >
              <View style={styles.somInfo}>
                <Ionicons
                  name={form.somSelecionado?.id === 'vibrar' ? 'radio-button-on' : 'radio-button-off'}
                  size={18}
                  color="#2196F3"
                  style={{ marginRight: 10 }}
                />
                <Text style={styles.somNome}>Apenas vibração</Text>
              </View>
              <Ionicons name="pulse-outline" size={22} color="#9E9E9E" />
            </TouchableOpacity>

            {sons.map((som) => (
              <TouchableOpacity key={som.id} style={styles.somItem} onPress={() => selecionarSom(som)}>
                <View style={styles.somInfo}>
                  <Ionicons
                    name={form.somSelecionado?.id === som.id ? 'radio-button-on' : 'radio-button-off'}
                    size={18}
                    color="#2196F3"
                    style={{ marginRight: 10 }}
                  />
                  <Text style={styles.somNome}>{som.nome}</Text>
                </View>
                <TouchableOpacity
                  onPress={() => tocarPrevia(som.recurso)}
                  style={styles.botaoTocar}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Ionicons name="play-circle" size={30} color="#2196F3" />
                </TouchableOpacity>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

function Campo({ rotulo, style, ...props }) {
  return (
    <>
      <Text style={styles.rotulo}>{rotulo}</Text>
      <TextInput style={[styles.campoEntrada, style]} {...props} />
    </>
  );
}

const styles = StyleSheet.create({
  conteiner: { flex: 1, backgroundColor: '#F5F5F5' },
  lista: { padding: 12, paddingBottom: 80 },
  cartao: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    marginVertical: 5,
    flexDirection: 'row',
    alignItems: 'center',
    elevation: 2,
  },
  cartaoPressionado: {
    backgroundColor: '#EEF6FF',
  },
  infoCartao: { flex: 1 },
  nome: { fontSize: 16, fontWeight: 'bold', color: '#212121' },
  dosagem: { fontSize: 13, color: '#757575', marginTop: 2 },
  horarios: { fontSize: 12, color: '#2196F3', marginTop: 4 },
  acoes: { flexDirection: 'row', gap: 8 },
  botaoIcone: { padding: 6 },
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    backgroundColor: '#2196F3',
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
  },
  vazio: { alignItems: 'center', marginTop: 60 },
  vazioTexto: { fontSize: 15, color: '#9E9E9E' },
  modal: { flex: 1, backgroundColor: '#F5F5F5' },
  modalCabecalho: {
    backgroundColor: '#2196F3',
    padding: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitulo: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  modalCorpo: { padding: 16 },
  rotulo: { fontSize: 13, color: '#616161', marginTop: 12, marginBottom: 4 },
  campoEntrada: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 12,
    fontSize: 15,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  linhaHorario: { flexDirection: 'row', alignItems: 'center', marginBottom: 8, flexWrap: 'wrap', gap: 4 },
  botaoHorario: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    paddingVertical: 10,
    paddingHorizontal: 14,
    flex: 1,
  },
  botaoHorarioErro: { borderColor: '#F44336' },
  botaoHorarioTexto: { fontSize: 20, fontWeight: '600', color: '#212121', letterSpacing: 1 },
  erroHorarioTexto: { fontSize: 11, color: '#F44336', width: '100%', marginLeft: 2 },
  botaoAdicionarHorario: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    gap: 6,
  },
  botaoAdicionarHorarioTexto: { color: '#2196F3', fontSize: 14 },
  seletorSom: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  seletorSomEsquerda: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  seletorSomTexto: { fontSize: 15, color: '#212121' },
  somItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  somInfo: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  somNome: { fontSize: 15, color: '#212121' },
  botaoTocar: { padding: 4 },
  botaoSalvar: {
    backgroundColor: '#2196F3',
    borderRadius: 10,
    padding: 14,
    alignItems: 'center',
    marginTop: 24,
    marginBottom: 40,
  },
  botaoSalvarTexto: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  inputDestacado: {
    borderColor: '#2196F3',
    borderWidth: 2,
    backgroundColor: '#E3F2FD',
  },
  botaoData: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    marginTop: 8,
  },
  botaoDataTexto: { fontSize: 15, color: '#212121' },
  botaoDataPlaceholder: { fontSize: 15, color: '#9E9E9E' },
  botaoDataErro: {
    borderColor: '#F44336',
    borderWidth: 2,
    backgroundColor: '#FFF5F5',
  },
  erroTexto: {
    color: '#F44336',
    fontSize: 12,
    marginTop: 4,
    marginLeft: 2,
  },
  diasSemanaContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  diaChip: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    backgroundColor: '#fff',
  },
  diaChipSelecionado: {
    backgroundColor: '#2196F3',
    borderColor: '#2196F3',
  },
  diaChipTexto: {
    fontSize: 13,
    color: '#616161',
    fontWeight: '500',
  },
  diaChipTextoSelecionado: {
    color: '#fff',
    fontWeight: '700',
  },
});
