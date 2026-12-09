// src/screens/AuthContext.js
import React, { createContext, useState, useContext, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '../services/api';

const AuthContext = createContext({});

export const AuthProvider = ({ children }) => {
  const [usuario, setUsuario] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    carregarUsuario();
  }, []);

  const carregarUsuario = async () => {
    try {
      const userData = await AsyncStorage.getItem('@admin_data');
      const token = await AsyncStorage.getItem('@admin_token');
      
      console.log('📦 Carregando usuário do AsyncStorage:', userData);
      console.log('🔑 Token encontrado:', token ? 'SIM' : 'NÃO');
      
      if (userData && token) {
        const user = JSON.parse(userData);
        console.log('✅ Usuário carregado:', user.nome, 'Perfil:', user.perfil);
        setUsuario(user);
        setIsAdmin(user.perfil === 'ADMIN');
      } else {
        console.log('⚠️ Nenhum usuário ou token encontrado no AsyncStorage');
        setUsuario(null);
        setIsAdmin(false);
      }
    } catch (error) {
      console.error('❌ Erro ao carregar usuário:', error);
      setUsuario(null);
      setIsAdmin(false);
    } finally {
      setLoading(false);
    }
  };

  const login = async (cpf, senha) => {
    try {
      console.log('🔐 Tentando login com CPF:', cpf);
      
      const response = await api.post('/api/administradores/login', {
        cpf: cpf,
        senha: senha
      });

      console.log('📡 Status da resposta:', response.status);
      console.log('📡 Dados do usuário:', response.data);
      console.log('📡 Headers:', response.headers);
      
      // 🔥 PEGAR O TOKEN DO HEADER Authorization
      let token = null;
      
      // Tentar pegar token do header (formato: "Bearer <token>")
      const authHeader = response.headers['authorization'] || response.headers['Authorization'];
      if (authHeader) {
        // Remover "Bearer " se existir
        token = authHeader.startsWith('Bearer ') ? authHeader.substring(7) : authHeader;
        console.log('✅ Token encontrado no header Authorization');
      }
      
      // Se não encontrou no header, tentar no corpo da resposta
      if (!token && response.data.token) {
        token = response.data.token;
        console.log('✅ Token encontrado no corpo da resposta');
      }
      
      if (!token) {
        console.error('❌ Nenhum token encontrado na resposta!');
        return { success: false, message: 'Token não recebido do servidor' };
      }
      
      // 🔥 DADOS DO USUÁRIO (vem diretamente no response.data)
      const userData = {
        id: response.data.id,
        nome: response.data.nome,
        cpf: response.data.cpf,
        email: response.data.email || '',
        telefone: response.data.telefone || '',
        perfil: response.data.perfil || 'OPERADOR',
        ativo: response.data.ativo !== false,
      };
      
      // Garantir que o perfil está em maiúsculo
      if (userData.perfil) {
        userData.perfil = userData.perfil.toUpperCase();
      }
      
      console.log('💾 Salvando usuário:', userData.nome, 'Perfil:', userData.perfil);
      console.log('🔑 Salvando token:', token.substring(0, 20) + '...');
      
      // Salvar token e dados do usuário
      await AsyncStorage.setItem('@admin_token', token);
      await AsyncStorage.setItem('@admin_data', JSON.stringify(userData));
      
      setUsuario(userData);
      setIsAdmin(userData.perfil === 'ADMIN');
      
      console.log('✅ Login realizado com sucesso!');
      return { success: true };
      
    } catch (error) {
      console.error('❌ Erro no login:', error);
      
      let errorMessage = 'Erro ao fazer login';
      
      if (error.response?.status === 401) {
        errorMessage = 'CPF ou senha inválidos';
      } else if (error.response?.status === 403) {
        errorMessage = 'Acesso negado. Usuário sem permissão de administrador.';
      } else if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      } else if (error.response?.data?.error) {
        errorMessage = error.response.data.error;
      } else if (error.message === 'Network Error') {
        errorMessage = 'Erro de conexão. Verifique sua internet.';
      }
      
      return { success: false, message: errorMessage };
    }
  };

  const logout = async () => {
    try {
      console.log('🚪 Fazendo logout...');
      await AsyncStorage.removeItem('@admin_token');
      await AsyncStorage.removeItem('@admin_data');
      setUsuario(null);
      setIsAdmin(false);
      console.log('✅ Logout realizado com sucesso');
    } catch (error) {
      console.error('❌ Erro ao fazer logout:', error);
    }
  };

  // Função para pegar o token
  const getToken = async () => {
    return await AsyncStorage.getItem('@admin_token');
  };

  return (
    <AuthContext.Provider
      value={{
        usuario,
        user: usuario, // ALIAS para compatibilidade com outros componentes
        isAdmin,
        loading,
        login,
        logout,
        getToken,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth deve ser usado dentro de um AuthProvider');
  }
  return context;
};