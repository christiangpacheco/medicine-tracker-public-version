import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  SafeAreaView,
  Vibration,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Audio } from 'expo-av';
import { mapaSons } from '../constants/sons';

const padraoVibracao = [0, 1000, 500, 1000];

export default function TelaAlarme({ dados, aoTomei, aoAdiar }) {
  const pulso = useRef(new Animated.Value(1)).current;
  const animacaoRef = useRef(null);
  const refSom = useRef(null);

  useEffect(() => {
    iniciarAlarme();
    return pararAlarme;
  }, []);

  async function iniciarAlarme() {
    Vibration.vibrate(padraoVibracao, true);

    animacaoRef.current = Animated.loop(
      Animated.sequence([
        Animated.timing(pulso, { toValue: 1.25, duration: 700, useNativeDriver: true }),
        Animated.timing(pulso, { toValue: 1.0, duration: 700, useNativeDriver: true }),
      ])
    );
    animacaoRef.current.start();

    if (dados.som !== 'vibrar') {
      try {
        await Audio.setAudioModeAsync({
          playsInSilentModeIOS: true,
          staysActiveInBackground: true,
        });
        const recurso = mapaSons[dados.som] ?? Object.values(mapaSons)[0];
        if (recurso) {
          const { sound } = await Audio.Sound.createAsync(recurso, {
            shouldPlay: true,
            isLooping: true,
          });
          refSom.current = sound;
        }
      } catch (_) {}
    }
  }

  async function pararAlarme() {
    Vibration.cancel();
    animacaoRef.current?.stop();
    if (refSom.current) {
      await refSom.current.stopAsync().catch(() => {});
      await refSom.current.unloadAsync().catch(() => {});
      refSom.current = null;
    }
  }

  async function aoTomarMedicamento() {
    await pararAlarme();
    aoTomei();
  }

  async function aoAdiarMedicamento() {
    await pararAlarme();
    aoAdiar();
  }

  const horarioExibido = dados.horario ?? '--:--';

  return (
    <SafeAreaView style={styles.conteiner}>
      <View style={styles.corpo}>
        <Animated.View style={{ transform: [{ scale: pulso }], marginBottom: 28 }}>
          <Ionicons name="alarm" size={88} color="#fff" />
        </Animated.View>

        <Text style={styles.horario}>{horarioExibido}</Text>
        <Text style={styles.rotulo}>Hora do medicamento</Text>
        <Text style={styles.nome}>{dados.medicamentoNome}</Text>
        <Text style={styles.dosagem}>{dados.medicamentoDosagem}</Text>
      </View>

      <View style={styles.rodape}>
        <TouchableOpacity style={[styles.botao, styles.botaoAdiar]} onPress={aoAdiarMedicamento}>
          <Ionicons name="time-outline" size={26} color="#fff" />
          <Text style={styles.botaoTexto}>Adiar 5 min</Text>
        </TouchableOpacity>

        <TouchableOpacity style={[styles.botao, styles.botaoTomei]} onPress={aoTomarMedicamento}>
          <Ionicons name="checkmark" size={26} color="#fff" />
          <Text style={styles.botaoTexto}>Administrada</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  conteiner: {
    flex: 1,
    backgroundColor: '#1A237E',
    justifyContent: 'space-between',
  },
  corpo: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  horario: {
    fontSize: 64,
    fontWeight: 'bold',
    color: '#fff',
    letterSpacing: 4,
    marginBottom: 10,
  },
  rotulo: {
    fontSize: 15,
    color: 'rgba(255,255,255,0.65)',
    marginBottom: 16,
  },
  nome: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
    textAlign: 'center',
    marginBottom: 8,
  },
  dosagem: {
    fontSize: 18,
    color: 'rgba(255,255,255,0.8)',
  },
  rodape: {
    flexDirection: 'row',
    padding: 20,
    gap: 12,
    paddingBottom: Platform.OS === 'ios' ? 32 : 20,
  },
  botao: {
    flex: 1,
    borderRadius: 16,
    paddingVertical: 22,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  botaoAdiar: { backgroundColor: '#FF9800' },
  botaoTomei: { backgroundColor: '#4CAF50' },
  botaoTexto: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});
