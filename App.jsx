// App.js
import React, { useState, useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AuthProvider } from './src/screens/AuthContext';
import HomeScreen from './src/screens/HomeScreen';
import FormularioScreen from './src/screens/FormularioScreen';
import Consulta from './src/screens/Consulta';
import ProtocoloDetalhe from './src/screens/ProtocoloDetalhe';
import Login from './src/screens/Login';
import PainelControle from './src/screens/PainelControle';
import EsqueciSenha from './src/screens/EsqueciSenha';
import GerenciadorDeUsuarios from './src/screens/GerenciadorDeUsuarios';
import ConsultaAdmin from './src/screens/ConsultaAdmin';
import ProtocoloDetalheAdmin from './src/screens/ProtocoloDetalheAdmin.js';
import ConsultaAvaliacao from './src/screens/ConsultaAvaliacao';
import GraficoRegional from './src/screens/GraficoRegional';
import RelatorioGeral from './src/screens/RelatorioGeral'; // ✅ ADICIONADO

const Stack = createNativeStackNavigator();

const App = () => {
  const [usuario, setUsuario] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    carregarUsuario();
  }, []);

  const carregarUsuario = async () => {
    try {
      const userData = await AsyncStorage.getItem('@usuario_logado');
      if (userData) {
        setUsuario(JSON.parse(userData));
      }
    } catch (error) {
      console.error('Erro ao carregar usuário:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await AsyncStorage.removeItem('@usuario_logado');
      setUsuario(null);
    } catch (error) {
      console.error('Erro ao fazer logout:', error);
    }
  };

  if (loading) {
    return null;
  }

  return (
    <AuthProvider>
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen 
            name="Home" 
            options={{ headerShown: false }}
          >
            {(props) => <HomeScreen {...props} usuario={usuario} logout={handleLogout} />}
          </Stack.Screen>
          
          <Stack.Screen 
            name="Formulario" 
            options={{ 
              title: 'Nova Solicitação',
              headerStyle: {
                backgroundColor: '#1976D2',
              },
              headerTintColor: '#fff',
            }}
          >
            {(props) => <FormularioScreen {...props} />}
          </Stack.Screen>
          
          <Stack.Screen 
            name="Consulta" 
            component={Consulta} 
            options={{ 
              title: 'Consultar Solicitações',
              headerStyle: {
                backgroundColor: '#1976D2',
              },
              headerTintColor: '#fff',
            }}
          />

          <Stack.Screen 
            name="ProtocoloDetalhe" 
            component={ProtocoloDetalhe} 
            options={{ 
              title: 'Detalhes da Solicitação',
              headerStyle: {
                backgroundColor: '#1976D2',
              },
              headerTintColor: '#fff',
            }}
          />

          <Stack.Screen 
            name="ProtocoloDetalheAdmin" 
            component={ProtocoloDetalheAdmin}
            options={{ 
              title: 'Detalhes da Solicitação - Admin',
              headerStyle: {
                backgroundColor: '#1976D2',
              },
              headerTintColor: '#fff',
            }}
          />

          <Stack.Screen 
            name="Login" 
            component={Login}
            options={{ 
              title: 'Login Administrativo',
              headerStyle: {
                backgroundColor: '#1976D2',
              },
              headerTintColor: '#fff',
            }}
          />

          <Stack.Screen 
            name="PainelControle" 
            component={PainelControle}
            options={{ 
              title: 'Painel de Controle',
              headerStyle: {
                backgroundColor: '#1976D2',
              },
              headerTintColor: '#fff',
              headerShown: false,
            }}
          />

          <Stack.Screen 
            name="EsqueciSenha" 
            component={EsqueciSenha}
            options={{ 
              title: 'Recuperar Senha',
              headerStyle: {
                backgroundColor: '#1976D2',
              },
              headerTintColor: '#fff',
              headerShown: false,
            }}
          />

          <Stack.Screen 
            name="GerenciadorDeUsuarios" 
            component={GerenciadorDeUsuarios}
            options={{ 
              title: 'Gerenciar Usuários',
              headerStyle: {
                backgroundColor: '#1976D2',
              },
              headerTintColor: '#fff',
            }}
          />

          <Stack.Screen 
            name="ConsultaAdmin" 
            component={ConsultaAdmin}
            options={{ 
              title: 'Consulta Admin - Solicitações',
              headerStyle: {
                backgroundColor: '#1976D2',
              },
              headerTintColor: '#fff',
            }}
          />

          <Stack.Screen 
            name="ConsultaAvaliacao" 
            component={ConsultaAvaliacao}
            options={{ 
              title: 'Consulta de Avaliações',
              headerStyle: {
                backgroundColor: '#1976D2',
              },
              headerTintColor: '#fff',
            }}
          />

          {/* ROTA PARA GRÁFICOS REGIONAIS */}
          <Stack.Screen 
            name="GraficoRegional" 
            component={GraficoRegional}
            options={{ 
              title: 'Dashboard Regional',
              headerStyle: {
                backgroundColor: '#1976D2',
              },
              headerTintColor: '#fff',
              headerShown: false,
            }}
          />

          {/* ✅ ROTA PARA RELATÓRIO GERAL - ADICIONADA */}
          <Stack.Screen 
            name="RelatorioGeral" 
            component={RelatorioGeral}
            options={{ 
              title: 'Relatório Geral',
              headerStyle: {
                backgroundColor: '#1976D2',
              },
              headerTintColor: '#fff',
              headerShown: false,
            }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    </AuthProvider>
  );
};

export default App;