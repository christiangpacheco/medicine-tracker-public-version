import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Alert,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import SeloEstoque from './EstoqueBadge';
import { useDoses } from '../context/DosesContext';

export default function CartaoMedicamento({ medicamento, aoPressionar }) {
  const { registrarDose, pularDose } = useDoses();
  const navigation = useNavigation();
  const horarios = medicamento.horarios ?? [];
  const semEstoque = medicamento.estoque <= 0;

  const totalTomados = horarios.filter((h) =>
    medicamento.horariosTomados?.includes(h)
  ).length;

  const corBorda = totalTomados === horarios.length && horarios.length > 0
    ? '#4CAF50'
    : totalTomados > 0
    ? '#2196F3'
    : medicamento.estoqueBaixo
    ? '#F44336'
    : '#E0E0E0';

  function aoAjustarEstoque() {
    navigation.navigate('Medicamentos', { abrirEdicaoId: medicamento.id, destacarEstoque: true });
  }

  function aoEditarMedicamento() {
    navigation.navigate('Medicamentos', { abrirEdicaoId: medicamento.id });
  }

  const conteudo = (
    <>
      <View style={styles.cabecalho}>
        <TouchableOpacity style={styles.info} onPress={aoEditarMedicamento} activeOpacity={0.7}>
          <Text style={styles.nome}>{medicamento.nome}</Text>
          <Text style={styles.dosagem}>{medicamento.dosagem}</Text>
        </TouchableOpacity>
        <SeloEstoque estoque={medicamento.estoque} minimo={medicamento.estoque_minimo} />
      </View>

      {horarios.map((horario) => (
        <LinhaHorario
          key={horario}
          horario={horario}
          tomado={!!medicamento.horariosTomados?.includes(horario)}
          pulado={!!medicamento.horariosPulados?.includes(horario)}
          semEstoque={semEstoque}
          aoRegistrar={() => registrarDose(medicamento.id, horario)}
          aoPular={() => pularDose(medicamento.id, horario)}
          aoAjustarEstoque={aoAjustarEstoque}
        />
      ))}
    </>
  );

  if (aoPressionar) {
    return (
      <TouchableOpacity style={[styles.cartao, { borderLeftColor: corBorda }]} onPress={aoPressionar} activeOpacity={0.9}>
        {conteudo}
      </TouchableOpacity>
    );
  }

  return (
    <View style={[styles.cartao, { borderLeftColor: corBorda }]}>
      {conteudo}
    </View>
  );
}

function LinhaHorario({ horario, tomado, pulado, semEstoque, aoRegistrar, aoPular, aoAjustarEstoque }) {
  const [carregandoTomei, setCarregandoTomei] = useState(false);
  const [carregandoPular, setCarregandoPular] = useState(false);

  async function aoAdministrar() {
    setCarregandoTomei(true);
    try {
      const resposta = await aoRegistrar();
      if (resposta && !resposta.sucesso) {
        Alert.alert('Atenção', resposta.mensagem);
      }
    } finally {
      setCarregandoTomei(false);
    }
  }

  function aoEsquecer() {
    Alert.alert(
      'Pular esta dose?',
      'Quer pular esta dose? Se você só se atrasou, ainda dá tempo de marcar como administrada!',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Pular dose', style: 'destructive', onPress: executarPular },
      ]
    );
  }

  async function executarPular() {
    setCarregandoPular(true);
    try {
      await aoPular();
    } finally {
      setCarregandoPular(false);
    }
  }

  return (
    <View style={styles.linhaHorario}>
      <Text style={styles.horarioTexto}>{horario}</Text>

      <View style={styles.acoes}>
        {pulado ? (
          <View style={styles.seloPulado}>
            <Text style={styles.puladaTexto}>Perdida ✗</Text>
          </View>
        ) : tomado ? (
          <View style={[styles.botao, styles.botaoTomado]}>
            <Text style={styles.botaoTexto}>Administrada ✓</Text>
          </View>
        ) : semEstoque ? (
          <>
            <TouchableOpacity
              style={styles.botaoAjustar}
              onPress={aoAjustarEstoque}
              activeOpacity={0.8}
            >
              <Text style={styles.botaoAjustarTexto}>Ajustar estoque</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.botaoEsqueci}
              onPress={aoEsquecer}
              disabled={carregandoPular}
              activeOpacity={0.8}
            >
              {carregandoPular ? (
                <ActivityIndicator color="#FF9800" size="small" />
              ) : (
                <Text style={styles.botaoEsqueciTexto}>Esqueci</Text>
              )}
            </TouchableOpacity>
          </>
        ) : (
          <>
            <TouchableOpacity
              style={[styles.botao, styles.botaoTomei]}
              onPress={aoAdministrar}
              disabled={carregandoTomei}
              activeOpacity={0.8}
            >
              {carregandoTomei ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.botaoTexto}>Administrada</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.botaoEsqueci}
              onPress={aoEsquecer}
              disabled={carregandoPular}
              activeOpacity={0.8}
            >
              {carregandoPular ? (
                <ActivityIndicator color="#FF9800" size="small" />
              ) : (
                <Text style={styles.botaoEsqueciTexto}>Esqueci</Text>
              )}
            </TouchableOpacity>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cartao: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginVertical: 6,
    marginHorizontal: 16,
    borderLeftWidth: 5,
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  cabecalho: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  info: {
    flex: 1,
    marginRight: 8,
  },
  nome: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#212121',
  },
  dosagem: {
    fontSize: 13,
    color: '#757575',
    marginTop: 2,
  },
  linhaHorario: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    marginTop: 4,
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
  },
  horarioTexto: {
    fontSize: 15,
    fontWeight: '600',
    color: '#2196F3',
    minWidth: 48,
  },
  acoes: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
  },
  botao: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 8,
    alignItems: 'center',
    minWidth: 80,
  },
  botaoTomei: {
    backgroundColor: '#2196F3',
  },
  botaoTomado: {
    backgroundColor: '#4CAF50',
  },
  botaoTexto: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 13,
  },
  botaoEsqueci: {
    borderWidth: 1.5,
    borderColor: '#FF9800',
    borderRadius: 8,
    paddingVertical: 7,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  botaoEsqueciTexto: {
    color: '#FF9800',
    fontWeight: 'bold',
    fontSize: 13,
  },
  seloPulado: {
    backgroundColor: '#FFEBEE',
    borderRadius: 8,
    paddingVertical: 7,
    paddingHorizontal: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#F44336',
  },
  puladaTexto: {
    color: '#F44336',
    fontWeight: 'bold',
    fontSize: 13,
  },
  botaoAjustar: {
    borderWidth: 1.5,
    borderColor: '#2196F3',
    borderRadius: 8,
    paddingVertical: 7,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  botaoAjustarTexto: {
    color: '#2196F3',
    fontWeight: 'bold',
    fontSize: 13,
  },
});
