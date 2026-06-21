import React, { useRef, useCallback, useEffect } from 'react';
import { View, Text, FlatList, StyleSheet } from 'react-native';

const alturaItem = 52;
const espacamentoVertical = alturaItem * 2;
const alturaTambor = alturaItem * 5;
const repeticoes = 200;

const tamanhoHora = 24;
const tamanhoMinuto = 60;
const inicioHora = Math.floor(repeticoes / 2) * tamanhoHora;
const inicioMinuto = Math.floor(repeticoes / 2) * tamanhoMinuto;

const dadosHoras = Array.from({ length: tamanhoHora * repeticoes }, (_, i) => ({
  chave: String(i),
  texto: String(i % tamanhoHora).padStart(2, '0'),
}));
const dadosMinutos = Array.from({ length: tamanhoMinuto * repeticoes }, (_, i) => ({
  chave: String(i),
  texto: String(i % tamanhoMinuto).padStart(2, '0'),
}));

function offsetParaIndice(i) {
  return i * alturaItem;
}

function getItemLayout(_, i) {
  return { length: alturaItem, offset: espacamentoVertical + i * alturaItem, index: i };
}

const renderItem = ({ item }) => (
  <View style={styles.item}>
    <Text style={styles.itemTexto}>{item.texto}</Text>
  </View>
);

function ColunaRolete({ dados, tamanho, inicio, indice, aoMudar }) {
  const refLista = useRef(null);
  const indiceAtualRef = useRef(indice);

  useEffect(() => {
    if (indice !== indiceAtualRef.current) {
      indiceAtualRef.current = indice;
      refLista.current?.scrollToOffset({
        offset: offsetParaIndice(inicio + indice),
        animated: false,
      });
    }
  }, [indice, inicio]);

  const aoLayout = useCallback(() => {
    indiceAtualRef.current = indice;
    refLista.current?.scrollToOffset({
      offset: offsetParaIndice(inicio + indice),
      animated: false,
    });
  }, [inicio, indice]);

  const aoParar = useCallback(
    (e) => {
      const y = e.nativeEvent.contentOffset.y;
      const i = Math.max(0, Math.round(y / alturaItem));
      const valor = i % tamanho;
      const indiceCentral = inicio + valor;

      indiceAtualRef.current = valor;

      if (i !== indiceCentral) {
        refLista.current?.scrollToOffset({
          offset: offsetParaIndice(indiceCentral),
          animated: false,
        });
      }

      aoMudar(valor);
    },
    [tamanho, inicio, aoMudar],
  );

  return (
    <FlatList
      ref={refLista}
      data={dados}
      renderItem={renderItem}
      keyExtractor={(item) => item.chave}
      getItemLayout={getItemLayout}
      snapToInterval={alturaItem}
      decelerationRate="fast"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.colunaConteudo}
      onMomentumScrollEnd={aoParar}
      onLayout={aoLayout}
      style={styles.coluna}
      windowSize={5}
      maxToRenderPerBatch={20}
      removeClippedSubviews
    />
  );
}

export default function SeletorHorario({ hora, minuto, aoMudarHora, aoMudarMinuto }) {
  return (
    <View style={styles.recipiente}>
      <View style={styles.colunas}>
        <ColunaRolete
          dados={dadosHoras}
          tamanho={tamanhoHora}
          inicio={inicioHora}
          indice={hora}
          aoMudar={aoMudarHora}
        />
        <Text style={styles.separador}>:</Text>
        <ColunaRolete
          dados={dadosMinutos}
          tamanho={tamanhoMinuto}
          inicio={inicioMinuto}
          indice={minuto}
          aoMudar={aoMudarMinuto}
        />
      </View>

      <View style={styles.linhaSelecaoSuperior} pointerEvents="none" />
      <View style={styles.linhaSelecaoInferior} pointerEvents="none" />
      <View style={styles.fadeSuperior} pointerEvents="none" />
      <View style={styles.fadeInferior} pointerEvents="none" />
    </View>
  );
}

const styles = StyleSheet.create({
  recipiente: {
    height: alturaTambor,
    overflow: 'hidden',
    position: 'relative',
  },
  colunas: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: alturaTambor,
  },
  coluna: {
    width: 80,
    height: alturaTambor,
  },
  colunaConteudo: {
    paddingVertical: espacamentoVertical,
  },
  item: {
    height: alturaItem,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemTexto: {
    fontSize: 28,
    fontWeight: '300',
    color: '#212121',
    letterSpacing: 1,
  },
  separador: {
    fontSize: 30,
    fontWeight: '300',
    color: '#212121',
    marginHorizontal: 4,
    marginBottom: 4,
  },
  linhaSelecaoSuperior: {
    position: 'absolute',
    top: espacamentoVertical,
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: '#BDBDBD',
    zIndex: 2,
  },
  linhaSelecaoInferior: {
    position: 'absolute',
    top: espacamentoVertical + alturaItem,
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: '#BDBDBD',
    zIndex: 2,
  },
  fadeSuperior: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: espacamentoVertical,
    backgroundColor: 'rgba(255,255,255,0.82)',
    zIndex: 1,
  },
  fadeInferior: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: espacamentoVertical,
    backgroundColor: 'rgba(255,255,255,0.82)',
    zIndex: 1,
  },
});
