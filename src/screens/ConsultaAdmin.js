// src/screens/ConsultaAdmin.js
// APENAS ADICIONAR O BOTÃO "Ver detalhes completos" NO MODAL DE DETALHES

import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  ActivityIndicator,
  SafeAreaView,
  StatusBar,
  FlatList,
  RefreshControl,
  Dimensions,
  Alert,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from './AuthContext';

import api from '../services/api';

const { width, height } = Dimensions.get("window");

// Mapeamento de tipos ordenados
const tiposOrdenados = [
  { id: "todas", label: "Todas", icon: "list" },
  { id: "saneamento", label: "Saneamento", icon: "water" },
  { id: "coleta_lixo", label: "Coleta de lixo", icon: "delete" },
  { id: "iluminacao", label: "Iluminação pública", icon: "lightbulb" },
  { id: "poda", label: "Poda de árvore", icon: "nature" },
  { id: "tapa_buraco", label: "Tapa buraco", icon: "build" },
  { id: "asfalto", label: "Asfalto", icon: "road" },
];

// Configuração de status
const getStatusConfig = (status) => {
  const statusNormalizado = String(status || "").toLowerCase().trim();
  const statusConfig = {
    "aberto": { color: "#1976D2", label: "Aberto" },
    "em análise": { color: "#FF9800", label: "Em Análise" },
    "em andamento": { color: "#FF9800", label: "Em Andamento" },
    "atendida": { color: "#4CAF50", label: "Atendida" },
    "concluído": { color: "#4CAF50", label: "Concluído" },
    "concluido": { color: "#4CAF50", label: "Concluído" },
    "finalizado": { color: "#4CAF50", label: "Finalizado" },
    "cancelada": { color: "#f44336", label: "Cancelada" },
    "cancelado": { color: "#f44336", label: "Cancelado" }
  };
  return statusConfig[statusNormalizado] || { color: "#9E9E9E", label: status || "Desconhecido" };
};

const STORAGE_KEYS = {
  PAGE: '@admin_consulta_page',
  ORDER: '@admin_consulta_order',
  ORDER_BY: '@admin_consulta_orderBy',
  BUSCA: '@admin_consulta_busca',
  TAB: '@admin_consulta_tab'
};

