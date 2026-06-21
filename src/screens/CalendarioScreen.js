import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Calendar } from 'react-native-calendars';
import { useFocusEffect } from '@react-navigation/native';
import { useDoses } from '../context/DosesContext';
import { obterDosesHoje, obterConsultas, obterMedicamentosVencendoDia, obterDosesFuturasDia, obterAnotacoesDia, atualizarOuInserirDose } from '../storage/database';
import { formatarDataHoraBr, obterDataAtualLocal } from '../utils/datas';
import CirculoCalendario from '../components/CirculoCalendario';
import ModalEditarDoseDia from '../components/ModalEditarDoseDia';

const cores = {
  verde: '#4CAF50',
  vermelho: '#F44336',
  rosa: '#E91E8C',
  azul: '#2196F3',
  cinza: '#9E9E9E',
  roxo: '#ffdc16ff',
};

const ordem = ['verde', 'vermelho', 'rosa', 'azul', 'roxo', 'cinza'];

export default function TelaCalendario({ navigation }) {
  const { dadosCalendario, carregarDadosCalendario } = useDoses();
  const [mesSelecionado, setMesSelecionado] = useState(() => {
    const hoje = new Date();
    return { ano: hoje.getFullYear(), mes: hoje.getMonth() + 1 };
  });
  const [diaSelecionado, setDiaSelecionado] = useState(null);
  const [detalhes, setDetalhes] = useState({});
  const diaSelecionadoRef = useRef(null);
  const [modalEditarVisivel, setModalEditarVisivel] = useState(false);
  const [medicamentoEditando, setMedicamentoEditando] = useState(null);
  const [dosesEditando, setDosesEditando] = useState([]);

  useEffect(() => {
    diaSelecionadoRef.current = diaSelecionado;
  }, [diaSelecionado]);

  useFocusEffect(
    useCallback(() => {
      carregarDadosCalendario(mesSelecionado.ano, mesSelecionado.mes);
      if (diaSelecionadoRef.current) {
        aoSelecionarDia({ dateString: diaSelecionadoRef.current });
      }
    }, [mesSelecionado, carregarDadosCalendario])
  );

  function coresParaDia(dados) {
    if (!dados) return [];
    const lista = [];
    if (dados.tomadas > 0) lista.push('verde');
    if (dados.perdidas > 0) lista.push('vermelho');
    if (dados.estoqueZero) lista.push('rosa');
    if (dados.temConsulta) lista.push('azul');
    if (dados.doseFutura) lista.push('cinza');
    if (dados.temAnotacao) lista.push('roxo');
    return ordem.filter((c) => lista.includes(c)).map((c) => cores[c]);
  }

  async function aoSelecionarDia(dia) {
    setDiaSelecionado(dia.dateString);
    const [doses, consultas, medsFimEstoque, dosesFuturas, anotacoes] = await Promise.all([
      obterDosesHoje(dia.dateString),
      obterConsultas(),
      obterMedicamentosVencendoDia(dia.dateString),
      obterDosesFuturasDia(dia.dateString),
      obterAnotacoesDia(dia.dateString),
    ]);
    const [yy, mm, dd] = dia.dateString.split('-');
    const consultasDia = consultas.filter((c) => {
      const dh = c.data_hora ?? '';
      return dh.startsWith(dia.dateString) || dh.startsWith(`${dd}/${mm}/${yy}`);
    });
    setDetalhes({ doses, consultas: consultasDia, medsFimEstoque, dosesFuturas, anotacoes });
  }

  function aoMudarMes(mes) {
    setMesSelecionado({ ano: mes.year, mes: mes.month });
  }

  function aoPressionarDose(medicamentoId, nome, dosagem) {
    const dosesMed = (detalhes.doses ?? []).filter((d) => d.medicamento_id === medicamentoId);
    const doses = dosesMed.map((d) => ({
      horario: d.horario_previsto,
      tomado: d.tomado,
      id: d.id,
    }));
    setMedicamentoEditando({ id: medicamentoId, nome, dosagem });
    setDosesEditando(doses);
    setModalEditarVisivel(true);
  }

  async function aoSalvarDoses(statusAtualizado) {
    for (const dose of statusAtualizado) {
      if (dose.tomado !== null) {
        await atualizarOuInserirDose(
          medicamentoEditando.id,
          dose.horario,
          diaSelecionado,
          dose.tomado,
          dose.id
        );
      }
    }
    setModalEditarVisivel(false);
    await aoSelecionarDia({ dateString: diaSelecionado });
    carregarDadosCalendario(mesSelecionado.ano, mesSelecionado.mes);
  }

  function DiaPersonalizado({ date, state, onPress }) {
    const dados = dadosCalendario[date.dateString];
    const coresDia = coresParaDia(dados);
    const hoje = obterDataAtualLocal();
    const ehHoje = date.dateString === hoje;
    const selecionado = date.dateString === diaSelecionado;

    return (
      <TouchableOpacity
        onPress={() => onPress && onPress(date)}
        activeOpacity={0.7}
        style={[
          styles.diaRecipiente,
          selecionado && styles.diaSelecionado,
        ]}
      >
        <CirculoCalendario cores={coresDia} />
        <Text
          style={[
            styles.diaNumero,
            state === 'disabled' && styles.diaDesabilitado,
            ehHoje && styles.diaHoje,
          ]}
        >
          {date.day}
        </Text>
      </TouchableOpacity>
    );
  }

  const dosesAdministradas = detalhes.doses?.filter((d) => d.tomado === 1) ?? [];
  const dosesPerdidas = detalhes.doses?.filter((d) => d.tomado === 0) ?? [];
  const semDados =
    dosesAdministradas.length === 0 &&
    dosesPerdidas.length === 0 &&
    !detalhes.medsFimEstoque?.length &&
    !detalhes.consultas?.length &&
    !detalhes.dosesFuturas?.length &&
    !detalhes.anotacoes?.length;

  return (
    <SafeAreaView edges={['left', 'right', 'bottom']} style={styles.conteiner}>
      <ScrollView>
        <Calendar
          onDayPress={aoSelecionarDia}
          onMonthChange={aoMudarMes}
          dayComponent={DiaPersonalizado}
          theme={{
            calendarBackground: '#fff',
            textSectionTitleColor: '#2196F3',
            monthTextColor: '#212121',
            arrowColor: '#2196F3',
          }}
        />

        <View style={styles.legenda}>
          <LegendaItem cor={cores.verde} texto="Doses administradas" />
          <LegendaItem cor={cores.vermelho} texto="Doses perdidas" />
          <LegendaItem cor={cores.rosa} texto="Fim de estoque do medicamento" />
          <LegendaItem cor={cores.azul} texto="Consulta médica" />
          <LegendaItem cor={cores.roxo} texto="Anotações" />
          <LegendaItem cor={cores.cinza} texto="Dose futura prevista" />
        </View>

        {diaSelecionado && (
          <View style={styles.detalhe}>
            <Text style={styles.detalheTitulo}>
              {new Date(diaSelecionado + 'T12:00:00').toLocaleDateString('pt-BR', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
              })}
            </Text>

            {semDados && (
              <Text style={styles.semDados}>Nenhuma informação para este dia.</Text>
            )}

            {dosesAdministradas.length > 0 && (
              <>
                <Text style={[styles.detalheTitulo, styles.secaoMargemSuperior]}>Doses administradas</Text>
                {dosesAdministradas.map((d) => (
                  <TouchableOpacity
                    key={d.id}
                    style={styles.detalheItem}
                    activeOpacity={0.7}
                    onPress={() => aoPressionarDose(d.medicamento_id, d.nome, d.dosagem)}
                  >
                    <View style={[styles.ponto, { backgroundColor: cores.verde }]} />
                    <Text style={styles.detalheTexto}>
                      {d.nome} {d.dosagem} — {d.horario_previsto}
                    </Text>
                  </TouchableOpacity>
                ))}
              </>
            )}

            {dosesPerdidas.length > 0 && (
              <>
                <Text style={[styles.detalheTitulo, styles.secaoMargemSuperior]}>Doses perdidas</Text>
                {dosesPerdidas.map((d) => (
                  <TouchableOpacity
                    key={d.id}
                    style={styles.detalheItem}
                    activeOpacity={0.7}
                    onPress={() => aoPressionarDose(d.medicamento_id, d.nome, d.dosagem)}
                  >
                    <View style={[styles.ponto, { backgroundColor: cores.vermelho }]} />
                    <Text style={styles.detalheTexto}>
                      {d.nome} {d.dosagem} — {d.horario_previsto}
                    </Text>
                  </TouchableOpacity>
                ))}
              </>
            )}

            {detalhes.medsFimEstoque?.length > 0 && (
              <>
                <Text style={[styles.detalheTitulo, styles.secaoMargemSuperior]}>Fim de estoque do medicamento</Text>
                {detalhes.medsFimEstoque.map((m) => (
                  <View key={m.id} style={styles.detalheItem}>
                    <View style={[styles.ponto, { backgroundColor: cores.rosa }]} />
                    <Text style={styles.detalheTexto}>
                      {m.nome} {m.dosagem} — {m.estoque} un. restantes
                    </Text>
                  </View>
                ))}
              </>
            )}

            {detalhes.consultas?.length > 0 && (
              <>
                <Text style={[styles.detalheTitulo, styles.secaoMargemSuperior]}>Consultas</Text>
                {detalhes.consultas.map((c) => (
                  <View key={c.id} style={styles.detalheItem}>
                    <View style={[styles.ponto, { backgroundColor: cores.azul }]} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.detalheTexto}>
                        {c.medico}{c.especialidade ? ` — ${c.especialidade}` : ''}
                      </Text>
                      <Text style={[styles.detalheTexto, { color: '#757575', fontSize: 12 }]}>
                        {formatarDataHoraBr(c.data_hora)}
                      </Text>
                    </View>
                  </View>
                ))}
              </>
            )}

            {detalhes.anotacoes?.length > 0 && (
              <>
                <Text style={[styles.detalheTitulo, styles.secaoMargemSuperior]}>Anotações</Text>
                {detalhes.anotacoes.map((a) => (
                  <TouchableOpacity
                    key={a.id}
                    style={styles.detalheItem}
                    activeOpacity={0.7}
                    onPress={() => navigation.navigate('Anotações', { abrirAnotacaoId: a.id })}
                  >
                    <View style={[styles.ponto, { backgroundColor: cores.roxo }]} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.detalheTexto}>{a.titulo}</Text>
                      {!!a.descricao && (
                        <Text style={[styles.detalheTexto, { color: '#757575', fontSize: 12 }]}>
                          {a.descricao}
                        </Text>
                      )}
                    </View>
                  </TouchableOpacity>
                ))}
              </>
            )}

            {detalhes.dosesFuturas?.length > 0 && (
              <>
                <Text style={[styles.detalheTitulo, styles.secaoMargemSuperior]}>Doses futuras</Text>
                {detalhes.dosesFuturas.map((d) => (
                  <View key={d.id} style={styles.detalheItem}>
                    <View style={[styles.ponto, { backgroundColor: cores.cinza }]} />
                    <Text style={styles.detalheTexto}>
                      {d.nome} {d.dosagem} — {d.horario_previsto}
                    </Text>
                  </View>
                ))}
              </>
            )}
          </View>
        )}
      </ScrollView>

      <ModalEditarDoseDia
        visivel={modalEditarVisivel}
        medicamento={medicamentoEditando}
        doses={dosesEditando}
        data={diaSelecionado ?? ''}
        aoFechar={() => setModalEditarVisivel(false)}
        aoSalvar={aoSalvarDoses}
      />
    </SafeAreaView>
  );
}

