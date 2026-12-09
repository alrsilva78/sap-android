// src/screens/ProtocoloDetalhe.js
import React, { useEffect, useState, useCallback, useRef } from 'react';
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
  BackHandler,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useFocusEffect } from '@react-navigation/native';
import api from '../services/api';

const { width, height } = Dimensions.get('window');

// Mapeamento de status
const getStatusConfig = (status) => {
  const statusNormalizado = String(status || '').toLowerCase().trim();
  const statusConfig = {
    aberto: { color: '#1976D2', label: 'Aberto', bg: '#E3F2FD' },
    'em análise': { color: '#FF9800', label: 'Em Análise', bg: '#FFF3E0' },
    'em andamento': { color: '#FF9800', label: 'Em Andamento', bg: '#FFF3E0' },
    atendida: { color: '#4CAF50', label: 'Atendida', bg: '#E8F5E9' },
    concluído: { color: '#4CAF50', label: 'Concluído', bg: '#E8F5E9' },
    concluido: { color: '#4CAF50', label: 'Concluído', bg: '#E8F5E9' },
    cancelada: { color: '#f44336', label: 'Cancelada', bg: '#FFEBEE' },
    cancelado: { color: '#f44336', label: 'Cancelado', bg: '#FFEBEE' },
  };
  return statusConfig[statusNormalizado] || { color: '#9E9E9E', label: status || 'Desconhecido', bg: '#F5F5F5' };
};

// Mapeamento de tipos
const tipoLabel = {
  iluminacao: '💡 Iluminação pública',
  poda: '🌳 Poda de árvore',
  tapa_buraco: '🕳️ Tapa buraco',
  asfalto: '🛣️ Asfalto',
  coleta_lixo: '🗑️ Coleta de lixo',
  saneamento: '🚰 Saneamento',
};

const tipoIcon = {
  iluminacao: '💡',
  poda: '🌳',
  tapa_buraco: '🕳️',
  asfalto: '🛣️',
  coleta_lixo: '🗑️',
  saneamento: '🚰',
};

const formatarData = (dataHora) => {
  if (!dataHora) return '-';
  try {
    const data = new Date(dataHora);
    return data.toLocaleString('pt-BR');
  } catch {
    return dataHora;
  }
};

const buildImageUrl = (imagePath) => {
  if (!imagePath) return null;
  if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
    return imagePath;
  }
  const baseURL = api.defaults.baseURL;
  const cleanPath = imagePath.startsWith('/') ? imagePath : '/' + imagePath;
  return `${baseURL}${cleanPath}`;
};

