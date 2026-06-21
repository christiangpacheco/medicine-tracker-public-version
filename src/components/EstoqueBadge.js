import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export default function SeloEstoque({ estoque, minimo = 5 }) {
  if (estoque > minimo) return null;

  const cor = estoque === 0 ? '#F44336' : '#FF9800';
  const texto = estoque === 0 ? 'Sem estoque' : `Estoque: ${estoque}`;

  return (
    <View style={[styles.selo, { backgroundColor: cor }]}>
      <Text style={styles.texto}>{texto}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  selo: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    alignSelf: 'flex-start',
    marginTop: 4,
  },
  texto: {
    color: '#fff',
    fontSize: 11,
    fontWeight: 'bold',
  },
});
