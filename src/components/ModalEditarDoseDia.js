import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

export default function ModalEditarDoseDia({ visivel, medicamento, doses, data, aoFechar, aoSalvar }) {
  const [statusLocal, setStatusLocal] = useState([]);

  useEffect(() => {
    if (visivel && doses) {
      setStatusLocal(doses.map((d) => ({ ...d })));
    }
  }, [visivel, doses]);

  function alterarStatus(index, tomado) {
    setStatusLocal((prev) => prev.map((d, i) => (i === index ? { ...d, tomado } : d)));
  }

  if (!medicamento) return null;

  return (
    <Modal visible={visivel} animationType="slide" onRequestClose={aoFechar}>
      <SafeAreaView style={styles.recipiente}>
        <View style={styles.cabecalho}>
          <View style={styles.cabecalhoTexto}>
            <Text style={styles.cabecalhoNome}>{medicamento.nome}</Text>
            <Text style={styles.cabecalhoDosagem}>{medicamento.dosagem}</Text>
          </View>
          <TouchableOpacity onPress={aoFechar} style={styles.botaoFechar}>
            <Ionicons name="close" size={24} color="#fff" />
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.corpo} contentContainerStyle={styles.corpoConteudo}>
          {statusLocal.map((dose, index) => (
            <View key={dose.horario} style={styles.linhaHorario}>
              <Text style={styles.horarioTexto}>{dose.horario}</Text>
              <View style={styles.botoesStatus}>
                <TouchableOpacity
                  style={[styles.botaoStatus, dose.tomado === 1 ? styles.botaoAdministrada : styles.botaoInativo]}
                  onPress={() => alterarStatus(index, 1)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.botaoStatusTexto, dose.tomado !== 1 && styles.botaoInativoTexto]}>
                    Administrada ✓
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.botaoStatus, dose.tomado === 0 ? styles.botaoPerdida : styles.botaoInativo]}
                  onPress={() => alterarStatus(index, 0)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.botaoStatusTexto, dose.tomado !== 0 && styles.botaoInativoTexto]}>
                    Perdida ✗
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </ScrollView>

        <View style={styles.rodape}>
          <TouchableOpacity style={styles.botaoSalvar} onPress={() => aoSalvar(statusLocal)}>
            <Text style={styles.botaoSalvarTexto}>Salvar</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  recipiente: { flex: 1, backgroundColor: '#F5F5F5' },
  cabecalho: {
    backgroundColor: '#2196F3',
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cabecalhoTexto: { flex: 1, marginRight: 8 },
  cabecalhoNome: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  cabecalhoDosagem: { color: '#BBDEFB', fontSize: 14, marginTop: 2 },
  botaoFechar: { padding: 4 },
  corpo: { flex: 1 },
  corpoConteudo: { padding: 16, paddingBottom: 8 },
  linhaHorario: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    elevation: 1,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
  horarioTexto: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#2196F3',
    marginBottom: 10,
  },
  botoesStatus: {
    flexDirection: 'row',
    gap: 8,
  },
  botaoStatus: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  botaoAdministrada: {
    backgroundColor: '#4CAF50',
  },
  botaoPerdida: {
    backgroundColor: '#F44336',
  },
  botaoInativo: {
    backgroundColor: '#F5F5F5',
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  botaoStatusTexto: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 13,
  },
  botaoInativoTexto: {
    color: '#9E9E9E',
  },
  rodape: {
    padding: 16,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
  },
  botaoSalvar: {
    backgroundColor: '#2196F3',
    borderRadius: 10,
    padding: 14,
    alignItems: 'center',
  },
  botaoSalvarTexto: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
});
