// src/screens/ConsultaAvaliacao.js
import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  Dimensions,
  Platform,
  StatusBar,
  Modal,
  RefreshControl,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from './AuthContext';
import api from '../services/api'; // IMPORTANDO O MESMO SERVICE DO CONSULTA.JS

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Função para determinar a cor da borda baseada na avaliação
const getBorderColorByRating = (media) => {
  if (!media || media === 0) return '#9e9e9e';
  if (media < 3) return '#f44336';
  if (media < 4) return '#ff9800';
  if (media < 5) return '#2196f3';
  return '#4caf50';
};

// Função para obter a cor de fundo do card baseada na avaliação
const getCardBackgroundColor = (media) => {
  if (!media || media === 0) return 'rgba(158, 158, 158, 0.25)';
  if (media < 3) return 'rgba(244, 67, 54, 0.25)';
  if (media < 4) return 'rgba(255, 152, 0, 0.25)';
  if (media < 5) return 'rgba(33, 150, 243, 0.25)';
  return 'rgba(76, 175, 80, 0.25)';
};

// Função para obter a cor do texto do cabeçalho
const getHeaderTextColor = (media) => {
  if (!media || media === 0) return '#757575';
  if (media < 3) return '#c62828';
  if (media < 4) return '#e65100';
  if (media < 5) return '#1565c0';
  return '#2e7d32';
};

// Função para obter o status baseado na avaliação
const getRatingStatus = (media) => {
  if (!media || media === 0) return { text: 'Sem avaliação', color: '#9e9e9e' };
  if (media < 3) return { text: 'Ruim', color: '#f44336' };
  if (media < 4) return { text: 'Regular', color: '#ff9800' };
  if (media < 5) return { text: 'Bom', color: '#2196f3' };
  return { text: 'Excelente', color: '#4caf50' };
};

// Componente de estrelas
const RatingStars = ({ rating, size = 20 }) => {
  const fullStars = Math.floor(rating);
  
  return (
    <View style={styles.starsContainer}>
      {[...Array(5)].map((_, i) => (
        <Icon
          key={i}
          name={i < fullStars ? 'star' : 'star-border'}
          size={size}
          color="#000000"
          style={{ opacity: i < fullStars ? 1 : 0.5 }}
        />
      ))}
      <Text style={styles.ratingText}>({rating.toFixed(1)})</Text>
    </View>
  );
};

// Componente de barra de progresso
const ProgressBar = ({ progress, color }) => {
  return (
    <View style={styles.progressBarContainer}>
      <View style={[styles.progressBarFill, { width: `${progress}%`, backgroundColor: color }]} />
    </View>
  );
};

// Componente de distribuição de notas
const NotaDistributionBar = ({ nota, count, total }) => {
  const percentage = total > 0 ? (count / total) * 100 : 0;
  
  const getBarColor = (notaValue) => {
    if (notaValue === 5) return '#4caf50';
    if (notaValue === 4) return '#2196f3';
    if (notaValue === 3) return '#ff9800';
    if (notaValue === 2) return '#f44336';
    if (notaValue === 1) return '#f44336';
    return '#9e9e9e';
  };
  
  return (
    <View style={styles.distributionRow}>
      <View style={styles.distributionLabel}>
        <Text style={styles.distributionNota}>{nota}</Text>
        <Icon name="star" size={16} color="#000000" />
      </View>
      <View style={styles.distributionBarContainer}>
        <ProgressBar progress={percentage} color={getBarColor(nota)} />
      </View>
      <Text style={styles.distributionCount}>{count} ({percentage.toFixed(1)}%)</Text>
    </View>
  );
};

