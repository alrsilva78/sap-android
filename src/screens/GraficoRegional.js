// src/screens/GraficoRegional.js - CORREÇÃO DO HOOK CONDICIONAL
import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  ActivityIndicator,
  RefreshControl,
  Modal,
  Platform,
  StatusBar,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from './AuthContext';
import api from '../services/api';
import RankingDemandas from './RankingDemandas';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Cores baseadas no tema original
const CORES = {
  primary: '#1976D2',
  primaryLight: '#42A5F5',
  primaryDark: '#1565C0',
  secondary: '#00A859',
  secondaryLight: '#4CD98C',
  secondaryDark: '#008040',
  warning: '#FF9800',
  warningLight: '#FFB74D',
  warningDark: '#F57C00',
  info: '#9C27B0',
  infoLight: '#BA68C8',
  infoDark: '#7B1FA2',
  error: '#F44336',
  errorLight: '#ff7961',
  errorDark: '#d32f2f',
  white: '#FFFFFF',
  black: '#000000',
  gray: '#4A5568',
  lightGray: '#E3F2FD',
  border: 'rgba(21, 101, 192, 0.1)',
};

const CORES_TIPOS = {
  'iluminacao': '#FF6B6B',
  'iluminacao publica': '#FF6B6B',
  'iluminacao pública': '#FF6B6B',
  'asfalto': '#4ECDC4',
  'tapa_buraco': '#45B7D1',
  'tapa buraco': '#45B7D1',
  'coleta_lixo': '#96CEB4',
  'coleta de lixo': '#96CEB4',
  'saneamento': '#FFEAA7',
  'poda': '#9C27B0',
  'default': '#DFE6E9'
};

const getCorTipo = (tipo) => {
  const tipoLower = tipo?.toLowerCase() || '';
  for (const [key, color] of Object.entries(CORES_TIPOS)) {
    if (tipoLower.includes(key.toLowerCase()) || key.toLowerCase().includes(tipoLower)) {
      return color;
    }
  }
  return CORES_TIPOS.default;
};

// Dados em cache
let dadosCache = {
  data: null,
  timestamp: null,
  timeout: 30000,
};

