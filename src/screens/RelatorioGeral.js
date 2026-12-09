// src/screens/RelatorioGeral.js - COM CALENDÁRIO E EXPORTAÇÃO FUNCIONAL (COM PERMISSÃO)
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
  FlatList,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import DateTimePicker from '@react-native-community/datetimepicker';
import ReactNativeBlobUtil from 'react-native-blob-util';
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

const CORES_GRAFICO = [
  "#1976D2", "#00A859", "#FF9800", "#9C27B0", "#F44336", "#2196F3", "#4CAF50", "#FF5722"
];

// Componente de Toast visual estilizado
const VisualToast = ({ visible, message, type, onHide }) => {
  useEffect(() => {
    if (visible) {
      const timer = setTimeout(() => {
        if (onHide) onHide();
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [visible, onHide]);
  
  if (!visible) return null;
  
  const config = {
    success: { bgColor: '#4CAF50', icon: '✓', iconColor: '#FFF' },
    error: { bgColor: '#F44336', icon: '✗', iconColor: '#FFF' },
    warning: { bgColor: '#FF9800', icon: '⚠', iconColor: '#FFF' },
    info: { bgColor: '#1976D2', icon: 'ℹ', iconColor: '#FFF' }
  };
  
  const { bgColor, icon, iconColor } = config[type] || config.info;
  
  return (
    <View style={[styles.toastContainer, { backgroundColor: bgColor }]}>
      <View style={styles.toastContent}>
        <Text style={[styles.toastIcon, { color: iconColor }]}>{icon}</Text>
        <Text style={[styles.toastText, { color: '#FFF' }]}>{message}</Text>
      </View>
    </View>
  );
};

const getStatusChip = (status) => {
  const statusNormalizado = String(status || "").toLowerCase().trim();
  const statusConfig = {
    "aberto": { color: "#1976D2", label: "Aberto" },
    "em análise": { color: "#FF9800", label: "Em Análise" },
    "em andamento": { color: "#FF9800", label: "Em Andamento" },
    "atendida": { color: "#4CAF50", label: "Atendida" },
    "concluído": { color: "#4CAF50", label: "Concluído" },
    "concluido": { color: "#4CAF50", label: "Concluído" },
    "cancelada": { color: "#F44336", label: "Cancelada" },
    "cancelado": { color: "#F44336", label: "Cancelado" }
  };
  const config = statusConfig[statusNormalizado] || { color: "#9E9E9E", label: status || "Desconhecido" };
  
  return (
    <View style={[styles.statusChip, { backgroundColor: config.color + '20' }]}>
      <Text style={[styles.statusChipText, { color: config.color }]}>{config.label}</Text>
    </View>
  );
};

const formatarDataLocal = (dataISO) => {
  if (!dataISO) return "";
  const data = new Date(dataISO);
  return data.toLocaleString("pt-BR");
};

const getDataFormatada = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const getDataInicioPadrao = () => {
  const date = new Date();
  date.setDate(date.getDate() - 31);
  return getDataFormatada(date);
};

const InitialLoading = () => (
  <LinearGradient colors={['#E3F2FD', '#BBDEFB']} style={styles.loadingContainer}>
    <ActivityIndicator size="large" color={CORES.primary} />
    <Text style={styles.loadingText}>Carregando Relatório Geral...</Text>
  </LinearGradient>
);

// Componente de gráfico de barras customizado
const CustomBarChart = ({ data, color, title }) => {
  if (!data || data.length === 0) {
    return (
      <View style={styles.noDataContainer}>
        <Text style={styles.noDataText}>Sem dados</Text>
      </View>
    );
  }

  const maxValue = Math.max(...data.map(d => d.value), 1);
  const limitedData = data.slice(0, 8);

  return (
    <View style={styles.chartContainer}>
      <Text style={styles.chartTitle}>{title}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={true}>
        <View style={styles.customChartContainer}>
          {limitedData.map((item, index) => {
            const barHeight = (item.value / maxValue) * 120;
            return (
              <View key={index} style={styles.barGroup}>
                <Text style={styles.barLabel} numberOfLines={2}>
                  {item.name.length > 12 ? item.name.substring(0, 10) + '...' : item.name}
                </Text>
                <View style={styles.barWrapper}>
                  <View 
                    style={[
                      styles.bar, 
                      { 
                        height: Math.max(barHeight, 4),
                        backgroundColor: color || CORES.primary
                      }
                    ]} 
                  />
                  <Text style={styles.barValue}>{item.value}</Text>
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
};

// Componente de gráfico de pizza customizado
const CustomPieChart = ({ data }) => {
  if (!data || data.length === 0) {
    return (
      <View style={styles.noDataContainer}>
        <Text style={styles.noDataText}>Sem dados</Text>
      </View>
    );
  }

  const total = data.reduce((sum, item) => sum + item.value, 0);

  return (
    <View style={styles.pieContainer}>
      <View style={styles.pieLegend}>
        {data.map((item, index) => {
          const percentage = ((item.value / total) * 100).toFixed(1);
          return (
            <View key={index} style={styles.legendItem}>
              <View style={[styles.legendColorBox, { backgroundColor: CORES_GRAFICO[index % CORES_GRAFICO.length] }]} />
              <Text style={styles.legendLabel}>{item.name}</Text>
              <Text style={styles.legendPercent}>{percentage}%</Text>
              <Text style={styles.legendValue}>({item.value})</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
};

const RelatorioGeral = () => {
  const navigation = useNavigation();
  const { user } = useAuth(); // ADICIONADO 'user'
  
  // Estados
  const [abaAtiva, setAbaAtiva] = useState(0);
  const [dataInicio, setDataInicio] = useState(getDataInicioPadrao());
  const [dataFim, setDataFim] = useState(getDataFormatada(new Date()));
  const [tipoSelecionado, setTipoSelecionado] = useState("");
  const [statusSelecionado, setStatusSelecionado] = useState("");
  const [bairroSelecionado, setBairroSelecionado] = useState("");
  
  const [solicitacoes, setSolicitacoes] = useState([]);
  const [resumo, setResumo] = useState(null);
  const [tiposDisponiveis, setTiposDisponiveis] = useState([]);
  const [statusDisponiveis, setStatusDisponiveis] = useState([]);
  const [bairrosDisponiveis, setBairrosDisponiveis] = useState([]);
  
  const [loading, setLoading] = useState(false);
  const [exportando, setExportando] = useState(false);
  const [error, setError] = useState(null);
  
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [totalElements, setTotalElements] = useState(0);
  const [sortBy, setSortBy] = useState("dataHora");
  const [sortDir, setSortDir] = useState("desc");
  
  const [dadosRanking, setDadosRanking] = useState(null);
  const [loadingRanking, setLoadingRanking] = useState(false);
  const [toast, setToast] = useState({ visible: false, message: '', type: 'info' });
  const [statusMessage, setStatusMessage] = useState('');
  
  // DatePicker
  const [showDatePicker, setShowDatePicker] = useState({ field: null, show: false });
  
  // Modals
  const [showTipoModal, setShowTipoModal] = useState(false);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [showBairroModal, setShowBairroModal] = useState(false);
  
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

  // Funções auxiliares
  const showToast = useCallback((message, type = 'info') => {
    setToast({ visible: true, message, type });
  }, []);

  const setStatus = useCallback((message, isError = false) => {
    setStatusMessage(message);
    showToast(message, isError ? 'error' : 'info');
  }, [showToast]);

  const handleGoBack = useCallback(() => {
    navigation.goBack();
  }, [navigation]);

  const handleSessionExpired = useCallback(() => {
    setStatus('❌ Sessão expirada! Faça login novamente.', true);
    setTimeout(() => {
      navigation.reset({
        index: 0,
        routes: [{ name: 'Login' }],
      });
    }, 2000);
  }, [navigation, setStatus]);

  const getToken = useCallback(async () => {
    const token = await AsyncStorage.getItem('@admin_token');
    if (!token) {
      setStatus('❌ Token não encontrado!', true);
      handleSessionExpired();
      return null;
    }
    return token;
  }, [handleSessionExpired, setStatus]);

  // Carregar filtros
  const carregarFiltros = useCallback(async () => {
    try {
      setStatus('🔍 Carregando filtros...', false);
      
      const token = await getToken();
      if (!token) return;

      const [tiposRes, statusRes, bairrosRes] = await Promise.all([
        api.get('/api/relatorio/tipos', { headers: { 'Authorization': `Bearer ${token}` } }),
        api.get('/api/relatorio/status', { headers: { 'Authorization': `Bearer ${token}` } }),
        api.get('/api/relatorio/bairros', { headers: { 'Authorization': `Bearer ${token}` } }),
      ]);

      if (tiposRes.data) setTiposDisponiveis(tiposRes.data);
      if (statusRes.data) setStatusDisponiveis(statusRes.data);
      if (bairrosRes.data) setBairrosDisponiveis(bairrosRes.data);
      
      setStatus('✅ Filtros carregados!', false);
    } catch (err) {
      setStatus('❌ Erro ao carregar filtros: ' + err.message, true);
    }
  }, [getToken, setStatus]);

  // Carregar resumo
  const carregarResumo = useCallback(async () => {
    try {
      const token = await getToken();
      if (!token) return;

      const params = new URLSearchParams();
      if (dataInicio) params.append("dataInicio", new Date(dataInicio + "T00:00:00").toISOString());
      if (dataFim) params.append("dataFim", new Date(dataFim + "T23:59:59").toISOString());
      if (tipoSelecionado) params.append("tipo", tipoSelecionado);
      if (statusSelecionado) params.append("status", statusSelecionado);
      if (bairroSelecionado) params.append("bairro", bairroSelecionado);

      const response = await api.get(`/api/relatorio/resumo?${params}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (response.data) {
        setResumo(response.data);
        setStatus('✅ Resumo carregado!', false);
      }
    } catch (err) {
      setStatus('❌ Erro ao carregar resumo: ' + err.message, true);
    }
  }, [dataInicio, dataFim, tipoSelecionado, statusSelecionado, bairroSelecionado, getToken, setStatus]);

  // Carregar ranking
  const carregarRanking = useCallback(async () => {
    setLoadingRanking(true);
    try {
      const token = await getToken();
      if (!token) return;

      const response = await api.get('/api/dashboard/dados-regionais', {
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (response.data) {
        setDadosRanking(response.data);
        setStatus('✅ Ranking carregado!', false);
      }
    } catch (err) {
      setStatus('❌ Erro ao carregar ranking: ' + err.message, true);
    } finally {
      setLoadingRanking(false);
    }
  }, [getToken, setStatus]);

  // Carregar solicitações
  const carregarSolicitacoes = useCallback(async () => {
    if (loadingRef.current) return;
    
    loadingRef.current = true;
    setLoading(true);
    setError(null);

    try {
      const token = await getToken();
      if (!token) return;

      const params = new URLSearchParams();
      if (dataInicio) params.append("dataInicio", new Date(dataInicio + "T00:00:00").toISOString());
      if (dataFim) params.append("dataFim", new Date(dataFim + "T23:59:59").toISOString());
      if (tipoSelecionado) params.append("tipo", tipoSelecionado);
      if (statusSelecionado) params.append("status", statusSelecionado);
      if (bairroSelecionado) params.append("bairro", bairroSelecionado);
      params.append("page", page);
      params.append("size", 10);
      params.append("sortBy", sortBy);
      params.append("sortDir", sortDir);

      const response = await api.get(`/api/relatorio/solicitacoes?${params}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (response.data) {
        setSolicitacoes(response.data.content || []);
        setTotalPages(response.data.totalPages || 1);
        setTotalElements(response.data.totalElements || 0);
        setStatus(`✅ ${response.data.totalElements || 0} solicitações carregadas!`, false);
      }
    } catch (err) {
      setError(err.message);
      setStatus('❌ Erro ao carregar solicitações: ' + err.message, true);
    } finally {
      loadingRef.current = false;
      setLoading(false);
    }
  }, [dataInicio, dataFim, tipoSelecionado, statusSelecionado, bairroSelecionado, page, sortBy, sortDir, getToken, setStatus]);

  const handleRefresh = useCallback(() => {
    carregarResumo();
    carregarSolicitacoes();
    if (abaAtiva === 2) carregarRanking();
  }, [carregarResumo, carregarSolicitacoes, carregarRanking, abaAtiva]);

  const handleLimparFiltros = () => {
    setDataInicio(getDataInicioPadrao());
    setDataFim(getDataFormatada(new Date()));
    setTipoSelecionado("");
    setStatusSelecionado("");
    setBairroSelecionado("");
    setPage(0);
    setStatus('📋 Filtros limpos!', false);
  };

  const handleSort = (field) => {
    const isAsc = sortBy === field && sortDir === "asc";
    setSortDir(isAsc ? "desc" : "asc");
    setSortBy(field);
    setPage(0);
  };

  // FUNÇÃO DE EXPORTAÇÃO - COM TOAST ESTILIZADO
  const handleExportar = async () => {
    if (exportando) return;
    
    setExportando(true);
    setStatus('📤 Exportando relatório...', false);
    
    try {
      const token = await getToken();
      if (!token) {
        setExportando(false);
        return;
      }

      // Construir os parâmetros da URL
      const params = new URLSearchParams();
      if (dataInicio) params.append("dataInicio", new Date(dataInicio + "T00:00:00").toISOString());
      if (dataFim) params.append("dataFim", new Date(dataFim + "T23:59:59").toISOString());
      if (tipoSelecionado) params.append("tipo", tipoSelecionado);
      if (statusSelecionado) params.append("status", statusSelecionado);
      if (bairroSelecionado) params.append("bairro", bairroSelecionado);

      const url = `https://sap-app-2r31.onrender.com/api/relatorio/exportar?${params.toString()}`;
      const fileName = `relatorio_${new Date().toISOString().slice(0, 19).replace(/:/g, "-")}.csv`;
      
      setStatus('📥 Baixando arquivo...', false);

      // 1. Baixar o arquivo para o cache do app
      const response = await ReactNativeBlobUtil.config({
        fileCache: true,
        appendExt: 'csv',
      }).fetch('GET', url, {
        'Authorization': `Bearer ${token}`,
        'Accept': 'text/csv',
      });

      // Verificar resposta
      if (response.respInfo.status === 401 || response.respInfo.status === 403) {
        setStatus('❌ Sessão expirada. Faça login novamente.', true);
        setExportando(false);
        return;
      }

      if (response.respInfo.status !== 200) {
        throw new Error(`Erro ${response.respInfo.status}`);
      }

      const cachePath = response.path();
      setStatus('💾 Salvando arquivo...', false);

      // 2. Salvar na pasta Downloads
      if (Platform.OS === 'android') {
        try {
          await ReactNativeBlobUtil.MediaCollection.copyToMediaStore(
            {
              name: fileName,
              parentFolder: 'Documents',
              mimeType: 'text/csv',
            },
            'Download',
            cachePath,
          );
          
          // Mensagem de sucesso ESTILIZADA
          setStatus(`✅ Relatório salvo!`, false);
          showToast(`📥 ${fileName}`, 'success');
          
        } catch (mediaError) {
          const downloadPath = `${ReactNativeBlobUtil.fs.dirs.DownloadDir}/${fileName}`;
          await ReactNativeBlobUtil.fs.mv(cachePath, downloadPath);
          setStatus(`✅ Relatório salvo!`, false);
          showToast(`📥 ${fileName}`, 'success');
        }
      } else {
        const downloadPath = `${ReactNativeBlobUtil.fs.dirs.DocumentDir}/${fileName}`;
        await ReactNativeBlobUtil.fs.mv(cachePath, downloadPath);
        setStatus(`✅ Relatório salvo com sucesso!`, false);
        showToast(`📥 ${fileName}`, 'success');
      }
      
      // Limpar arquivo temporário
      try {
        await ReactNativeBlobUtil.fs.unlink(cachePath);
      } catch (e) {}
      
    } catch (err) {
      let errorMessage = 'Erro ao exportar: ';
      if (err.message?.includes('Network request failed')) {
        errorMessage += 'Sem conexão com o servidor.';
      } else {
        errorMessage += err.message || 'Erro desconhecido';
      }
      setStatus(`❌ ${errorMessage}`, true);
    } finally {
      setExportando(false);
    }
  };

  const onDateChange = (event, selectedDate, field) => {
    setShowDatePicker({ field: null, show: false });
    if (selectedDate) {
      const formattedDate = getDataFormatada(selectedDate);
      if (field === 'inicio') {
        setDataInicio(formattedDate);
      } else {
        setDataFim(formattedDate);
      }
    }
  };

  // Efeitos
  useEffect(() => {
    isMounted.current = true;
    carregarFiltros();
    return () => { isMounted.current = false; };
  }, [carregarFiltros]);

  useEffect(() => {
    if (dataInicio && dataFim) {
      carregarResumo();
      carregarSolicitacoes();
    }
  }, [carregarResumo, carregarSolicitacoes, dataInicio, dataFim]);

  useEffect(() => {
    if (abaAtiva === 2 && !dadosRanking) {
      carregarRanking();
    }
  }, [abaAtiva, carregarRanking, dadosRanking]);

  // Preparar dados para gráficos
  const dadosPorTipo = resumo?.solicitacoesPorTipo
    ? Object.entries(resumo.solicitacoesPorTipo).map(([name, value]) => ({ name, value }))
    : [];

  const dadosPorStatus = resumo?.solicitacoesPorStatus
    ? Object.entries(resumo.solicitacoesPorStatus).map(([name, value]) => ({ name, value }))
    : [];

  const dadosPorBairro = resumo?.solicitacoesPorBairro
    ? Object.entries(resumo.solicitacoesPorBairro).map(([name, value]) => ({ name, value }))
    : [];

  // Renderizar item da lista de solicitações
  const renderSolicitacaoItem = ({ item, index }) => (
    <View style={[styles.tableRow, index % 2 === 0 ? styles.rowEven : styles.rowOdd]}>
      <View style={[styles.tableCell, styles.colProtocolo]}>
        <Text style={styles.protocoloText}>{item.protocolo}</Text>
      </View>
      <View style={[styles.tableCell, styles.colNome]}>
        <Text style={styles.nomeText}>{item.nome}</Text>
      </View>
      <View style={[styles.tableCell, styles.colBairro]}>
        <View style={styles.bairroChip}>
          <Text style={styles.bairroChipText}>{item.bairro || "N/I"}</Text>
        </View>
      </View>
      <View style={[styles.tableCell, styles.colTipo]}>
        <View style={styles.tipoChip}>
          <Text style={styles.tipoChipText}>{item.tipo || "N/I"}</Text>
        </View>
      </View>
      <View style={[styles.tableCell, styles.colStatus]}>
        {getStatusChip(item.status)}
      </View>
      <View style={[styles.tableCell, styles.colData]}>
        <Text style={styles.dataText}>{formatarDataLocal(item.dataHora)}</Text>
      </View>
    </View>
  );

  // Renderizar modal de seleção
  const renderSelectionModal = (visible, title, items, selectedValue, onSelect, onClose) => (
    <Modal visible={visible} transparent animationType="slide">
      <View style={styles.modalOverlay}>
        <View style={styles.selectionModalContent}>
          <View style={styles.selectionModalHeader}>
            <Text style={styles.selectionModalTitle}>{title}</Text>
            <TouchableOpacity onPress={onClose}>
              <Icon name="close" size={24} color="#666" />
            </TouchableOpacity>
          </View>
          <ScrollView>
            <TouchableOpacity 
              style={[styles.selectionItem, !selectedValue && styles.selectionItemSelected]}
              onPress={() => { onSelect(""); onClose(); }}
            >
              <Text style={[styles.selectionItemText, !selectedValue && styles.selectionItemTextSelected]}>Todos</Text>
            </TouchableOpacity>
            {items.map((item, idx) => (
              <TouchableOpacity 
                key={idx}
                style={[styles.selectionItem, selectedValue === item && styles.selectionItemSelected]}
                onPress={() => { onSelect(item); onClose(); }}
              >
                <Text style={[styles.selectionItemText, selectedValue === item && styles.selectionItemTextSelected]}>{item}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );

  if (loading && !solicitacoes.length) {
    return <InitialLoading />;
  }

  return (
    <LinearGradient colors={['#E3F2FD', '#BBDEFB']} style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#E3F2FD" />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleGoBack} style={styles.backButtonHeader} activeOpacity={0.7}>
          <Icon name="arrow-back" size={24} color={CORES.primaryDark} />
          <Text style={styles.backButtonHeaderText}>Voltar</Text>
        </TouchableOpacity>
        
        <Text style={styles.headerTitle}>📊 Relatório Geral - Belford Roxo</Text>
        
        <View style={styles.headerButtons}>
          <TouchableOpacity onPress={handleExportar} style={styles.exportButton} disabled={exportando} activeOpacity={0.7}>
            {exportando ? (
              <ActivityIndicator size="small" color={CORES.white} />
            ) : (
              <Icon name="download" size={20} color={CORES.white} />
            )}
          </TouchableOpacity>
          
          <TouchableOpacity onPress={handleRefresh} style={styles.refreshButton} disabled={loading} activeOpacity={0.7}>
            <Icon name="refresh" size={20} color={CORES.primary} />
          </TouchableOpacity>
        </View>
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
          <RefreshControl refreshing={loading} onRefresh={handleRefresh} colors={[CORES.primary]} />
        }
      >
        {/* Cards de Resumo */}
        {resumo && (
          <View style={styles.cardsContainer}>
            <View style={[styles.card, { backgroundColor: CORES.primary }]}>
              <Text style={styles.cardNumber}>{resumo.totalSolicitacoes || 0}</Text>
              <Text style={styles.cardLabel}>Total de Solicitações</Text>
            </View>
            
            <View style={[styles.card, { backgroundColor: CORES.secondary }]}>
              <Text style={styles.cardNumber}>{resumo.totalConcluidas || 0}</Text>
              <Text style={styles.cardLabel}>Concluídas</Text>
            </View>
            
            <View style={[styles.card, { backgroundColor: CORES.warning }]}>
              <Text style={styles.cardNumber}>{resumo.totalPendentes || 0}</Text>
              <Text style={styles.cardLabel}>Pendentes</Text>
            </View>
            
            <View style={[styles.card, { backgroundColor: CORES.info }]}>
              <Text style={styles.cardNumber}>{resumo.percentualConclusao || 0}%</Text>
              <Text style={styles.cardLabel}>Percentual de Conclusão</Text>
            </View>
          </View>
        )}

        {/* Filtros */}
        <View style={styles.filtersCard}>
          <View style={styles.filtersHeader}>
            <Icon name="filter-list" size={20} color={CORES.primary} />
            <Text style={styles.filtersTitle}>Filtros de Pesquisa</Text>
            <TouchableOpacity onPress={handleLimparFiltros} style={styles.clearButton}>
              <Icon name="clear" size={16} color={CORES.primary} />
              <Text style={styles.clearButtonText}>Limpar</Text>
            </TouchableOpacity>
          </View>
          
          <View style={styles.filtersGrid}>
            {/* Data Início - Com calendário */}
            <TouchableOpacity 
              style={styles.filterDate}
              onPress={() => setShowDatePicker({ field: 'inicio', show: true })}
            >
              <Icon name="calendar-today" size={20} color={CORES.primary} />
              <Text style={styles.filterDateLabel}>Data Início</Text>
              <Text style={styles.filterDateValue}>{dataInicio}</Text>
            </TouchableOpacity>
            
            {/* Data Fim - Com calendário */}
            <TouchableOpacity 
              style={styles.filterDate}
              onPress={() => setShowDatePicker({ field: 'fim', show: true })}
            >
              <Icon name="calendar-today" size={20} color={CORES.primary} />
              <Text style={styles.filterDateLabel}>Data Fim</Text>
              <Text style={styles.filterDateValue}>{dataFim}</Text>
            </TouchableOpacity>
            
            {/* Tipo */}
            <TouchableOpacity 
              style={styles.filterSelect}
              onPress={() => setShowTipoModal(true)}
            >
              <Icon name="category" size={20} color={CORES.primary} />
              <Text style={styles.filterSelectLabel}>Tipo:</Text>
              <Text style={styles.filterSelectValue}>{tipoSelecionado || "Todos"}</Text>
              <Icon name="arrow-drop-down" size={20} color={CORES.gray} />
            </TouchableOpacity>
            
            {/* Status */}
            <TouchableOpacity 
              style={styles.filterSelect}
              onPress={() => setShowStatusModal(true)}
            >
              <Icon name="info" size={20} color={CORES.primary} />
              <Text style={styles.filterSelectLabel}>Status:</Text>
              <Text style={styles.filterSelectValue}>{statusSelecionado || "Todos"}</Text>
              <Icon name="arrow-drop-down" size={20} color={CORES.gray} />
            </TouchableOpacity>
            
            {/* Bairro */}
            <TouchableOpacity 
              style={[styles.filterSelect, styles.filterSelectFull]}
              onPress={() => setShowBairroModal(true)}
            >
              <Icon name="location-on" size={20} color={CORES.primary} />
              <Text style={styles.filterSelectLabel}>Bairro:</Text>
              <Text style={styles.filterSelectValue}>{bairroSelecionado || "Todos"}</Text>
              <Icon name="arrow-drop-down" size={20} color={CORES.gray} />
            </TouchableOpacity>
            
            {/* Botão Aplicar */}
            <TouchableOpacity 
              style={styles.applyButton}
              onPress={() => {
                setPage(0);
                carregarSolicitacoes();
                carregarResumo();
              }}
            >
              <Icon name="search" size={16} color={CORES.white} />
              <Text style={styles.applyButtonText}>Aplicar Filtros</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Abas */}
        <View style={styles.tabsContainer}>
          <TouchableOpacity 
            style={[styles.tab, abaAtiva === 0 && styles.tabActive]} 
            onPress={() => setAbaAtiva(0)}
          >
            <Icon name="format-list-bulleted" size={18} color={abaAtiva === 0 ? CORES.primary : CORES.gray} />
            <Text style={[styles.tabText, abaAtiva === 0 && styles.tabTextActive]}>Lista</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={[styles.tab, abaAtiva === 1 && styles.tabActive]} 
            onPress={() => setAbaAtiva(1)}
          >
            <Icon name="bar-chart" size={18} color={abaAtiva === 1 ? CORES.primary : CORES.gray} />
            <Text style={[styles.tabText, abaAtiva === 1 && styles.tabTextActive]}>Gráficos</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={[styles.tab, abaAtiva === 2 && styles.tabActive]} 
            onPress={() => setAbaAtiva(2)}
          >
            <Icon name="emoji-events" size={18} color={abaAtiva === 2 ? CORES.primary : CORES.gray} />
            <Text style={[styles.tabText, abaAtiva === 2 && styles.tabTextActive]}>Ranking</Text>
          </TouchableOpacity>
        </View>

        {/* Conteúdo das Abas */}
        <View style={styles.tabContent}>
          {/* Aba 0 - Lista de Solicitações */}
          {abaAtiva === 0 && (
            <View>
              <Text style={styles.sectionTitle}>
                📋 Lista de Solicitações {totalElements > 0 && `(${totalElements} registros)`}
              </Text>
              
              {error && (
                <View style={styles.errorContainer}>
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              )}
              
              {loading ? (
                <View style={styles.loadingContainerSmall}>
                  <ActivityIndicator size="large" color={CORES.primary} />
                  <Text style={styles.loadingTextSmall}>Carregando...</Text>
                </View>
              ) : solicitacoes.length === 0 ? (
                <View style={styles.noDataContainer}>
                  <Icon name="info-outline" size={48} color={CORES.warning} />
                  <Text style={styles.noDataText}>Nenhuma solicitação encontrada</Text>
                </View>
              ) : (
                <>
                  {/* Cabeçalho da tabela */}
                  <ScrollView horizontal showsHorizontalScrollIndicator={true}>
                    <View>
                      <View style={styles.tableHeader}>
                        <TouchableOpacity style={[styles.tableHeaderCell, styles.colProtocolo]} onPress={() => handleSort("protocolo")}>
                          <Text style={styles.tableHeaderText}>Protocolo</Text>
                          <Icon name={sortBy === "protocolo" ? (sortDir === "asc" ? "arrow-upward" : "arrow-downward") : "unfold-more"} size={14} color={CORES.primaryDark} />
                        </TouchableOpacity>
                        <Text style={[styles.tableHeaderCell, styles.colNome]}>Nome</Text>
                        <Text style={[styles.tableHeaderCell, styles.colBairro]}>Bairro</Text>
                        <Text style={[styles.tableHeaderCell, styles.colTipo]}>Tipo</Text>
                        <Text style={[styles.tableHeaderCell, styles.colStatus]}>Status</Text>
                        <TouchableOpacity style={[styles.tableHeaderCell, styles.colData]} onPress={() => handleSort("dataHora")}>
                          <Text style={styles.tableHeaderText}>Data/Hora</Text>
                          <Icon name={sortBy === "dataHora" ? (sortDir === "asc" ? "arrow-upward" : "arrow-downward") : "unfold-more"} size={14} color={CORES.primaryDark} />
                        </TouchableOpacity>
                      </View>
                      
                      <FlatList
                        data={solicitacoes}
                        keyExtractor={(item) => item.id?.toString() || item.protocolo}
                        renderItem={renderSolicitacaoItem}
                        scrollEnabled={false}
                      />
                    </View>
                  </ScrollView>
                  
                  {/* Paginação */}
                  {totalPages > 1 && (
                    <View style={styles.paginationContainer}>
                      <TouchableOpacity 
                        style={[styles.paginationButton, page === 0 && styles.paginationButtonDisabled]}
                        onPress={() => setPage(Math.max(0, page - 1))}
                        disabled={page === 0}
                      >
                        <Icon name="chevron-left" size={20} color={page === 0 ? CORES.gray : CORES.primary} />
                        <Text style={[styles.paginationButtonText, page === 0 && styles.paginationButtonTextDisabled]}>Anterior</Text>
                      </TouchableOpacity>
                      
                      <Text style={styles.paginationInfo}>
                        Página {page + 1} de {totalPages}
                      </Text>
                      
                      <TouchableOpacity 
                        style={[styles.paginationButton, page + 1 >= totalPages && styles.paginationButtonDisabled]}
                        onPress={() => setPage(Math.min(totalPages - 1, page + 1))}
                        disabled={page + 1 >= totalPages}
                      >
                        <Text style={[styles.paginationButtonText, page + 1 >= totalPages && styles.paginationButtonTextDisabled]}>Próxima</Text>
                        <Icon name="chevron-right" size={20} color={page + 1 >= totalPages ? CORES.gray : CORES.primary} />
                      </TouchableOpacity>
                    </View>
                  )}
                </>
              )}
            </View>
          )}

          {/* Aba 1 - Gráficos */}
          {abaAtiva === 1 && (
            <View>
              <Text style={styles.sectionTitle}>📊 Análise Gráfica</Text>
              
              <CustomBarChart 
                data={dadosPorTipo} 
                color={CORES.primary} 
                title="Solicitações por Tipo"
              />
              
              <CustomPieChart data={dadosPorStatus} />
              
              <CustomBarChart 
                data={dadosPorBairro.slice(0, 10)} 
                color={CORES.warning} 
                title="Solicitações por Bairro (Top 10)"
              />
            </View>
          )}

          {/* Aba 2 - Ranking */}
          {abaAtiva === 2 && (
            <View>
              {loadingRanking ? (
                <View style={styles.loadingContainerSmall}>
                  <ActivityIndicator size="large" color={CORES.primary} />
                  <Text style={styles.loadingTextSmall}>Carregando ranking...</Text>
                </View>
              ) : (
                <RankingDemandas 
                  dados={dadosRanking}
                  onRefresh={handleRefresh}
                  loading={loadingRanking}
                />
              )}
            </View>
          )}
        </View>
      </ScrollView>

      {/* DatePicker */}
      {showDatePicker.show && (
        <DateTimePicker
          value={new Date(showDatePicker.field === 'inicio' ? dataInicio : dataFim)}
          mode="date"
          display="default"
          onChange={(event, selectedDate) => onDateChange(event, selectedDate, showDatePicker.field)}
        />
      )}

      {/* Modais de seleção */}
      {renderSelectionModal(showTipoModal, "Selecione o Tipo", tiposDisponiveis, tipoSelecionado, setTipoSelecionado, () => setShowTipoModal(false))}
      {renderSelectionModal(showStatusModal, "Selecione o Status", statusDisponiveis, statusSelecionado, setStatusSelecionado, () => setShowStatusModal(false))}
      {renderSelectionModal(showBairroModal, "Selecione o Bairro", bairrosDisponiveis, bairroSelecionado, setBairroSelecionado, () => setShowBairroModal(false))}

      {/* Toast Visual Estilizado */}
      <VisualToast 
        visible={toast.visible} 
        message={toast.message} 
        type={toast.type} 
        onHide={() => setToast({ visible: false, message: '', type: 'info' })}
      />
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 16, fontSize: 14, color: CORES.primary, fontWeight: '500' },
  loadingContainerSmall: { padding: 40, alignItems: 'center' },
  loadingTextSmall: { marginTop: 12, fontSize: 14, color: CORES.primary },
  scrollContent: { paddingHorizontal: 16, paddingBottom: 40 },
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
  backButtonHeaderText: { color: CORES.primaryDark, fontWeight: '500', marginLeft: 4 },
  headerTitle: { flex: 1, fontSize: 14, fontWeight: '700', textAlign: 'center', color: CORES.warningDark },
  headerButtons: { flexDirection: 'row', gap: 8 },
  exportButton: { backgroundColor: CORES.primary, padding: 8, borderRadius: 8 },
  refreshButton: { backgroundColor: 'rgba(25, 118, 210, 0.1)', padding: 8, borderRadius: 8 },
  statusBar: { marginHorizontal: 16, marginTop: 8, marginBottom: 8, padding: 10, borderRadius: 8 },
  statusText: { fontSize: 12, textAlign: 'center' },
  cardsContainer: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginBottom: 16 },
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
  cardNumber: { fontSize: 28, fontWeight: 'bold', color: CORES.white },
  cardLabel: { fontSize: 11, color: CORES.white, opacity: 0.9, marginTop: 4, textAlign: 'center' },
  filtersCard: { backgroundColor: CORES.white, borderRadius: 16, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: CORES.border },
  filtersHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  filtersTitle: { fontSize: 14, fontWeight: '600', color: CORES.primaryDark, marginLeft: 8, flex: 1 },
  clearButton: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, backgroundColor: 'rgba(25, 118, 210, 0.08)' },
  clearButtonText: { fontSize: 11, color: CORES.primary, marginLeft: 4 },
  filtersGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  filterDate: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    flex: 1,
    minWidth: (SCREEN_WIDTH - 60) / 2,
    gap: 8,
  },
  filterDateLabel: { fontSize: 12, color: CORES.gray },
  filterDateValue: { fontSize: 12, fontWeight: '500', color: CORES.primaryDark, marginLeft: 'auto' },
  filterSelect: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    flex: 1,
    minWidth: (SCREEN_WIDTH - 60) / 2,
    gap: 8,
  },
  filterSelectFull: { flexBasis: '100%' },
  filterSelectLabel: { fontSize: 12, color: CORES.gray },
  filterSelectValue: { fontSize: 12, fontWeight: '500', color: CORES.primaryDark, marginLeft: 4, flex: 1 },
  applyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: CORES.primary,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    gap: 8,
    flex: 1,
  },
  applyButtonText: { color: CORES.white, fontSize: 14, fontWeight: '600' },
  tabsContainer: { flexDirection: 'row', backgroundColor: CORES.white, borderRadius: 12, marginBottom: 16, padding: 4, borderWidth: 1, borderColor: CORES.border },
  tab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderRadius: 8, gap: 6 },
  tabActive: { backgroundColor: CORES.lightGray },
  tabText: { fontSize: 13, color: CORES.gray, fontWeight: '500' },
  tabTextActive: { color: CORES.primary, fontWeight: '600' },
  tabContent: { backgroundColor: CORES.white, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: CORES.border, marginBottom: 16 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: CORES.primaryDark, marginBottom: 16 },
  tableHeader: { flexDirection: 'row', backgroundColor: CORES.lightGray, paddingVertical: 12, paddingHorizontal: 8, borderRadius: 8, marginBottom: 4 },
  tableHeaderCell: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  tableHeaderText: { fontWeight: '700', color: CORES.primaryDark, fontSize: 11 },
  tableRow: { flexDirection: 'row', paddingVertical: 12, paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: CORES.border },
  rowEven: { backgroundColor: CORES.white },
  rowOdd: { backgroundColor: 'rgba(227, 242, 253, 0.3)' },
  tableCell: { fontSize: 11, color: CORES.gray },
  colProtocolo: { width: 100 },
  colNome: { width: 120 },
  colBairro: { width: 100 },
  colTipo: { width: 100 },
  colStatus: { width: 100 },
  colData: { width: 110 },
  protocoloText: { fontSize: 11, fontWeight: 'bold', color: CORES.primary },
  nomeText: { fontSize: 11, color: CORES.gray },
  dataText: { fontSize: 10, color: CORES.gray },
  bairroChip: { backgroundColor: 'rgba(25, 118, 210, 0.1)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8, alignSelf: 'flex-start' },
  bairroChipText: { fontSize: 10, color: CORES.primary },
  tipoChip: { backgroundColor: '#E3F2FD', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8, alignSelf: 'flex-start' },
  tipoChipText: { fontSize: 10, color: CORES.primaryDark },
  statusChip: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 12, alignSelf: 'flex-start' },
  statusChipText: { fontSize: 10, fontWeight: 'bold' },
  paginationContainer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: 16, gap: 16 },
  paginationButton: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, backgroundColor: 'rgba(25, 118, 210, 0.08)', gap: 4 },
  paginationButtonDisabled: { opacity: 0.5 },
  paginationButtonText: { fontSize: 12, color: CORES.primary, fontWeight: '500' },
  paginationButtonTextDisabled: { color: CORES.gray },
  paginationInfo: { fontSize: 12, color: CORES.gray },
  chartContainer: { marginBottom: 24 },
  chartTitle: { fontSize: 14, fontWeight: '600', color: CORES.primaryDark, marginBottom: 12, textAlign: 'center' },
  customChartContainer: { flexDirection: 'row', paddingVertical: 10 },
  barGroup: { alignItems: 'center', width: 80, marginHorizontal: 5 },
  barLabel: { fontSize: 10, fontWeight: '500', color: CORES.primaryDark, textAlign: 'center', marginBottom: 8 },
  barWrapper: { alignItems: 'center', width: 40 },
  bar: { width: 30, minHeight: 4, borderRadius: 4, marginBottom: 4 },
  barValue: { fontSize: 10, fontWeight: 'bold', color: CORES.gray },
  pieContainer: { marginBottom: 24 },
  pieLegend: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12, padding: 16 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(0,0,0,0.03)', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16 },
  legendColorBox: { width: 12, height: 12, borderRadius: 6 },
  legendLabel: { fontSize: 11, color: CORES.gray },
  legendPercent: { fontSize: 11, fontWeight: 'bold', color: CORES.primaryDark },
  legendValue: { fontSize: 10, color: CORES.gray },
  noDataContainer: { padding: 40, alignItems: 'center' },
  noDataText: { fontSize: 14, color: CORES.gray, marginTop: 12 },
  errorContainer: { padding: 16, backgroundColor: '#FFEBEE', borderRadius: 8, marginBottom: 16 },
  errorText: { fontSize: 14, color: '#F44336', textAlign: 'center' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.5)', justifyContent: 'flex-end' },
  selectionModalContent: { backgroundColor: CORES.white, borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '80%', padding: 16 },
  selectionModalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: CORES.border, marginBottom: 8 },
  selectionModalTitle: { fontSize: 18, fontWeight: 'bold', color: CORES.primaryDark },
  selectionItem: { paddingVertical: 14, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: '#F0F0F0' },
  selectionItemSelected: { backgroundColor: CORES.lightGray },
  selectionItemText: { fontSize: 14, color: CORES.gray },
  selectionItemTextSelected: { color: CORES.primary, fontWeight: '600' },
  // Toast estilizado
  toastContainer: { 
    position: 'absolute', 
    bottom: 30, 
    left: 20, 
    right: 20, 
    borderRadius: 12,
    alignItems: 'center', 
    zIndex: 1000,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
    overflow: 'hidden',
  },
  toastContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    gap: 12,
  },
  toastIcon: {
    fontSize: 20,
    fontWeight: 'bold',
    width: 24,
    textAlign: 'center',
  },
  toastText: { 
    fontSize: 14, 
    fontWeight: '500', 
    flex: 1,
    lineHeight: 20,
  },
});

export default RelatorioGeral;