function LegendaItem({ cor, texto }) {
  return (
    <View style={styles.legendaItem}>
      <View style={[styles.legendaPonto, { backgroundColor: cor }]} />
      <Text style={styles.legendaTexto}>{texto}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  conteiner: { flex: 1, backgroundColor: '#F5F5F5' },
  diaRecipiente: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    paddingVertical: 3,
    paddingHorizontal: 2,
    minHeight: 40,
    borderRadius: 8,
  },
  diaSelecionado: {
    backgroundColor: '#E3F2FD',
  },
  diaNumero: {
    fontSize: 13,
    color: '#212121',
    marginTop: 2,
  },
  diaDesabilitado: { color: '#BDBDBD' },
  diaHoje: { fontWeight: 'bold', color: '#2196F3' },
  legenda: {
    backgroundColor: '#fff',
    margin: 12,
    borderRadius: 12,
    padding: 14,
  },
  legendaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 4,
  },
  legendaPonto: {
    width: 14,
    height: 14,
    borderRadius: 7,
    marginRight: 8,
  },
  legendaTexto: { fontSize: 13, color: '#424242' },
  detalhe: {
    backgroundColor: '#fff',
    margin: 12,
    borderRadius: 12,
    padding: 16,
  },
  detalheTitulo: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#212121',
    marginBottom: 10,
    textTransform: 'capitalize',
  },
  secaoMargemSuperior: { marginTop: 12 },
  detalheItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 4,
  },
  ponto: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 8,
  },
  detalheTexto: { fontSize: 13, color: '#424242' },
  semDados: { fontSize: 13, color: '#9E9E9E', fontStyle: 'italic' },
});