const ProtocoloDetalhe = ({ route, navigation }) => {
  const protocoloParam = route?.params?.protocolo;
  const protocoloValue = typeof protocoloParam === 'object' ? protocoloParam.protocolo : protocoloParam;
  
  const [solicitacao, setSolicitacao] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [historico, setHistorico] = useState([]);
  const [loadingHistorico, setLoadingHistorico] = useState(false);
  const [imagens, setImagens] = useState([]);
  const [loadingImagens, setLoadingImagens] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState('');
  const [historicoDrawerOpen, setHistoricoDrawerOpen] = useState(false);
  
  const [avaliacao, setAvaliacao] = useState({
    nota: 0,
    comentario: '',
    jaAvaliou: false,
    loading: false,
  });
  const [hoverAvaliacao, setHoverAvaliacao] = useState(0);
  const [avaliacaoAlertOpen, setAvaliacaoAlertOpen] = useState(false);
  const [avaliacaoSuccessOpen, setAvaliacaoSuccessOpen] = useState(false);
  
  const [avaliacaoModalNota, setAvaliacaoModalNota] = useState(0);
  const [avaliacaoModalComentario, setAvaliacaoModalComentario] = useState('');
  
  // Flags para controlar navegação
  const isForcingBack = useRef(false);
  const isAfterEvaluation = useRef(false);

  // Função para voltar (ignora interceptação se for forced)
  const executarVolta = useCallback(() => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('Consulta');
    }
  }, [navigation]);

  const verificarEVoltar = useCallback(() => {
    // Se for forced ou já avaliou, volta direto
    if (isForcingBack.current || isAfterEvaluation.current) {
      executarVolta();
      return true;
    }

    const statusConcluido = solicitacao?.status && 
      (solicitacao.status.toLowerCase() === 'concluído' || 
       solicitacao.status.toLowerCase() === 'concluido');
    
    if (!avaliacao.jaAvaliou && statusConcluido) {
      setAvaliacaoModalNota(0);
      setAvaliacaoModalComentario('');
      setAvaliacaoAlertOpen(true);
      return false;
    } else {
      executarVolta();
      return true;
    }
  }, [solicitacao, avaliacao.jaAvaliou, executarVolta]);

  const handleVoltar = () => {
    verificarEVoltar();
  };

  // Botão físico do Android
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      verificarEVoltar();
      return true;
    });
    return () => backHandler.remove();
  }, [verificarEVoltar]);

  // Interceptar navegação
  useFocusEffect(
    useCallback(() => {
      const unsubscribe = navigation.addListener('beforeRemove', (e) => {
        if (isForcingBack.current || isAfterEvaluation.current) {
          return;
        }

        const statusConcluido = solicitacao?.status && 
          (solicitacao.status.toLowerCase() === 'concluído' || 
           solicitacao.status.toLowerCase() === 'concluido');
        
        if (!avaliacao.jaAvaliou && statusConcluido) {
          e.preventDefault();
          setAvaliacaoModalNota(0);
          setAvaliacaoModalComentario('');
          setAvaliacaoAlertOpen(true);
        }
      });
      return unsubscribe;
    }, [navigation, solicitacao, avaliacao.jaAvaliou])
  );

  const handleAvaliarAgora = async (nota, comentario) => {
    if (nota > 0) {
      const sucesso = await salvarAvaliacao(nota, comentario);
      if (sucesso) {
        setAvaliacaoAlertOpen(false);
        // Marca que avaliou e volta
        isAfterEvaluation.current = true;
        executarVolta();
        // Reseta flag depois
        setTimeout(() => {
          isAfterEvaluation.current = false;
        }, 500);
      }
    }
  };

  const handleContinuarMesmoAssim = () => {
    setAvaliacaoAlertOpen(false);
    isForcingBack.current = true;
    executarVolta();
    setTimeout(() => {
      isForcingBack.current = false;
    }, 500);
  };

  // Mensagem de sucesso personalizada ao avaliar
  const mostrarMensagemSucesso = (nota, comentario) => {
    let mensagemNota = '';
    switch (nota) {
      case 1: mensagemNota = '😞 Que pena! Esperamos melhorar.';
        break;
      case 2: mensagemNota = '😕 Vamos trabalhar para melhorar!';
        break;
      case 3: mensagemNota = '😐 Obrigado, vamos buscar melhorar!';
        break;
      case 4: mensagemNota = '🙂 Que bom! Vamos continuar melhorando!';
        break;
      case 5: mensagemNota = '😍 Excelente! Ficamos muito felizes!';
        break;
      default: mensagemNota = 'Obrigado pela avaliação!';
    }
    
    Alert.alert(
      '⭐ Avaliação Registrada!',
      `${mensagemNota}\n\nNota: ${nota}/5${comentario ? `\nComentário: "${comentario}"` : ''}\n\nSua opinião é muito importante para nós!`,
      [{ text: 'OK', onPress: () => {} }]
    );
  };

  const carregarHistorico = useCallback(async (protocoloNumero) => {
    setLoadingHistorico(true);
    try {
      console.log(`Carregando histórico do protocolo: ${protocoloNumero}`);
      const response = await api.get(`/home/solicitacoes/historico/${protocoloNumero}`);
      setHistorico(response.data || []);
    } catch (err) {
      console.error('Erro ao carregar histórico:', err);
      setHistorico([]);
    } finally {
      setLoadingHistorico(false);
    }
  }, []);

  const carregarImagens = useCallback(async (protocoloNumero) => {
    setLoadingImagens(true);
    try {
      console.log(`Carregando imagens do protocolo: ${protocoloNumero}`);
      const response = await api.get(`/home/solicitacoes/imagens/${protocoloNumero}`);
      
      const imagensProcessadas = (response.data || []).map(img => ({
        ...img,
        url: buildImageUrl(img.url)
      }));
      
      setImagens(imagensProcessadas);
    } catch (err) {
      console.error('Erro ao carregar imagens:', err);
      setImagens([]);
    } finally {
      setLoadingImagens(false);
    }
  }, []);

  const carregarAvaliacaoExistente = useCallback(async (protocoloNumero) => {
    try {
      const response = await api.get(`/home/solicitacoes/avaliacao/${protocoloNumero}`);
      if (response.data && response.data.existe !== false && response.data.nota) {
        setAvaliacao(prev => ({
          ...prev,
          nota: response.data.nota,
          comentario: response.data.comentario || '',
          jaAvaliou: true,
        }));
      }
    } catch (err) {
      console.error('Erro ao carregar avaliação:', err);
    }
  }, []);

  const salvarAvaliacao = async (nota, comentario = null) => {
    const notaParaSalvar = nota || avaliacao.nota;
    const comentarioParaSalvar = comentario !== null ? comentario : avaliacao.comentario;

    if (notaParaSalvar === 0) {
      Alert.alert('Atenção', 'Por favor, selecione uma nota antes de avaliar.');
      return false;
    }

    setAvaliacao(prev => ({ ...prev, loading: true }));

    try {
      const response = await api.post(`/home/solicitacoes/avaliacao/${solicitacao?.protocolo}`, {
        nota: notaParaSalvar,
        comentario: comentarioParaSalvar || '',
      });

      if (response.data && response.data.success) {
        setAvaliacao(prev => ({
          ...prev,
          nota: notaParaSalvar,
          comentario: comentarioParaSalvar || '',
          jaAvaliou: true,
          loading: false,
        }));
        
        // Mostra mensagem de sucesso personalizada
        mostrarMensagemSucesso(notaParaSalvar, comentarioParaSalvar);
        return true;
      } else {
        throw new Error(response.data?.error || 'Erro ao salvar avaliação');
      }
    } catch (err) {
      console.error('Erro ao salvar avaliação:', err);
      Alert.alert('Erro', err.message || 'Erro ao salvar avaliação');
      setAvaliacao(prev => ({ ...prev, loading: false }));
      return false;
    }
  };

  const handleNotaChange = (nota) => {
    if (!avaliacao.jaAvaliou) {
      setAvaliacao(prev => ({ ...prev, nota }));
    }
  };

  const fetchDetalhes = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      if (!protocoloValue) {
        throw new Error('Protocolo não informado');
      }

      console.log(`Buscando detalhes do protocolo: ${protocoloValue}`);
      const response = await api.get(`/home/solicitacoes/protocolo/${protocoloValue}`);

      if (!response.data) {
        throw new Error('Dados da solicitação não encontrados');
      }

      setSolicitacao(response.data);

      if (response.data.protocolo) {
        await Promise.all([
          carregarHistorico(response.data.protocolo),
          carregarImagens(response.data.protocolo),
          carregarAvaliacaoExistente(response.data.protocolo),
        ]);
      }
    } catch (err) {
      console.error('Erro ao carregar detalhes:', err);
      if (err.response?.status === 404) {
        setError('Solicitação não encontrada');
      } else if (err.response?.status === 401 || err.response?.status === 403) {
        setError('Acesso negado. Verifique suas credenciais.');
      } else {
        setError(err.message || 'Erro ao carregar detalhes');
      }
    } finally {
      setLoading(false);
    }
  }, [protocoloValue, carregarHistorico, carregarImagens, carregarAvaliacaoExistente]);

  useEffect(() => {
    if (protocoloValue) {
      fetchDetalhes();
    } else {
      setError('Nenhum protocolo informado');
      setLoading(false);
    }
  }, [protocoloValue, fetchDetalhes]);

  const getStatusChip = (status) => {
    const config = getStatusConfig(status);
    return (
      <View style={[styles.statusChip, { backgroundColor: config.bg }]}>
        <Text style={[styles.statusText, { color: config.color }]}>{config.label}</Text>
      </View>
    );
  };

  const renderStatusIcon = (status) => {
    const statusNormalizado = String(status || '').toLowerCase().trim();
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

  const abrirPreview = (url) => {
    setPreviewUrl(url);
    setPreviewOpen(true);
  };

  const renderImagemItem = ({ item, index }) => (
    <TouchableOpacity
      style={styles.imageItem}
      onPress={() => abrirPreview(item.url)}
      activeOpacity={0.8}
    >
      <Image source={{ uri: item.url }} style={styles.previewImage} />
      <View style={styles.imageOverlay}>
        <Icon name="zoom-in" size={20} color="#FFF" />
      </View>
    </TouchableOpacity>
  );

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
          {/* Botão Voltar REMOVIDO */}
          <View style={styles.errorCard}>
            <Icon name="error" size={60} color="#f44336" />
            <Text style={styles.errorTitle}>Erro ao carregar solicitação</Text>
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity style={styles.retryButton} onPress={fetchDetalhes}>
              <Icon name="refresh" size={20} color="#FFF" />
              <Text style={styles.retryButtonText}>Tentar Novamente</Text>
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
          {/* Botão Voltar REMOVIDO */}
          <View style={styles.errorCard}>
            <Icon name="folder-open" size={60} color="#FF9800" />
            <Text style={styles.errorTitle}>Solicitação não encontrada</Text>
            <Text style={styles.errorText}>Não foi possível encontrar os detalhes desta solicitação.</Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor="#E3F2FD" />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Botão Voltar REMOVIDO */}

        <View style={styles.headerCard}>
          <Text style={styles.headerSubtitle}>Detalhes da Solicitação</Text>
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
            {tipoIcon[solicitacao.tipo] || '📋'} {tipoLabel[solicitacao.tipo] || solicitacao.tipo}
          </Text>
        </View>

        {imagens.length > 0 && (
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
                keyExtractor={(item, index) => item.id?.toString() || index.toString()}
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
              {solicitacao.municipio || '-'} / {solicitacao.cep || '-'}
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
          {solicitacao.comentarioResp && (
            <View style={[styles.comentarioCard, styles.respostaCard]}>
              <Text style={[styles.comentarioLabel, styles.respostaLabel]}>✓ Resposta da Prefeitura:</Text>
              <Text style={styles.comentarioText}>{solicitacao.comentarioResp}</Text>
            </View>
          )}
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Icon name="history" size={20} color="#1976D2" />
            <Text style={styles.cardTitle}>Histórico da Solicitação</Text>
            {historico.length > 0 && (
              <TouchableOpacity onPress={() => setHistoricoDrawerOpen(true)}>
                <Text style={styles.verMaisText}>Ver completo ({historico.length})</Text>
              </TouchableOpacity>
            )}
          </View>
          {loadingHistorico ? (
            <ActivityIndicator size="small" color="#1976D2" />
          ) : historico.length > 0 ? (
            historico.slice(0, 3).map((item, index) => (
              <View key={item.id || index} style={styles.historicoItem}>
                <View style={styles.historicoHeader}>
                  {renderStatusIcon(item.status)}
                  <Text style={styles.historicoStatus}>{item.status}</Text>
                </View>
                <Text style={styles.historicoData}>{formatarData(item.dataHora)}</Text>
                {item.observacao && <Text style={styles.historicoObs}>{item.observacao}</Text>}
              </View>
            ))
          ) : (
            <Text style={styles.emptyText}>Nenhum histórico de alterações encontrado</Text>
          )}
        </View>

        <View style={[styles.card, avaliacao.jaAvaliou && styles.avaliadoCard]}>
          <View style={styles.cardHeader}>
            <Icon name="star" size={20} color="#FFD700" />
            <Text style={styles.cardTitle}>{avaliacao.jaAvaliou ? 'Sua Avaliação' : 'Avalie nosso atendimento'}</Text>
          </View>

          {avaliacao.jaAvaliou ? (
            <View>
              <View style={styles.starsContainer}>
                {[1, 2, 3, 4, 5].map(star => (
                  <Icon
                    key={star}
                    name="star"
                    size={28}
                    color={star <= avaliacao.nota ? '#FFD700' : '#E0E0E0'}
                  />
                ))}
              </View>
              <Text style={styles.notaText}>Nota {avaliacao.nota}/5</Text>
              {avaliacao.comentario && (
                <View style={styles.comentarioAvaliacao}>
                  <Text style={styles.comentarioAvaliacaoLabel}>Seu comentário:</Text>
                  <Text style={styles.comentarioAvaliacaoText}>"{avaliacao.comentario}"</Text>
                </View>
              )}
              <Text style={styles.obrigadoText}>Obrigado pelo seu feedback!</Text>
            </View>
          ) : (
            <View>
              <Text style={styles.avaliacaoSubtitle}>Como você avalia nosso atendimento?</Text>
              <View style={styles.starsSelectContainer}>
                {[1, 2, 3, 4, 5].map(star => (
                  <TouchableOpacity key={star} onPress={() => handleNotaChange(star)}>
                    <Icon
                      name="star"
                      size={36}
                      color={(hoverAvaliacao || avaliacao.nota) >= star ? '#FFD700' : '#E0E0E0'}
                    />
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={styles.starHint}>
                {avaliacao.nota === 0 && '⭐ Clique nas estrelas para avaliar'}
                {avaliacao.nota === 1 && 'Muito Ruim'}
                {avaliacao.nota === 2 && 'Ruim'}
                {avaliacao.nota === 3 && 'Regular'}
                {avaliacao.nota === 4 && 'Bom'}
                {avaliacao.nota === 5 && 'Excelente!'}
              </Text>

              <TextInput
                style={styles.comentarioInput}
                placeholder="Conte-nos sua experiência com nosso serviço..."
                placeholderTextColor="#999"
                value={avaliacao.comentario}
                onChangeText={text => setAvaliacao(prev => ({ ...prev, comentario: text }))}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
              />

              <TouchableOpacity
                style={[styles.salvarButton, (avaliacao.loading || avaliacao.nota === 0) && styles.salvarButtonDisabled]}
                onPress={() => salvarAvaliacao(avaliacao.nota, null)}
                disabled={avaliacao.loading || avaliacao.nota === 0}
              >
                {avaliacao.loading ? (
                  <ActivityIndicator size="small" color="#333" />
                ) : (
                  <>
                    <Icon name="star" size={18} color="#333" />
                    <Text style={styles.salvarButtonText}>Salvar Avaliação</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          )}
        </View>
      </ScrollView>

      <Modal visible={previewOpen} transparent animationType="fade">
        <View style={styles.previewOverlay}>
          <TouchableOpacity style={styles.previewClose} onPress={() => setPreviewOpen(false)}>
            <Icon name="close" size={30} color="#FFF" />
          </TouchableOpacity>
          <Image source={{ uri: previewUrl }} style={styles.previewImageFull} resizeMode="contain" />
        </View>
      </Modal>

      <Modal visible={historicoDrawerOpen} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderLeft}>
                <Icon name="history" size={20} color="#1976D2" />
                <Text style={styles.modalTitle}>Histórico Completo</Text>
              </View>
              <TouchableOpacity onPress={() => setHistoricoDrawerOpen(false)}>
                <Icon name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalBody}>
              {historico.map((item, index) => (
                <View key={item.id || index} style={styles.historicoModalItem}>
                  <View style={styles.historicoModalHeader}>
                    {renderStatusIcon(item.status)}
                    <Text style={styles.historicoModalStatus}>{item.status}</Text>
                  </View>
                  <Text style={styles.historicoModalData}>{formatarData(item.dataHora)}</Text>
                  {item.observacao && <Text style={styles.historicoModalObs}>{item.observacao}</Text>}
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Modal de Avaliação para status Concluído */}
      <Modal visible={avaliacaoAlertOpen} transparent animationType="fade">
        <View style={styles.alertOverlay}>
          <View style={styles.alertContent}>
            <View style={styles.alertHeader}>
              <Icon name="star" size={40} color="#FF9800" />
              <Text style={styles.alertTitle}>Não vá sem avaliar! ⭐</Text>
              <Text style={styles.alertSubtitle}>Sua opinião é muito importante para nós</Text>
            </View>
            <View style={styles.alertBody}>
              <Text style={styles.alertMessage}>
                Como você avalia o atendimento recebido para o protocolo?
              </Text>
              <View style={styles.alertStars}>
                {[1, 2, 3, 4, 5].map(star => (
                  <TouchableOpacity
                    key={star}
                    onPress={() => setAvaliacaoModalNota(star)}
                  >
                    <Icon
                      name="star"
                      size={40}
                      color={avaliacaoModalNota >= star ? '#FFD700' : '#E0E0E0'}
                    />
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={styles.alertStarHint}>
                {avaliacaoModalNota === 0 && '⭐ Clique nas estrelas para avaliar'}
                {avaliacaoModalNota === 1 && 'Muito Ruim'}
                {avaliacaoModalNota === 2 && 'Ruim'}
                {avaliacaoModalNota === 3 && 'Regular'}
                {avaliacaoModalNota === 4 && 'Bom'}
                {avaliacaoModalNota === 5 && 'Excelente!'}
              </Text>
              <TextInput
                style={styles.alertInput}
                placeholder="Escreva um comentário (opcional)..."
                placeholderTextColor="#999"
                value={avaliacaoModalComentario}
                onChangeText={setAvaliacaoModalComentario}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
              />
            </View>
            <View style={styles.alertButtons}>
              <TouchableOpacity style={styles.alertButtonCancel} onPress={handleContinuarMesmoAssim}>
                <Text style={styles.alertButtonCancelText}>Continuar mesmo assim</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.alertButtonConfirm, avaliacaoModalNota === 0 && styles.alertButtonDisabled]}
                onPress={() => handleAvaliarAgora(avaliacaoModalNota, avaliacaoModalComentario)}
                disabled={avaliacaoModalNota === 0}
              >
                <Text style={styles.alertButtonConfirmText}>⭐ Avaliar Agora</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#E3F2FD',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  // Estilos do backButton REMOVIDOS
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#1565C0',
  },
  errorCard: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    marginTop: 20,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#0D47A1',
    marginTop: 16,
    marginBottom: 8,
  },
  errorText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginBottom: 20,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1976D2',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
    gap: 8,
  },
  retryButtonText: {
    color: '#FFF',
    fontWeight: 'bold',
  },
  headerCard: {
    backgroundColor: '#1976D2',
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
  },
  headerSubtitle: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.8)',
    marginBottom: 4,
  },
  headerProtocolo: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFF',
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  infoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexWrap: 'wrap',
  },
  infoLabel: {
    fontSize: 12,
    color: '#666',
  },
  infoValue: {
    fontSize: 12,
    color: '#333',
    fontWeight: '500',
  },
  card: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#0D47A1',
    flex: 1,
  },
  tipoText: {
    fontSize: 14,
    color: '#333',
    fontWeight: '500',
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
    flexWrap: 'wrap',
  },
  detailLabel: {
    fontSize: 13,
    color: '#666',
  },
  detailValue: {
    fontSize: 13,
    color: '#333',
    fontWeight: '500',
    flex: 1,
  },
  statusChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
  },
  comentarioCard: {
    backgroundColor: '#F5F5F5',
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
  },
  respostaCard: {
    backgroundColor: '#E8F5E9',
    borderWidth: 1,
    borderColor: '#4CAF50',
  },
  comentarioLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
  },
  respostaLabel: {
    color: '#4CAF50',
  },
  comentarioText: {
    fontSize: 13,
    color: '#333',
  },
  verMaisText: {
    fontSize: 12,
    color: '#1976D2',
  },
  historicoItem: {
    backgroundColor: '#FAFAFA',
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
  },
  historicoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  historicoStatus: {
    fontSize: 13,
    fontWeight: '600',
    color: '#333',
  },
  historicoData: {
    fontSize: 11,
    color: '#999',
    marginBottom: 4,
  },
  historicoObs: {
    fontSize: 12,
    color: '#666',
  },
  emptyText: {
    textAlign: 'center',
    color: '#999',
    paddingVertical: 20,
  },
  avaliadoCard: {
    backgroundColor: '#F5F5F5',
  },
  starsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  notaText: {
    fontSize: 13,
    color: '#666',
    textAlign: 'center',
    marginBottom: 12,
  },
  comentarioAvaliacao: {
    marginTop: 8,
    marginBottom: 8,
  },
  comentarioAvaliacaoLabel: {
    fontSize: 12,
    color: '#666',
  },
  comentarioAvaliacaoText: {
    fontSize: 13,
    color: '#333',
    fontStyle: 'italic',
  },
  obrigadoText: {
    fontSize: 11,
    color: '#999',
    marginTop: 8,
    textAlign: 'center',
  },
  avaliacaoSubtitle: {
    fontSize: 13,
    color: '#666',
    marginBottom: 12,
    textAlign: 'center',
  },
  starsSelectContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
    gap: 12,
  },
  starHint: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
    marginBottom: 16,
  },
  comentarioInput: {
    backgroundColor: '#FAFAFA',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    color: '#333',
    minHeight: 80,
    marginBottom: 12,
  },
  salvarButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFD700',
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8,
  },
  salvarButtonDisabled: {
    backgroundColor: '#E0E0E0',
  },
  salvarButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  imageList: {
    paddingVertical: 8,
  },
  imageItem: {
    width: 120,
    height: 120,
    marginRight: 12,
    borderRadius: 8,
    overflow: 'hidden',
    position: 'relative',
  },
  previewImage: {
    width: '100%',
    height: '100%',
  },
  imageOverlay: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: 20,
    padding: 6,
  },
  previewOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewClose: {
    position: 'absolute',
    top: 40,
    right: 20,
    zIndex: 1,
  },
  previewImageFull: {
    width: width,
    height: height * 0.8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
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
  modalHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#0D47A1',
  },
  modalBody: {
    maxHeight: height * 0.6,
  },
  historicoModalItem: {
    backgroundColor: '#FAFAFA',
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
  },
  historicoModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  historicoModalStatus: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  historicoModalData: {
    fontSize: 12,
    color: '#999',
    marginBottom: 4,
  },
  historicoModalObs: {
    fontSize: 13,
    color: '#666',
  },
  alertOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  alertContent: {
    backgroundColor: '#FFF',
    borderRadius: 20,
    overflow: 'hidden',
    width: width * 0.9,
  },
  alertHeader: {
    backgroundColor: '#FF9800',
    padding: 20,
    alignItems: 'center',
  },
  alertTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFF',
    marginTop: 8,
  },
  alertSubtitle: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.9)',
    marginTop: 4,
  },
  alertBody: {
    padding: 20,
  },
  alertMessage: {
    fontSize: 14,
    color: '#5D4037',
    textAlign: 'center',
    marginBottom: 16,
  },
  alertStars: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
    marginBottom: 8,
  },
  alertStarHint: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
    marginBottom: 16,
  },
  alertInput: {
    backgroundColor: '#FAFAFA',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    color: '#333',
    minHeight: 80,
  },
  alertButtons: {
    flexDirection: 'row',
    padding: 16,
    gap: 12,
  },
  alertButtonCancel: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FF9800',
  },
  alertButtonCancelText: {
    color: '#FF9800',
    fontSize: 14,
    fontWeight: '500',
  },
  alertButtonConfirm: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    backgroundColor: '#FF9800',
  },
  alertButtonDisabled: {
    backgroundColor: '#E0E0E0',
  },
  alertButtonConfirmText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '600',
  },
});

export default ProtocoloDetalhe;