function ConsultaAvaliacao() {
  const navigation = useNavigation();
  const { getToken, logout, user } = useAuth(); // ADICIONADO 'user'
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [showCustomAlert, setShowCustomAlert] = useState(false);
  const [customAlertMessage, setCustomAlertMessage] = useState("");
  const [dados, setDados] = useState({
    totalProtocolos: 0,
    protocolosConcluidos: 0,
    percentualConcluidos: 0,
    mediaAvaliacoes: 0,
    distribuicaoNotas: {},
    bairros: [],
  });

  // ADICIONADO: Verificação de perfil ADMIN
  useEffect(() => {
    if (!user || user.perfil !== 'ADMIN') {
      console.log('🔒 Acesso negado: usuário não é ADMIN');
      navigation.reset({
        index: 0,
        routes: [{ name: 'Login' }],
      });
    }
  }, [user, navigation]);

  const fetchDashboardData = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError(null);
    
    try {
      const token = getToken ? getToken() : null;
      
      console.log('🔍 Buscando dados do dashboard de avaliações...');
      
      // Usando o mesmo padrão do Consulta.js
      const response = await api.get('/admin/avaliacoes/dashboard', {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {}
      });
      
      console.log('✅ Dados do dashboard recebidos:', response.data);
      
      if (response.data.error) {
        throw new Error(response.data.error);
      }
      
      setDados(response.data);
    } catch (err) {
      console.error('❌ Erro ao carregar dashboard:', err);
      
      let errorMsg = "Erro ao carregar dados de avaliações";
      
      if (err.response?.status === 401 || err.response?.status === 403) {
        errorMsg = "Sessão expirada. Faça login novamente.";
        if (logout) logout();
      } else if (err.message === "Network Error") {
        errorMsg = "Erro de conexão. Verifique se o backend está rodando.";
      } else if (err.response?.data) {
        errorMsg = typeof err.response.data === 'string' ? err.response.data : err.response.data.message || errorMsg;
      } else {
        errorMsg = err.message || errorMsg;
      }
      
      setError(errorMsg);
      setCustomAlertMessage(errorMsg);
      setShowCustomAlert(true);
    } finally {
      if (showLoading) setLoading(false);
    }
  }, [getToken, logout]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchDashboardData(false);
    setRefreshing(false);
  }, [fetchDashboardData]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const borderColor = getBorderColorByRating(dados.mediaAvaliacoes);
  const headerBackgroundColor = getCardBackgroundColor(dados.mediaAvaliacoes);
  const ratingStatus = getRatingStatus(dados.mediaAvaliacoes);

  if (loading) {
    return (
      <LinearGradient colors={['#E3F2FD', '#BBDEFB']} style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#1976D2" />
      </LinearGradient>
    );
  }

  return (
    <LinearGradient colors={['#E3F2FD', '#BBDEFB']} style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#E3F2FD" />
      <ScrollView 
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={["#1976D2"]} />
        }
      >
        {/* Título */}
        <View style={styles.titleContainer}>
          <Icon name="assessment" size={40} color="#0D47A1" />
          <Text style={styles.title}>Consulta de Avaliações</Text>
          <Text style={styles.subtitle}>Análise de satisfação e desempenho por bairro</Text>
        </View>

        {/* Card Principal */}
        <View style={[styles.mainCard, { borderColor: borderColor, borderWidth: 3 }]}>
          {/* Cabeçalho colorido */}
          <View style={[styles.mainCardHeader, { backgroundColor: headerBackgroundColor, borderBottomColor: borderColor }]}>
            <Icon name="analytics" size={24} color="#0D47A1" />
            <Text style={styles.mainCardTitle}>Resumo Geral</Text>
          </View>

          <View style={styles.mainCardContent}>
            {/* Total de Protocolos */}
            <View style={styles.statBox}>
              <Text style={styles.statNumber}>{dados.totalProtocolos}</Text>
              <Text style={styles.statLabel}>Total de Protocolos</Text>
              <View style={styles.concluidosContainer}>
                <Icon name="check-circle" size={20} color="#4caf50" />
                <Text style={styles.concluidosText}>
                  {dados.protocolosConcluidos} concluídos ({dados.percentualConcluidos}%)
                </Text>
              </View>
            </View>

            {/* Média */}
            <View style={styles.statBox}>
              <Text style={styles.mediaNumber}>{dados.mediaAvaliacoes.toFixed(1)}</Text>
              <RatingStars rating={dados.mediaAvaliacoes} size={28} />
              <Text style={[styles.statusText, { color: '#000000' }]}>{ratingStatus.text}</Text>
            </View>

            {/* Status */}
            <View style={styles.statBox}>
              <View style={[styles.statusBadge, { backgroundColor: `${ratingStatus.color}20`, borderColor: `${ratingStatus.color}80` }]}>
                <Icon name="trending-up" size={20} color={ratingStatus.color} />
                <Text style={[styles.statusBadgeText, { color: ratingStatus.color }]}>{ratingStatus.text}</Text>
              </View>
              <Text style={styles.statusDescription}>Classificação geral do atendimento</Text>
            </View>

            {/* Divisor */}
            <View style={styles.divider} />

            {/* Distribuição das Avaliações */}
            <Text style={styles.distributionTitle}>Distribuição das Avaliações</Text>
            {[5, 4, 3, 2, 1].map((nota) => {
              const count = dados.distribuicaoNotas[nota] || 0;
              const totalAvaliacoes = Object.values(dados.distribuicaoNotas).reduce((a, b) => a + b, 0);
              return (
                <NotaDistributionBar
                  key={nota}
                  nota={nota}
                  count={count}
                  total={totalAvaliacoes}
                />
              );
            })}
          </View>
        </View>

        {/* Desempenho por Bairro */}
        <View style={styles.bairrosHeader}>
          <Icon name="location-on" size={24} color="#0D47A1" />
          <Text style={styles.bairrosTitle}>Desempenho por Bairro</Text>
        </View>

        <View style={styles.bairrosGrid}>
          {dados.bairros && dados.bairros.length > 0 ? (
            dados.bairros.map((bairro, index) => {
              const mediaValue = parseFloat(bairro.mediaAvaliacao) || 0;
              const bairroBorderColor = getBorderColorByRating(mediaValue);
              const bairroCardBackground = getCardBackgroundColor(mediaValue);
              const bairroRatingStatus = getRatingStatus(mediaValue);
              const headerTextColor = getHeaderTextColor(mediaValue);
              
              return (
                <View key={index} style={[styles.bairroCard, { borderColor: bairroBorderColor, borderWidth: 2 }]}>
                  <View style={[styles.bairroCardHeader, { backgroundColor: bairroCardBackground, borderBottomColor: bairroBorderColor }]}>
                    <Icon name="location-on" size={20} color={headerTextColor} />
                    <Text style={[styles.bairroNome, { color: headerTextColor }]}>{bairro.nome}</Text>
                  </View>
                  
                  <View style={styles.bairroCardContent}>
                    <View style={styles.bairroStats}>
                      <View style={styles.bairroStatRow}>
                        <Text style={styles.bairroStatLabel}>Protocolos:</Text>
                        <Text style={styles.bairroStatValue}>{bairro.total}</Text>
                      </View>
                      <View style={styles.bairroStatRow}>
                        <Text style={styles.bairroStatLabel}>Concluídos:</Text>
                        <Text style={styles.bairroStatValue}>{bairro.concluidos} ({bairro.percentualConcluidos}%)</Text>
                      </View>
                      <ProgressBar progress={bairro.percentualConcluidos} color="#4caf50" />
                    </View>
                    
                    <View style={styles.bairroDivider} />
                    
                    <View style={styles.bairroAvaliacaoContainer}>
                      {bairro.totalAvaliacoes > 0 ? (
                        <>
                          <RatingStars rating={mediaValue} size={18} />
                          <Text style={[styles.bairroStatus, { color: '#000000' }]}>{bairroRatingStatus.text}</Text>
                          <Text style={styles.bairroTotalAvaliacoes}>({bairro.totalAvaliacoes} avaliações)</Text>
                        </>
                      ) : (
                        <View style={styles.semAvaliacaoContainer}>
                          <Icon name="chat-bubble-outline" size={20} color="#9e9e9e" />
                          <Text style={styles.semAvaliacaoText}>Sem avaliações</Text>
                        </View>
                      )}
                    </View>
                  </View>
                </View>
              );
            })
          ) : (
            <View style={styles.noDataCard}>
              <Text style={styles.noDataText}>Nenhum dado de bairro encontrado</Text>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Modal de Alerta Customizado - Mesmo padrão do Consulta.js */}
      <Modal visible={showCustomAlert} transparent animationType="fade">
        <View style={styles.customAlertOverlay}>
          <View style={styles.customAlertContent}>
            <View style={styles.customAlertIcon}>
              <Icon name="error" size={60} color="#f44336" />
            </View>
            <Text style={styles.customAlertTitle}>Atenção</Text>
            <Text style={styles.customAlertMessage}>{customAlertMessage}</Text>
            <TouchableOpacity 
              style={styles.customAlertButton}
              onPress={() => setShowCustomAlert(false)}
            >
              <Text style={styles.customAlertButtonText}>OK</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    paddingBottom: 40,
  },
  titleContainer: {
    alignItems: 'center',
    marginBottom: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#0D47A1',
    marginTop: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginTop: 4,
  },
  mainCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    marginBottom: 24,
    overflow: 'hidden',
  },
  mainCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 2,
  },
  mainCardTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#0D47A1',
    marginLeft: 8,
  },
  mainCardContent: {
    padding: 16,
  },
  statBox: {
    alignItems: 'center',
    marginBottom: 20,
  },
  statNumber: {
    fontSize: 48,
    fontWeight: '700',
    color: '#1976D2',
  },
  statLabel: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
  },
  concluidosContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  concluidosText: {
    fontSize: 12,
    color: '#666',
    marginLeft: 4,
  },
  mediaNumber: {
    fontSize: 48,
    fontWeight: '700',
    color: '#000000',
  },
  starsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 8,
    gap: 4,
  },
  ratingText: {
    fontSize: 12,
    color: '#666',
    marginLeft: 8,
  },
  statusText: {
    fontSize: 14,
    fontWeight: '500',
    marginTop: 4,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 24,
    borderWidth: 1,
  },
  statusBadgeText: {
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  statusDescription: {
    fontSize: 12,
    color: '#666',
    marginTop: 8,
  },
  divider: {
    height: 1,
    backgroundColor: '#E0E0E0',
    marginVertical: 16,
  },
  distributionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#0D47A1',
    marginBottom: 12,
  },
  distributionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  distributionLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    width: 60,
  },
  distributionNota: {
    fontSize: 14,
    fontWeight: '500',
    marginRight: 4,
  },
  distributionBarContainer: {
    flex: 1,
    marginHorizontal: 8,
  },
  progressBarContainer: {
    height: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.1)',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  distributionCount: {
    fontSize: 12,
    color: '#666',
    width: 80,
    textAlign: 'right',
  },
  bairrosHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  bairrosTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#0D47A1',
    marginLeft: 8,
  },
  bairrosGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  bairroCard: {
    width: (SCREEN_WIDTH - 32) / 2 - 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    marginBottom: 16,
    overflow: 'hidden',
  },
  bairroCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderBottomWidth: 2,
  },
  bairroNome: {
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 6,
    flex: 1,
  },
  bairroCardContent: {
    padding: 12,
  },
  bairroStats: {
    marginBottom: 12,
  },
  bairroStatRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  bairroStatLabel: {
    fontSize: 12,
    color: '#666',
  },
  bairroStatValue: {
    fontSize: 12,
    fontWeight: '500',
    color: '#333',
  },
  bairroDivider: {
    height: 1,
    backgroundColor: '#E0E0E0',
    marginVertical: 12,
  },
  bairroAvaliacaoContainer: {
    alignItems: 'center',
  },
  bairroStatus: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 4,
  },
  bairroTotalAvaliacoes: {
    fontSize: 10,
    color: '#666',
    marginTop: 2,
  },
  semAvaliacaoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  semAvaliacaoText: {
    fontSize: 12,
    color: '#666',
    marginLeft: 4,
  },
  noDataCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    width: '100%',
  },
  noDataText: {
    fontSize: 14,
    color: '#666',
  },
  customAlertOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    alignItems: "center",
    justifyContent: "center",
  },
  customAlertContent: {
    backgroundColor: "#FFF",
    borderRadius: 20,
    padding: 24,
    width: SCREEN_WIDTH * 0.8,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  customAlertIcon: {
    marginBottom: 16,
  },
  customAlertTitle: {
    fontSize: 24,
    fontWeight: "bold",
    marginBottom: 12,
    color: "#0D47A1",
  },
  customAlertMessage: {
    fontSize: 16,
    color: "#333",
    textAlign: "center",
    marginBottom: 24,
    lineHeight: 22,
  },
  customAlertButton: {
    paddingHorizontal: 30,
    paddingVertical: 12,
    borderRadius: 10,
    width: "100%",
    alignItems: "center",
    backgroundColor: "#1976D2",
  },
  customAlertButtonText: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "bold",
  },
});

export default ConsultaAvaliacao;