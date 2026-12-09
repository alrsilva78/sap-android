import axios from 'axios';

// Configuração baseada no ambiente
const getBaseURL = () => {
  // PRODUÇÃO (APK instalado) - Usa HTTPS no Render
  if (!__DEV__) {
    return 'https://sap-wtyb.onrender.com';
  }
  
  // DESENVOLVIMENTO 
  // Para emulador Android
  return 'http://10.0.2.2:8080';
};

const api = axios.create({
  baseURL: getBaseURL(),
  timeout: 60000,
  headers: {
    'Content-Type': 'application/json',
  },
  // ❌ REMOVA COMPLETAMENTE esta parte do httpsAgent:
  // httpsAgent: !__DEV__ ? new (require('https').Agent)({  
  //   rejectUnauthorized: false
  // }) : undefined,
});

// Interceptor para logging
api.interceptors.request.use(
  (config) => {
    console.log(`🚀 ${config.method?.toUpperCase()} ${config.baseURL}${config.url}`);
    console.log(`🔒 Protocolo: ${config.baseURL.startsWith('https') ? 'HTTPS' : 'HTTP'}`);
    return config;
  },
  (error) => {
    console.error('❌ Request error:', error);
    return Promise.reject(error);
  }
);

api.interceptors.response.use(
  (response) => {
    console.log(`✅ ${response.status} - ${response.config.url}`);
    return response;
  },
  (error) => {
    console.error('❌ Response error:', error.response?.status, error.message);
    if (error.message === 'Network Error') {
      console.error('⚠️ Verifique se o backend no Render está rodando e acessível via HTTPS');
    }
    return Promise.reject(error);
  }
);

export const apiService = {
  enviarSolicitacao: async (formData, arquivosImagem) => {
    const formDataToSend = new FormData();
    formDataToSend.append('solicitacao', JSON.stringify(formData));
    
    arquivosImagem.forEach((arquivo, index) => {
      formDataToSend.append(`arquivo_${index}`, {
        uri: arquivo.uri,
        type: arquivo.type,
        name: arquivo.name,
      });
    });
    formDataToSend.append('quantidade_arquivos', arquivosImagem.length.toString());
    
    return api.post('/home/solicitacoes', formDataToSend, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
  },
  
  buscarCep: async (cep) => {
    const response = await axios.get(`https://viacep.com.br/ws/${cep}/json/`);
    return response.data;
  },
  
  testarConexao: async () => {
    try {
      console.log('Testando conexão com:', getBaseURL());
      const response = await api.get('/home/solicitacoes');
      console.log('✅ Backend conectado via HTTPS!');
      return { success: true, data: response.data };
    } catch (error) {
      console.error('❌ Erro HTTPS:', error.message);
      return { success: false, error: error.message };
    }
  },
};

export default api;