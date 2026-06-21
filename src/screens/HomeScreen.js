import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useDoses } from '../context/DosesContext';
import CartaoMedicamento from '../components/MedicamentoCard';
import ModalEditarDoseDia from '../components/ModalEditarDoseDia';
import { obterConsultasHoje, obterDosesHoje, atualizarOuInserirDose } from '../storage/database';
import { formatarDataHoraBr, obterDataAtualLocal } from '../utils/datas';

export default function TelaInicio() {
  const { medicamentosHoje, carregarMedicamentosHoje, carregando } = useDoses();
  const [consultasHoje, setConsultasHoje] = useState([]);
  const [modalEditarVisivel, setModalEditarVisivel] = useState(false);
  const [medicamentoEditando, setMedicamentoEditando] = useState(null);
  const [dosesEditando, setDosesEditando] = useState([]);
  const [dataEditando, setDataEditando] = useState('');

  useFocusEffect(
    useCallback(() => {
      carregarMedicamentosHoje();
      const hojeIso = obterDataAtualLocal();
      obterConsultasHoje(hojeIso).then(setConsultasHoje);
    }, [carregarMedicamentosHoje])
  );

  async function aoPressionarCartao(med) {
    const hojeIso = obterDataAtualLocal();
    const dosesDb = await obterDosesHoje(hojeIso);
    const dosesMed = dosesDb.filter((d) => d.medicamento_id === med.id);
    const doses = med.horarios.map((horario) => {
      const doseDb = dosesMed.find((d) => d.horario_previsto === horario);
      return { horario, tomado: doseDb != null ? doseDb.tomado : null, id: doseDb?.id ?? null };
    });
    setMedicamentoEditando({ id: med.id, nome: med.nome, dosagem: med.dosagem });
    setDosesEditando(doses);
    setDataEditando(hojeIso);
    setModalEditarVisivel(true);
  }

  async function aoSalvarDoses(statusAtualizado) {
    for (const dose of statusAtualizado) {
      if (dose.tomado !== null) {
        await atualizarOuInserirDose(medicamentoEditando.id, dose.horario, dataEditando, dose.tomado, dose.id);
      }
    }
    setModalEditarVisivel(false);
    carregarMedicamentosHoje();
  }

  const hoje = new Date().toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  const totalDosesHoje = medicamentosHoje.reduce((acc, m) => acc + m.horarios.length, 0);
  const dosesTomadas = medicamentosHoje.reduce((acc, m) => acc + (m.horariosTomados?.length ?? 0), 0);
  const dosesEsquecidas = medicamentosHoje.reduce((acc, m) => acc + (m.horariosPulados?.length ?? 0), 0);
  const dosesPendentes = totalDosesHoje - dosesTomadas - dosesEsquecidas;

  function cabecalho() {
    return (
      <View>
        <View style={styles.cabecalho}>
          <Text style={styles.data}>{hoje}</Text>
          <View style={styles.resumo}>
            <ResumoItem valor={dosesTomadas} rotulo="Administradas" cor="#4CAF50" />
            <ResumoItem valor={dosesPendentes} rotulo="Pendentes" cor="#FF9800" />
            <ResumoItem valor={dosesEsquecidas} rotulo="Esquecidas" cor="#F44336" />
            <ResumoItem valor={totalDosesHoje} rotulo="Total" cor="#2196F3" />
          </View>
        </View>

        {consultasHoje.map((c) => (
          <CartaoConsulta key={c.id} consulta={c} />
        ))}
      </View>
    );
  }

  function rodape() {
    if (medicamentosHoje.length > 0) return null;
    return (
      <View style={styles.vazio}>
        <Text style={styles.iconeVazio}>💊</Text>
        <Text style={styles.vazioTexto}>Nenhum medicamento cadastrado.</Text>
        <Text style={styles.vazioSub}>Adicione na aba Medicamentos.</Text>
      </View>
    );
  }

  return (
    <SafeAreaView edges={['left', 'right', 'bottom']} style={styles.conteiner}>
      <FlatList
        data={medicamentosHoje}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item }) => <CartaoMedicamento medicamento={item} aoPressionar={() => aoPressionarCartao(item)} />}
        ListHeaderComponent={cabecalho}
        ListEmptyComponent={rodape}
        refreshControl={
          <RefreshControl refreshing={carregando} onRefresh={carregarMedicamentosHoje} />
        }
        contentContainerStyle={styles.lista}
      />
      <ModalEditarDoseDia
        visivel={modalEditarVisivel}
        medicamento={medicamentoEditando}
        doses={dosesEditando}
        data={dataEditando}
        aoFechar={() => setModalEditarVisivel(false)}
        aoSalvar={aoSalvarDoses}
      />
    </SafeAreaView>
  );
}