// Componente de Toast visual (movido para fora como componente independente)
const VisualToast = ({ visible, message, type, onHide }) => {
  useEffect(() => {
    if (visible) {
      const timer = setTimeout(() => {
        if (onHide) onHide();
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [visible, onHide]);
  
  if (!visible) return null;
  
  const bgColor = type === 'success' ? '#4CAF50' : type === 'error' ? '#F44336' : type === 'warning' ? '#FF9800' : '#1976D2';
  
  return (
    <View style={[styles.toastContainer, { backgroundColor: bgColor }]}>
      <Text style={styles.toastText}>{message}</Text>
    </View>
  );
};

const InitialLoading = () => (
  <LinearGradient colors={['#E3F2FD', '#BBDEFB']} style={styles.loadingContainer}>
    <ActivityIndicator size="large" color={CORES.primary} />
    <Text style={styles.loadingText}>Carregando Dashboard Regional...</Text>
  </LinearGradient>
);

// Componente de barra customizado
const CustomBarChart = ({ data }) => {
  const maxValue = Math.max(...data.map(d => Math.max(d.total, d.concluidos)), 1);
  
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={true}>
      <View style={styles.customChartContainer}>
        {data.map((item, index) => (
          <View key={index} style={styles.barGroup}>
            <Text style={styles.barLabel} numberOfLines={2}>
              {item.nome.length > 12 ? item.nome.substring(0, 10) + '...' : item.nome}
            </Text>
            <View style={styles.barsContainer}>
              <View style={styles.barWrapper}>
                <View 
                  style={[
                    styles.bar, 
                    { 
                      height: (item.total / maxValue) * 120,
                      backgroundColor: CORES.primary
                    }
                  ]} 
                />
                <Text style={styles.barValue}>{item.total}</Text>
                <Text style={styles.barTitle}>Total</Text>
              </View>
              <View style={styles.barWrapper}>
                <View 
                  style={[
                    styles.bar, 
                    { 
                      height: (item.concluidos / maxValue) * 120,
                      backgroundColor: CORES.secondary
                    }
                  ]} 
                />
                <Text style={styles.barValue}>{item.concluidos}</Text>
                <Text style={styles.barTitle}>Concl.</Text>
              </View>
            </View>
          </View>
        ))}
      </View>
    </ScrollView>
  );
};

const GraficoRegional = () => {
  const navigation = useNavigation();
  const { user } = useAuth(); // ADICIONADO 'user'
  const [abaAtiva, setAbaAtiva] = useState(0);
  const [dados, setDados] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [bairroExpandido, setBairroExpandido] = useState(null);
  const [showAlert, setShowAlert] = useState(false);
  const [alertMessage, setAlertMessage] = useState('');
  const [toast, setToast] = useState({ visible: false, message: '', type: 'info' });
  const [statusMessage, setStatusMessage] = useState('');
  
  const isMounted = useRef(true);
  const loadingRef = useRef(false);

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

  // Função para mostrar toast visual
  const showToast = useCallback((message, type = 'info') => {
    setToast({ visible: true, message, type });
  }, []);

  // Função para mostrar status na tela
  const setStatus = useCallback((message, isError = false) => {
    setStatusMessage(message);
    showToast(message, isError ? 'error' : 'info');
    console.log(message);
  }, [showToast]);

  const handleGoBack = useCallback(() => {
    navigation.goBack();
  }, [navigation]);

  const handleSessionExpired = useCallback(() => {
    setStatus('❌ Sessão expirada! Faça login novamente.', true);
    setAlertMessage('Sua sessão expirou. Por favor, faça login novamente.');
    setShowAlert(true);
    setTimeout(() => {
      navigation.reset({
        index: 0,
        routes: [{ name: 'Login' }],
      });
    }, 2000);
  }, [navigation, setStatus]);

  const carregarDados = useCallback(async (forceRefresh = false) => {
    // Verificar cache
    if (!forceRefresh && dadosCache.data && dadosCache.timestamp && 
        (Date.now() - dadosCache.timestamp) < dadosCache.timeout) {
      setStatus('📦 Usando dados em cache', false);
      if (isMounted.current && !dados) {
        setDados(dadosCache.data);
        setLoading(false);
      }
      return;
    }

    if (loadingRef.current) {
      setStatus('⏳ Carregamento em andamento...', false);
      return;
    }

    if (forceRefresh) {
      setRefreshing(true);
      setStatus('🔄 Atualizando dados...', false);
    } else if (!dados) {
      setLoading(true);
    }
    
    loadingRef.current = true;
    setError(null);
    setStatus('🔍 Buscando token de autenticação...', false);
    
    try {
      const token = await AsyncStorage.getItem('@admin_token');
      
      setStatus(`🔑 Token ${token ? '✅ ENCONTRADO' : '❌ NÃO ENCONTRADO'}`, !token);
      
      if (!token) {
        setStatus('❌ Token não encontrado! Faça login novamente.', true);
        setAlertMessage('Token não encontrado. Por favor, faça login novamente.');
        setShowAlert(true);
        setTimeout(() => {
          navigation.reset({
            index: 0,
            routes: [{ name: 'Login' }],
          });
        }, 2000);
        return;
      }
      
      const url = '/api/dashboard/dados-regionais';
      setStatus(`📡 Conectando ao servidor: ${url}`, false);
      
      const response = await api.get(url, {
        headers: { 
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      setStatus(`✅ Servidor respondeu! Status: ${response.status}`, false);
      
      if (response.data) {
        const data = response.data;
        const numRegioes = data.regioes?.length || 0;
        const totalGeral = data.totalGeral || 0;
        
        setStatus(`📊 Dados carregados: ${numRegioes} regiões, ${totalGeral} solicitações`, false);
        
        dadosCache.data = data;
        dadosCache.timestamp = Date.now();
        
        if (isMounted.current) {
          setDados(data);
          setError(null);
        }
      } else {
        throw new Error("Resposta vazia do servidor");
      }
      
    } catch (err) {
      let errorMsg = "Erro ao carregar dados";
      
      if (err.response?.status === 401) {
        errorMsg = "❌ Token inválido ou expirado (401)";
        setStatus(errorMsg, true);
        setAlertMessage('Sessão expirada. Faça login novamente.');
        setShowAlert(true);
        setTimeout(() => {
          navigation.reset({
            index: 0,
            routes: [{ name: 'Login' }],
          });
        }, 2000);
      } else if (err.response?.status === 403) {
        errorMsg = "❌ Acesso negado! Você não tem permissão de administrador (403)";
        setStatus(errorMsg, true);
        setAlertMessage('Acesso negado. Você não tem permissão de administrador.');
        setShowAlert(true);
      } else if (err.message === "Network Error") {
        errorMsg = "❌ Erro de conexão! Verifique sua internet e se o backend está rodando";
        setStatus(errorMsg, true);
      } else if (err.response?.data?.message) {
        errorMsg = `❌ ${err.response.data.message}`;
        setStatus(errorMsg, true);
      } else if (err.response?.data?.error) {
        errorMsg = `❌ ${err.response.data.error}`;
        setStatus(errorMsg, true);
      } else {
        errorMsg = `❌ ${err.message}`;
        setStatus(errorMsg, true);
      }
      
      if (isMounted.current) {
        setError(errorMsg);
        setAlertMessage(errorMsg);
        setShowAlert(true);
      }
    } finally {
      loadingRef.current = false;
      if (isMounted.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [dados, navigation, setStatus]);

  const handleRefresh = useCallback(() => {
    carregarDados(true);
  }, [carregarDados]);

  const dadosGraficoBarras = React.useMemo(() => {
    if (!dados?.regioes) return [];
    return dados.regioes.map(regiao => ({
      nome: regiao.nome,
      total: regiao.total || 0,
      concluidos: regiao.concluidos || 0,
    }));
  }, [dados]);

  const dadosTabela = React.useMemo(() => {
    if (!dados?.regioes || !dados?.totalGeral) return [];
    return dados.regioes.map(regiao => ({
      nome: regiao.nome,
      total: regiao.total,
      concluidos: regiao.concluidos || 0,
      pendentes: regiao.pendentes || 0,
      percentualConclusao: regiao.percentualConclusao || 0,
      percentualDoTotal: ((regiao.total / dados.totalGeral) * 100).toFixed(1),
      tipos: regiao.tipos || {},
    }));
  }, [dados]);

  // useEffect principal - TODOS OS HOOKS SÃO CHAMADOS ANTES DE QUALQUER RETURN
  useEffect(() => {
    isMounted.current = true;
    setStatus('🚀 Iniciando Dashboard Regional...', false);
    
    if (dadosCache.data && dadosCache.timestamp && 
        (Date.now() - dadosCache.timestamp) < dadosCache.timeout) {
      setStatus('📦 Usando dados em cache', false);
      setDados(dadosCache.data);
      setLoading(false);
    } else {
      carregarDados();
    }
    
    return () => {
      isMounted.current = false;
    };
  }, [carregarDados, setStatus]);

  // Renderizar gráfico de barras
  const renderBarChart = () => {
    if (dadosGraficoBarras.length === 0) {
      return (
        <View style={styles.noDataContainer}>
          <Icon name="bar-chart" size={48} color="#BBDEFB" />
          <Text style={styles.noDataText}>Nenhum dado para exibir no gráfico</Text>
          <Text style={styles.noDataSubText}>Clique em atualizar para recarregar</Text>
        </View>
      );
    }

    return (
      <View style={styles.chartContainer}>
        <Text style={styles.chartTitle}>📊 Total de Solicitações vs Concluídos por Bairro</Text>
        <CustomBarChart data={dadosGraficoBarras} />
        <View style={styles.legendContainer}>
          <View style={styles.legendItem}>
            <View style={[styles.legendColor, { backgroundColor: CORES.primary }]} />
            <Text style={styles.legendText}>Total de Solicitações</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendColor, { backgroundColor: CORES.secondary }]} />
            <Text style={styles.legendText}>Concluídos</Text>
          </View>
        </View>
      </View>
    );
  };

  // Renderizar tabela de detalhamento
  const renderTabelaDetalhamento = () => {
    if (dadosTabela.length === 0) {
      return (
        <View style={styles.noDataContainer}>
          <Icon name="format-list-bulleted" size={48} color="#BBDEFB" />
          <Text style={styles.noDataText}>Nenhuma solicitação encontrada</Text>
          <Text style={styles.noDataSubText}>Clique em atualizar para recarregar</Text>
        </View>
      );
    }

    return (
      <View>
        <Text style={styles.sectionTitle}>📋 Detalhamento de Solicitações por Bairro</Text>
        
        <ScrollView horizontal showsHorizontalScrollIndicator={true}>
          <View>
            <View style={styles.tableHeader}>
              <Text style={[styles.tableHeaderCell, { width: 120 }]}>Bairro</Text>
              <Text style={[styles.tableHeaderCell, { width: 70, textAlign: 'center' }]}>Total</Text>
              <Text style={[styles.tableHeaderCell, { width: 80, textAlign: 'center' }]}>Concluídos</Text>
              <Text style={[styles.tableHeaderCell, { width: 80, textAlign: 'center' }]}>Pendentes</Text>
              <Text style={[styles.tableHeaderCell, { width: 80, textAlign: 'center' }]}>% Conclusão</Text>
              <Text style={[styles.tableHeaderCell, { width: 80, textAlign: 'center' }]}>% do Total</Text>
            </View>
            
            {dadosTabela.map((bairro, idx) => (
              <TouchableOpacity 
                key={idx} 
                style={[styles.tableRow, idx % 2 === 0 ? styles.tableRowEven : styles.tableRowOdd]}
                onPress={() => setBairroExpandido(bairroExpandido === bairro.nome ? null : bairro.nome)}
                activeOpacity={0.7}
              >
                <View style={[styles.tableCell, { width: 120, flexDirection: 'row', alignItems: 'center' }]}>
                  <Icon name="location-on" size={16} color={CORES.warning} />
                  <Text style={styles.bairroNomeCell} numberOfLines={2}>{bairro.nome}</Text>
                </View>
                <Text style={[styles.tableCell, { width: 70, textAlign: 'center', fontWeight: 'bold', color: CORES.primary }]}>
                  {bairro.total}
                </Text>
                <Text style={[styles.tableCell, { width: 80, textAlign: 'center', color: CORES.secondary }]}>
                  {bairro.concluidos}
                </Text>
                <Text style={[styles.tableCell, { width: 80, textAlign: 'center', color: CORES.warning }]}>
                  {bairro.pendentes}
                </Text>
                <Text style={[styles.tableCell, { width: 80, textAlign: 'center' }]}>
                  {bairro.percentualConclusao}%
                </Text>
                <Text style={[styles.tableCell, { width: 80, textAlign: 'center' }]}>
                  {bairro.percentualDoTotal}%
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
        
        <View style={styles.accordionContainer}>
          <Text style={styles.accordionTitle}>📊 Detalhes por Tipo de Serviço (expandir cada bairro)</Text>
          {dadosTabela.map((bairro, idx) => (
            <View key={idx} style={styles.accordion}>
              <TouchableOpacity 
                style={styles.accordionHeader}
                onPress={() => setBairroExpandido(bairroExpandido === bairro.nome ? null : bairro.nome)}
                activeOpacity={0.7}
              >
                <Icon name="location-on" size={20} color={CORES.warning} />
                <Text style={styles.accordionTitleText}>{bairro.nome}</Text>
                <View style={styles.accordionChips}>
                  <View style={[styles.chipSmall, { backgroundColor: CORES.primary }]}>
                    <Text style={styles.chipSmallText}>Total: {bairro.total}</Text>
                  </View>
                  <View style={[styles.chipSmall, { backgroundColor: CORES.secondary }]}>
                    <Text style={styles.chipSmallText}>✓ {bairro.concluidos}</Text>
                  </View>
                </View>
                <Icon 
                  name={bairroExpandido === bairro.nome ? 'expand-less' : 'expand-more'} 
                  size={24} 
                  color={CORES.primary} 
                />
              </TouchableOpacity>
              
              {bairroExpandido === bairro.nome && (
                <View style={styles.accordionContent}>
                  <View style={styles.tiposGrid}>
                    {Object.entries(bairro.tipos).map(([tipo, qtd]) => (
                      <View 
                        key={tipo} 
                        style={[styles.tipoCard, { backgroundColor: getCorTipo(tipo) + '20', borderColor: getCorTipo(tipo) }]}
                      >
                        <Text style={styles.tipoName}>{tipo}</Text>
                        <Text style={styles.tipoQtd}>{qtd}</Text>
                        <Text style={styles.tipoPercent}>
                          {((qtd / bairro.total) * 100).toFixed(1)}% do bairro
                        </Text>
                      </View>
                    ))}
                    {Object.keys(bairro.tipos).length === 0 && (
                      <Text style={styles.noTiposText}>Nenhuma solicitação registrada</Text>
                    )}
                  </View>
                </View>
              )}
            </View>
          ))}
        </View>
      </View>
    );
  };

  // Renderizar cards de resumo
  const renderSummaryCards = () => {
    const maiorDemanda = dados?.regioes?.reduce((max, r) => Math.max(max, r.total), 0) || 0;
    const bairroMaiorDemanda = dados?.regioes?.find(r => r.total === maiorDemanda)?.nome || '-';
    
    return (
      <View style={styles.cardsContainer}>
        <View style={[styles.card, { backgroundColor: CORES.primary }]}>
          <Text style={styles.cardNumber}>{dados?.totalGeral?.toLocaleString() || 0}</Text>
          <Text style={styles.cardLabel}>Total de Solicitações</Text>
        </View>
        
        <View style={[styles.card, { backgroundColor: CORES.secondary }]}>
          <Text style={styles.cardNumber}>{dados?.regioes?.length || 0}</Text>
          <Text style={styles.cardLabel}>Bairros/Distritos</Text>
        </View>
        
        <View style={[styles.card, { backgroundColor: CORES.warning }]}>
          <Text style={styles.cardNumber}>{maiorDemanda}</Text>
          <Text style={styles.cardLabel}>Maior Demanda</Text>
          <Text style={styles.cardSubtext}>{bairroMaiorDemanda}</Text>
        </View>
        
        <View style={[styles.card, { backgroundColor: CORES.info }]}>
          <Text style={styles.cardNumber}>{dados?.totalConcluidos?.toLocaleString() || 0}</Text>
          <Text style={styles.cardLabel}>Total Concluídos</Text>
          <Text style={styles.cardSubtext}>{dados?.percentualGeralConclusao || 0}% do total</Text>
        </View>
      </View>
    );
  };

  // Renderizar abas
  const renderTabs = () => (
    <View style={styles.tabsContainer}>
      <TouchableOpacity 
        style={[styles.tab, abaAtiva === 0 && styles.tabActive]} 
        onPress={() => setAbaAtiva(0)}
        activeOpacity={0.7}
      >
        <Icon name="bar-chart" size={20} color={abaAtiva === 0 ? CORES.primary : CORES.gray} />
        <Text style={[styles.tabText, abaAtiva === 0 && styles.tabTextActive]}>Gráfico</Text>
      </TouchableOpacity>
      
      <TouchableOpacity 
        style={[styles.tab, abaAtiva === 1 && styles.tabActive]} 
        onPress={() => setAbaAtiva(1)}
        activeOpacity={0.7}
      >
        <Icon name="format-list-bulleted" size={20} color={abaAtiva === 1 ? CORES.primary : CORES.gray} />
        <Text style={[styles.tabText, abaAtiva === 1 && styles.tabTextActive]}>Detalhes</Text>
      </TouchableOpacity>
      
      <TouchableOpacity 
        style={[styles.tab, abaAtiva === 2 && styles.tabActive]} 
        onPress={() => setAbaAtiva(2)}
        activeOpacity={0.7}
      >
        <Icon name="emoji-events" size={20} color={abaAtiva === 2 ? CORES.primary : CORES.gray} />
        <Text style={[styles.tabText, abaAtiva === 2 && styles.tabTextActive]}>Ranking</Text>
      </TouchableOpacity>
    </View>
  );

  // TODOS OS RETURNS SÃO APÓS TODOS OS HOOKS
  if (loading && !dados) {
    return <InitialLoading />;
  }

  if (error && !dados) {
    return (
      <LinearGradient colors={['#E3F2FD', '#BBDEFB']} style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor="#E3F2FD" />
        <View style={styles.errorContainer}>
          <Icon name="error-outline" size={80} color={CORES.error} />
          <Text style={styles.errorTitle}>❌ Erro ao carregar dados</Text>
          <Text style={styles.errorMessage}>{error}</Text>
          <View style={styles.errorButtons}>
            <TouchableOpacity style={styles.retryButton} onPress={handleRefresh}>
              <Icon name="refresh" size={20} color="#FFF" />
              <Text style={styles.retryButtonText}>Tentar novamente</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.backButton} onPress={handleGoBack}>
              <Icon name="arrow-back" size={20} color={CORES.primary} />
              <Text style={styles.backButtonText}>Voltar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </LinearGradient>
    );
  }

  if (!dados || !dados.regioes || dados.regioes.length === 0) {
    return (
      <LinearGradient colors={['#E3F2FD', '#BBDEFB']} style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor="#E3F2FD" />
        <View style={styles.emptyContainer}>
          <Icon name="info-outline" size={80} color={CORES.warning} />
          <Text style={styles.emptyTitle}>📭 Nenhuma solicitação encontrada</Text>
          <Text style={styles.emptyMessage}>Não há dados para exibir no dashboard</Text>
          <Text style={styles.emptySubMessage}>Verifique se o backend está rodando e se há solicitações cadastradas</Text>
          <View style={styles.errorButtons}>
            <TouchableOpacity style={styles.retryButton} onPress={handleRefresh}>
              <Icon name="refresh" size={20} color="#FFF" />
              <Text style={styles.retryButtonText}>Atualizar</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.backButton} onPress={handleGoBack}>
              <Icon name="arrow-back" size={20} color={CORES.primary} />
              <Text style={styles.backButtonText}>Voltar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </LinearGradient>
    );
  }

  return (
    <LinearGradient colors={['#E3F2FD', '#BBDEFB']} style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#E3F2FD" />
      
      <View style={styles.header}>
        <TouchableOpacity onPress={handleGoBack} style={styles.backButtonHeader} activeOpacity={0.7}>
          <Icon name="arrow-back" size={24} color={CORES.primaryDark} />
          <Text style={styles.backButtonHeaderText}>Voltar</Text>
        </TouchableOpacity>
        
        <Text style={styles.headerTitle}>📊 Dashboard Regional - Belford Roxo</Text>
        
        <TouchableOpacity onPress={handleRefresh} style={styles.refreshButton} disabled={refreshing} activeOpacity={0.7}>
          {refreshing ? (
            <ActivityIndicator size="small" color={CORES.primary} />
          ) : (
            <Icon name="refresh" size={24} color={CORES.primary} />
          )}
        </TouchableOpacity>
      </View>
      
      {/* Status Message Bar */}
      {statusMessage ? (
        <View style={[styles.statusBar, { backgroundColor: statusMessage.includes('❌') ? '#FFEBEE' : '#E8F5E9' }]}>
          <Text style={[styles.statusText, { color: statusMessage.includes('❌') ? '#F44336' : '#4CAF50' }]}>
            {statusMessage}
          </Text>
        </View>
      ) : null}
      
      <ScrollView 
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={[CORES.primary]} />
        }
      >
        {renderSummaryCards()}
        {renderTabs()}
        
        <View style={styles.tabContent}>
          {abaAtiva === 0 && renderBarChart()}
          {abaAtiva === 1 && renderTabelaDetalhamento()}
          {abaAtiva === 2 && (
            <RankingDemandas 
              dados={dados}
              onRefresh={handleRefresh}
              loading={loading || refreshing}
            />
          )}
        </View>
      </ScrollView>
      
      {/* Modal de Alerta */}
      <Modal visible={showAlert} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Icon name="error" size={60} color={CORES.error} />
            <Text style={styles.modalTitle}>Atenção</Text>
            <Text style={styles.modalMessage}>{alertMessage}</Text>
            <TouchableOpacity 
              style={styles.modalButton}
              onPress={() => {
                setShowAlert(false);
                if (alertMessage.includes('sessão') || alertMessage.includes('token') || alertMessage.includes('permissão')) {
                  navigation.reset({
                    index: 0,
                    routes: [{ name: 'Login' }],
                  });
                }
              }}
            >
              <Text style={styles.modalButtonText}>OK</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      
      {/* Toast Visual */}
      <VisualToast 
        visible={toast.visible} 
        message={toast.message} 
        type={toast.type} 
        onHide={() => setToast({ visible: false, message: '', type: 'info' })}
      />
    </LinearGradient>
  );
};

// Styles
const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 14,
    color: CORES.primary,
    fontWeight: '500',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    paddingBottom: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderBottomWidth: 1,
    borderBottomColor: CORES.border,
  },
  backButtonHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  backButtonHeaderText: {
    color: CORES.primaryDark,
    fontWeight: '500',
    marginLeft: 4,
  },
  headerTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
    color: CORES.warningDark,
  },
  refreshButton: {
    padding: 8,
  },
  statusBar: {
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 8,
    padding: 10,
    borderRadius: 8,
  },
  statusText: {
    fontSize: 12,
    textAlign: 'center',
  },
  cardsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginTop: 16,
    marginBottom: 24,
  },
  card: {
    width: (SCREEN_WIDTH - 32) / 2 - 8,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  cardNumber: {
    fontSize: 32,
    fontWeight: 'bold',
    color: CORES.white,
  },
  cardLabel: {
    fontSize: 12,
    color: CORES.white,
    opacity: 0.9,
    marginTop: 4,
  },
  cardSubtext: {
    fontSize: 10,
    color: CORES.white,
    opacity: 0.8,
    marginTop: 2,
  },
  tabsContainer: {
    flexDirection: 'row',
    backgroundColor: CORES.white,
    borderRadius: 12,
    marginBottom: 16,
    padding: 4,
    borderWidth: 1,
    borderColor: CORES.border,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8,
  },
  tabActive: {
    backgroundColor: CORES.lightGray,
  },
  tabText: {
    fontSize: 14,
    color: CORES.gray,
    fontWeight: '500',
  },
  tabTextActive: {
    color: CORES.primary,
    fontWeight: '600',
  },
  tabContent: {
    backgroundColor: CORES.white,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: CORES.border,
    marginBottom: 16,
  },
  chartContainer: {
    alignItems: 'center',
  },
  chartTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: CORES.primaryDark,
    marginBottom: 16,
    textAlign: 'center',
  },
  customChartContainer: {
    flexDirection: 'row',
    paddingVertical: 10,
  },
  barGroup: {
    alignItems: 'center',
    width: 80,
    marginHorizontal: 5,
  },
  barLabel: {
    fontSize: 11,
    fontWeight: '500',
    color: CORES.primaryDark,
    textAlign: 'center',
    marginBottom: 8,
  },
  barsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  barWrapper: {
    alignItems: 'center',
    width: 30,
  },
  bar: {
    width: 25,
    minHeight: 4,
    borderRadius: 4,
    marginBottom: 4,
  },
  barValue: {
    fontSize: 10,
    fontWeight: 'bold',
    color: CORES.gray,
  },
  barTitle: {
    fontSize: 9,
    color: CORES.gray,
  },
  legendContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 20,
    gap: 20,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendColor: {
    width: 16,
    height: 16,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 12,
    color: CORES.gray,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: CORES.primaryDark,
    marginBottom: 16,
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: CORES.lightGray,
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 8,
    marginBottom: 4,
  },
  tableHeaderCell: {
    fontWeight: '700',
    color: CORES.primaryDark,
    fontSize: 12,
  },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: CORES.border,
  },
  tableRowEven: {
    backgroundColor: CORES.white,
  },
  tableRowOdd: {
    backgroundColor: 'rgba(227, 242, 253, 0.3)',
  },
  tableCell: {
    fontSize: 12,
    color: CORES.gray,
  },
  bairroNomeCell: {
    fontSize: 12,
    color: CORES.primaryDark,
    fontWeight: '500',
    marginLeft: 4,
    flex: 1,
  },
  accordionContainer: {
    marginTop: 24,
  },
  accordionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: CORES.primaryDark,
    marginBottom: 16,
  },
  accordion: {
    borderWidth: 1,
    borderColor: CORES.border,
    borderRadius: 12,
    marginBottom: 8,
    overflow: 'hidden',
  },
  accordionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: CORES.white,
    gap: 8,
  },
  accordionTitleText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: CORES.primaryDark,
  },
  accordionChips: {
    flexDirection: 'row',
    gap: 4,
  },
  chipSmall: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
  },
  chipSmallText: {
    fontSize: 10,
    color: CORES.white,
    fontWeight: '500',
  },
  accordionContent: {
    padding: 12,
    backgroundColor: 'rgba(227, 242, 253, 0.3)',
    borderTopWidth: 1,
    borderTopColor: CORES.border,
  },
  tiposGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  tipoCard: {
    width: (SCREEN_WIDTH - 80) / 3,
    padding: 12,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
  },
  tipoName: {
    fontSize: 12,
    fontWeight: '500',
    color: CORES.primaryDark,
    textAlign: 'center',
  },
  tipoQtd: {
    fontSize: 24,
    fontWeight: 'bold',
    color: CORES.primaryDark,
    marginVertical: 4,
  },
  tipoPercent: {
    fontSize: 10,
    color: CORES.gray,
  },
  noTiposText: {
    textAlign: 'center',
    color: CORES.gray,
    padding: 16,
  },
  noDataContainer: {
    padding: 40,
    alignItems: 'center',
  },
  noDataText: {
    fontSize: 14,
    color: CORES.gray,
    marginTop: 12,
  },
  noDataSubText: {
    fontSize: 12,
    color: CORES.gray,
    marginTop: 4,
  },
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: CORES.error,
    marginTop: 16,
  },
  errorMessage: {
    fontSize: 14,
    color: CORES.gray,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 24,
  },
  errorButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: CORES.warning,
    marginTop: 16,
  },
  emptyMessage: {
    fontSize: 14,
    color: CORES.gray,
    textAlign: 'center',
    marginTop: 8,
  },
  emptySubMessage: {
    fontSize: 12,
    color: CORES.gray,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 24,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: CORES.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  retryButtonText: {
    color: CORES.white,
    fontSize: 14,
    fontWeight: '600',
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: CORES.primary,
  },
  backButtonText: {
    color: CORES.primary,
    fontSize: 14,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalContent: {
    backgroundColor: CORES.white,
    borderRadius: 20,
    padding: 24,
    width: SCREEN_WIDTH * 0.8,
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: CORES.primaryDark,
    marginTop: 16,
    marginBottom: 12,
  },
  modalMessage: {
    fontSize: 16,
    color: CORES.gray,
    textAlign: 'center',
    marginBottom: 24,
  },
  modalButton: {
    backgroundColor: CORES.primary,
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 12,
    width: '100%',
    alignItems: 'center',
  },
  modalButtonText: {
    color: CORES.white,
    fontSize: 16,
    fontWeight: '600',
  },
  toastContainer: {
    position: 'absolute',
    bottom: 30,
    left: 20,
    right: 20,
    backgroundColor: '#333',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 25,
    alignItems: 'center',
    zIndex: 1000,
  },
  toastText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '500',
    textAlign: 'center',
  },
});

export default GraficoRegional;