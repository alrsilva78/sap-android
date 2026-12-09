// src/screens/ProtocoloDetalheAdmin.js
import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  Image,
  ActivityIndicator,
  SafeAreaView,
  StatusBar,
  Dimensions,
  TextInput,
  Alert,
  FlatList,
  RefreshControl,
  Platform,
  PermissionsAndroid,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import ReactNativeBlobUtil from 'react-native-blob-util';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '../services/api';
import Share from 'react-native-share';

const { width, height } = Dimensions.get('window');

// Mapeamento de status
const statusOptions = [
  { value: "Aberto", label: "Aberto", color: "#FF9800" },
  { value: "Em Análise", label: "Em Análise", color: "#2196F3" },
  { value: "Em Andamento", label: "Em Andamento", color: "#2196F3" },
  { value: "Atendida", label: "Atendida", color: "#4CAF50" },
  { value: "Concluído", label: "Concluído", color: "#4CAF50" },
  { value: "Cancelado", label: "Cancelado", color: "#f44336" },
];

const getStatusConfig = (status) => {
  const statusNormalizado = String(status || '').toLowerCase().trim();
  const statusConfig = {
    aberto: { color: '#1976D2', label: 'Aberto', bg: '#E3F2FD', icon: 'info' },
    'em aberto': { color: '#1976D2', label: 'Aberto', bg: '#E3F2FD', icon: 'info' },
    'em análise': { color: '#FF9800', label: 'Em Análise', bg: '#FFF3E0', icon: 'schedule' },
    'em andamento': { color: '#FF9800', label: 'Em Andamento', bg: '#FFF3E0', icon: 'update' },
    atendida: { color: '#4CAF50', label: 'Atendida', bg: '#E8F5E9', icon: 'check-circle' },
    concluído: { color: '#4CAF50', label: 'Concluído', bg: '#E8F5E9', icon: 'check-circle' },
    concluido: { color: '#4CAF50', label: 'Concluído', bg: '#E8F5E9', icon: 'check-circle' },
    cancelado: { color: '#f44336', label: 'Cancelado', bg: '#FFEBEE', icon: 'error' },
  };
  return statusConfig[statusNormalizado] || { color: '#9E9E9E', label: status || 'Desconhecido', bg: '#F5F5F5', icon: 'label' };
};

const tipoIcon = {
  iluminacao: "💡",
  poda: "🌳",
  tapa_buraco: "🕳️",
  asfalto: "🛣️",
  coleta_lixo: "🗑️",
  saneamento: "🚰",
};

const tipoLabel = {
  iluminacao: "Iluminação pública",
  poda: "Poda de árvore",
  tapa_buraco: "Tapa buraco",
  asfalto: "Asfalto",
  coleta_lixo: "Coleta de lixo",
  saneamento: "Saneamento",
};

const formatarData = function(dataHora) {
  if (!dataHora) return '-';
  try {
    var data = new Date(dataHora);
    return data.toLocaleString('pt-BR');
  } catch (err) {
    return dataHora;
  }
};

const buildImageUrl = function(protocolo, imagemId) {
  return api.defaults.baseURL + '/home/solicitacoes/imagem/' + protocolo + '/' + imagemId;
};

