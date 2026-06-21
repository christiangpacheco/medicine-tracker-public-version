import React, { useState, useCallback, useEffect, useRef } from 'react';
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
import { SafeAreaView } from 'react-native-safe-area-context';
import { Calendar } from 'react-native-calendars';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { obterAnotacoes, inserirAnotacao, atualizarAnotacao, excluirAnotacao, obterAnotacaoPorId } from '../storage/database';
import { formatarDataBr, obterDataAtualLocal } from '../utils/datas';
import { useDoses } from '../context/DosesContext';

const formVazio = { titulo: '', descricao: '', data: '' };

export default function TelaAnotacoes({ route, navigation }) {
  const { carregarDadosCalendario } = useDoses();
  const [anotacoes, setAnotacoes] = useState([]);
  const [modalVisivel, setModalVisivel] = useState(false);
  const [modalCalendarioVisivel, setModalCalendarioVisivel] = useState(false);
  const [form, setForm] = useState(formVazio);
  const [editando, setEditando] = useState(null);
  const veioDoCalendario = useRef(false);

  const hojeIso = obterDataAtualLocal();

  useFocusEffect(useCallback(() => { carregar(); }, []));

  useEffect(() => {
    const id = route?.params?.abrirAnotacaoId;
    if (!id) return;
    veioDoCalendario.current = true;
    navigation.setParams({ abrirAnotacaoId: null });
    obterAnotacaoPorId(id).then((item) => {
      if (item) abrirEdicao(item);
    });
  }, [route?.params?.abrirAnotacaoId]);

  function fecharModal() {
    setModalVisivel(false);
    if (veioDoCalendario.current) {
      veioDoCalendario.current = false;
      navigation.navigate('Calendário');
    }
  }

  async function carregar() {
    setAnotacoes(await obterAnotacoes());
  }

  function abrirNovo() {
    setForm({ ...formVazio, data: hojeIso });
    setEditando(null);
    setModalVisivel(true);
  }

  function abrirEdicao(item) {
    setForm({ titulo: item.titulo, descricao: item.descricao ?? '', data: item.data ?? hojeIso });
    setEditando(item.id);
    setModalVisivel(true);
  }

  async function salvar() {
    if (!form.titulo.trim()) {
      Alert.alert('Atenção', 'O título é obrigatório.');
      return;
    }
    const dados = { titulo: form.titulo.trim(), descricao: form.descricao.trim(), data: form.data || hojeIso };
    if (editando) await atualizarAnotacao({ ...dados, id: editando });
    else await inserirAnotacao(dados);
    fecharModal();
    carregar();
    const [ano, mes] = dados.data.split('-').map(Number);
    if (ano && mes) carregarDadosCalendario(ano, mes).catch(() => {});
  }

  async function confirmarExclusao(id) {
    Alert.alert('Excluir', 'Deseja remover esta anotação?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Excluir', style: 'destructive', onPress: async () => { await excluirAnotacao(id); carregar(); } },
    ]);
  }

  return (
    <SafeAreaView edges={['left', 'right', 'bottom']} style={styles.conteiner}>
      <FlatList
        data={anotacoes}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.lista}
        ListEmptyComponent={<Text style={styles.vazio}>Nenhuma anotação registrada.</Text>}
        renderItem={({ item }) => (
          <View style={styles.cartao}>
            <View style={styles.infoCartao}>
              <Text style={styles.titulo}>{item.titulo}</Text>
              <Text style={styles.data}>{formatarDataBr(item.data)}</Text>
              {item.descricao ? <Text style={styles.descricao}>{item.descricao}</Text> : null}
            </View>
            <View style={styles.acoes}>
              <TouchableOpacity onPress={() => abrirEdicao(item)} style={styles.botaoIcone}>
                <Ionicons name="pencil" size={20} color="#2196F3" />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => confirmarExclusao(item.id)} style={styles.botaoIcone}>
                <Ionicons name="trash" size={20} color="#F44336" />
              </TouchableOpacity>
            </View>
          </View>
        )}
      />

      <TouchableOpacity style={styles.botaoFlutuante} onPress={abrirNovo}>
        <Ionicons name="add" size={30} color="#fff" />
      </TouchableOpacity>

      <Modal visible={modalVisivel} animationType="slide" onRequestClose={fecharModal}>
        <SafeAreaView style={styles.modal}>
          <View style={styles.modalCabecalho}>
            <Text style={styles.modalTitulo}>{editando ? 'Editar Anotação' : 'Nova Anotação'}</Text>
            <TouchableOpacity onPress={fecharModal}>
              <Ionicons name="close" size={24} color="#fff" />
            </TouchableOpacity>
          </View>
          <ScrollView style={styles.modalCorpo}>
            <Text style={styles.rotulo}>Título *</Text>
            <TextInput
              style={styles.campoEntrada}
              value={form.titulo}
              onChangeText={(v) => setForm((f) => ({ ...f, titulo: v }))}
              placeholder="Ex: Dor de cabeça"
              maxLength={255}
            />

            <Text style={styles.rotulo}>Data</Text>
            <TouchableOpacity style={styles.botaoData} onPress={() => setModalCalendarioVisivel(true)}>
              <Ionicons name="calendar-outline" size={18} color="#2196F3" style={{ marginRight: 8 }} />
              <Text style={form.data ? styles.botaoDataTexto : styles.botaoDataPlaceholder}>
                {form.data ? formatarDataBr(form.data) : 'Selecionar data'}
              </Text>
            </TouchableOpacity>

            <Text style={styles.rotulo}>Descrição</Text>
            <TextInput
              style={[styles.campoEntrada, { height: 100, textAlignVertical: 'top' }]}
              value={form.descricao}
              onChangeText={(v) => setForm((f) => ({ ...f, descricao: v }))}
              multiline
              maxLength={255}
              placeholder="Descreva sintomas, efeitos adversos..."
            />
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
            initialDate={form.data || hojeIso}
            onDayPress={(dia) => {
              setForm((f) => ({ ...f, data: dia.dateString }));
              setModalCalendarioVisivel(false);
            }}
            markedDates={form.data ? { [form.data]: { selected: true, selectedColor: '#2196F3' } } : {}}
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  conteiner: { flex: 1, backgroundColor: '#F5F5F5' },
  lista: { padding: 12, paddingBottom: 80 },
  cartao: { backgroundColor: '#fff', borderRadius: 12, padding: 14, marginVertical: 5, flexDirection: 'row', alignItems: 'center', elevation: 2 },
  infoCartao: { flex: 1 },
  titulo: { fontSize: 15, fontWeight: 'bold', color: '#212121' },
  data: { fontSize: 12, color: '#9E9E9E', marginTop: 2 },
  descricao: { fontSize: 13, color: '#616161', marginTop: 6 },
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
  botaoData: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 8, padding: 12, borderWidth: 1, borderColor: '#E0E0E0' },
  botaoDataTexto: { fontSize: 15, color: '#212121' },
  botaoDataPlaceholder: { fontSize: 15, color: '#9E9E9E' },
  botaoSalvar: { backgroundColor: '#2196F3', borderRadius: 10, padding: 14, alignItems: 'center', marginTop: 24, marginBottom: 40 },
  botaoSalvarTexto: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
});
