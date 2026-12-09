// src/screens/Consulta.js
import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  Modal,
  ActivityIndicator,
  SafeAreaView,
  StatusBar,
  FlatList,
  RefreshControl,
  Dimensions,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import api from '../services/api';

const { width, height } = Dimensions.get("window");

// Função para validar CPF
const validarCPF = (cpf) => {
  cpf = cpf.replace(/[^\d]/g, "");
  if (cpf.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(cpf)) return false;
  let soma = 0;
  for (let i = 0; i < 9; i++) soma += parseInt(cpf.charAt(i)) * (10 - i);
  let resto = 11 - (soma % 11);
  let digitoVerificador1 = resto === 10 || resto === 11 ? 0 : resto;
  if (digitoVerificador1 !== parseInt(cpf.charAt(9))) return false;
  soma = 0;
  for (let i = 0; i < 10; i++) soma += parseInt(cpf.charAt(i)) * (11 - i);
  resto = 11 - (soma % 11);
  let digitoVerificador2 = resto === 10 || resto === 11 ? 0 : resto;
  return digitoVerificador2 === parseInt(cpf.charAt(10));
};

// Função para formatar CPF
const formatarCPF = (cpf) => {
  if (!cpf) return '';
  const numeros = cpf.toString().replace(/\D/g, '');
  if (numeros.length === 0) return '';
  if (numeros.length <= 3) return numeros;
  if (numeros.length <= 6) return `${numeros.slice(0, 3)}.${numeros.slice(3)}`;
  if (numeros.length <= 9) return `${numeros.slice(0, 3)}.${numeros.slice(3, 6)}.${numeros.slice(6)}`;
  return `${numeros.slice(0, 3)}.${numeros.slice(3, 6)}.${numeros.slice(6, 9)}-${numeros.slice(9, 11)}`;
};

// Função para formatar data
const formatarData = (dataHora) => {
  if (!dataHora) return "-";
  try {
    const data = new Date(dataHora);
    return data.toLocaleString("pt-BR");
  } catch (error) {
    return dataHora;
  }
};

// Mapeamento de tipos
const tipoLabel = {
  iluminacao: "💡 Iluminação pública",
  poda: "🌳 Poda de árvore",
  tapa_buraco: "🕳️ Tapa buraco",
  asfalto: "🛣️ Asfalto",
  coleta_lixo: "🗑️ Coleta de lixo",
  saneamento: "🚰 Saneamento",
};

// Configuração de status
const getStatusConfig = (status) => {
  const statusNormalizado = String(status || "").toLowerCase().trim();
  const statusConfig = {
    "aberto": { color: "#1976D2", label: "Aberto" },
    "em análise": { color: "#FF9800", label: "Em Análise" },
    "em andamento": { color: "#FF9800", label: "Em Andamento" },
    "atendida": { color: "#4CAF50", label: "Atendida" },
    "concluído": { color: "#4CAF50", label: "Concluído" },
    "cancelada": { color: "#f44336", label: "Cancelada" },
    "cancelado": { color: "#f44336", label: "Cancelado" }
  };
  return statusConfig[statusNormalizado] || { color: "#9E9E9E", label: status || "Desconhecido" };
};