function ConsultaAdmin({ navigation, onBack }) {
  const { usuario, isAdmin, logout } = useAuth();
  const [todasSolicitacoes, setTodasSolicitacoes] = useState([]);
  const [solicitacoesFiltradas, setSolicitacoesFiltradas] = useState([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [verificandoAuth, setVerificandoAuth] = useState(true);
  
  const [buscaProtocolo, setBuscaProtocolo] = useState("");
  const [tabAtual, setTabAtual] = useState("todas");
  const [order, setOrder] = useState('desc');
  const [orderBy, setOrderBy] = useState('dataHora');
  const [currentPage, setCurrentPage] = useState(1);
  const rowsPerPage = 10;
  
  const [sortModalVisible, setSortModalVisible] = useState(false);
  const [selectedSolicitacao, setSelectedSolicitacao] = useState(null);
  const [detalhesModalVisible, setDetalhesModalVisible] = useState(false);

  // Opções de ordenação
  const sortOptions = [
    { id: 'dataHora', label: 'Data/Hora' },
    { id: 'protocolo', label: 'Protocolo' },
    { id: 'nome', label: 'Solicitante' },
    { id: 'bairro', label: 'Bairro' },
    { id: 'municipio', label: 'Município' },
    { id: 'status', label: 'Status' },
  ];

  // 🔒 VERIFICAR AUTENTICAÇÃO AO CARREGAR
  useEffect(() => {
    const verificarAutenticacao = async () => {
      try {
        const token = await AsyncStorage.getItem('@admin_token');
        if (!token || !isAdmin) {
          navigation?.replace('Home');
        }
      } catch (error) {
        console.error('Erro ao verificar autenticação:', error);
        navigation?.replace('Home');
      } finally {
        setVerificandoAuth(false);
      }
    };
    verificarAutenticacao();
  }, [navigation, isAdmin]);

  // Carregar estado salvo do AsyncStorage
  useEffect(() => {
    const loadSavedState = async () => {
      try {
        const savedPage = await AsyncStorage.getItem(STORAGE_KEYS.PAGE);
        const savedOrder = await AsyncStorage.getItem(STORAGE_KEYS.ORDER);
        const savedOrderBy = await AsyncStorage.getItem(STORAGE_KEYS.ORDER_BY);
        const savedBusca = await AsyncStorage.getItem(STORAGE_KEYS.BUSCA);
        const savedTab = await AsyncStorage.getItem(STORAGE_KEYS.TAB);
        
        if (savedPage) setCurrentPage(parseInt(savedPage));
        if (savedOrder) setOrder(savedOrder);
        if (savedOrderBy) setOrderBy(savedOrderBy);
        if (savedBusca) setBuscaProtocolo(savedBusca);
        if (savedTab) setTabAtual(savedTab);
      } catch (error) {
        console.error("Erro ao carregar estado salvo:", error);
      }
    };
    
    loadSavedState();
  }, []);

  // Salvar estado no AsyncStorage
  useEffect(() => {
    const saveState = async () => {
      try {
        await AsyncStorage.setItem(STORAGE_KEYS.PAGE, currentPage.toString());
        await AsyncStorage.setItem(STORAGE_KEYS.ORDER, order);
        await AsyncStorage.setItem(STORAGE_KEYS.ORDER_BY, orderBy);
        await AsyncStorage.setItem(STORAGE_KEYS.BUSCA, buscaProtocolo);
        await AsyncStorage.setItem(STORAGE_KEYS.TAB, tabAtual);
      } catch (error) {
        console.error("Erro ao salvar estado:", error);
      }
    };
    
    saveState();
  }, [currentPage, order, orderBy, buscaProtocolo, tabAtual]);

  const limparStorage = async () => {
    try {
      await AsyncStorage.multiRemove([
        STORAGE_KEYS.PAGE,
        STORAGE_KEYS.ORDER,
        STORAGE_KEYS.ORDER_BY,
        STORAGE_KEYS.BUSCA,
        STORAGE_KEYS.TAB
      ]);
    } catch (error) {
      console.error("Erro ao limpar storage:", error);
    }
  };

  const getValidToken = async () => {
    const token = await AsyncStorage.getItem('@admin_token');
    
    if (!token) {
      console.error("Token de autenticação não encontrado!");
      return null;
    }
    
    return token;
  };

  const carregarTodasSolicitacoes = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError(null);
    
    try {
      const token = await getValidToken();
      
      if (!token) {
        setError("Sessão expirada. Faça login novamente.");
        setTimeout(() => {
          navigation?.replace('Home');
        }, 2000);
        return;
      }
      
      const response = await api.get('/home/solicitacoes/admin/solicitacoes/todas', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      setTodasSolicitacoes(response.data || []);
      setSolicitacoesFiltradas(response.data || []);
      
      if (response.data && response.data.length === 0) {
        setError("Nenhuma solicitação encontrada");
      }
      
    } catch (err) {
      console.error("Erro ao carregar solicitações:", err);
      
      if (err.response?.status === 401 || err.response?.status === 403) {
        setError("Sessão expirada. Faça login novamente.");
        setTimeout(() => {
          navigation?.replace('Home');
        }, 2000);
      } else if (err.response?.status === 403) {
        setError("Acesso negado. Você não tem permissão de administrador.");
      } else {
        setError(err.message || "Erro ao carregar solicitações");
      }
    } finally {
      if (showLoading) setLoading(false);
    }
  }, [navigation]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await carregarTodasSolicitacoes(false);
    setRefreshing(false);
  }, [carregarTodasSolicitacoes]);

  useEffect(() => {
    carregarTodasSolicitacoes();
  }, [carregarTodasSolicitacoes]);

  // Filtrar por tipo
  useEffect(() => {
    if (tabAtual === "todas") {
      setSolicitacoesFiltradas(todasSolicitacoes);
    } else {
      const filtradas = todasSolicitacoes.filter(
        s => s.tipo === tabAtual
      );
      setSolicitacoesFiltradas(filtradas);
    }
    setCurrentPage(1);
  }, [tabAtual, todasSolicitacoes]);

  const handleBuscarProtocolo = () => {
    if (!buscaProtocolo.trim()) {
      if (tabAtual === "todas") {
        setSolicitacoesFiltradas(todasSolicitacoes);
      } else {
        const filtradas = todasSolicitacoes.filter(s => s.tipo === tabAtual);
        setSolicitacoesFiltradas(filtradas);
      }
      setError(null);
      return;
    }
    
    const baseList = tabAtual === "todas" 
      ? todasSolicitacoes 
      : todasSolicitacoes.filter(s => s.tipo === tabAtual);
    
    const filtradasPorProtocolo = baseList.filter(s =>
      s.protocolo && s.protocolo.toLowerCase().includes(buscaProtocolo.toLowerCase())
    );
    setSolicitacoesFiltradas(filtradasPorProtocolo);
    setCurrentPage(1);
    if (filtradasPorProtocolo.length === 0) {
      setError("Nenhum protocolo encontrado com este número");
    } else {
      setError(null);
    }
  };

  const handleLimparBusca = () => {
    setBuscaProtocolo("");
    if (tabAtual === "todas") {
      setSolicitacoesFiltradas(todasSolicitacoes);
    } else {
      const filtradas = todasSolicitacoes.filter(s => s.tipo === tabAtual);
      setSolicitacoesFiltradas(filtradas);
    }
    setError(null);
    setCurrentPage(1);
  };

  const handleVoltar = () => {
    limparStorage();
    if (onBack) {
      onBack();
    } else {
      navigation?.goBack();
    }
  };

  const handleSort = (property) => {
    const isAsc = orderBy === property && order === 'asc';
    const newOrder = isAsc ? 'desc' : 'asc';
    setOrder(newOrder);
    setOrderBy(property);
    setSortModalVisible(false);
    setCurrentPage(1);
  };

  const handleVerDetalhes = (solicitacao) => {
    setSelectedSolicitacao(solicitacao);
    setDetalhesModalVisible(true);
  };

  const handleIrParaDetalhes = () => {
    if (selectedSolicitacao) {
      setDetalhesModalVisible(false);
      navigation.navigate('ProtocoloDetalheAdmin', { 
        protocolo: selectedSolicitacao.protocolo,
        solicitacao: selectedSolicitacao 
      });
    }
  };

  const formatarData = (dataHora) => {
    if (!dataHora) return "-";
    try {
      const data = new Date(dataHora);
      return data.toLocaleString("pt-BR");
    } catch (error) {
      return dataHora;
    }
  };

  const formatarCpfExibicao = (cpf) => {
    if (!cpf) return "-";
    const cpfStr = String(cpf);
    if (cpfStr.length === 11) {
      return cpfStr.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
    }
    return cpfStr;
  };

  const renderStatusChip = (status) => {
    const config = getStatusConfig(status);
    return (
      <View style={[styles.statusChip, { backgroundColor: config.color + '20' }]}>
        <View style={[styles.statusDot, { backgroundColor: config.color }]} />
        <Text style={[styles.statusChipText, { color: config.color }]}>{config.label}</Text>
      </View>
    );
  };

  // Função de ordenação
  const getSortedData = () => {
    const data = [...solicitacoesFiltradas];
    return data.sort((a, b) => {
      let aVal = a[orderBy] || "";
      let bVal = b[orderBy] || "";
      
      if (orderBy === 'dataHora') {
        aVal = new Date(aVal).getTime() || 0;
        bVal = new Date(bVal).getTime() || 0;
      }
      
      if (orderBy === 'cpf') {
        aVal = a.cpf || "";
        bVal = b.cpf || "";
      }
      
      if (typeof aVal === 'string' && typeof bVal === 'string') {
        aVal = aVal.toLowerCase();
        bVal = bVal.toLowerCase();
      }
      
      if (aVal < bVal) return order === 'asc' ? -1 : 1;
      if (aVal > bVal) return order === 'asc' ? 1 : -1;
      return 0;
    });
  };

  const dadosOrdenados = getSortedData();
  
  // Paginação
  const totalPages = Math.ceil(dadosOrdenados.length / rowsPerPage);
  const startIndex = (currentPage - 1) * rowsPerPage;
  const endIndex = startIndex + rowsPerPage;
  const dadosPaginados = dadosOrdenados.slice(startIndex, endIndex);

  const goToPage = (page) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page);
    }
  };

  const renderPaginationButtons = () => {
    const buttons = [];
    const maxButtons = 5;
    let startPage = Math.max(1, currentPage - Math.floor(maxButtons / 2));
    let endPage = Math.min(totalPages, startPage + maxButtons - 1);
    
    if (endPage - startPage + 1 < maxButtons) {
      startPage = Math.max(1, endPage - maxButtons + 1);
    }
    
    for (let i = startPage; i <= endPage; i++) {
      buttons.push(
        <TouchableOpacity
          key={i}
          style={[
            styles.pageButton,
            currentPage === i && styles.pageButtonActive
          ]}
          onPress={() => goToPage(i)}
        >
          <Text style={[
            styles.pageButtonText,
            currentPage === i && styles.pageButtonTextActive
          ]}>
            {i}
          </Text>
        </TouchableOpacity>
      );
    }
    return buttons;
  };

  // Cards de estatísticas
  const getContagemCards = () => {
    const todas = todasSolicitacoes;
    
    const concluidas = todas.filter(s => {
      const statusUpper = String(s.status || "").toUpperCase();
      return statusUpper === "CONCLUIDO" || 
             statusUpper === "FINALIZADO" || 
             statusUpper === "CONCLUÍDO";
    }).length;
    
    const canceladas = todas.filter(s => {
      const statusLower = String(s.status || "").toLowerCase();
      return statusLower.includes("cancel");
    }).length;
    
    const emAndamento = todas.length - concluidas - canceladas;
    
    return { 
      total: todas.length, 
      emAndamento, 
      concluidas, 
      canceladas 
    };
  };

  const contagensCards = getContagemCards();

  const renderStatCard = (title, value, colors) => (
    <View style={[styles.statCard, { backgroundColor: colors[0] }]}>
      <Text style={styles.statValue}>{value.toLocaleString()}</Text>
      <Text style={styles.statLabel}>{title}</Text>
    </View>
  );

  const renderSolicitacaoItem = ({ item, index }) => (
    <TouchableOpacity
      style={[styles.solicitacaoCard, index % 2 === 0 ? styles.cardEven : styles.cardOdd]}
      onPress={() => handleVerDetalhes(item)}
      activeOpacity={0.7}
    >
      <View style={styles.cardHeader}>
        <View style={styles.protocoloContainer}>
          <Icon name="receipt" size={16} color="#1976D2" />
          <Text style={styles.protocoloText}>{item.protocolo}</Text>
        </View>
        {renderStatusChip(item.status)}
      </View>
      
      <View style={styles.cardBody}>
        <View style={styles.cardRow}>
          <Icon name="event" size={14} color="#666" />
          <Text style={styles.cardDate}>{formatarData(item.dataHora)}</Text>
        </View>
        <View style={styles.cardRow}>
          <Icon name="person" size={14} color="#666" />
          <Text style={styles.cardText}>{item.nome || "-"}</Text>
        </View>
        <View style={styles.cardRow}>
          <Icon name="badge" size={14} color="#666" />
          <Text style={styles.cardText}>{formatarCpfExibicao(item.cpf)}</Text>
        </View>
        <View style={styles.cardRow}>
          <Icon name="location-on" size={14} color="#666" />
          <Text style={styles.cardText}>
            {item.bairro ? `${item.bairro}, ` : ""}{item.municipio || ""}
          </Text>
        </View>
      </View>
      
      <View style={styles.cardFooter}>
        <Text style={styles.verDetalhesText}>Ver detalhes</Text>
        <Icon name="chevron-right" size={18} color="#1976D2" />
      </View>
    </TouchableOpacity>
  );

  const renderTabItem = (tipo) => {
    const isActive = tabAtual === tipo.id;
    const count = tipo.id === "todas" 
      ? todasSolicitacoes.length 
      : todasSolicitacoes.filter(s => s.tipo === tipo.id).length;
    
    return (
      <TouchableOpacity
        key={tipo.id}
        style={[styles.tabItem, isActive && styles.tabItemActive]}
        onPress={() => setTabAtual(tipo.id)}
      >
        <Icon name={tipo.icon} size={20} color={isActive ? "#1976D2" : "#666"} />
        <Text style={[styles.tabText, isActive && styles.tabTextActive]}>
          {tipo.label}
        </Text>
        <View style={styles.tabBadge}>
          <Text style={styles.tabBadgeText}>{count}</Text>
        </View>
      </TouchableOpacity>
    );
  };

  // Se estiver verificando, mostra loading
  if (verificandoAuth) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle="dark-content" backgroundColor="#E3F2FD" />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#1976D2" />
          <Text style={styles.loadingText}>Verificando acesso...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor="#E3F2FD" />
      
      <View style={styles.container}>
        {/* App Bar - SEM O BOTÃO VOLTAR */}
        <View style={styles.appBar}>
          <View style={styles.appBarContent}>
            <View style={styles.placeholderLeft} />
            <Text style={styles.appBarTitle}>Consulta de Solicitações</Text>
            <View style={styles.placeholderRight} />
          </View>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={["#1976D2"]} />
          }
        >
          {/* Cards de estatísticas */}
          <View style={styles.statsContainer}>
            {renderStatCard("Total", contagensCards.total, ["#1976D2", "#42A5F5"])}
            {renderStatCard("Em Andamento", contagensCards.emAndamento, ["#ED6C02", "#FF9800"])}
            {renderStatCard("Concluídas", contagensCards.concluidas, ["#2E7D32", "#4CAF50"])}
            {renderStatCard("Canceladas", contagensCards.canceladas, ["#C62828", "#EF5350"])}
          </View>

          {/* Tabs de tipos */}
          <View style={styles.tabsContainer}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.tabsWrapper}>
                {tiposOrdenados.map(renderTabItem)}
              </View>
            </ScrollView>
          </View>

          {/* Barra de busca por protocolo */}
          <View style={styles.buscaCard}>
            <Text style={styles.buscaTitle}>
              Buscar por Protocolo
            </Text>
            
            <View style={styles.buscaContainer}>
              <View style={styles.buscaInputGroup}>
                <Icon name="search" size={20} color="#1976D2" />
                <TextInput
                  style={styles.buscaInput}
                  placeholder="Número do Protocolo"
                  placeholderTextColor="#999"
                  value={buscaProtocolo}
                  onChangeText={setBuscaProtocolo}
                  onSubmitEditing={handleBuscarProtocolo}
                />
              </View>
              
              <View style={styles.buscaButtons}>
                <TouchableOpacity style={styles.buscarButton} onPress={handleBuscarProtocolo}>
                  <Icon name="search" size={18} color="#FFF" />
                  <Text style={styles.buscarButtonText}>Buscar</Text>
                </TouchableOpacity>
                
                <TouchableOpacity style={styles.limparButton} onPress={handleLimparBusca}>
                  <Icon name="clear" size={18} color="#1976D2" />
                  <Text style={styles.limparButtonText}>Limpar</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* Barra de ordenação */}
          <View style={styles.sortBar}>
            <Text style={styles.sortLabel}>
              Ordenar por:
            </Text>
            <TouchableOpacity style={styles.sortButton} onPress={() => setSortModalVisible(true)}>
              <Text style={styles.sortButtonText}>
                {sortOptions.find(opt => opt.id === orderBy)?.label || "Data/Hora"}
              </Text>
              <Icon name={order === 'asc' ? 'arrow-upward' : 'arrow-downward'} size={16} color="#1976D2" />
            </TouchableOpacity>
          </View>

          {/* Loading e Erro */}
          {loading && (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#1976D2" />
              <Text style={styles.loadingText}>Carregando solicitações...</Text>
            </View>
          )}
          
          {error && !loading && (
            <View style={styles.infoContainer}>
              <Icon name="info" size={24} color="#1976D2" />
              <Text style={styles.infoText}>{error}</Text>
            </View>
          )}

          {/* Lista de solicitações */}
          {!loading && dadosOrdenados.length > 0 && (
            <>
              <FlatList
                data={dadosPaginados}
                keyExtractor={(item) => item.id?.toString() || item.protocolo}
                renderItem={renderSolicitacaoItem}
                scrollEnabled={false}
                contentContainerStyle={styles.listContainer}
              />
              
              {/* Paginação */}
              {totalPages > 1 && (
                <View style={styles.paginationContainer}>
                  <TouchableOpacity
                    style={[styles.pageNavButton, currentPage === 1 && styles.pageNavButtonDisabled]}
                    onPress={() => goToPage(currentPage - 1)}
                    disabled={currentPage === 1}
                  >
                    <Icon name="chevron-left" size={20} color={currentPage === 1 ? "#CCC" : "#1976D2"} />
                  </TouchableOpacity>
                  
                  {renderPaginationButtons()}
                  
                  <TouchableOpacity
                    style={[styles.pageNavButton, currentPage === totalPages && styles.pageNavButtonDisabled]}
                    onPress={() => goToPage(currentPage + 1)}
                    disabled={currentPage === totalPages}
                  >
                    <Icon name="chevron-right" size={20} color={currentPage === totalPages ? "#CCC" : "#1976D2"} />
                  </TouchableOpacity>
                </View>
              )}
              
              <View style={styles.paginationInfo}>
                <Text style={styles.paginationText}>
                  Mostrando {startIndex + 1} - {Math.min(endIndex, dadosOrdenados.length)} de {dadosOrdenados.length} solicitações
                </Text>
                <Text style={styles.paginationText}>
                  Página {currentPage} de {totalPages}
                </Text>
              </View>
            </>
          )}

          {!loading && dadosOrdenados.length === 0 && !error && (
            <View style={styles.emptyContainer}>
              <Icon name="folder-open" size={48} color="#BBDEFB" />
              <Text style={styles.emptyText}>Nenhuma solicitação encontrada</Text>
            </View>
          )}
        </ScrollView>
      </View>

      {/* Modal de Ordenação */}
      <Modal visible={sortModalVisible} transparent animationType="slide">
        <TouchableOpacity 
          style={styles.modalOverlay} 
          activeOpacity={1} 
          onPress={() => setSortModalVisible(false)}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Ordenar por</Text>
              <TouchableOpacity onPress={() => setSortModalVisible(false)}>
                <Icon name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>
            {sortOptions.map((option) => (
              <TouchableOpacity
                key={option.id}
                style={[
                  styles.sortOption,
                  orderBy === option.id && styles.sortOptionActive
                ]}
                onPress={() => handleSort(option.id)}
              >
                <Text style={[
                  styles.sortOptionText,
                  orderBy === option.id && styles.sortOptionTextActive
                ]}>
                  {option.label}
                </Text>
                {orderBy === option.id && (
                  <Icon name={order === 'asc' ? 'arrow-upward' : 'arrow-downward'} size={18} color="#1976D2" />
                )}
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Modal de Detalhes da Solicitação - CORRIGIDO PARA PERMITIR ROLAGEM */}
      <Modal 
        visible={detalhesModalVisible} 
        transparent 
        animationType="slide"
        onRequestClose={() => setDetalhesModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.detalhesModal}>
            {/* Header fixo no topo */}
            <View style={styles.modalHeaderFixed}>
              <Text style={styles.modalTitle}>Detalhes da Solicitação</Text>
              <TouchableOpacity onPress={() => setDetalhesModalVisible(false)}>
                <Icon name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>
            
            {/* ScrollView para o conteúdo rolável */}
            <ScrollView 
              showsVerticalScrollIndicator={true}
              contentContainerStyle={styles.detalhesScrollContent}
            >
              {selectedSolicitacao && (
                <View>
                  <View style={styles.detalhesSection}>
                    <Text style={styles.detalhesSectionTitle}>
                      <Icon name="receipt" size={16} color="#1976D2" /> Protocolo
                    </Text>
                    <Text style={styles.detalhesProtocolo}>{selectedSolicitacao.protocolo}</Text>
                  </View>
                  
                  <View style={styles.detalhesSection}>
                    <Text style={styles.detalhesSectionTitle}>
                      <Icon name="event" size={16} color="#1976D2" /> Data/Hora
                    </Text>
                    <Text style={styles.detalhesInfoText}>{formatarData(selectedSolicitacao.dataHora)}</Text>
                  </View>
                  
                  <View style={styles.detalhesSection}>
                    <Text style={styles.detalhesSectionTitle}>
                      <Icon name="person" size={16} color="#1976D2" /> Solicitante
                    </Text>
                    <Text style={styles.detalhesInfoText}>{selectedSolicitacao.nome || "-"}</Text>
                    <Text style={styles.detalhesInfoText}>{formatarCpfExibicao(selectedSolicitacao.cpf)}</Text>
                    <Text style={styles.detalhesInfoText}>{selectedSolicitacao.email || "-"}</Text>
                    <Text style={styles.detalhesInfoText}>{selectedSolicitacao.telefone || "-"}</Text>
                  </View>
                  
                  <View style={styles.detalhesSection}>
                    <Text style={styles.detalhesSectionTitle}>
                      <Icon name="category" size={16} color="#1976D2" /> Tipo
                    </Text>
                    <Text style={styles.detalhesInfoText}>
                      {tiposOrdenados.find(t => t.id === selectedSolicitacao.tipo)?.label || selectedSolicitacao.tipo}
                    </Text>
                  </View>
                  
                  <View style={styles.detalhesSection}>
                    <Text style={styles.detalhesSectionTitle}>
                      <Icon name="info" size={16} color="#1976D2" /> Status
                    </Text>
                    {renderStatusChip(selectedSolicitacao.status)}
                  </View>
                  
                  <View style={styles.detalhesSection}>
                    <Text style={styles.detalhesSectionTitle}>
                      <Icon name="location-on" size={16} color="#1976D2" /> Endereço
                    </Text>
                    <Text style={styles.detalhesInfoText}>
                      {selectedSolicitacao.endereco || "Não informado"}
                    </Text>
                    <Text style={styles.detalhesInfoText}>
                      {selectedSolicitacao.bairro ? `${selectedSolicitacao.bairro}, ` : ""}{selectedSolicitacao.municipio || ""}
                    </Text>
                    <Text style={styles.detalhesInfoText}>
                      CEP: {selectedSolicitacao.cep || "Não informado"}
                    </Text>
                  </View>
                  
                  {selectedSolicitacao.comentarioUsuario && (
                    <View style={styles.detalhesSection}>
                      <Text style={styles.detalhesSectionTitle}>
                        <Icon name="message" size={16} color="#1976D2" /> Comentário do Usuário
                      </Text>
                      <Text style={styles.detalhesInfoText}>{selectedSolicitacao.comentarioUsuario}</Text>
                    </View>
                  )}
                  
                  {selectedSolicitacao.comentarioResp && (
                    <View style={styles.detalhesSection}>
                      <Text style={styles.detalhesSectionTitle}>
                        <Icon name="feedback" size={16} color="#4CAF50" /> Resposta da Prefeitura
                      </Text>
                      <Text style={styles.detalhesResposta}>{selectedSolicitacao.comentarioResp}</Text>
                    </View>
                  )}
                  
                  {/* BOTÃO "Ver detalhes completos" - Agora acessível com rolagem */}
                  <TouchableOpacity 
                    style={styles.verMaisButton}
                    onPress={handleIrParaDetalhes}
                  >
                    <Text style={styles.verMaisButtonText}>Ver detalhes completos</Text>
                    <Icon name="arrow-forward" size={18} color="#FFF" />
                  </TouchableOpacity>
                  
                  {/* Espaço extra no final para melhor experiência de rolagem */}
                  <View style={styles.bottomSpacer} />
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#E3F2FD',
  },
  container: {
    flex: 1,
  },
  appBar: {
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(25, 118, 210, 0.1)',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  appBarContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholderLeft: {
    width: 40,
  },
  appBarTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#0D47A1',
    flex: 1,
    textAlign: 'center',
  },
  placeholderRight: {
    width: 40,
  },
  scrollContent: {
    flexGrow: 1,
    padding: 16,
  },
  statsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 20,
  },
  statCard: {
    flex: 1,
    minWidth: (width - 48) / 4 - 12,
    borderRadius: 16,
    padding: 12,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statValue: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#FFF',
  },
  statLabel: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.9)',
    marginTop: 4,
  },
  tabsContainer: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    marginBottom: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(21, 101, 192, 0.1)',
  },
  tabsWrapper: {
    flexDirection: 'row',
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  tabItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginHorizontal: 4,
    borderRadius: 20,
    gap: 6,
  },
  tabItemActive: {
    backgroundColor: '#E3F2FD',
  },
  tabText: {
    fontSize: 12,
    color: '#666',
  },
  tabTextActive: {
    color: '#1976D2',
    fontWeight: '500',
  },
  tabBadge: {
    backgroundColor: '#E0E0E0',
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  tabBadgeText: {
    fontSize: 10,
    color: '#666',
  },
  buscaCard: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  buscaTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#0D47A1',
    marginBottom: 12,
  },
  buscaContainer: {
    gap: 12,
  },
  buscaInputGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FAFAFA',
    borderRadius: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  buscaInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 14,
    color: '#333',
    marginLeft: 8,
  },
  buscaButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  buscarButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1976D2',
    paddingVertical: 10,
    borderRadius: 8,
    gap: 4,
  },
  buscarButtonText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '500',
  },
  limparButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: '#1976D2',
    paddingVertical: 10,
    borderRadius: 8,
    gap: 4,
  },
  limparButtonText: {
    color: '#1976D2',
    fontSize: 14,
    fontWeight: '500',
  },
  sortBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  sortLabel: {
    fontSize: 14,
    color: '#0D47A1',
    fontWeight: '500',
  },
  sortButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#E3F2FD',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  sortButtonText: {
    fontSize: 14,
    color: '#1976D2',
    fontWeight: '500',
  },
  listContainer: {
    paddingBottom: 8,
  },
  solicitacaoCard: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  cardEven: {
    backgroundColor: '#FFF',
  },
  cardOdd: {
    backgroundColor: '#FAFAFA',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  protocoloContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  protocoloText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#1976D2',
    fontFamily: 'monospace',
  },
  statusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusChipText: {
    fontSize: 10,
    fontWeight: 'bold',
  },
  cardBody: {
    gap: 6,
    marginBottom: 12,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardDate: {
    fontSize: 12,
    color: '#666',
  },
  cardText: {
    fontSize: 13,
    color: '#333',
    flex: 1,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
  },
  verDetalhesText: {
    fontSize: 12,
    color: '#1976D2',
    marginRight: 4,
  },
  loadingContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#1565C0',
  },
  infoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E3F2FD',
    padding: 16,
    borderRadius: 8,
    marginTop: 20,
    gap: 8,
  },
  infoText: {
    fontSize: 14,
    color: '#1976D2',
    textAlign: 'center',
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 14,
    color: '#999',
    marginTop: 12,
  },
  paginationInfo: {
    alignItems: 'center',
    paddingVertical: 16,
    gap: 4,
  },
  paginationText: {
    fontSize: 12,
    color: '#666',
  },
  paginationContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 8,
    gap: 4,
  },
  pageButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  pageButtonActive: {
    backgroundColor: '#1976D2',
    borderColor: '#1976D2',
  },
  pageButtonText: {
    fontSize: 14,
    color: '#333',
  },
  pageButtonTextActive: {
    color: '#FFF',
    fontWeight: 'bold',
  },
  pageNavButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  pageNavButtonDisabled: {
    opacity: 0.5,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: height * 0.8,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  sortOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  sortOptionActive: {
    backgroundColor: '#E3F2FD',
    paddingHorizontal: 12,
    marginHorizontal: -12,
    borderRadius: 8,
  },
  sortOptionText: {
    fontSize: 16,
    color: '#333',
  },
  sortOptionTextActive: {
    color: '#1976D2',
    fontWeight: '500',
  },
  // Estilos corrigidos para o modal de detalhes com rolagem
  detalhesModal: {
    backgroundColor: '#FFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: height * 0.9,
    minHeight: height * 0.5,
  },
  modalHeaderFixed: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
    backgroundColor: '#FFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  detalhesScrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  detalhesSection: {
    marginBottom: 20,
  },
  detalhesSectionTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#1976D2',
    marginBottom: 8,
  },
  detalhesProtocolo: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#0D47A1',
    fontFamily: 'monospace',
  },
  detalhesInfoText: {
    fontSize: 14,
    color: '#555',
    lineHeight: 20,
  },
  detalhesResposta: {
    fontSize: 14,
    color: '#4CAF50',
    lineHeight: 20,
    backgroundColor: '#E8F5E9',
    padding: 12,
    borderRadius: 8,
  },
  verMaisButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1976D2',
    paddingVertical: 14,
    borderRadius: 8,
    gap: 8,
    marginTop: 16,
    marginBottom: 8,
  },
  verMaisButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  bottomSpacer: {
    height: 20,
  },
});

export default ConsultaAdmin;