// src/screens/HomeScreen.js
import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  SafeAreaView,
  StatusBar,
  Alert,
  Linking,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import IconFA from 'react-native-vector-icons/FontAwesome5';
import IconMI from 'react-native-vector-icons/MaterialCommunityIcons';

// IMPORTE CORRETO DO LOGO
const logoImg = require('../assets/images/logo.png');

const HomeScreen = ({ usuario, logout }) => {
  const navigation = useNavigation();
  const [anchorEl, setAnchorEl] = useState(false);

  const handleMenuOpen = () => {
    setAnchorEl(!anchorEl);
  };

  const handleLogout = () => {
    Alert.alert(
      'Sair',
      'Deseja realmente sair?',
      [
        { text: 'Cancelar', style: 'cancel' },
        { 
          text: 'Sair', 
          onPress: () => {
            logout();
          },
          style: 'destructive'
        }
      ]
    );
    setAnchorEl(false);
  };

  const handleAdminAccess = () => {
    navigation.navigate('Login');
  };

  const handleContatoPress = (tipo, valor) => {
    if (tipo === 'whatsapp') {
      Linking.openURL(`https://wa.me/5521982076967`);
    } else if (tipo === 'email') {
      Linking.openURL(`mailto:${valor}`);
    }
  };

  const botoes = [
    {
      id: 'formulario',
      titulo: 'Criar Requisição',
      descricao: 'Solicite serviços públicos de forma rápida e fácil',
      icone: <Icon name="assignment" size={35} color="#fff" />,
      cor: '#1976D2',
      // ALTERADO: passar o usuário como parâmetro
      acao: () => navigation.navigate('Formulario', { usuario }),
    },
    {
      id: 'consulta',
      titulo: 'Consultar Solicitação',
      descricao: 'Acompanhe o status das suas solicitações',
      icone: <Icon name="search" size={35} color="#fff" />,
      cor: '#00A859',
      acao: () => navigation.navigate('Consulta'),
    },
    {
      id: 'contato',
      titulo: 'Contato',
      descricao: 'Entre em contato conosco pelos canais abaixo',
      icone: (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <IconFA name="whatsapp" size={30} color="#fff" />
          <IconMI name="email" size={30} color="#fff" />
        </View>
      ),
      cor: '#FF9800',
      info: {
        telefone: '(21) 98207-6967',
        email: 'informaticaalrsilva@hotmail.com'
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
            <View style={styles.logoContainer}>
              <Image
                source={logoImg}
                style={styles.smallLogo}
                resizeMode="contain"
              />
              <Text style={styles.appTitle}>SAP</Text>
            </View>

            {usuario ? (
              <View style={styles.userContainer}>
                <TouchableOpacity onPress={handleLogout} style={styles.logoutButton}>
                  <Icon name="logout" size={16} color="#d32f2f" style={{ marginRight: 4 }} />
                  <Text style={styles.logoutText}>Sair</Text>
                </TouchableOpacity>

                <TouchableOpacity onPress={handleMenuOpen} style={styles.avatarButton}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>
                      {usuario.nome?.charAt(0) || 'A'}
                    </Text>
                  </View>
                </TouchableOpacity>

                {anchorEl && (
                  <View style={styles.menu}>
                    <View style={styles.menuItem}>
                      <Text style={styles.menuName}>{usuario.nome}</Text>
                    </View>
                    <View style={styles.menuItem}>
                      <Text style={styles.menuCpf}>{usuario.cpf}</Text>
                    </View>
                  </View>
                )}
              </View>
            ) : (
              <View style={styles.placeholder} />
            )}
          </View>
        </View>

        <ScrollView 
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Header Section */}
          <View style={styles.header}>
            <Image
              source={logoImg}
              style={styles.mainLogo}
              resizeMode="contain"
            />

            <View style={styles.titlePaper}>
              <Text style={styles.mainTitle}>
                SAP - Sistema de Atendimento à População
              </Text>
              <Text style={styles.subtitle}>
                Escolha uma das opções abaixo para continuar
              </Text>
            </View>
          </View>

          {/* Cards Grid */}
          <View style={styles.grid}>
            {botoes.map((botao) => (
              <TouchableOpacity
                key={botao.id}
                style={styles.card}
                onPress={botao.acao || (() => {})}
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

                  {botao.id === 'contato' && (
                    <View style={styles.contatoContainer}>
                      <TouchableOpacity 
                        style={styles.contatoItem}
                        onPress={() => handleContatoPress('whatsapp', botao.info.telefone)}
                      >
                        <IconFA name="whatsapp" size={20} color="#25D366" />
                        <Text style={styles.contatoText}>{botao.info.telefone}</Text>
                      </TouchableOpacity>
                      
                      <TouchableOpacity 
                        style={styles.contatoItem}
                        onPress={() => handleContatoPress('email', botao.info.email)}
                      >
                        <IconMI name="email" size={20} color="#EA4335" />
                        <Text style={styles.contatoText}>{botao.info.email}</Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  <View style={[styles.cardIndicator, { backgroundColor: botao.cor }]} />
                </View>
              </TouchableOpacity>
            ))}
          </View>

          {/* Footer */}
          <View style={styles.footer}>
            <Text style={styles.footerText}>
              📍 Atendimento disponível 24 horas por dia, 7 dias por semana
            </Text>
            <Text style={styles.footerCaption}>
              Em caso de emergências, ligue para os números de emergência da sua cidade
            </Text>
          </View>
        </ScrollView>

        {/* Admin FAB - APENAS ÍCONE */}
        <TouchableOpacity 
          style={styles.fab}
          onPress={handleAdminAccess}
          activeOpacity={0.8}
        >
          <Icon name="lock" size={24} color="#fff" />
        </TouchableOpacity>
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
    backgroundColor: '#fff',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  appBarContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  logoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  smallLogo: {
    width: 40,
    height: 40,
    marginRight: 8,
  },
  appTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1976D2',
  },
  userContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#FFEBEE',
  },
  logoutText: {
    color: '#d32f2f',
    fontSize: 12,
    fontWeight: '500',
  },
  avatarButton: {
    position: 'relative',
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#1976D2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  menu: {
    position: 'absolute',
    top: 45,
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
  placeholder: {
    width: 40,
  },
  scrollContent: {
    flexGrow: 1,
    padding: 16,
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  mainLogo: {
    width: 120,
    height: 120,
    marginBottom: 16,
  },
  titlePaper: {
    alignItems: 'center',
  },
  mainTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#0D47A1',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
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
  contatoContainer: {
    width: '100%',
    gap: 12,
    marginTop: 8,
  },
  contatoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#F5F5F5',
    borderRadius: 8,
  },
  contatoText: {
    fontSize: 14,
    color: '#333',
  },
  cardIndicator: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 3,
  },
  footer: {
    marginTop: 24,
    paddingVertical: 16,
    alignItems: 'center',
  },
  footerText: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
    marginBottom: 4,
  },
  footerCaption: {
    fontSize: 10,
    color: '#999',
    textAlign: 'center',
  },
  fab: {
    position: 'absolute',
    bottom: 20,
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#1976D2',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
});

export default HomeScreen;