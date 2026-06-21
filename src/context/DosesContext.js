import React, { createContext, useContext, useState, useCallback } from 'react';
import {
  obterMedicamentosHoje,
  registrarDose as dbRegistrarDose,
  registrarDosePerdidaExplicita,
  verificarDoseDuplicada,
  obterDosesHoje,
  obterHistoricoMes,
  obterConsultasMes,
  obterEstoqueZeroMes,
  obterDosesFuturasProximosDias,
  obterAnotacoesMes,
} from '../storage/database';
import { obterDataAtualLocal } from '../utils/datas';

const contextoDoses = createContext(null);

export function provedorDoses({ children }) {
  const [medicamentosHoje, setMedicamentosHoje] = useState([]);
  const [dosesHoje, setDosesHoje] = useState([]);
  const [dadosCalendario, setDadosCalendario] = useState({});
  const [carregando, setCarregando] = useState(false);

  const carregarMedicamentosHoje = useCallback(async () => {
    setCarregando(true);
    try {
      const meds = await obterMedicamentosHoje();
      const hoje = obterDataAtualLocal();
      const doses = await obterDosesHoje(hoje);

      const medicamentosComStatus = meds.map((med) => {
        const horarios = JSON.parse(med.horarios || '[]');
        const dosesTomadas = doses.filter((d) => d.medicamento_id === med.id && d.tomado === 1);
        const dosesPuladas = doses.filter((d) => d.medicamento_id === med.id && d.tomado === 0);
        const horariosTomados = dosesTomadas.map((d) => d.horario_previsto);
        const horariosPulados = dosesPuladas.map((d) => d.horario_previsto);

        return {
          ...med,
          horarios,
          horariosTomados,
          horariosPulados,
          estoqueBaixo: med.estoque <= med.estoque_minimo,
        };
      });

      setMedicamentosHoje(medicamentosComStatus);
      setDosesHoje(doses);
    } finally {
      setCarregando(false);
    }
  }, []);

  const registrarDose = useCallback(async (medicamentoId, horarioPrevisto) => {
    const hoje = obterDataAtualLocal();
    const duplicada = await verificarDoseDuplicada(medicamentoId, horarioPrevisto, hoje);

    if (duplicada) {
      return { sucesso: false, mensagem: 'Dose já registrada para este horário.' };
    }

    await dbRegistrarDose(medicamentoId, horarioPrevisto);
    await carregarMedicamentosHoje();
    return { sucesso: true };
  }, [carregarMedicamentosHoje]);

  const pularDose = useCallback(async (medicamentoId, horarioPrevisto) => {
    const hoje = obterDataAtualLocal();
    const duplicada = await verificarDoseDuplicada(medicamentoId, horarioPrevisto, hoje);
    if (duplicada) return { sucesso: false };
    await registrarDosePerdidaExplicita(medicamentoId, horarioPrevisto);
    await carregarMedicamentosHoje();
    return { sucesso: true };
  }, [carregarMedicamentosHoje]);

  const carregarDadosCalendario = useCallback(async (ano, mes) => {
    const [historico, consultas, estoqueZero, dosesFuturas, anotacoes] = await Promise.all([
      obterHistoricoMes(ano, mes),
      obterConsultasMes(ano, mes),
      obterEstoqueZeroMes(ano, mes),
      obterDosesFuturasProximosDias(),
      obterAnotacoesMes(ano, mes),
    ]);

    const porDia = {};
    const criarRegistroDia = () => ({ tomadas: 0, perdidas: 0, temConsulta: false, estoqueZero: false, doseFutura: false, temAnotacao: false });

    historico.forEach(({ data, tomado }) => {
      if (!porDia[data]) porDia[data] = criarRegistroDia();
      if (tomado) porDia[data].tomadas += 1;
      else porDia[data].perdidas += 1;
    });

    consultas.forEach(({ data }) => {
      if (!porDia[data]) porDia[data] = criarRegistroDia();
      porDia[data].temConsulta = true;
    });

    estoqueZero.forEach(({ data }) => {
      if (!porDia[data]) porDia[data] = criarRegistroDia();
      porDia[data].estoqueZero = true;
    });

    dosesFuturas.forEach(({ data }) => {
      if (!porDia[data]) porDia[data] = criarRegistroDia();
      porDia[data].doseFutura = true;
    });

    anotacoes.forEach(({ data }) => {
      if (!porDia[data]) porDia[data] = criarRegistroDia();
      porDia[data].temAnotacao = true;
    });

    setDadosCalendario(porDia);
  }, []);

  return (
    <contextoDoses.Provider
      value={{
        medicamentosHoje,
        dosesHoje,
        dadosCalendario,
        carregando,
        registrarDose,
        pularDose,
        carregarMedicamentosHoje,
        carregarDadosCalendario,
      }}
    >
      {children}
    </contextoDoses.Provider>
  );
}

export function useDoses() {
  const contexto = useContext(contextoDoses);
  if (!contexto) throw new Error('useDoses deve ser usado dentro de provedorDoses');
  return contexto;
}
