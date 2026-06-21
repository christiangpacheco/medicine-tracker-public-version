import React from 'react';
import { TouchableOpacity, Text, StyleSheet, ActivityIndicator } from 'react-native';

export default function BotaoDose({ aoPressionar, tomado, carregando }) {
  return (
    <TouchableOpacity
      style={[styles.botao, tomado && styles.tomado]}
      onPress={aoPressionar}
      disabled={tomado || carregando}
      activeOpacity={0.8}
    >
      {carregando ? (
        <ActivityIndicator color="#fff" size="small" />
      ) : (
        <Text style={styles.texto}>{tomado ? 'Tomado ✓' : 'Registrar Dose'}</Text>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  botao: {
    backgroundColor: '#2196F3',
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 8,
    alignItems: 'center',
    minWidth: 140,
  },
  tomado: {
    backgroundColor: '#4CAF50',
  },
  texto: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 14,
  },
});
