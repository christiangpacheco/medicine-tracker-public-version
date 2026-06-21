import React from 'react';
import { View } from 'react-native';

const tamanhoPonto = 5;

export default function CirculoCalendario({ cores = [] }) {
  if (cores.length === 0) return <View style={{ height: tamanhoPonto, marginBottom: 3 }} />;

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        width: '100%',
        marginBottom: 3,
        gap: 2,
      }}
    >
      {cores.map((cor, i) => (
        <View
          key={i}
          style={{
            width: tamanhoPonto,
            height: tamanhoPonto,
            borderRadius: tamanhoPonto / 2,
            backgroundColor: cor,
          }}
        />
      ))}
    </View>
  );
}
