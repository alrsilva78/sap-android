// src/screens/GerenciadorDeUsuarios.js
import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  SafeAreaView,
  StatusBar,
  TextInput,
  Switch,
  Dimensions,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from './AuthContext';
import api from '../services/api';

const { width, height } = Dimensions.get('window');

// Opções de perfil
const perfilOptions = [
  { value: 'ADMIN', label: 'Administrador', color: '#1976D2', icon: 'admin-panel-settings' },
  { value: 'OPERADOR', label: 'Operador', color: '#00A859', icon: 'person' },
];

// Função para validar CPF
const validarCPF = (cpf) => {
  const numeros = cpf.replace(/\D/g, '');
  
  if (numeros.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(numeros)) return false;
  
  let soma = 0;
  for (let i = 1; i <= 9; i++) {
    soma += parseInt(numeros.substring(i - 1, i)) * (11 - i);
  }
  let resto = (soma * 10) % 11;
  if (resto === 10 || resto === 11) resto = 0;
  if (resto !== parseInt(numeros.substring(9, 10))) return false;
  
  soma = 0;
  for (let i = 1; i <= 10; i++) {
    soma += parseInt(numeros.substring(i - 1, i)) * (12 - i);
  }
  resto = (soma * 10) % 11;
  if (resto === 10 || resto === 11) resto = 0;
  if (resto !== parseInt(numeros.substring(10, 11))) return false;
  
  return true;
};

// Função para formatar CPF
const formatarCpf = (cpf) => {
  if (!cpf) return '';
  const numeros = cpf.toString().replace(/\D/g, '').slice(0, 11);
  
  if (numeros.length === 11) {
    return numeros.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
  }
  if (numeros.length > 6) {
    return numeros.replace(/(\d{3})(\d{3})(\d{0,3})/, (match, p1, p2, p3) => {
      if (p3) return `${p1}.${p2}.${p3}`;
      if (p2) return `${p1}.${p2}`;
      return p1;
    });
  }
  if (numeros.length > 3) {
    return numeros.replace(/(\d{3})(\d{0,3})/, (match, p1, p2) => {
      if (p2) return `${p1}.${p2}`;
      return p1;
    });
  }
  return numeros;
};

// Função para formatar telefone
const formatarTelefone = (telefone) => {
  if (!telefone) return '';
  const numeros = telefone.replace(/\D/g, '').slice(0, 11);
  
  if (numeros.length === 11) {
    return numeros.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3');
  }
  if (numeros.length === 10) {
    return numeros.replace(/(\d{2})(\d{4})(\d{4})/, '($1) $2-$3');
  }
  if (numeros.length > 6) {
    return numeros.replace(/(\d{2})(\d{0,5})/, (match, p1, p2) => {
      if (p2) return `(${p1}) ${p2}`;
      return `(${p1}`;
    });
  }
  if (numeros.length > 2) {
    return `(${numeros.slice(0, 2)}) ${numeros.slice(2)}`;
  }
  return numeros;
};

// Componente de Chip
const Chip = ({ label, icon, color, backgroundColor }) => (
  <View style={[styles.chip, { backgroundColor: backgroundColor || `${color}20` }]}>
    {icon && <Icon name={icon} size={14} color={color} style={styles.chipIcon} />}
    <Text style={[styles.chipText, { color }]}>{label}</Text>
  </View>
);