const Consulta = ({ onBack, onSelectSolicitacao, estadoSalvo, onSalvarEstado }) => {
  const navigation = useNavigation();
  const [cpfInformado, setCpfInformado] = useState("");
  const [solicitacoes, setSolicitacoes] = useState([]);
  const [filtradas, setFiltradas] = useState([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [cpfConsultado, setCpfConsultado] = useState(estadoSalvo?.cpfConsultado || null);
  const [buscaProtocolo, setBuscaProtocolo] = useState(estadoSalvo?.buscaProtocolo || "");
  const [order, setOrder] = useState(estadoSalvo?.order || 'desc');
  const [orderBy, setOrderBy] = useState(estadoSalvo?.orderBy || 'dataHora');
  const [selectedSolicitacao, setSelectedSolicitacao] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [sortModalVisible, setSortModalVisible] = useState(false);
  const [showCustomAlert, setShowCustomAlert] = useState(false);
  const [customAlertMessage, setCustomAlertMessage] = useState("");

  // Paginação
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(10);

  // Opções de ordenação
  const sortOptions = [
    { id: 'dataHora', label: 'Data/Hora' },
    { id: 'protocolo', label: 'Protocolo' },
    { id: 'tipo', label: 'Tipo' },
    { id: 'bairro', label: 'Bairro' },
    { id: 'municipio', label: 'Município' },
    { id: 'status', label: 'Status' },
  ];

  useEffect(() => {
    if (onSalvarEstado && cpfConsultado) {
      onSalvarEstado({
        cpfConsultado,
        order,
        orderBy,
        buscaProtocolo
      });
    }
  }, [cpfConsultado, order, orderBy, buscaProtocolo, onSalvarEstado]);

  // Resetar página quando os dados mudam
  useEffect(() => {
    setCurrentPage(1);
  }, [filtradas, order, orderBy]);

  const carregarSolicitacoes = useCallback(async (cpf, showLoading = true) => {
    if (showLoading) setLoading(true);
    setError(null);
    try {
      console.log(`🔍 Consultando solicitações para CPF: ${cpf}`);
      const response = await api.get(`/home/solicitacoes/consultar/${cpf}`);
      
      console.log(`✅ Encontradas ${response.data?.length || 0} solicitações`);
      setSolicitacoes(response.data || []);
      setFiltradas(response.data || []);
      
      if (response.data && response.data.length === 0) {
        setError("Nenhuma solicitação encontrada para este CPF");
      }
    } catch (err) {
      console.error("❌ Erro ao carregar solicitações:", err);
      let errorMsg = "Erro ao carregar solicitações";
      
      if (err.response?.status === 401 || err.response?.status === 403) {
        errorMsg = "Acesso negado. Verifique suas credenciais.";
      } else if (err.message === "Network Error") {
        errorMsg = "Erro de conexão. Verifique se o backend está rodando.";
      } else if (err.response?.data) {
        errorMsg = typeof err.response.data === 'string' ? err.response.data : JSON.stringify(err.response.data);
      } else {
        errorMsg = err.message || errorMsg;
      }
      
      setError(errorMsg);
    } finally {
      if (showLoading) setLoading(false);
    }
  }, []);

  const handleRefresh = useCallback(async () => {
    if (cpfConsultado) {
      setRefreshing(true);
      await carregarSolicitacoes(cpfConsultado, false);
      setRefreshing(false);
    }
  }, [cpfConsultado, carregarSolicitacoes]);

  const handleConsultarCpf = () => {
    const cpfNumeros = cpfInformado.replace(/[^\d]/g, "");
    if (!validarCPF(cpfNumeros)) {
      setCustomAlertMessage("CPF inválido. Digite um CPF válido");
      setShowCustomAlert(true);
      return;
    }
    setError(null);
    setCpfConsultado(cpfNumeros);
    setOrder('desc');
    setOrderBy('dataHora');
    setBuscaProtocolo("");
    carregarSolicitacoes(cpfNumeros);
  };

  const handleVoltarInicio = () => {
    if (onBack) {
      onBack();
    } else {
      navigation.navigate('Home');
    }
  };

  const handleBuscarProtocolo = () => {
    if (!buscaProtocolo.trim()) {
      setFiltradas(solicitacoes);
      setError(null);
      return;
    }
    const filtradasPorProtocolo = solicitacoes.filter(s =>
      s.protocolo && s.protocolo.toLowerCase().includes(buscaProtocolo.toLowerCase())
    );
    setFiltradas(filtradasPorProtocolo);
    if (filtradasPorProtocolo.length === 0) {
      setError("Nenhum protocolo encontrado com este número");
    } else {
      setError(null);
    }
  };

  const handleLimparBusca = () => {
    setBuscaProtocolo("");
    setFiltradas(solicitacoes);
    setError(null);
  };

  const handleSelecionarSolicitacao = (solicitacao) => {
    setSelectedSolicitacao(solicitacao);
    setModalVisible(true);
  };

  const handleFecharDetalhes = () => {
    setModalVisible(false);
    setSelectedSolicitacao(null);
  };

  const handleIrParaDetalhes = () => {
    if (selectedSolicitacao) {
      setModalVisible(false);
      navigation.navigate('ProtocoloDetalhe', { 
        protocolo: selectedSolicitacao.protocolo,
        solicitacao: selectedSolicitacao 
      });
    }
  };

  const handleSort = (property) => {
    const isAsc = orderBy === property && order === 'asc';
    const newOrder = isAsc ? 'desc' : 'asc';
    setOrder(newOrder);
    setOrderBy(property);
    setSortModalVisible(false);
  };

  // Função de ordenação
  const getSortedData = () => {
    const data = [...filtradas];
    return data.sort((a, b) => {
      let aVal = a[orderBy] || "";
      let bVal = b[orderBy] || "";
      
      if (orderBy === 'dataHora') {
        aVal = new Date(aVal).getTime() || 0;
        bVal = new Date(bVal).getTime() || 0;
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
  const totalPages = Math.ceil(dadosOrdenados.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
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

  const renderStatusChip = (status) => {
    const config = getStatusConfig(status);
    return (
      <View style={[styles.statusChip, { backgroundColor: config.color + '20' }]}>
        <View style={[styles.statusDot, { backgroundColor: config.color }]} />
        <Text style={[styles.statusChipText, { color: config.color }]}>{config.label}</Text>
      </View>
    );
  };

  const renderSolicitacaoItem = ({ item, index }) => (
    <TouchableOpacity
      style={[styles.solicitacaoCard, index % 2 === 0 ? styles.cardEven : styles.cardOdd]}
      onPress={() => handleSelecionarSolicitacao(item)}
      activeOpacity={0.7}
    >
      <View style={styles.cardHeader}>
        <View style={styles.protocoloContainer}>
          <Icon name="description" size={16} color="#1976D2" />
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
          <Icon name="category" size={14} color="#666" />
          <Text style={styles.cardType}>{tipoLabel[item.tipo] || item.tipo}</Text>
        </View>
        <View style={styles.cardRow}>
          <Icon name="location-on" size={14} color="#666" />
          <Text style={styles.cardLocation}>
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

  // Tela de CPF
  if (!cpfConsultado) {
    return (
      <ScrollView 
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={styles.logoContainer}>
            <Icon name="search" size={36} color="#FFF" />
          </View>
          <Text style={styles.title}>Consultar Solicitações</Text>
          <Text style={styles.subtitle}>Digite seu CPF para consultar suas solicitações</Text>
        </View>

        <View style={styles.cpfCard}>
          <View style={styles.inputGroup}>
            <Icon name="badge" size={20} color="#1976D2" style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="CPF"
              placeholderTextColor="#999"
              value={cpfInformado}
              onChangeText={(text) => setCpfInformado(formatarCPF(text))}
              keyboardType="numeric"
              maxLength={14}
            />
          </View>

          {error && (
            <View style={styles.errorContainer}>
              <Icon name="error" size={16} color="#f44336" />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          <TouchableOpacity
            style={[
              styles.consultarButton,
              (!cpfInformado || cpfInformado.replace(/[^\d]/g, "").length !== 11) && styles.consultarButtonDisabled
            ]}
            onPress={handleConsultarCpf}
            disabled={!cpfInformado || cpfInformado.replace(/[^\d]/g, "").length !== 11}
          >
            <Icon name="search" size={20} color="#FFF" />
            <Text style={styles.consultarButtonText}>Consultar</Text>
          </TouchableOpacity>
        </View>

        {/* Modal de Alerta Customizado */}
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
      </ScrollView>
    );
  }

  // Tela de resultados
  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={["#1976D2"]} />
        }
      >
        {/* Card do CPF Consultado */}
        <View style={styles.cpfConsultadoCard}>
          <Icon name="person" size={24} color="#FFF" />
          <View style={styles.cpfConsultadoInfo}>
            <Text style={styles.cpfConsultadoLabel}>CPF Consultado</Text>
            <Text style={styles.cpfConsultadoValue}>{formatarCPF(cpfConsultado)}</Text>
          </View>
        </View>

        {/* Barra de Busca por Protocolo */}
        <View style={styles.buscaCard}>
          <Text style={styles.buscaTitle}>
            <Icon name="search" size={16} color="#0D47A1" /> Buscar por Protocolo
          </Text>
          
          <View style={styles.buscaContainer}>
            <View style={styles.buscaInputGroup}>
              <Icon name="receipt" size={20} color="#1976D2" />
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

        {/* Barra de Ordenação */}
        <View style={styles.sortBar}>
          <Text style={styles.sortLabel}>
            <Icon name="sort" size={16} color="#0D47A1" /> Ordenar por:
          </Text>
          <TouchableOpacity style={styles.sortButton} onPress={() => setSortModalVisible(true)}>
            <Text style={styles.sortButtonText}>
              {sortOptions.find(opt => opt.id === orderBy)?.label || "Data/Hora"}
            </Text>
            <Icon name={order === 'asc' ? 'arrow-upward' : 'arrow-downward'} size={16} color="#1976D2" />
          </TouchableOpacity>
        </View>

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

        {!loading && dadosOrdenados.length > 0 && (
          <>
            <FlatList
              data={dadosPaginados}
              keyExtractor={(item) => item.id?.toString() || item.protocolo}
              renderItem={renderSolicitacaoItem}
              scrollEnabled={false}
              contentContainerStyle={styles.listContainer}
            />
            
            {/* Componente de Paginação */}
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

      {/* Modal de Ordenação */}
      <Modal visible={sortModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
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
        </View>
      </Modal>

      {/* Modal de Detalhes da Solicitação */}
      <Modal visible={modalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, styles.detalhesModal]}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Detalhes da Solicitação</Text>
                <TouchableOpacity onPress={handleFecharDetalhes}>
                  <Icon name="close" size={24} color="#666" />
                </TouchableOpacity>
              </View>
              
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
                      <Icon name="category" size={16} color="#1976D2" /> Tipo
                    </Text>
                    <Text style={styles.detalhesInfoText}>{tipoLabel[selectedSolicitacao.tipo] || selectedSolicitacao.tipo}</Text>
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
                        <Icon name="message" size={16} color="#1976D2" /> Comentário
                      </Text>
                      <Text style={styles.detalhesInfoText}>{selectedSolicitacao.comentarioUsuario}</Text>
                    </View>
                  )}
                  
                  {selectedSolicitacao.resposta && (
                    <View style={styles.detalhesSection}>
                      <Text style={styles.detalhesSectionTitle}>
                        <Icon name="feedback" size={16} color="#4CAF50" /> Resposta
                      </Text>
                      <Text style={styles.detalhesResposta}>{selectedSolicitacao.resposta}</Text>
                    </View>
                  )}
                  
                  <TouchableOpacity 
                    style={styles.verMaisButton}
                    onPress={handleIrParaDetalhes}
                  >
                    <Text style={styles.verMaisButtonText}>Ver detalhes completos</Text>
                    <Icon name="arrow-forward" size={18} color="#FFF" />
                  </TouchableOpacity>
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = {
  container: {
    flex: 1,
    backgroundColor: "#E3F2FD",
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  backButtonText: {
    marginLeft: 8,
    fontSize: 14,
    color: "#1565C0",
    fontWeight: "500",
  },
  header: {
    alignItems: "center",
    marginBottom: 24,
  },
  logoContainer: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: "#1976D2",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#0D47A1",
    marginBottom: 8,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 14,
    color: "#1565C0",
    textAlign: "center",
  },
  cpfCard: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  inputGroup: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FAFAFA",
    borderRadius: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: "#E0E0E0",
    marginBottom: 16,
  },
  inputIcon: {
    marginRight: 8,
  },
  input: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 16,
    color: "#333",
  },
  consultarButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#1976D2",
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8,
  },
  consultarButtonDisabled: {
    backgroundColor: "#BBDEFB",
  },
  consultarButtonText: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "bold",
  },
  errorContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFEBEE",
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
    gap: 8,
  },
  errorText: {
    color: "#f44336",
    fontSize: 14,
    flex: 1,
  },
  cpfConsultadoCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#1976D2",
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    gap: 12,
  },
  cpfConsultadoInfo: {
    flex: 1,
  },
  cpfConsultadoLabel: {
    fontSize: 12,
    color: "rgba(255,255,255,0.8)",
  },
  cpfConsultadoValue: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#FFF",
    fontFamily: "monospace",
  },
  buscaCard: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  buscaTitle: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#0D47A1",
    marginBottom: 12,
  },
  buscaContainer: {
    gap: 12,
  },
  buscaInputGroup: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FAFAFA",
    borderRadius: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  buscaInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 14,
    color: "#333",
    marginLeft: 8,
  },
  buscaButtons: {
    flexDirection: "row",
    gap: 8,
  },
  buscarButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#1976D2",
    paddingVertical: 10,
    borderRadius: 8,
    gap: 4,
  },
  buscarButtonText: {
    color: "#FFF",
    fontSize: 14,
    fontWeight: "500",
  },
  limparButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#1976D2",
    paddingVertical: 10,
    borderRadius: 8,
    gap: 4,
  },
  limparButtonText: {
    color: "#1976D2",
    fontSize: 14,
    fontWeight: "500",
  },
  sortBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  sortLabel: {
    fontSize: 14,
    color: "#0D47A1",
  },
  sortButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#E3F2FD",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  sortButtonText: {
    fontSize: 14,
    color: "#1976D2",
    fontWeight: "500",
  },
  listContainer: {
    paddingBottom: 8,
  },
  solicitacaoCard: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  cardEven: {
    backgroundColor: "#FFF",
  },
  cardOdd: {
    backgroundColor: "#FAFAFA",
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  protocoloContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  protocoloText: {
    fontSize: 12,
    fontWeight: "bold",
    color: "#1976D2",
    fontFamily: "monospace",
  },
  statusChip: {
    flexDirection: "row",
    alignItems: "center",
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
    fontWeight: "bold",
  },
  cardBody: {
    gap: 6,
    marginBottom: 12,
  },
  cardRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  cardDate: {
    fontSize: 12,
    color: "#666",
  },
  cardType: {
    fontSize: 13,
    color: "#333",
    flex: 1,
  },
  cardLocation: {
    fontSize: 12,
    color: "#666",
    flex: 1,
  },
  cardFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#F0F0F0",
  },
  verDetalhesText: {
    fontSize: 12,
    color: "#1976D2",
    marginRight: 4,
  },
  loadingContainer: {
    alignItems: "center",
    paddingVertical: 40,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: "#1565C0",
  },
  infoContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#E3F2FD",
    padding: 16,
    borderRadius: 8,
    marginTop: 20,
    gap: 8,
  },
  infoText: {
    fontSize: 14,
    color: "#1976D2",
    textAlign: "center",
  },
  emptyContainer: {
    alignItems: "center",
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 14,
    color: "#999",
    marginTop: 12,
  },
  paginationInfo: {
    alignItems: "center",
    paddingVertical: 16,
  },
  paginationText: {
    fontSize: 12,
    color: "#666",
  },
  paginationContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 8,
    marginBottom: 8,
    gap: 4,
  },
  pageButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#FFF",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  pageButtonActive: {
    backgroundColor: "#1976D2",
    borderColor: "#1976D2",
  },
  pageButtonText: {
    fontSize: 14,
    color: "#333",
  },
  pageButtonTextActive: {
    color: "#FFF",
    fontWeight: "bold",
  },
  pageNavButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#FFF",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  pageNavButtonDisabled: {
    opacity: 0.5,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#FFF",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: height * 0.8,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#333",
  },
  sortOption: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  sortOptionActive: {
    backgroundColor: "#E3F2FD",
    paddingHorizontal: 12,
    marginHorizontal: -12,
    borderRadius: 8,
  },
  sortOptionText: {
    fontSize: 16,
    color: "#333",
  },
  sortOptionTextActive: {
    color: "#1976D2",
    fontWeight: "500",
  },
  detalhesModal: {
    maxHeight: height * 0.9,
  },
  detalhesSection: {
    marginBottom: 20,
  },
  detalhesSectionTitle: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#1976D2",
    marginBottom: 8,
  },
  detalhesProtocolo: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#0D47A1",
    fontFamily: "monospace",
  },
  detalhesInfoText: {
    fontSize: 14,
    color: "#555",
    lineHeight: 20,
  },
  detalhesResposta: {
    fontSize: 14,
    color: "#4CAF50",
    lineHeight: 20,
    backgroundColor: "#E8F5E9",
    padding: 12,
    borderRadius: 8,
  },
  verMaisButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#1976D2",
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8,
    marginTop: 8,
    marginBottom: 16,
  },
  verMaisButtonText: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "bold",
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
    width: width * 0.8,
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
};

export default Consulta;