const ProtocoloDetalheAdmin = function({ route, navigation }) {
  var protocoloParam = route && route.params && route.params.protocolo;
  var protocoloValue = typeof protocoloParam === 'object' ? protocoloParam.protocolo : protocoloParam;
  
  var [solicitacao, setSolicitacao] = useState(null);
  var [loading, setLoading] = useState(true);
  var [error, setError] = useState(null);
  var [historico, setHistorico] = useState([]);
  var [loadingHistorico, setLoadingHistorico] = useState(false);
  var [historicoDrawerOpen, setHistoricoDrawerOpen] = useState(false);
  var [editando, setEditando] = useState(false);
  var [novoStatus, setNovoStatus] = useState("");
  var [comentarioResp, setComentarioResp] = useState("");
  var [salvando, setSalvando] = useState(false);
  
  var [imagens, setImagens] = useState([]);
  var [loadingImagens, setLoadingImagens] = useState(false);
  var [previewOpen, setPreviewOpen] = useState(false);
  var [previewUrl, setPreviewUrl] = useState("");
  var [excluirDialogOpen, setExcluirDialogOpen] = useState(false);
  var [imagemParaExcluir, setImagemParaExcluir] = useState(null);
  var [baixandoImagem, setBaixandoImagem] = useState(false);
  
  var [refreshing, setRefreshing] = useState(false);
  var [sucessoModalVisible, setSucessoModalVisible] = useState(false);
  var [sucessoMessage, setSucessoMessage] = useState("");

  // Função para compartilhar/salvar imagem
  const baixarImagem = async function(imagem) {
    if (baixandoImagem) {
      Alert.alert("Aguarde", "Processando...");
      return;
    }

    setBaixandoImagem(true);
    
    try {
      const protocoloNumero = solicitacao?.protocolo;
      if (!protocoloNumero) {
        Alert.alert("Erro", "Protocolo não encontrado.");
        setBaixandoImagem(false);
        return;
      }

      const url = buildImageUrl(protocoloNumero, imagem.id);
      const fileName = `sap_${protocoloNumero}_${imagem.id}.jpg`;
      
      const token = await AsyncStorage.getItem('@admin_token');
      const { config, fs } = ReactNativeBlobUtil;
      
      // Baixar para cache
      const tempPath = `${fs.dirs.CacheDir}/${fileName}`;
      
      const response = await config({
        fileCache: true,
        path: tempPath,
      }).fetch('GET', url, {
        'Authorization': token ? `Bearer ${token}` : '',
      });
      
      const downloadedPath = response.path();
      
      // Abrir opções de compartilhamento (WhatsApp, Drive, Salvar, etc)
      await Share.open({
        url: `file://${downloadedPath}`,
        type: 'image/jpeg',
        title: 'Salvar imagem',
        subject: 'Imagem da solicitação',
        failOnCancel: false,
      });
      
      // Limpar cache
      await fs.unlink(downloadedPath);
      
    } catch (error) {
      if (error.message !== 'User did not share') {
        console.error('Erro:', error);
        Alert.alert("Erro", "Não foi possível processar a imagem.");
      }
    } finally {
      setBaixandoImagem(false);
    }
  };

  var carregarHistorico = useCallback(function(protocoloNumero) {
    setLoadingHistorico(true);
    return api.get('/home/solicitacoes/historico/' + protocoloNumero)
      .then(function(response) {
        setHistorico(response.data || []);
      })
      .catch(function(err) {
        console.error('Erro ao carregar histórico:', err);
        setHistorico([]);
      })
      .finally(function() {
        setLoadingHistorico(false);
      });
  }, []);

  var carregarImagens = useCallback(function(protocoloNumero) {
    setLoadingImagens(true);
    return api.get('/home/solicitacoes/imagens/' + protocoloNumero)
      .then(function(response) {
        var imagensProcessadas = (response.data || []).map(function(img) {
          return {
            id: img.id,
            nome: img.nome,
            indice: img.indice,
            url: buildImageUrl(protocoloNumero, img.id)
          };
        });
        setImagens(imagensProcessadas);
      })
      .catch(function(err) {
        console.error('Erro ao carregar imagens:', err);
        setImagens([]);
      })
      .finally(function() {
        setLoadingImagens(false);
      });
  }, []);

  var fetchDetalhes = useCallback(function() {
    setLoading(true);
    setError(null);

    if (!protocoloValue) {
      setError('Protocolo não informado');
      setLoading(false);
      return;
    }

    console.log('Buscando detalhes do protocolo: ' + protocoloValue);
    
    api.get('/home/solicitacoes/protocolo/' + protocoloValue)
      .then(function(response) {
        if (!response.data) {
          throw new Error('Dados da solicitação não encontrados');
        }
        
        setSolicitacao(response.data);
        setNovoStatus(response.data.status);
        setComentarioResp(response.data.comentarioResp || "");
        
        if (response.data.protocolo) {
          return Promise.all([
            carregarHistorico(response.data.protocolo),
            carregarImagens(response.data.protocolo)
          ]);
        }
      })
      .catch(function(err) {
        console.error('Erro ao carregar detalhes:', err);
        if (err.response && err.response.status === 404) {
          setError('Solicitação não encontrada');
        } else if (err.response && (err.response.status === 401 || err.response.status === 403)) {
          setError('Acesso negado. Faça login novamente.');
          navigation.replace('Login');
        } else {
          setError(err.message || 'Erro ao carregar detalhes');
        }
      })
      .finally(function() {
        setLoading(false);
      });
  }, [protocoloValue, carregarHistorico, carregarImagens, navigation]);

  var onRefresh = useCallback(function() {
    setRefreshing(true);
    fetchDetalhes();
    setRefreshing(false);
  }, [fetchDetalhes]);

  useEffect(function() {
    if (protocoloValue) {
      fetchDetalhes();
    } else {
      setError('Nenhum protocolo informado');
      setLoading(false);
    }
  }, [protocoloValue, fetchDetalhes]);

  var handleAtualizarStatus = function() {
    if (!solicitacao) return;
    
    setSalvando(true);
    
    api.put('/home/solicitacoes/atualizar', {
      id: solicitacao.id,
      protocolo: solicitacao.protocolo,
      status: novoStatus,
      comentarioResp: comentarioResp,
    })
      .then(function(response) {
        if (response.data && response.data.success === false) {
          throw new Error(response.data.error || "Erro ao atualizar status");
        }
        
        setSolicitacao({
          id: solicitacao.id,
          protocolo: solicitacao.protocolo,
          dataHora: solicitacao.dataHora,
          tipo: solicitacao.tipo,
          nome: solicitacao.nome,
          email: solicitacao.email,
          telefone: solicitacao.telefone,
          endereco: solicitacao.endereco,
          bairro: solicitacao.bairro,
          municipio: solicitacao.municipio,
          cep: solicitacao.cep,
          comentarioUsuario: solicitacao.comentarioUsuario,
          status: novoStatus,
          comentarioResp: comentarioResp,
        });
        
        if (solicitacao.protocolo) {
          return carregarHistorico(solicitacao.protocolo);
        }
      })
      .then(function() {
        setEditando(false);
        setSucessoMessage("Status atualizado com sucesso!");
        setSucessoModalVisible(true);
      })
      .catch(function(error) {
        console.error('Erro ao atualizar:', error);
        Alert.alert('Erro', 'Erro ao atualizar status: ' + error.message);
      })
      .finally(function() {
        setSalvando(false);
      });
  };

  var handleVoltar = function() {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('PainelControle');
    }
  };

  var excluirImagem = function() {
    if (!imagemParaExcluir) return;
    Alert.alert('Aviso', 'Exclusão de imagem não disponível no backend atualmente');
    setExcluirDialogOpen(false);
    setImagemParaExcluir(null);
  };

  var confirmarExcluirImagem = function(imagem) {
    setImagemParaExcluir(imagem);
    setExcluirDialogOpen(true);
  };

  var abrirPreview = function(url) {
    setPreviewUrl(url);
    setPreviewOpen(true);
  };

  var getStatusChip = function(status) {
    var config = getStatusConfig(status);
    return (
      <View style={[styles.statusChip, { backgroundColor: config.bg }]}>
        <Icon name={config.icon} size={14} color={config.color} style={{ marginRight: 4 }} />
        <Text style={[styles.statusText, { color: config.color }]}>{config.label}</Text>
      </View>
    );
  };

  var renderStatusIcon = function(status) {
    var statusNormalizado = String(status || '').toLowerCase().trim();
    switch (statusNormalizado) {
      case 'aberto':
        return <Icon name="info" size={16} color="#1976D2" />;
      case 'em análise':
      case 'em andamento':
        return <Icon name="schedule" size={16} color="#FF9800" />;
      case 'atendida':
      case 'concluído':
      case 'concluido':
        return <Icon name="check-circle" size={16} color="#4CAF50" />;
      case 'cancelada':
      case 'cancelado':
        return <Icon name="warning" size={16} color="#f44336" />;
      default:
        return <Icon name="info" size={16} color="#9E9E9E" />;
    }
  };

  var getStatusColorHistorico = function(status) {
    var statusNormalizado = String(status || "").toLowerCase().trim();
    switch (statusNormalizado) {
      case "aberto": return "#1976D2";
      case "em análise": case "em andamento": return "#FF9800";
      case "atendida": case "concluído": return "#4CAF50";
      case "cancelada": case "cancelado": return "#f44336";
      default: return "#9e9e9e";
    }
  };

  var renderImagemItem = function({ item, index }) {
    return (
      <TouchableOpacity
        style={styles.imageItem}
        onPress={function() { abrirPreview(item.url); }}
        activeOpacity={0.8}
      >
        <Image source={{ uri: item.url }} style={styles.previewImage} />
        <View style={styles.imageOverlayButtons}>
          <TouchableOpacity 
            style={styles.imageOverlayButton}
            onPress={function() { baixarImagem(item); }}
            disabled={baixandoImagem}
          >
            {baixandoImagem ? (
              <ActivityIndicator size="small" color="#FFF" />
            ) : (
              <Icon name="share" size={18} color="#FFF" />
            )}
          </TouchableOpacity>
          <TouchableOpacity 
            style={styles.imageOverlayButton}
            onPress={function() { confirmarExcluirImagem(item); }}
          >
            <Icon name="delete" size={18} color="#FFF" />
          </TouchableOpacity>
          <TouchableOpacity 
            style={styles.imageOverlayButton}
            onPress={function() { abrirPreview(item.url); }}
          >
            <Icon name="zoom-in" size={18} color="#FFF" />
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle="dark-content" backgroundColor="#E3F2FD" />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#1976D2" />
          <Text style={styles.loadingText}>Carregando detalhes da solicitação...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle="dark-content" backgroundColor="#E3F2FD" />
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.errorCard}>
            <Icon name="error" size={60} color="#f44336" />
            <Text style={styles.errorTitle}>Erro ao carregar solicitação</Text>
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity style={styles.retryButton} onPress={fetchDetalhes}>
              <Icon name="refresh" size={20} color="#FFF" />
              <Text style={styles.retryButtonText}>Tentar Novamente</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.retryButton, { backgroundColor: '#666', marginTop: 10 }]} onPress={handleVoltar}>
              <Icon name="arrow-back" size={20} color="#FFF" />
              <Text style={styles.retryButtonText}>Voltar</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (!solicitacao) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle="dark-content" backgroundColor="#E3F2FD" />
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.errorCard}>
            <Icon name="folder-open" size={60} color="#FF9800" />
            <Text style={styles.errorTitle}>Solicitação não encontrada</Text>
            <Text style={styles.errorText}>Não foi possível encontrar os detalhes desta solicitação.</Text>
            <TouchableOpacity style={styles.retryButton} onPress={handleVoltar}>
              <Icon name="arrow-back" size={20} color="#FFF" />
              <Text style={styles.retryButtonText}>Voltar</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor="#E3F2FD" />
      
      <ScrollView 
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#1976D2']} />
        }
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerCard}>
          <Text style={styles.headerSubtitle}>Detalhes da Solicitação - Modo Admin</Text>
          <Text style={styles.headerProtocolo}>Protocolo: {solicitacao.protocolo}</Text>
        </View>

        <View style={styles.infoRow}>
          <View style={styles.infoItem}>
            <Icon name="event" size={18} color="#1976D2" />
            <Text style={styles.infoLabel}>Data/Hora:</Text>
            <Text style={styles.infoValue}>{formatarData(solicitacao.dataHora)}</Text>
          </View>
          <View style={styles.infoItem}>
            <Icon name="label" size={18} color="#1976D2" />
            <Text style={styles.infoLabel}>Status:</Text>
            {getStatusChip(solicitacao.status)}
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Icon name="assignment" size={20} color="#1976D2" />
            <Text style={styles.cardTitle}>Tipo de Solicitação</Text>
          </View>
          <Text style={styles.tipoText}>
            {(tipoIcon[solicitacao.tipo] || '📋')} {(tipoLabel[solicitacao.tipo] || solicitacao.tipo)}
          </Text>
        </View>

        {(imagens.length > 0 || loadingImagens) && (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Icon name="image" size={20} color="#1976D2" />
              <Text style={styles.cardTitle}>Imagens Anexadas ({imagens.length})</Text>
            </View>
            {loadingImagens ? (
              <ActivityIndicator size="small" color="#1976D2" />
            ) : (
              <FlatList
                data={imagens}
                keyExtractor={function(item, index) { return (item.id && item.id.toString()) || index.toString(); }}
                renderItem={renderImagemItem}
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.imageList}
              />
            )}
          </View>
        )}

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Icon name="person" size={20} color="#1976D2" />
            <Text style={styles.cardTitle}>Dados Pessoais</Text>
          </View>
          <View style={styles.detailRow}>
            <Icon name="person" size={16} color="#666" />
            <Text style={styles.detailLabel}>Nome:</Text>
            <Text style={styles.detailValue}>{solicitacao.nome}</Text>
          </View>
          <View style={styles.detailRow}>
            <Icon name="email" size={16} color="#666" />
            <Text style={styles.detailLabel}>E-mail:</Text>
            <Text style={styles.detailValue}>{solicitacao.email}</Text>
          </View>
          <View style={styles.detailRow}>
            <Icon name="phone" size={16} color="#666" />
            <Text style={styles.detailLabel}>Telefone:</Text>
            <Text style={styles.detailValue}>{solicitacao.telefone}</Text>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Icon name="home" size={20} color="#1976D2" />
            <Text style={styles.cardTitle}>Endereço</Text>
          </View>
          <View style={styles.detailRow}>
            <Icon name="location-on" size={16} color="#666" />
            <Text style={styles.detailLabel}>Endereço:</Text>
            <Text style={styles.detailValue}>{solicitacao.endereco}</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Bairro:</Text>
            <Text style={styles.detailValue}>{solicitacao.bairro || '-'}</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Município / CEP:</Text>
            <Text style={styles.detailValue}>
              {(solicitacao.municipio || '-')} / {(solicitacao.cep || '-')}
            </Text>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Icon name="message" size={20} color="#1976D2" />
            <Text style={styles.cardTitle}>Comentários</Text>
          </View>
          
          <View style={styles.comentarioCard}>
            <Text style={styles.comentarioLabel}>Comentário do Usuário:</Text>
            <Text style={styles.comentarioText}>{solicitacao.comentarioUsuario || 'Nenhum comentário'}</Text>
          </View>

          <View style={[styles.comentarioCard, editando ? styles.editandoCard : styles.respostaCard]}>
            <View style={styles.respostaHeader}>
              <Icon 
                name={editando ? "edit" : "check-circle"} 
                size={16} 
                color={editando ? "#FF9800" : "#4CAF50"} 
              />
              <Text style={[styles.comentarioLabel, editando ? styles.editandoLabel : styles.respostaLabel]}>
                {editando ? "Editar Resposta da Prefeitura:" : "Resposta da Prefeitura:"}
              </Text>
            </View>
            
            {editando ? (
              <TextInput
                style={styles.respostaInput}
                placeholder="Digite sua resposta para o solicitante (máximo 250 caracteres)..."
                placeholderTextColor="#999"
                value={comentarioResp}
                onChangeText={function(text) {
                  if (text.length <= 250) setComentarioResp(text);
                }}
                multiline={true}
                numberOfLines={4}
                textAlignVertical="top"
                maxLength={250}
              />
            ) : (
              <Text style={styles.comentarioText}>
                {solicitacao.comentarioResp || "Nenhuma resposta registrada ainda"}
              </Text>
            )}
          </View>

          <View style={styles.buttonContainer}>
            {!editando ? (
              <TouchableOpacity 
                style={styles.editButton}
                onPress={function() { 
                  setEditando(true); 
                  setNovoStatus(solicitacao.status); 
                  setComentarioResp(solicitacao.comentarioResp || ""); 
                }}
              >
                <Icon name="edit" size={18} color="#FFF" />
                <Text style={styles.buttonText}>Editar Resposta e Status</Text>
              </TouchableOpacity>
            ) : (
              <React.Fragment>
                <TouchableOpacity 
                  style={styles.cancelButton}
                  onPress={function() { 
                    setEditando(false); 
                    setNovoStatus(solicitacao.status); 
                    setComentarioResp(solicitacao.comentarioResp || ""); 
                  }}
                  disabled={salvando}
                >
                  <Text style={styles.cancelButtonText}>Cancelar</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={styles.saveButton}
                  onPress={handleAtualizarStatus}
                  disabled={salvando}
                >
                  {salvando ? (
                    <ActivityIndicator size="small" color="#FFF" />
                  ) : (
                    <React.Fragment>
                      <Icon name="save" size={18} color="#FFF" />
                      <Text style={styles.buttonText}>Salvar Alterações</Text>
                    </React.Fragment>
                  )}
                </TouchableOpacity>
              </React.Fragment>
            )}
          </View>

          {editando && (
            <View style={styles.statusSelectContainer}>
              <Text style={styles.statusSelectLabel}>Alterar Status da Solicitação:</Text>
              <View style={styles.statusOptionsList}>
                {statusOptions.map(function(opt) {
                  return (
                    <TouchableOpacity
                      key={opt.value}
                      style={[
                        styles.statusOption,
                        novoStatus === opt.value && styles.statusOptionSelected,
                        { borderColor: opt.color }
                      ]}
                      onPress={function() { setNovoStatus(opt.value); }}
                    >
                      <View style={[styles.statusOptionChip, { backgroundColor: opt.color + '20' }]}>
                        <Text style={[styles.statusOptionText, { color: opt.color }]}>{opt.label}</Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Icon name="history" size={20} color="#1976D2" />
            <Text style={styles.cardTitle}>Histórico da Solicitação</Text>
            {historico.length > 0 && (
              <TouchableOpacity onPress={function() { setHistoricoDrawerOpen(true); }}>
                <Text style={styles.verMaisText}>Ver completo ({historico.length})</Text>
              </TouchableOpacity>
            )}
          </View>
          
          {loadingHistorico ? (
            <ActivityIndicator size="small" color="#1976D2" />
          ) : historico.length > 0 ? (
            (function() {
              var items = [];
              for (var i = 0; i < Math.min(historico.length, 3); i++) {
                var item = historico[i];
                items.push(
                  <View 
                    key={item.id || i} 
                    style={[
                      styles.historicoItem,
                      { borderLeftColor: getStatusColorHistorico(item.status) }
                    ]}
                  >
                    <View style={styles.historicoHeader}>
                      {renderStatusIcon(item.status)}
                      <Text style={styles.historicoStatus}>{item.status}</Text>
                    </View>
                    <Text style={styles.historicoData}>{formatarData(item.dataHora)}</Text>
                    {item.observacao ? <Text style={styles.historicoObs}>{item.observacao}</Text> : null}
                  </View>
                );
              }
              return items;
            })()
          ) : (
            <Text style={styles.emptyText}>Nenhum histórico de alterações encontrado</Text>
          )}
          
          {historico.length > 3 && (
            <TouchableOpacity style={styles.verMaisButton} onPress={function() { setHistoricoDrawerOpen(true); }}>
              <Text style={styles.verMaisButtonText}>+ Ver mais {historico.length - 3} alterações</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>

      {/* Modais... (manter os mesmos modais do seu código original) */}
      <Modal visible={sucessoModalVisible} transparent={true} animationType="fade">
        <View style={styles.sucessoOverlay}>
          <View style={styles.sucessoContent}>
            <View style={styles.sucessoHeader}>
              <Icon name="check-circle" size={60} color="#4CAF50" />
            </View>
            <View style={styles.sucessoBody}>
              <Text style={styles.sucessoTitulo}>Sucesso!</Text>
              <Text style={styles.sucessoMessage}>{sucessoMessage}</Text>
              <TouchableOpacity 
                style={styles.sucessoButton}
                onPress={function() { setSucessoModalVisible(false); }}
              >
                <Text style={styles.sucessoButtonText}>OK</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={previewOpen} transparent={true} animationType="fade">
        <View style={styles.previewOverlay}>
          <TouchableOpacity style={styles.previewClose} onPress={function() { setPreviewOpen(false); }}>
            <Icon name="close" size={30} color="#FFF" />
          </TouchableOpacity>
          <Image source={{ uri: previewUrl }} style={styles.previewImageFull} resizeMode="contain" />
        </View>
      </Modal>

      <Modal visible={excluirDialogOpen} transparent={true} animationType="fade">
        <View style={styles.alertOverlay}>
          <View style={styles.alertContent}>
            <View style={styles.alertHeaderWarning}>
              <Icon name="warning" size={40} color="#f44336" />
              <Text style={styles.alertTitleWarning}>Confirmar exclusão</Text>
            </View>
            <View style={styles.alertBody}>
              <Text style={styles.alertMessage}>Tem certeza que deseja excluir esta imagem?</Text>
            </View>
            <View style={styles.alertButtons}>
              <TouchableOpacity style={styles.alertButtonCancel} onPress={function() { setExcluirDialogOpen(false); }}>
                <Text style={styles.alertButtonCancelText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.alertButtonConfirmDanger} onPress={excluirImagem}>
                <Text style={styles.alertButtonConfirmText}>Excluir</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={historicoDrawerOpen} transparent={true} animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderLeft}>
                <Icon name="history" size={20} color="#1976D2" />
                <Text style={styles.modalTitle}>Histórico Completo</Text>
                <Text style={styles.modalSubtitle}>Protocolo {(solicitacao && solicitacao.protocolo) || ''}</Text>
              </View>
              <TouchableOpacity onPress={function() { setHistoricoDrawerOpen(false); }}>
                <Icon name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalBody}>
              {loadingHistorico ? (
                <ActivityIndicator size="large" color="#1976D2" style={{ marginTop: 20 }} />
              ) : historico.length > 0 ? (
                (function() {
                  var items = [];
                  for (var i = 0; i < historico.length; i++) {
                    var item = historico[i];
                    items.push(
                      <View 
                        key={item.id || i} 
                        style={[
                          styles.historicoModalItem,
                          { borderLeftColor: getStatusColorHistorico(item.status) }
                        ]}
                      >
                        <View style={styles.historicoModalHeader}>
                          {renderStatusIcon(item.status)}
                          <Text style={styles.historicoModalStatus}>{item.status}</Text>
                        </View>
                        <Text style={styles.historicoModalData}>{formatarData(item.dataHora)}</Text>
                        {item.observacao ? <Text style={styles.historicoModalObs}>{item.observacao}</Text> : null}
                      </View>
                    );
                  }
                  return items;
                })()
              ) : (
                <Text style={styles.emptyText}>Nenhum histórico encontrado</Text>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#E3F2FD' },
  scrollContent: { padding: 16, paddingBottom: 32 },
  loadingContainer: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  loadingText: { marginTop: 16, fontSize: 16, color: '#1565C0' },
  errorCard: { backgroundColor: '#FFF', borderRadius: 16, padding: 24, alignItems: 'center', marginTop: 20 },
  errorTitle: { fontSize: 18, fontWeight: 'bold', color: '#0D47A1', marginTop: 16, marginBottom: 8 },
  errorText: { fontSize: 14, color: '#666', textAlign: 'center', marginBottom: 20 },
  retryButton: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1976D2', paddingHorizontal: 20, paddingVertical: 10, borderRadius: 8, gap: 8 },
  retryButtonText: { color: '#FFF', fontWeight: 'bold' },
  headerCard: { backgroundColor: '#1976D2', borderRadius: 16, padding: 20, marginBottom: 16 },
  headerSubtitle: { fontSize: 14, color: 'rgba(255,255,255,0.8)', marginBottom: 4 },
  headerProtocolo: { fontSize: 20, fontWeight: 'bold', color: '#FFF' },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: '#FFF', borderRadius: 12, padding: 12, marginBottom: 16 },
  infoItem: { flexDirection: 'row', alignItems: 'center', gap: 4, flexWrap: 'wrap' },
  infoLabel: { fontSize: 12, color: '#666' },
  infoValue: { fontSize: 12, color: '#333', fontWeight: '500' },
  card: { backgroundColor: '#FFF', borderRadius: 12, padding: 16, marginBottom: 16 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12, gap: 8 },
  cardTitle: { fontSize: 16, fontWeight: 'bold', color: '#0D47A1', flex: 1 },
  tipoText: { fontSize: 14, color: '#333', fontWeight: '500' },
  detailRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8, gap: 8, flexWrap: 'wrap' },
  detailLabel: { fontSize: 13, color: '#666' },
  detailValue: { fontSize: 13, color: '#333', fontWeight: '500', flex: 1 },
  statusChip: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
  statusText: { fontSize: 11, fontWeight: '600' },
  comentarioCard: { backgroundColor: '#F5F5F5', borderRadius: 8, padding: 12, marginBottom: 12 },
  respostaCard: { backgroundColor: '#E8F5E9', borderWidth: 1, borderColor: '#4CAF50' },
  editandoCard: { backgroundColor: '#FFF3E0', borderWidth: 1, borderColor: '#FF9800' },
  respostaHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  comentarioLabel: { fontSize: 12, color: '#666' },
  respostaLabel: { color: '#4CAF50' },
  editandoLabel: { color: '#FF9800' },
  comentarioText: { fontSize: 13, color: '#333' },
  respostaInput: { backgroundColor: '#FAFAFA', borderWidth: 1, borderColor: '#E0E0E0', borderRadius: 8, padding: 12, fontSize: 14, color: '#333', minHeight: 100, textAlignVertical: 'top' },
  buttonContainer: { flexDirection: 'row', justifyContent: 'flex-end', gap: 12, marginBottom: 16 },
  editButton: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1976D2', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8, gap: 8 },
  saveButton: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#4CAF50', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8, gap: 8 },
  cancelButton: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8, borderWidth: 1, borderColor: '#1976D2' },
  cancelButtonText: { color: '#1976D2', fontWeight: '500' },
  buttonText: { color: '#FFF', fontWeight: '500' },
  statusSelectContainer: { marginTop: 8 },
  statusSelectLabel: { fontSize: 13, fontWeight: '600', color: '#0D47A1', marginBottom: 12 },
  statusOptionsList: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statusOption: { padding: 4, borderRadius: 20, borderWidth: 1 },
  statusOptionSelected: { backgroundColor: '#E3F2FD' },
  statusOptionChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16 },
  statusOptionText: { fontSize: 12, fontWeight: '500' },
  imageList: { paddingVertical: 8 },
  imageItem: { width: 140, height: 140, marginRight: 12, borderRadius: 8, overflow: 'hidden', position: 'relative' },
  previewImage: { width: '100%', height: '100%' },
  imageOverlayButtons: { position: 'absolute', bottom: 8, right: 8, flexDirection: 'row', gap: 6 },
  imageOverlayButton: { backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 16, padding: 6 },
  previewOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', alignItems: 'center', justifyContent: 'center' },
  previewClose: { position: 'absolute', top: 40, right: 20, zIndex: 1 },
  previewImageFull: { width: width, height: height * 0.8 },
  verMaisText: { fontSize: 12, color: '#1976D2' },
  verMaisButton: { alignItems: 'center', marginTop: 12, paddingVertical: 8 },
  verMaisButtonText: { fontSize: 12, color: '#1976D2' },
  historicoItem: { backgroundColor: '#FAFAFA', borderRadius: 8, padding: 12, marginBottom: 8, borderLeftWidth: 3 },
  historicoHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  historicoStatus: { fontSize: 13, fontWeight: '600', color: '#333' },
  historicoData: { fontSize: 11, color: '#999', marginBottom: 4 },
  historicoObs: { fontSize: 12, color: '#666' },
  emptyText: { textAlign: 'center', color: '#999', paddingVertical: 20 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#FFF', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, maxHeight: height * 0.8 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  modalHeaderLeft: { flex: 1 },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: '#0D47A1' },
  modalSubtitle: { fontSize: 12, color: '#666', marginTop: 2 },
  modalBody: { maxHeight: height * 0.6 },
  historicoModalItem: { backgroundColor: '#FAFAFA', borderRadius: 8, padding: 12, marginBottom: 8, borderLeftWidth: 3 },
  historicoModalHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  historicoModalStatus: { fontSize: 14, fontWeight: '600', color: '#333' },
  historicoModalData: { fontSize: 12, color: '#999', marginBottom: 4 },
  historicoModalObs: { fontSize: 13, color: '#666' },
  alertOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center', padding: 16 },
  alertContent: { backgroundColor: '#FFF', borderRadius: 20, overflow: 'hidden', width: width * 0.9 },
  alertHeaderWarning: { backgroundColor: '#FFEBEE', padding: 20, alignItems: 'center' },
  alertTitleWarning: { fontSize: 20, fontWeight: 'bold', color: '#f44336', marginTop: 8 },
  alertBody: { padding: 20 },
  alertMessage: { fontSize: 14, color: '#333', textAlign: 'center' },
  alertButtons: { flexDirection: 'row', padding: 16, gap: 12 },
  alertButtonCancel: { flex: 1, paddingVertical: 12, borderRadius: 8, alignItems: 'center', borderWidth: 1, borderColor: '#1976D2' },
  alertButtonCancelText: { color: '#1976D2', fontSize: 14, fontWeight: '500' },
  alertButtonConfirmDanger: { flex: 1, paddingVertical: 12, borderRadius: 8, alignItems: 'center', backgroundColor: '#f44336' },
  alertButtonConfirmText: { color: '#FFF', fontSize: 14, fontWeight: '600' },
  sucessoOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center', padding: 16 },
  sucessoContent: { backgroundColor: '#FFF', borderRadius: 20, overflow: 'hidden', width: width * 0.8, alignItems: 'center' },
  sucessoHeader: { backgroundColor: '#E8F5E9', padding: 20, alignItems: 'center', width: '100%' },
  sucessoBody: { padding: 24, alignItems: 'center', width: '100%' },
  sucessoTitulo: { fontSize: 22, fontWeight: 'bold', color: '#2E7D32', marginBottom: 12 },
  sucessoMessage: { fontSize: 16, color: '#333', textAlign: 'center', marginBottom: 24, lineHeight: 22 },
  sucessoButton: { backgroundColor: '#4CAF50', paddingHorizontal: 40, paddingVertical: 12, borderRadius: 30, alignItems: 'center' },
  sucessoButtonText: { color: '#FFF', fontSize: 16, fontWeight: 'bold' },
});

export default ProtocoloDetalheAdmin;