function CartaoConsulta({ consulta }) {
  const horaExibida = (consulta.data_hora ?? '').split(' ')[1]?.slice(0, 5) ?? null;

  return (
    <View style={styles.cartaoConsulta}>
      <View style={styles.cabecalhoConsulta}>
        <Ionicons name="medical" size={16} color="#2196F3" style={{ marginRight: 6 }} />
        <Text style={styles.tituloConsulta}>Consulta hoje</Text>
        {horaExibida ? (
          <View style={styles.consultaHoraBadge}>
            <Text style={styles.consultaHoraBadgeTexto}>{horaExibida}</Text>
          </View>
        ) : null}
      </View>
      <Text style={styles.consultaMedico}>{consulta.medico}</Text>
      {consulta.especialidade ? (
        <Text style={styles.consultaEspecialidade}>{consulta.especialidade}</Text>
      ) : null}
      <Text style={styles.consultaDataHora}>{formatarDataHoraBr(consulta.data_hora)}</Text>
      {consulta.local ? (
        <Text style={styles.consultaLocal}>📍 {consulta.local}</Text>
      ) : null}
      {consulta.observacoes ? (
        <Text style={styles.consultaObs}>{consulta.observacoes}</Text>
      ) : null}
    </View>
  );
}

function ResumoItem({ valor, rotulo, cor }) {
  return (
    <View style={styles.resumoItem}>
      <Text style={[styles.resumoValor, { color: cor }]}>{valor}</Text>
      <Text style={styles.resumoRotulo}>{rotulo}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  conteiner: { flex: 1, backgroundColor: '#F5F5F5' },
  lista: { paddingBottom: 24 },
  cabecalho: {
    backgroundColor: '#2196F3',
    padding: 20,
    paddingBottom: 24,
  },
  data: {
    color: '#fff',
    fontSize: 16,
    textTransform: 'capitalize',
    marginBottom: 16,
  },
  resumo: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 4,
    justifyContent: 'space-around',
  },
  resumoItem: { alignItems: 'center', flex: 1 },
  resumoValor: { fontSize: 22, fontWeight: 'bold' },
  resumoRotulo: { fontSize: 11, color: '#757575', marginTop: 2 },
  cartaoConsulta: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 12,
    padding: 14,
    borderLeftWidth: 4,
    borderLeftColor: '#2196F3',
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.07,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  cabecalhoConsulta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  tituloConsulta: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#2196F3',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  consultaMedico: { fontSize: 15, fontWeight: 'bold', color: '#212121' },
  consultaEspecialidade: { fontSize: 13, color: '#2196F3', marginTop: 2 },
  consultaDataHora: { fontSize: 13, color: '#616161', marginTop: 4 },
  consultaLocal: { fontSize: 12, color: '#757575', marginTop: 3 },
  consultaObs: { fontSize: 12, color: '#9E9E9E', marginTop: 4, fontStyle: 'italic' },
  consultaHoraBadge: { backgroundColor: '#2196F3', borderRadius: 12, paddingHorizontal: 8, paddingVertical: 2, marginLeft: 'auto' },
  consultaHoraBadgeTexto: { color: '#fff', fontSize: 12, fontWeight: 'bold', letterSpacing: 0.5 },
  vazio: { alignItems: 'center', marginTop: 60 },
  iconeVazio: { fontSize: 48, marginBottom: 12 },
  vazioTexto: { fontSize: 16, color: '#616161', fontWeight: 'bold' },
  vazioSub: { fontSize: 13, color: '#9E9E9E', marginTop: 4 },
});