const GerenciadorDeUsuarios = () => {
  const navigation = useNavigation();
  const { usuario, isAdmin, logout, user } = useAuth(); // ADICIONADO 'user'
  const [menuVisible, setMenuVisible] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [usuarios, setUsuarios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filtroPerfil, setFiltroPerfil] = useState('');
  const [filtroAtivo, setFiltroAtivo] = useState('');
  
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editando, setEditando] = useState(false);
  const [usuarioSelecionado, setUsuarioSelecionado] = useState(null);
  const [formData, setFormData] = useState({
    nome: '',
    cpf: '',
    telefone: '',
    email: '',
    senha: '',
    perfil: 'OPERADOR',
    ativo: true,
  });
  const [errors, setErrors] = useState({});
  const [salvando, setSalvando] = useState(false);
  
  const [excluirDialogOpen, setExcluirDialogOpen] = useState(false);
  const [usuarioParaExcluir, setUsuarioParaExcluir] = useState(null);
  
  const [mensagem, setMensagem] = useState({ type: "", text: "" });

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

  const handleLogoutConfirm = async () => {
    setShowLogoutModal(false);
    setMenuVisible(false);
    await logout();
    navigation.replace('Home');
  };

  const handleLogoutCancel = () => {
    setShowLogoutModal(false);
  };

  // Carregar usuários
  const carregarUsuarios = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await AsyncStorage.getItem('@admin_token');
      if (!token) {
        navigation.replace('Login');
        return;
      }
      
      const response = await api.get('/api/administradores', {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      const usuariosArray = Array.isArray(response.data) ? response.data : [];
      setUsuarios(usuariosArray);
    } catch (err) {
      console.error('Erro ao carregar usuários:', err);
      let errorMsg = 'Erro ao carregar usuários';
      
      if (err.response?.status === 401 || err.response?.status === 403) {
        errorMsg = 'Sessão expirada. Faça login novamente.';
        navigation.replace('Login');
      } else if (err.message === 'Network Error') {
        errorMsg = 'Erro de conexão. Verifique sua internet.';
      } else if (err.response?.data?.error) {
        errorMsg = err.response.data.error;
      }
      
      setError(errorMsg);
      setMensagem({ type: "error", text: errorMsg });
      setTimeout(() => setMensagem({ type: "", text: "" }), 5000);
    } finally {
      setLoading(false);
    }
  }, [navigation]);

  useEffect(() => {
    carregarUsuarios();
  }, [carregarUsuarios]);

  const handleOpenDialog = (usuario = null) => {
    if (usuario) {
      setEditando(true);
      setUsuarioSelecionado(usuario);
      setFormData({
        nome: usuario.nome || '',
        cpf: formatarCpf(usuario.cpf) || '',
        telefone: usuario.telefone || '',
        email: usuario.email || '',
        senha: '',
        perfil: usuario.perfil || 'OPERADOR',
        ativo: usuario.ativo !== false,
      });
    } else {
      setEditando(false);
      setUsuarioSelecionado(null);
      setFormData({
        nome: '',
        cpf: '',
        telefone: '',
        email: '',
        senha: '',
        perfil: 'OPERADOR',
        ativo: true,
      });
    }
    setErrors({});
    setDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setDialogOpen(false);
    setEditando(false);
    setUsuarioSelecionado(null);
    setErrors({});
  };

  const handleFormChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: "" }));
    }
  };

  const handleCpfChange = (text) => {
    const apenasNumeros = text.replace(/\D/g, '').slice(0, 11);
    const formatado = formatarCpf(apenasNumeros);
    setFormData(prev => ({ ...prev, cpf: formatado }));
    if (errors.cpf) setErrors(prev => ({ ...prev, cpf: "" }));
  };

  const handleTelefoneChange = (text) => {
    const formatado = formatarTelefone(text);
    setFormData(prev => ({ ...prev, telefone: formatado }));
  };

  const validateForm = () => {
    const newErrors = {};
    
    if (!formData.nome.trim()) {
      newErrors.nome = "Nome é obrigatório";
    }
    
    const cpfNumeros = formData.cpf.replace(/\D/g, '');
    if (!cpfNumeros || cpfNumeros.length !== 11) {
      newErrors.cpf = "CPF deve conter 11 dígitos";
    } else if (!validarCPF(cpfNumeros)) {
      newErrors.cpf = "CPF inválido";
    }
    
    if (!editando && !formData.senha) {
      newErrors.senha = "Senha é obrigatória para novo usuário";
    }
    
    if (formData.senha && formData.senha.length < 6) {
      newErrors.senha = "Senha deve ter pelo menos 6 caracteres";
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSalvarUsuario = async () => {
    if (!validateForm()) {
      return;
    }
    
    setSalvando(true);
    try {
      const token = await AsyncStorage.getItem('@admin_token');
      const cpfNumeros = formData.cpf.replace(/\D/g, '');
      const dadosEnvio = {
        nome: formData.nome.trim(),
        cpf: cpfNumeros,
        telefone: formData.telefone?.replace(/\D/g, '') || '',
        email: formData.email?.trim() || '',
        perfil: formData.perfil,
        ativo: formData.ativo,
      };
      
      if (formData.senha) {
        dadosEnvio.senha = formData.senha;
      }
      
      if (editando && usuarioSelecionado) {
        await api.put(`/api/administradores/${usuarioSelecionado.id}`, dadosEnvio, {
          headers: { Authorization: `Bearer ${token}` }
        });
      } else {
        await api.post('/api/administradores', dadosEnvio, {
          headers: { Authorization: `Bearer ${token}` }
        });
      }
      
      setMensagem({ type: "success", text: editando ? 'Usuário atualizado com sucesso!' : 'Usuário criado com sucesso!' });
      setTimeout(() => setMensagem({ type: "", text: "" }), 5000);
      
      handleCloseDialog();
      await carregarUsuarios();
    } catch (err) {
      console.error('Erro ao salvar usuário:', err);
      let errorMsg = err.response?.data?.message || err.response?.data?.error || 'Erro ao salvar usuário';
      setMensagem({ type: "error", text: errorMsg });
      setTimeout(() => setMensagem({ type: "", text: "" }), 5000);
    } finally {
      setSalvando(false);
    }
  };

  const handleExcluirClick = (usuario) => {
    setUsuarioParaExcluir(usuario);
    setExcluirDialogOpen(true);
  };

  const handleConfirmarExclusao = async () => {
    if (!usuarioParaExcluir) return;
    
    setSalvando(true);
    try {
      const token = await AsyncStorage.getItem('@admin_token');
      await api.delete(`/api/administradores/${usuarioParaExcluir.id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      setMensagem({ type: "success", text: 'Usuário excluído com sucesso!' });
      setTimeout(() => setMensagem({ type: "", text: "" }), 5000);
      
      setExcluirDialogOpen(false);
      setUsuarioParaExcluir(null);
      await carregarUsuarios();
    } catch (err) {
      console.error('Erro ao excluir usuário:', err);
      let errorMsg = err.response?.data?.message || err.response?.data?.error || 'Erro ao excluir usuário';
      setMensagem({ type: "error", text: errorMsg });
      setTimeout(() => setMensagem({ type: "", text: "" }), 5000);
    } finally {
      setSalvando(false);
    }
  };

  const handleAlternarAtivo = async (usuario) => {
    const adminData = await AsyncStorage.getItem('@admin_data');
    const admin = adminData ? JSON.parse(adminData) : {};
    
    if (admin.id === usuario.id) {
      setMensagem({ type: "warning", text: 'Você não pode alterar o status do seu próprio usuário!' });
      setTimeout(() => setMensagem({ type: "", text: "" }), 5000);
      return;
    }
    
    setSalvando(true);
    try {
      const token = await AsyncStorage.getItem('@admin_token');
      
      const dadosAtualizados = {
        nome: usuario.nome,
        cpf: usuario.cpf,
        telefone: usuario.telefone || '',
        email: usuario.email || '',
        perfil: usuario.perfil,
        ativo: !usuario.ativo
      };
      
      await api.put(`/api/administradores/${usuario.id}`, dadosAtualizados, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      setMensagem({ type: "success", text: `Usuário ${!usuario.ativo ? 'ativado' : 'desativado'} com sucesso!` });
      setTimeout(() => setMensagem({ type: "", text: "" }), 5000);
      
      await carregarUsuarios();
    } catch (err) {
      console.error('Erro ao alterar status:', err);
      setMensagem({ type: "error", text: err.response?.data?.message || 'Erro ao alterar status' });
      setTimeout(() => setMensagem({ type: "", text: "" }), 5000);
    } finally {
      setSalvando(false);
    }
  };

  const handleLimparFiltros = () => {
    setSearchTerm('');
    setFiltroPerfil('');
    setFiltroAtivo('');
  };

  const usuariosFiltrados = usuarios.filter(usuario => {
    const matchSearch = !searchTerm || 
      usuario.nome?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      usuario.cpf?.includes(searchTerm.replace(/\D/g, '')) ||
      usuario.email?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchPerfil = !filtroPerfil || usuario.perfil === filtroPerfil;
    const matchAtivo = !filtroAtivo || 
      (filtroAtivo === 'ativo' && usuario.ativo) ||
      (filtroAtivo === 'inativo' && !usuario.ativo);
    
    return matchSearch && matchPerfil && matchAtivo;
  });

  const getPerfilChip = (perfil) => {
    const config = perfilOptions.find(p => p.value === perfil) || perfilOptions[0];
    return (
      <Chip
        label={config.label}
        icon={config.icon}
        color={config.color}
      />
    );
  };

  const renderUsuarioItem = ({ item }) => (
    <View style={styles.tableRow}>
      <Text style={[styles.tableCell, styles.idCell]}>{item.id}</Text>
      <Text style={[styles.tableCell, styles.nomeCell]} numberOfLines={1}>{item.nome}</Text>
      <Text style={[styles.tableCell, styles.cpfCell]}>{formatarCpf(item.cpf)}</Text>
      <Text style={[styles.tableCell, styles.telefoneCell]}>{formatarTelefone(item.telefone)}</Text>
      <Text style={[styles.tableCell, styles.emailCell]} numberOfLines={1}>{item.email || '-'}</Text>
      <View style={[styles.tableCell, styles.perfilCell]}>
        {getPerfilChip(item.perfil)}
      </View>
      <View style={[styles.tableCell, styles.statusCell]}>
        <Chip
          label={item.ativo ? 'Ativo' : 'Inativo'}
          icon={item.ativo ? 'check-circle' : 'block'}
          color={item.ativo ? '#4CAF50' : '#9E9E9E'}
        />
      </View>
      <View style={[styles.tableCell, styles.acoesCell]}>
        <TouchableOpacity onPress={() => handleOpenDialog(item)} style={styles.actionButton}>
          <Icon name="edit" size={20} color="#1976D2" />
        </TouchableOpacity>
        <TouchableOpacity onPress={() => handleAlternarAtivo(item)} style={styles.actionButton}>
          <Icon name={item.ativo ? 'block' : 'check-circle'} size={20} color={item.ativo ? '#FF9800' : '#4CAF50'} />
        </TouchableOpacity>
        <TouchableOpacity onPress={() => handleExcluirClick(item)} style={styles.actionButton}>
          <Icon name="delete" size={20} color="#f44336" />
        </TouchableOpacity>
      </View>
    </View>
  );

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

        {/* Card Principal */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Gerenciamento de Usuários</Text>
            <Text style={styles.cardSubtitle}>Administradores e Operadores</Text>
          </View>

          {/* Botão Novo Usuário e Filtros */}
          <View style={styles.filtrosContainer}>
            <TouchableOpacity onPress={() => handleOpenDialog()} style={styles.addButton}>
              <Icon name="person-add" size={20} color="#FFF" />
              <Text style={styles.addButtonText}>Novo Usuário</Text>
            </TouchableOpacity>

            <View style={styles.searchContainer}>
              <Icon name="search" size={20} color="#1976D2" style={styles.searchIcon} />
              <TextInput
                style={styles.searchInput}
                placeholder="Buscar por nome, CPF ou e-mail..."
                value={searchTerm}
                onChangeText={setSearchTerm}
                placeholderTextColor="#999"
              />
              {searchTerm !== '' && (
                <TouchableOpacity onPress={() => setSearchTerm('')}>
                  <Icon name="clear" size={20} color="#999" />
                </TouchableOpacity>
              )}
            </View>

            <View style={styles.filtroRow}>
              <TouchableOpacity
                style={[styles.filtroButton, filtroPerfil === '' && styles.filtroButtonActive]}
                onPress={() => setFiltroPerfil('')}
              >
                <Text style={[styles.filtroButtonText, filtroPerfil === '' && styles.filtroButtonTextActive]}>Todos</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.filtroButton, filtroPerfil === 'ADMIN' && styles.filtroButtonActive]}
                onPress={() => setFiltroPerfil('ADMIN')}
              >
                <Text style={[styles.filtroButtonText, filtroPerfil === 'ADMIN' && styles.filtroButtonTextActive]}>Admin</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.filtroButton, filtroPerfil === 'OPERADOR' && styles.filtroButtonActive]}
                onPress={() => setFiltroPerfil('OPERADOR')}
              >
                <Text style={[styles.filtroButtonText, filtroPerfil === 'OPERADOR' && styles.filtroButtonTextActive]}>Operador</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.filtroButton, filtroAtivo === 'ativo' && styles.filtroButtonActive]}
                onPress={() => setFiltroAtivo(filtroAtivo === 'ativo' ? '' : 'ativo')}
              >
                <Text style={[styles.filtroButtonText, filtroAtivo === 'ativo' && styles.filtroButtonTextActive]}>Ativos</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.filtroButton, filtroAtivo === 'inativo' && styles.filtroButtonActive]}
                onPress={() => setFiltroAtivo(filtroAtivo === 'inativo' ? '' : 'inativo')}
              >
                <Text style={[styles.filtroButtonText, filtroAtivo === 'inativo' && styles.filtroButtonTextActive]}>Inativos</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.limparButton} onPress={handleLimparFiltros}>
                <Icon name="clear" size={16} color="#1976D2" />
                <Text style={styles.limparButtonText}>Limpar</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Tabela de Usuários */}
          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#1976D2" />
              <Text style={styles.loadingText}>Carregando usuários...</Text>
            </View>
          ) : error ? (
            <View style={styles.errorContainer}>
              <Icon name="error" size={40} color="#f44336" />
              <Text style={styles.errorText}>{error}</Text>
              <TouchableOpacity style={styles.retryButton} onPress={carregarUsuarios}>
                <Text style={styles.retryButtonText}>Tentar Novamente</Text>
              </TouchableOpacity>
            </View>
          ) : usuariosFiltrados.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Icon name="folder-open" size={50} color="#BBDEFB" />
              <Text style={styles.emptyText}>Nenhum usuário encontrado</Text>
              {(searchTerm || filtroPerfil || filtroAtivo) && (
                <TouchableOpacity onPress={handleLimparFiltros}>
                  <Text style={styles.clearFiltersText}>Limpar filtros</Text>
                </TouchableOpacity>
              )}
            </View>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={true}>
              <View>
                <View style={styles.tableHeader}>
                  <Text style={[styles.headerCell, styles.idCell]}>ID</Text>
                  <Text style={[styles.headerCell, styles.nomeCell]}>Nome</Text>
                  <Text style={[styles.headerCell, styles.cpfCell]}>CPF</Text>
                  <Text style={[styles.headerCell, styles.telefoneCell]}>Telefone</Text>
                  <Text style={[styles.headerCell, styles.emailCell]}>E-mail</Text>
                  <Text style={[styles.headerCell, styles.perfilCell]}>Perfil</Text>
                  <Text style={[styles.headerCell, styles.statusCell]}>Status</Text>
                  <Text style={[styles.headerCell, styles.acoesCell]}>Ações</Text>
                </View>
                
                <ScrollView style={styles.tableBody}>
                  {usuariosFiltrados.map((usuario) => (
                    <React.Fragment key={usuario.id}>
                      {renderUsuarioItem({ item: usuario })}
                    </React.Fragment>
                  ))}
                </ScrollView>
              </View>
            </ScrollView>
          )}
        </View>
      </View>

      {/* Modal de Cadastro/Edição */}
      <Modal visible={dialogOpen} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Icon name={editando ? 'edit' : 'person-add'} size={24} color="#1976D2" />
              <Text style={styles.modalTitle}>{editando ? 'Editar Usuário' : 'Novo Usuário'}</Text>
              <TouchableOpacity onPress={handleCloseDialog}>
                <Icon name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>
            
            <ScrollView style={styles.modalBody}>
              {/* Campo Nome */}
              <Text style={styles.inputLabel}>Nome completo *</Text>
              <TextInput
                style={[styles.input, errors.nome && styles.inputError]}
                value={formData.nome}
                onChangeText={(text) => handleFormChange('nome', text)}
                placeholder="Digite o nome completo"
                placeholderTextColor="#999"
              />
              {errors.nome && <Text style={styles.inputErrorText}>{errors.nome}</Text>}
              
              {/* Campo CPF */}
              <Text style={styles.inputLabel}>CPF *</Text>
              <TextInput
                style={[styles.input, errors.cpf && styles.inputError]}
                value={formData.cpf}
                onChangeText={handleCpfChange}
                placeholder="000.000.000-00"
                keyboardType="numeric"
                maxLength={14}
                placeholderTextColor="#999"
              />
              {errors.cpf && <Text style={styles.inputErrorText}>{errors.cpf}</Text>}
              
              {/* Campo Telefone */}
              <Text style={styles.inputLabel}>Telefone</Text>
              <TextInput
                style={styles.input}
                value={formData.telefone}
                onChangeText={handleTelefoneChange}
                placeholder="(00) 00000-0000"
                keyboardType="phone-pad"
                maxLength={15}
                placeholderTextColor="#999"
              />
              
              {/* Campo E-mail */}
              <Text style={styles.inputLabel}>E-mail</Text>
              <TextInput
                style={styles.input}
                value={formData.email}
                onChangeText={(text) => handleFormChange('email', text)}
                placeholder="email@exemplo.com"
                keyboardType="email-address"
                autoCapitalize="none"
                placeholderTextColor="#999"
              />
              
              {/* Campo Perfil */}
              <Text style={styles.inputLabel}>Perfil *</Text>
              <View style={styles.perfilSelectContainer}>
                {perfilOptions.map(opt => (
                  <TouchableOpacity
                    key={opt.value}
                    style={[
                      styles.perfilOption,
                      formData.perfil === opt.value && { backgroundColor: `${opt.color}20`, borderColor: opt.color }
                    ]}
                    onPress={() => handleFormChange('perfil', opt.value)}
                  >
                    <Icon name={opt.icon} size={20} color={opt.color} />
                    <Text style={[styles.perfilOptionText, { color: opt.color }]}>{opt.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              
              {/* Campo Senha */}
              <Text style={styles.inputLabel}>{editando ? 'Nova senha (opcional)' : 'Senha *'}</Text>
              <TextInput
                style={[styles.input, errors.senha && styles.inputError]}
                value={formData.senha}
                onChangeText={(text) => handleFormChange('senha', text)}
                placeholder={editando ? 'Deixe em branco para manter a senha atual' : 'Mínimo de 6 caracteres'}
                secureTextEntry
                placeholderTextColor="#999"
              />
              {errors.senha && <Text style={styles.inputErrorText}>{errors.senha}</Text>}
              <Text style={styles.inputHelper}>
                {editando ? 'Deixe em branco para manter a senha atual' : 'Mínimo de 6 caracteres'}
              </Text>
              
              {/* Switch Ativo (apenas edição) */}
              {editando && (
                <View style={styles.switchContainer}>
                  <Text style={styles.switchLabel}>Usuário ativo</Text>
                  <Switch
                    value={formData.ativo}
                    onValueChange={(value) => handleFormChange('ativo', value)}
                    trackColor={{ false: '#ccc', true: '#4CAF50' }}
                    thumbColor="#fff"
                  />
                </View>
              )}
            </ScrollView>
            
            <View style={styles.modalFooter}>
              <TouchableOpacity style={styles.cancelButton} onPress={handleCloseDialog} disabled={salvando}>
                <Text style={styles.cancelButtonText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveButton} onPress={handleSalvarUsuario} disabled={salvando}>
                {salvando ? (
                  <ActivityIndicator size="small" color="#FFF" />
                ) : (
                  <>
                    <Icon name="save" size={18} color="#FFF" />
                    <Text style={styles.saveButtonText}>Salvar</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal de Confirmação de Exclusão */}
      <Modal visible={excluirDialogOpen} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.confirmModal}>
            <View style={styles.confirmIcon}>
              <Icon name="delete" size={50} color="#f44336" />
            </View>
            <Text style={styles.confirmTitle}>Confirmar exclusão</Text>
            <Text style={styles.confirmMessage}>
              Tem certeza que deseja excluir o usuário <Text style={{ fontWeight: 'bold' }}>{usuarioParaExcluir?.nome}</Text>?
              Esta ação não pode ser desfeita.
            </Text>
            <View style={styles.confirmButtons}>
              <TouchableOpacity style={styles.confirmCancelButton} onPress={() => setExcluirDialogOpen(false)}>
                <Text style={styles.confirmCancelText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.confirmDeleteButton} onPress={handleConfirmarExclusao}>
                {salvando ? (
                  <ActivityIndicator size="small" color="#FFF" />
                ) : (
                  <Text style={styles.confirmDeleteText}>Excluir</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal de Confirmação de Logout */}
      <Modal visible={showLogoutModal} transparent animationType="fade">
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setShowLogoutModal(false)}>
          <View style={styles.logoutModalContainer}>
            <View style={styles.logoutModalIcon}>
              <Icon name="logout" size={50} color="#d32f2f" />
            </View>
            <Text style={styles.logoutModalTitle}>Sair do Sistema</Text>
            <Text style={styles.logoutModalMessage}>
              Tem certeza que deseja sair? Você precisará fazer login novamente para acessar o painel administrativo.
            </Text>
            <View style={styles.logoutModalButtons}>
              <TouchableOpacity style={styles.logoutModalButtonCancel} onPress={handleLogoutCancel}>
                <Text style={styles.logoutModalButtonCancelText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.logoutModalButtonConfirm} onPress={handleLogoutConfirm}>
                <Icon name="logout" size={16} color="#fff" />
                <Text style={styles.logoutModalButtonConfirmText}>Sair</Text>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Mensagem de feedback (sucesso/erro) */}
      {mensagem.text && (
        <View
          style={[
            styles.messageContainer,
            mensagem.type === "error" && styles.messageError,
            mensagem.type === "success" && styles.messageSuccess,
            mensagem.type === "warning" && styles.messageWarning,
          ]}
        >
          <Text style={styles.messageText}>{mensagem.text}</Text>
        </View>
      )}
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
    padding: 16,
  },
  appBar: {
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(25, 118, 210, 0.1)',
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 16,
    borderRadius: 12,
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
  card: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    overflow: 'hidden',
    flex: 1,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  cardHeader: {
    backgroundColor: '#1976D2',
    padding: 20,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.9)',
  },
  cardSubtitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFF',
    marginTop: 4,
  },
  filtrosContainer: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1976D2',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    gap: 8,
    marginBottom: 16,
  },
  addButtonText: {
    color: '#FFF',
    fontWeight: '500',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FAFAFA',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    paddingHorizontal: 12,
    marginBottom: 12,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 14,
    color: '#333',
  },
  filtroRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  filtroButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#F5F5F5',
  },
  filtroButtonActive: {
    backgroundColor: '#1976D2',
  },
  filtroButtonText: {
    fontSize: 12,
    color: '#666',
  },
  filtroButtonTextActive: {
    color: '#FFF',
  },
  limparButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#1976D2',
    gap: 4,
  },
  limparButtonText: {
    fontSize: 12,
    color: '#1976D2',
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#F5F7FA',
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  headerCell: {
    fontWeight: 'bold',
    color: '#333',
    fontSize: 12,
  },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  tableCell: {
    fontSize: 12,
    color: '#555',
  },
  idCell: { width: 50 },
  nomeCell: { width: 150 },
  cpfCell: { width: 110 },
  telefoneCell: { width: 110 },
  emailCell: { width: 160 },
  perfilCell: { width: 100 },
  statusCell: { width: 80 },
  acoesCell: { width: 100, flexDirection: 'row', gap: 8 },
  actionButton: {
    padding: 4,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  chipIcon: {
    marginRight: 4,
  },
  chipText: {
    fontSize: 10,
    fontWeight: '600',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#1565C0',
  },
  errorContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  errorText: {
    marginTop: 12,
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 16,
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: '#1976D2',
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#FFF',
    fontWeight: '500',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    marginTop: 12,
    fontSize: 14,
    color: '#999',
  },
  clearFiltersText: {
    marginTop: 12,
    color: '#1976D2',
    fontSize: 14,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#FFF',
    borderRadius: 20,
    width: width * 0.9,
    maxHeight: height * 0.8,
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#0D47A1',
    flex: 1,
    marginLeft: 8,
  },
  modalBody: {
    padding: 16,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
    marginBottom: 4,
    marginTop: 12,
  },
  input: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#333',
    backgroundColor: '#FAFAFA',
  },
  inputError: {
    borderColor: '#f44336',
  },
  inputErrorText: {
    color: '#f44336',
    fontSize: 12,
    marginTop: 4,
    marginLeft: 4,
  },
  inputHelper: {
    fontSize: 11,
    color: '#999',
    marginTop: 4,
  },
  perfilSelectContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  perfilOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  perfilOptionText: {
    fontSize: 14,
    fontWeight: '500',
  },
  switchContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 16,
    paddingVertical: 8,
  },
  switchLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
  },
  modalFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
    gap: 12,
  },
  cancelButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#1976D2',
  },
  cancelButtonText: {
    color: '#1976D2',
    fontWeight: '500',
  },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1976D2',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    gap: 8,
  },
  saveButtonText: {
    color: '#FFF',
    fontWeight: '500',
  },
  confirmModal: {
    backgroundColor: '#FFF',
    borderRadius: 20,
    padding: 24,
    width: width * 0.8,
    alignItems: 'center',
  },
  confirmIcon: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: '#FFEBEE',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  confirmTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 12,
  },
  confirmMessage: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 20,
  },
  confirmButtons: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  confirmCancelButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ddd',
  },
  confirmCancelText: {
    color: '#666',
  },
  confirmDeleteButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    backgroundColor: '#f44336',
  },
  confirmDeleteText: {
    color: '#FFF',
    fontWeight: '600',
  },
  messageContainer: {
    position: 'absolute',
    bottom: 20,
    left: 16,
    right: 16,
    padding: 12,
    borderRadius: 8,
    elevation: 4,
  },
  messageError: {
    backgroundColor: '#FFEBEE',
    borderWidth: 1,
    borderColor: '#f44336',
  },
  messageSuccess: {
    backgroundColor: '#E8F5E9',
    borderWidth: 1,
    borderColor: '#4CAF50',
  },
  messageWarning: {
    backgroundColor: '#FFF3E0',
    borderWidth: 1,
    borderColor: '#FF9800',
  },
  messageText: {
    fontSize: 14,
    color: '#333',
    textAlign: 'center',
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

export default GerenciadorDeUsuarios;