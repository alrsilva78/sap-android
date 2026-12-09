// src/screens/RankingDemandas.js - VERSÃO SEM DEPENDÊNCIAS EXTERNAS
import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  Dimensions,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';

const { width, height } = Dimensions.get('window');

const CORES_RANKING = ['#FFD700', '#C0C0C0', '#CD7F32'];

const RankingDemandas = ({ dados, onRefresh, loading }) => {
  const [dadosProcessados, setDadosProcessados] = useState(null);
  const [selectedBairro, setSelectedBairro] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);

  const processarRanking = useCallback((data) => {
    if (!data?.regioes || data.regioes.length === 0) return null;

    const porTotal = [...data.regioes]
      .sort((a, b) => b.total - a.total)
      .map((bairro, index) => ({
        ...bairro,
        rank: index + 1,
        medalha: index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : null,
      }));

    const porPendencia = [...data.regioes]
      .map(bairro => ({
        ...bairro,
        taxaPendencia: bairro.pendentes ? ((bairro.pendentes / bairro.total) * 100).toFixed(1) : 0,
      }))
      .sort((a, b) => b.taxaPendencia - a.taxaPendencia)
      .slice(0, 5);

    const topProblemas = data.regioes
      .map(bairro => {
        const tipos = Object.entries(bairro.tipos || {})
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([tipo, qtd]) => ({ tipo, qtd }));
        
        return {
          nome: bairro.nome,
          topProblemas: tipos,
          total: bairro.total,
          percentualConclusao: bairro.percentualConclusao || 0,
        };
      })
      .sort((a, b) => b.total - a.total)
      .slice(0, 6);

    const totalGeral = data.totalGeral;
    const mediaConclusao = (data.regioes.reduce((acc, r) => acc + (r.percentualConclusao || 0), 0) / data.regioes.length).toFixed(1);
    const bairrosCriticos = data.regioes.filter(r => (r.pendentes / r.total) > 0.5).length;

    return {
      rankingTotal: porTotal,
      rankingPendencia: porPendencia,
      topProblemas,
      estatisticas: {
        totalGeral,
        mediaConclusao,
        bairrosCriticos,
        totalBairros: data.regioes.length,
      },
    };
  }, []);

  useEffect(() => {
    if (dados) {
      const processado = processarRanking(dados);
      setDadosProcessados(processado);
    }
  }, [dados, processarRanking]);

  const getConclusaoColor = (percentual) => {
    if (percentual >= 70) return '#4CAF50';
    if (percentual >= 30) return '#FF9800';
    return '#f44336';
  };

  const getStatusConfig = (taxaPendencia) => {
    if (taxaPendencia > 70) return { label: 'Crítico', color: '#f44336', bgColor: '#FFEBEE' };
    if (taxaPendencia > 40) return { label: 'Atenção', color: '#FF9800', bgColor: '#FFF3E0' };
    return { label: 'OK', color: '#4CAF50', bgColor: '#E8F5E9' };
  };

  if (loading && !dadosProcessados) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#1976D2" />
        <Text style={styles.loadingText}>Carregando ranking...</Text>
      </View>
    );
  }

  if (!dadosProcessados) {
    return (
      <View style={styles.emptyContainer}>
        <Icon name="bar-chart" size={48} color="#BBDEFB" />
        <Text style={styles.emptyText}>Nenhum dado disponível</Text>
        <TouchableOpacity style={styles.retryButton} onPress={onRefresh}>
          <Icon name="refresh" size={20} color="#FFF" />
          <Text style={styles.retryButtonText}>Recarregar</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView showsVerticalScrollIndicator={false}>
      {/* Cards de Estatísticas */}
      <View style={styles.statsGrid}>
        <View style={[styles.statCard, { backgroundColor: '#1976D2' }]}>
          <Text style={styles.statValue}>{dadosProcessados.estatisticas.totalGeral?.toLocaleString() || 0}</Text>
          <Text style={styles.statLabel}>Total de Solicitações</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: '#00A859' }]}>
          <Text style={styles.statValue}>{dadosProcessados.estatisticas.mediaConclusao}%</Text>
          <Text style={styles.statLabel}>Média de Conclusão</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: '#FF9800' }]}>
          <Text style={styles.statValue}>{dadosProcessados.estatisticas.bairrosCriticos}</Text>
          <Text style={styles.statLabel}>Bairros Críticos</Text>
          <Text style={styles.statCaption}>(+50% pendente)</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: '#9C27B0' }]}>
          <Text style={styles.statValue}>{dadosProcessados.estatisticas.totalBairros}</Text>
          <Text style={styles.statLabel}>Bairros Atendidos</Text>
        </View>
      </View>

      {/* Ranking TOP 5 Mais Solicitações */}
      <Text style={styles.sectionTitle}>
        <Icon name="emoji-events" size={20} color="#FFD700" /> 🏆 TOP 5 Bairros com Mais Solicitações
      </Text>
      
      <View style={styles.table}>
        <View style={styles.tableHeader}>
          <Text style={[styles.tableHeaderCell, styles.colPosicao]}>Pos</Text>
          <Text style={[styles.tableHeaderCell, styles.colBairro]}>Bairro</Text>
          <Text style={[styles.tableHeaderCell, styles.colTotal]}>Total</Text>
          <Text style={[styles.tableHeaderCell, styles.colTaxa]}>%</Text>
        </View>
        
        {dadosProcessados.rankingTotal.slice(0, 5).map((bairro, idx) => (
          <TouchableOpacity 
            key={bairro.nome} 
            style={[styles.tableRow, idx % 2 === 0 ? styles.rowEven : styles.rowOdd]} 
            onPress={() => { setSelectedBairro(bairro); setModalVisible(true); }}
          >
            <Text style={[styles.tableCell, styles.colPosicao, styles.medalha]}>{bairro.medalha || `#${bairro.rank}`}</Text>
            <Text style={[styles.tableCell, styles.colBairro, styles.bairroNome]}>{bairro.nome}</Text>
            <Text style={[styles.tableCell, styles.colTotal, styles.totalChip]}>{bairro.total}</Text>
            <View style={[styles.tableCell, styles.colTaxa]}>
              <View style={[styles.taxaChip, { backgroundColor: getConclusaoColor(bairro.percentualConclusao) + '20' }]}>
                <Text style={[styles.taxaText, { color: getConclusaoColor(bairro.percentualConclusao) }]}>{bairro.percentualConclusao}%</Text>
              </View>
            </View>
          </TouchableOpacity>
        ))}
      </View>

      {/* Ranking TOP 5 Maior Pendência */}
      <Text style={styles.sectionTitle}>
        <Icon name="warning" size={20} color="#FF9800" /> ⚠️ TOP 5 Bairros com Maior Taxa de Pendência
      </Text>

      <View style={styles.table}>
        <View style={styles.tableHeader}>
          <Text style={[styles.tableHeaderCell, styles.colBairro]}>Bairro</Text>
          <Text style={[styles.tableHeaderCell, styles.colTotal]}>Total</Text>
          <Text style={[styles.tableHeaderCell, styles.colPendentes]}>Pend.</Text>
          <Text style={[styles.tableHeaderCell, styles.colStatus]}>Status</Text>
        </View>
        
        {dadosProcessados.rankingPendencia.map((bairro, idx) => {
          const status = getStatusConfig(bairro.taxaPendencia);
          return (
            <TouchableOpacity 
              key={bairro.nome} 
              style={[styles.tableRow, idx % 2 === 0 ? styles.rowEven : styles.rowOdd]} 
              onPress={() => { setSelectedBairro(bairro); setModalVisible(true); }}
            >
              <Text style={[styles.tableCell, styles.colBairro, styles.bairroNome]}>{bairro.nome}</Text>
              <Text style={[styles.tableCell, styles.colTotal, styles.totalChip]}>{bairro.total}</Text>
              <Text style={[styles.tableCell, styles.colPendentes, styles.pendenteChip]}>{bairro.pendentes}</Text>
              <View style={[styles.tableCell, styles.colStatus]}>
                <View style={[styles.statusChip, { backgroundColor: status.bgColor }]}>
                  <Text style={[styles.statusText, { color: status.color }]}>{status.label}</Text>
                </View>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Top Problemas por Bairro */}
      <Text style={styles.sectionTitle}>
        <Icon name="location-city" size={20} color="#1976D2" /> 📊 Top 3 Problemas por Bairro
      </Text>

      <View style={styles.problemasGrid}>
        {dadosProcessados.topProblemas.map((bairro, idx) => (
          <TouchableOpacity 
            key={idx} 
            style={styles.problemaCard} 
            onPress={() => { setSelectedBairro(bairro); setModalVisible(true); }}
          >
            <View style={styles.problemaCardHeader}>
              <Icon name="location-on" size={18} color="#FF9800" />
              <Text style={styles.problemaCardTitle}>{bairro.nome}</Text>
            </View>
            {bairro.topProblemas.map((problema, pIdx) => (
              <View key={pIdx} style={styles.problemaItem}>
                <Text style={styles.problemaTipo}>{pIdx === 0 ? '🔴' : pIdx === 1 ? '🟡' : '🟢'} {problema.tipo}</Text>
                <View style={styles.problemaQtdChip}>
                  <Text style={styles.problemaQtdText}>{problema.qtd}</Text>
                </View>
              </View>
            ))}
            <View style={styles.problemaCardFooter}>
              <Text style={styles.problemaTotal}>Total: {bairro.total}</Text>
              <View style={[styles.conclusaoChip, { borderColor: getConclusaoColor(bairro.percentualConclusao) }]}>
                <Text style={[styles.conclusaoText, { color: getConclusaoColor(bairro.percentualConclusao) }]}>{bairro.percentualConclusao}%</Text>
              </View>
            </View>
          </TouchableOpacity>
        ))}
      </View>

      {/* Modal de Detalhes */}
      <Modal visible={modalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{selectedBairro?.nome}</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Icon name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>
            <ScrollView>
              <View style={styles.modalSection}>
                <Text style={styles.modalSectionTitle}>Estatísticas</Text>
                <View style={styles.modalStatsRow}>
                  <View style={styles.modalStat}>
                    <Text style={styles.modalStatValue}>{selectedBairro?.total || 0}</Text>
                    <Text style={styles.modalStatLabel}>Total</Text>
                  </View>
                  <View style={styles.modalStat}>
                    <Text style={styles.modalStatValue}>{selectedBairro?.concluidos || 0}</Text>
                    <Text style={styles.modalStatLabel}>Concluídos</Text>
                  </View>
                  <View style={styles.modalStat}>
                    <Text style={styles.modalStatValue}>{selectedBairro?.pendentes || 0}</Text>
                    <Text style={styles.modalStatLabel}>Pendentes</Text>
                  </View>
                </View>
              </View>
            </ScrollView>
            <TouchableOpacity style={styles.modalCloseButton} onPress={() => setModalVisible(false)}>
              <Text style={styles.modalCloseButtonText}>Fechar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  loadingContainer: { padding: 40, alignItems: 'center' },
  loadingText: { marginTop: 12, color: '#1565C0' },
  emptyContainer: { alignItems: 'center', padding: 40 },
  emptyText: { marginTop: 12, color: '#999' },
  retryButton: { flexDirection: 'row', backgroundColor: '#1976D2', paddingHorizontal: 20, paddingVertical: 12, borderRadius: 8, marginTop: 16, gap: 8 },
  retryButtonText: { color: '#FFF', fontWeight: 'bold' },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 20, marginHorizontal: -6 },
  statCard: { width: '50%', paddingHorizontal: 6, marginBottom: 12, borderRadius: 16, padding: 16, alignItems: 'center' },
  statValue: { fontSize: 24, fontWeight: 'bold', color: '#FFF' },
  statLabel: { fontSize: 11, color: 'rgba(255,255,255,0.9)', marginTop: 4, textAlign: 'center' },
  statCaption: { fontSize: 9, color: 'rgba(255,255,255,0.7)', marginTop: 2 },
  sectionTitle: { fontSize: 16, fontWeight: 'bold', color: '#0D47A1', marginBottom: 12, marginTop: 16 },
  table: { backgroundColor: '#FFF', borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(21,101,192,0.1)', marginBottom: 16 },
  tableHeader: { flexDirection: 'row', backgroundColor: '#E3F2FD', paddingVertical: 10, paddingHorizontal: 8 },
  tableHeaderCell: { fontSize: 11, fontWeight: 'bold', color: '#0D47A1' },
  tableRow: { flexDirection: 'row', paddingVertical: 10, paddingHorizontal: 8 },
  rowEven: { backgroundColor: '#FFF' },
  rowOdd: { backgroundColor: 'rgba(227,242,253,0.3)' },
  tableCell: { fontSize: 12 },
  colPosicao: { width: 45 },
  colBairro: { flex: 2 },
  colTotal: { width: 55, textAlign: 'center' },
  colTaxa: { width: 55, alignItems: 'center' },
  colPendentes: { width: 55, textAlign: 'center' },
  colStatus: { width: 70, alignItems: 'center' },
  medalha: { fontSize: 18 },
  bairroNome: { fontWeight: 'bold', color: '#0D47A1' },
  totalChip: { backgroundColor: '#1976D2', color: '#FFF', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 12, textAlign: 'center', fontSize: 11, fontWeight: 'bold', overflow: 'hidden' },
  pendenteChip: { backgroundColor: '#FF9800', color: '#FFF', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 12, textAlign: 'center', fontSize: 11, fontWeight: 'bold', overflow: 'hidden' },
  taxaChip: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 12 },
  taxaText: { fontSize: 11, fontWeight: 'bold' },
  statusChip: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
  statusText: { fontSize: 10, fontWeight: 'bold' },
  problemasGrid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6 },
  problemaCard: { width: '50%', paddingHorizontal: 6, marginBottom: 12, backgroundColor: 'rgba(227,242,253,0.3)', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: 'rgba(21,101,192,0.1)' },
  problemaCardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  problemaCardTitle: { fontSize: 13, fontWeight: 'bold', color: '#0D47A1', marginLeft: 6 },
  problemaItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#FFF', padding: 8, borderRadius: 8, marginBottom: 6 },
  problemaTipo: { fontSize: 11 },
  problemaQtdChip: { backgroundColor: 'rgba(25,118,210,0.1)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 12 },
  problemaQtdText: { fontSize: 10, color: '#1976D2', fontWeight: 'bold' },
  problemaCardFooter: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: 'rgba(21,101,192,0.1)' },
  problemaTotal: { fontSize: 10, color: '#666' },
  conclusaoChip: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 12, borderWidth: 1 },
  conclusaoText: { fontSize: 10, fontWeight: 'bold' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#FFF', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, maxHeight: height * 0.8 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: '#0D47A1' },
  modalSection: { marginBottom: 20 },
  modalSectionTitle: { fontSize: 14, fontWeight: 'bold', color: '#1976D2', marginBottom: 12 },
  modalStatsRow: { flexDirection: 'row', justifyContent: 'space-around' },
  modalStat: { alignItems: 'center' },
  modalStatValue: { fontSize: 20, fontWeight: 'bold', color: '#0D47A1' },
  modalStatLabel: { fontSize: 10, color: '#666', marginTop: 4 },
  modalCloseButton: { backgroundColor: '#1976D2', paddingVertical: 12, borderRadius: 8, alignItems: 'center', marginTop: 8 },
  modalCloseButtonText: { color: '#FFF', fontSize: 16, fontWeight: 'bold' },
});

export default RankingDemandas;