// src/screens/PainelControle.js
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Modal,
  SafeAreaView,
  StatusBar,
  ActivityIndicator,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useAuth } from './AuthContext';

const PainelControle = () => {
  const navigation = useNavigation();
  const { usuario, isAdmin, logout, user } = useAuth(); // ADICIONADO 'user'
  const [menuVisible, setMenuVisible] = useState(false);
  const [showRelatoriosDialog, setShowRelatoriosDialog] = useState(false);
  const [modalContent, setModalContent] = useState(null);
  const [verificandoAuth, setVerificandoAuth] = useState(true);
  const [showLogoutModal, setShowLogoutModal] = useState(false);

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

  // 🔒 VERIFICAR AUTENTICAÇÃO AO CARREGAR
  useEffect(() => {
    const verificarAutenticacao = async () => {
      try {
        const token = await AsyncStorage.getItem('@admin_token');
        if (!token) {
          navigation.replace('Home');
        }
      } catch (error) {
        console.error('Erro ao verificar autenticação:', error);
        navigation.replace('Home');
      } finally {
        setVerificandoAuth(false);
      }
    };
    verificarAutenticacao();
  }, [navigation]);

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

  // Se não estiver autenticado, não renderiza nada
  if (!usuario) {
    return null;
  }

  const handleLogoutConfirm = async () => {
    setShowLogoutModal(false);
    setMenuVisible(false);
    
    try {
      await logout();
      navigation.replace('Home');
    } catch (error) {
      console.error('Erro ao fazer logout:', error);
      navigation.replace('Home');
    }
  };

  const handleLogoutCancel = () => {
    setShowLogoutModal(false);
  };

  const showEmBreve = (titulo, descricao, icone, cor) => {
    setModalContent({
      titulo,
      descricao,
      icone,
      cor,
    });
  };

  const botoes = [
    {
      id: "gerenciarUsuarios",
      titulo: "Gerenciar Usuários",
      descricao: "Edite, ative/desative ou exclua administradores e operadores",
      icone: <Icon name="group" size={35} color="#fff" />,
      cor: "#FF9800",
      acao: () => navigation.navigate('GerenciadorDeUsuarios'),
    },
    {
      id: "relatorio",
      titulo: "Relatórios",
      descricao: "Gere relatórios de solicitações e atendimentos",
      icone: <Icon name="description" size={35} color="#fff" />,
      cor: "#00A859",
      acao: () => setShowRelatoriosDialog(true),
    },
    {
      id: "consulta",
      titulo: "Consultar Solicitações",
      descricao: "Visualize e gerencie todas as solicitações",
      icone: <Icon name="search" size={35} color="#fff" />,
      cor: "#9C27B0",
      acao: () => navigation.navigate('ConsultaAdmin'),
    },
  ];

  const relatoriosOpcoes = [
    {
      id: 'relatorioGeral',
      titulo: 'Relatório Geral',
      descricao: 'Relatório completo com filtros e gráficos',
      icone: "assessment",
      cor: '#00A859',
      acao: () => {
        setShowRelatoriosDialog(false);
        navigation.navigate('RelatorioGeral'); // ✅ NAVEGA DIRETO
      }
    },
    {
      id: 'consultaAvaliacao',
      titulo: 'Consulta de Avaliações',
      descricao: 'Análise de satisfação e desempenho por bairro',
      icone: "star",
      cor: '#FF9800',
      acao: () => {
        setShowRelatoriosDialog(false);
        navigation.navigate('ConsultaAvaliacao');
      }
    },
    {
      id: 'graficoRegional',
      titulo: 'Gráficos Regionais',
      descricao: 'Estatísticas e mapa interativo por região',
      icone: "bar-chart",
      cor: '#9C27B0',
      acao: () => {
        setShowRelatoriosDialog(false);
        navigation.navigate('GraficoRegional');
      }
    },
  ];

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor="#E3F2FD" />
      
      <View style={styles.container}>
        {/* App Bar */}
        <View style={styles.appBar}>
          <View style={styles.appBarContent}>
            {isAdmin && usuario ? (
              <View style={styles.userContainer}>
                <Text style={styles.userName}>
                  Olá, {usuario.nome?.split(" ")[0] || "Admin"}
                </Text>
                
                <TouchableOpacity 
                  onPress={() => setMenuVisible(!menuVisible)} 
                  style={styles.avatarButton}
                >
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>
                      {usuario.nome?.charAt(0) || "A"}
                    </Text>
                  </View>
                </TouchableOpacity>

                {menuVisible && (
                  <View style={styles.menu}>
                    <View style={styles.menuItem}>
                      <Text style={styles.menuName}>{usuario.nome}</Text>
                    </View>
                    <View style={styles.menuItem}>
                      <Text style={styles.menuCpf}>{usuario.cpf}</Text>
                    </View>
                    <TouchableOpacity 
                      onPress={() => {
                        setMenuVisible(false);
                        setShowLogoutModal(true);
                      }} 
                      style={styles.menuLogout}
                    >
                      <Icon name="logout" size={16} color="#d32f2f" />
                      <Text style={styles.menuLogoutText}>Sair</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            ) : (
              <TouchableOpacity
                style={styles.adminButton}
                onPress={() => navigation.navigate('Login')}
              >
                <Icon name="account-circle" size={20} color="#1976D2" />
                <Text style={styles.adminButtonText}>Acesso Admin</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        <ScrollView 
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <View style={styles.header}>
            <Image
              source={require('../assets/images/logo.png')}
              style={styles.logo}
              resizeMode="contain"
            />

            <View style={styles.titlePaper}>
              <Text style={styles.mainTitle}>Painel de Controle</Text>
              <Text style={styles.subtitle}>
                Gerencie usuários, acompanhe relatórios e consulte solicitações
              </Text>
            </View>
          </View>

          {/* Cards Grid */}
          <View style={styles.grid}>
            {botoes.map((botao) => (
              <TouchableOpacity
                key={botao.id}
                style={styles.card}
                onPress={botao.acao}
                activeOpacity={0.9}
              >
                <View style={[styles.cardHeader, { backgroundColor: botao.cor }]} />
                
                <View style={styles.cardContent}>
                  <View style={[styles.iconCircle, { backgroundColor: botao.cor }]}>
                    {botao.icone}
                  </View>
                  
                  <Text style={[styles.cardTitle, { color: botao.cor }]}>
                    {botao.titulo}
                  </Text>
                  
                  <Text style={styles.cardDescription}>
                    {botao.descricao}
                  </Text>

                  <View style={[styles.cardIndicator, { backgroundColor: botao.cor }]} />
                </View>
              </TouchableOpacity>
            ))}
          </View>

          {/* Footer */}
          <View style={styles.footer}>
            <Text style={styles.footerText}>
              🔒 Área restrita - Apenas administradores autorizados
            </Text>
            <Text style={styles.footerCaption}>
              Mantenha os dados sempre atualizados e seguros
            </Text>
          </View>
        </ScrollView>

        {/* Modal de Relatórios */}
        <Modal
          visible={showRelatoriosDialog}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setShowRelatoriosDialog(false)}
        >
          <TouchableOpacity 
            style={styles.modalOverlay} 
            activeOpacity={1} 
            onPress={() => setShowRelatoriosDialog(false)}
          >
            <View style={styles.modalContent}>
              <View style={[styles.modalHeader, { backgroundColor: "#00A859" }]}>
                <Icon name="assessment" size={24} color="#fff" />
                <Text style={styles.modalTitle}>Relatórios e Análises</Text>
              </View>
              
              <View style={styles.modalBody}>
                {relatoriosOpcoes.map((opcao) => (
                  <TouchableOpacity
                    key={opcao.id}
                    style={styles.modalOption}
                    onPress={opcao.acao}
                  >
                    <View style={[styles.modalOptionIcon, { backgroundColor: `${opcao.cor}15` }]}>
                      <Icon name={opcao.icone} size={24} color={opcao.cor} />
                    </View>
                    <View style={styles.modalOptionText}>
                      <Text style={styles.modalOptionTitle}>{opcao.titulo}</Text>
                      <Text style={styles.modalOptionDesc}>{opcao.descricao}</Text>
                    </View>
                    <Icon name="chevron-right" size={20} color="#999" />
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </TouchableOpacity>
        </Modal>

        {/* Modal de "Em breve" (apenas para outros módulos que ainda não foram implementados) */}
        <Modal
          visible={!!modalContent}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setModalContent(null)}
        >
          <TouchableOpacity 
            style={styles.modalOverlay} 
            activeOpacity={1} 
            onPress={() => setModalContent(null)}
          >
            <View style={styles.emBreveModal}>
              <View style={[styles.emBreveHeader, { backgroundColor: modalContent?.cor || '#1976D2' }]}>
                <Icon name={modalContent?.icone || "info"} size={40} color="#fff" />
              </View>
              <View style={styles.emBreveBody}>
                <Text style={styles.emBreveTitle}>{modalContent?.titulo}</Text>
                <Text style={styles.emBreveDescription}>{modalContent?.descricao}</Text>
                <TouchableOpacity 
                  style={[styles.emBreveButton, { backgroundColor: modalContent?.cor || '#1976D2' }]}
                  onPress={() => setModalContent(null)}
                >
                  <Text style={styles.emBreveButtonText}>Voltar</Text>
                </TouchableOpacity>
              </View>
            </View>
          </TouchableOpacity>
        </Modal>

        {/* Modal de Confirmação de Logout */}
        <Modal
          visible={showLogoutModal}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setShowLogoutModal(false)}
        >
          <TouchableOpacity 
            style={styles.modalOverlay} 
            activeOpacity={1} 
            onPress={() => setShowLogoutModal(false)}
          >
            <View style={styles.logoutModalContainer}>
              <View style={styles.logoutModalIcon}>
                <Icon name="logout" size={50} color="#d32f2f" />
              </View>
              <Text style={styles.logoutModalTitle}>Sair do Sistema</Text>
              <Text style={styles.logoutModalMessage}>
                Tem certeza que deseja sair? Você precisará fazer login novamente para acessar o painel administrativo.
              </Text>
              <View style={styles.logoutModalButtons}>
                <TouchableOpacity 
                  style={styles.logoutModalButtonCancel}
                  onPress={handleLogoutCancel}
                >
                  <Text style={styles.logoutModalButtonCancelText}>Cancelar</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={styles.logoutModalButtonConfirm}
                  onPress={handleLogoutConfirm}
                >
                  <Icon name="logout" size={16} color="#fff" />
                  <Text style={styles.logoutModalButtonConfirmText}>Sair</Text>
                </TouchableOpacity>
              </View>
            </View>
          </TouchableOpacity>
        </Modal>
      </View>
    </SafeAreaView>
  );
};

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
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  userContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  userName: {
    color: '#1565C0',
    fontWeight: '500',
    fontSize: 12,
  },
  avatarButton: {
    position: 'relative',
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#1976D2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  menu: {
    position: 'absolute',
    top: 40,
    right: 0,
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 12,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    minWidth: 150,
    zIndex: 1000,
  },
  menuItem: {
    paddingVertical: 4,
  },
  menuName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  menuCpf: {
    fontSize: 12,
    color: '#666',
  },
  menuLogout: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 8,
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#eee',
  },
  menuLogoutText: {
    color: '#d32f2f',
    fontSize: 12,
    marginLeft: 8,
  },
  adminButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#1976D2',
    gap: 8,
  },
  adminButtonText: {
    color: '#1976D2',
    fontSize: 12,
    fontWeight: '500',
  },
  scrollContent: {
    flexGrow: 1,
    padding: 16,
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  logo: {
    width: 100,
    height: 100,
    marginBottom: 16,
  },
  titlePaper: {
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    paddingHorizontal: 24,
    paddingVertical: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(21, 101, 192, 0.1)',
  },
  mainTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#FF9800',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#1565C0',
    fontWeight: '500',
    textAlign: 'center',
  },
  grid: {
    gap: 16,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    overflow: 'hidden',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    marginBottom: 16,
  },
  cardHeader: {
    height: 4,
  },
  cardContent: {
    padding: 20,
    alignItems: 'center',
  },
  iconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  cardDescription: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginBottom: 16,
  },
  cardIndicator: {
    width: 40,
    height: 3,
    borderRadius: 2,
  },
  footer: {
    marginTop: 24,
    paddingVertical: 16,
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(21, 101, 192, 0.1)',
  },
  footerText: {
    fontSize: 12,
    color: '#1565C0',
    fontWeight: '500',
    textAlign: 'center',
    marginBottom: 4,
  },
  footerCaption: {
    fontSize: 10,
    color: '#999',
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 16,
    width: '90%',
    maxWidth: 400,
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    gap: 8,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
  },
  modalBody: {
    padding: 16,
  },
  modalOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  modalOptionIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  modalOptionText: {
    flex: 1,
  },
  modalOptionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  modalOptionDesc: {
    fontSize: 11,
    color: '#666',
    marginTop: 2,
  },
  emBreveModal: {
    backgroundColor: '#fff',
    borderRadius: 24,
    width: '85%',
    maxWidth: 350,
    overflow: 'hidden',
    alignItems: 'center',
  },
  emBreveHeader: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 30,
  },
  emBreveBody: {
    padding: 24,
    alignItems: 'center',
  },
  emBreveTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 12,
    textAlign: 'center',
  },
  emBreveDescription: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  emBreveButton: {
    paddingHorizontal: 30,
    paddingVertical: 12,
    borderRadius: 30,
  },
  emBreveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E3F2FD',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#1976D2',
    fontWeight: '500',
  },
  logoutModalContainer: {
    backgroundColor: '#fff',
    borderRadius: 24,
    width: '85%',
    maxWidth: 350,
    alignItems: 'center',
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  logoutModalIcon: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: '#FFEBEE',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  logoutModalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 12,
  },
  logoutModalMessage: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  logoutModalButtons: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  logoutModalButtonCancel: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ddd',
    backgroundColor: '#f5f5f5',
  },
  logoutModalButtonCancelText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#666',
  },
  logoutModalButtonConfirm: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#d32f2f',
  },
  logoutModalButtonConfirmText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
});

export default PainelControle;