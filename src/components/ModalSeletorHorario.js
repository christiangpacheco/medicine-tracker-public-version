import React, { useState, useEffect } from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import SeletorHorario from './SeletorHorario';

export default function ModalSeletorHorario({ visivel, valorInicial, aoConfirmar, aoFechar }) {
  const insets = useSafeAreaInsets();
  const [hora, setHora] = useState(8);
  const [minuto, setMinuto] = useState(0);

  useEffect(() => {
    if (!visivel) return;
    if (valorInicial && /^\d{2}:\d{2}$/.test(valorInicial)) {
      const [h, m] = valorInicial.split(':').map(Number);
      setHora(isNaN(h) ? 8 : Math.max(0, Math.min(23, h)));
      setMinuto(isNaN(m) ? 0 : Math.max(0, Math.min(59, m)));
    } else {
      setHora(8);
      setMinuto(0);
    }
  }, [visivel, valorInicial]);

  function confirmar() {
    const h = String(hora).padStart(2, '0');
    const m = String(minuto).padStart(2, '0');
    aoConfirmar(`${h}:${m}`);
  }

  return (
    <Modal
      visible={visivel}
      transparent
      animationType="slide"
      onRequestClose={aoFechar}
      statusBarTranslucent
    >
      <TouchableOpacity style={styles.fundo} activeOpacity={1} onPress={aoFechar} />
      <View style={[styles.painel, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <View style={styles.cabecalho}>
          <TouchableOpacity onPress={aoFechar} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Text style={styles.botaoCancelar}>Cancelar</Text>
          </TouchableOpacity>
          <Text style={styles.titulo}>Selecionar horário</Text>
          <TouchableOpacity onPress={confirmar} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Text style={styles.botaoConfirmar}>OK</Text>
          </TouchableOpacity>
        </View>

        <SeletorHorario
          hora={hora}
          minuto={minuto}
          aoMudarHora={setHora}
          aoMudarMinuto={setMinuto}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fundo: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  painel: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingTop: 0,
    elevation: 24,
  },
  cabecalho: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  titulo: {
    fontSize: 16,
    fontWeight: '600',
    color: '#212121',
  },
  botaoCancelar: {
    fontSize: 15,
    color: '#9E9E9E',
  },
  botaoConfirmar: {
    fontSize: 15,
    fontWeight: '700',
    color: '#2196F3',
  },
});
