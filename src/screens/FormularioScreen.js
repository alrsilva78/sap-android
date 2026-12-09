// src/screens/FormularioScreen.js
import React, { useState, useRef, useEffect } from 'react';
import { apiService } from '../services/api';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  Modal,
  Image,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  StatusBar,
  Dimensions,
} from 'react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import Icon from 'react-native-vector-icons/MaterialIcons';
import axios from 'axios';
import { useNavigation } from '@react-navigation/native';

const { width, height } = Dimensions.get("window");

// Importar a logo
const logoImg = require('../assets/images/logo.png');

// Função para validar CPF
const validarCPF = (cpf) => {
  cpf = cpf.replace(/[^\d]/g, '');
  if (cpf.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(cpf)) return false;
  
  let soma = 0;
  for (let i = 0; i < 9; i++) {
    soma += parseInt(cpf.charAt(i)) * (10 - i);
  }
  let resto = 11 - (soma % 11);
  let digitoVerificador1 = resto === 10 || resto === 11 ? 0 : resto;
  if (digitoVerificador1 !== parseInt(cpf.charAt(9))) return false;
  
  soma = 0;
  for (let i = 0; i < 10; i++) {
    soma += parseInt(cpf.charAt(i)) * (11 - i);
  }
  resto = 11 - (soma % 11);
  let digitoVerificador2 = resto === 10 || resto === 11 ? 0 : resto;
  return digitoVerificador2 === parseInt(cpf.charAt(10));
};

// Função para formatar CPF
const formatarCPF = (cpf) => {
  if (!cpf) return '';
  const numeros = cpf.toString().replace(/\D/g, '');
  if (numeros.length === 0) return '';
  const numerosLimitados = numeros.slice(0, 11);
  if (numerosLimitados.length <= 3) return numerosLimitados;
  if (numerosLimitados.length <= 6) return numerosLimitados.replace(/(\d{3})(\d)/, '$1.$2');
  if (numerosLimitados.length <= 9) return numerosLimitados.replace(/(\d{3})(\d{3})(\d)/, '$1.$2.$3');
  return numerosLimitados.replace(/(\d{3})(\d{3})(\d{3})(\d)/, '$1.$2.$3-$4');
};

// Função para formatar Telefone
const formatarTelefone = (telefone) => {
  if (!telefone) return "";
  const numeros = telefone.replace(/\D/g, "");
  if (numeros.length <= 2) return numeros;
  if (numeros.length <= 6) return `(${numeros.slice(0, 2)}) ${numeros.slice(2)}`;
  if (numeros.length <= 10) return `(${numeros.slice(0, 2)}) ${numeros.slice(2, 6)}-${numeros.slice(6)}`;
  return `(${numeros.slice(0, 2)}) ${numeros.slice(2, 7)}-${numeros.slice(7, 11)}`;
};

// Função para formatar CEP
const formatarCEP = (cep) => {
  if (!cep) return "";
  const numeros = cep.replace(/\D/g, "");
  if (numeros.length <= 5) return numeros;
  return `${numeros.slice(0, 5)}-${numeros.slice(5, 8)}`;
};

const tiposSolicitacao = [
  { value: "iluminacao", label: "💡 Iluminação pública", description: "Solicitar reparo ou instalação de iluminação pública" },
  { value: "poda", label: "🌳 Poda de árvore", description: "Solicitar poda de árvores em vias públicas" },
  { value: "tapa_buraco", label: "🕳️ Tapa buraco", description: "Solicitar reparo de buracos em vias públicas" },
  { value: "asfalto", label: "🛣️ Asfalto", description: "Solicitar serviços de asfaltamento" },
  { value: "coleta_lixo", label: "🗑️ Coleta de lixo", description: "Solicitar coleta de lixo e entulho" },
  { value: "saneamento", label: "🚰 Saneamento", description: "Solicitar serviços de saneamento básico" },
];

const FormularioScreen = ({ route }) => {
  const navigation = useNavigation();
  const usuario = route?.params?.usuario || null;
  
  const [activeStep, setActiveStep] = useState(0);
  const [formData, setFormData] = useState({
    nome: "",
    cpf: "",
    email: "",
    telefone: "",
    cep: "",
    endereco: "",
    bairro: "",
    municipio: "",
    tipo: "iluminacao",
    comentarioUsuario: "",
  });
  const [arquivosImagem, setArquivosImagem] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [loading, setLoading] = useState(false);
  const [mensagem, setMensagem] = useState({ type: "", text: "" });
  const [errors, setErrors] = useState({});
  const [openConfirmDialog, setOpenConfirmDialog] = useState(false);
  const [openCancelDialog, setOpenCancelDialog] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [buscandoCep, setBuscandoCep] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState("");
  const [showCustomAlert, setShowCustomAlert] = useState(false);
  const [customAlertMessage, setCustomAlertMessage] = useState("");
  const [customAlertProtocolo, setCustomAlertProtocolo] = useState("");
  const cepTimeoutRef = useRef(null);

  const steps = ["Dados Pessoais", "Endereço", "Solicitação"];

  // Preencher dados do usuário automaticamente quando logado
  useEffect(() => {
    if (usuario && usuario.cpf) {
      const cpfFormatado = formatarCPF(usuario.cpf);
      setFormData(prev => ({
        ...prev,
        cpf: cpfFormatado,
        nome: usuario.nome || prev.nome,
        email: usuario.email || prev.email,
      }));
    }
  }, [usuario]);

  // Cleanup timeout ao desmontar
  useEffect(() => {
    return () => {
      if (cepTimeoutRef.current) {
        clearTimeout(cepTimeoutRef.current);
      }
    };
  }, []);

  // Função para buscar CEP na API ViaCEP
  const buscarCep = async (cep) => {
    const cepLimpo = cep.replace(/\D/g, "");
    if (cepLimpo.length !== 8) return;

    setBuscandoCep(true);
    try {
      const response = await axios.get(`https://viacep.com.br/ws/${cepLimpo}/json/`);
      if (response.data.erro) {
        setMensagem({ type: "warning", text: "CEP não encontrado. Verifique o número digitado." });
        setTimeout(() => setMensagem({ type: "", text: "" }), 5000);
        return;
      }

      setFormData(prev => ({
        ...prev,
        endereco: response.data.logradouro || "",
        bairro: response.data.bairro || "",
        municipio: response.data.localidade || "",
      }));

      setErrors(prev => ({ ...prev, endereco: "", bairro: "", municipio: "" }));
      setMensagem({ type: "success", text: "CEP encontrado! Endereço preenchido automaticamente." });
      setTimeout(() => setMensagem({ type: "", text: "" }), 4000);
    } catch (error) {
      console.error("Erro ao buscar CEP:", error);
      setMensagem({ type: "error", text: "Erro ao buscar CEP. Tente novamente." });
      setTimeout(() => setMensagem({ type: "", text: "" }), 5000);
    } finally {
      setBuscandoCep(false);
    }
  };

  const handleChange = (field, value) => {
    if (field === "cpf") {
      const apenasNumeros = value.replace(/\D/g, "").slice(0, 11);
      value = formatarCPF(apenasNumeros);
    } else if (field === "telefone") {
      value = formatarTelefone(value);
    } else if (field === "cep") {
      value = formatarCEP(value);
      if (cepTimeoutRef.current) clearTimeout(cepTimeoutRef.current);
      cepTimeoutRef.current = setTimeout(() => {
        if (value.replace(/\D/g, "").length === 8) buscarCep(value);
      }, 800);
    } else if (field === "comentarioUsuario") {
      if (value.length <= 200) {
        setFormData(prev => ({ ...prev, [field]: value }));
      }
      return;
    }

    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors(prev => ({ ...prev, [field]: "" }));
  };

  const selecionarImagens = () => {
    const options = {
      mediaType: 'photo',
      includeBase64: false,
      maxHeight: 2000,
      maxWidth: 2000,
      quality: 0.8,
      selectionLimit: 3 - arquivosImagem.length,
    };

    launchImageLibrary(options, (response) => {
      if (response.didCancel) {
        console.log('Usuário cancelou');
      } else if (response.errorCode) {
        Alert.alert('Erro', response.errorMessage || 'Erro ao selecionar imagem');
      } else if (response.assets && response.assets.length > 0) {
        const novasImagens = response.assets.slice(0, 3 - arquivosImagem.length);
        
        if (arquivosImagem.length + novasImagens.length > 3) {
          Alert.alert("Limite excedido", `Máximo de 3 arquivos permitidos.`);
          return;
        }

        const novosArquivos = [];
        const novosPreviews = [];

        for (const img of novasImagens) {
          if (img.fileSize && img.fileSize > 10 * 1024 * 1024) {
            Alert.alert("Arquivo muito grande", `"${img.fileName}" excede 10MB.`);
            continue;
          }
          novosArquivos.push({
            uri: img.uri,
            type: img.type || "image/jpeg",
            name: img.fileName || `image_${Date.now()}.jpg`,
          });
          novosPreviews.push(img.uri);
        }

        if (novosArquivos.length > 0) {
          setArquivosImagem(prev => [...prev, ...novosArquivos]);
          setPreviews(prev => [...prev, ...novosPreviews]);
        }
      }
    });
  };

  const removerArquivo = (index) => {
    setArquivosImagem(prev => prev.filter((_, i) => i !== index));
    setPreviews(prev => prev.filter((_, i) => i !== index));
  };

  const validateStep = () => {
    const newErrors = {};
    if (activeStep === 0) {
      if (!formData.nome.trim()) newErrors.nome = "Nome é obrigatório";
      if (!formData.cpf.trim()) newErrors.cpf = "CPF é obrigatório";
      else if (!validarCPF(formData.cpf)) newErrors.cpf = "CPF inválido";
      if (!formData.email.trim()) newErrors.email = "E-mail é obrigatório";
      else if (!/\S+@\S+\.\S+/.test(formData.email)) newErrors.email = "E-mail inválido";
      const telefoneLimpo = formData.telefone.replace(/\D/g, "");
      if (!formData.telefone.trim()) newErrors.telefone = "Telefone é obrigatório";
      else if (telefoneLimpo.length !== 11) newErrors.telefone = "Telefone inválido. Use (99) 99999-9999";
    }
    if (activeStep === 1) {
      if (!formData.cep.trim()) newErrors.cep = "CEP é obrigatório";
      if (!formData.endereco.trim()) newErrors.endereco = "Endereço é obrigatório";
      if (!formData.bairro.trim()) newErrors.bairro = "Bairro é obrigatório";
      if (!formData.municipio.trim()) newErrors.municipio = "Município é obrigatório";
    }
    if (activeStep === 2) {
      if (!formData.tipo) newErrors.tipo = "Tipo de solicitação é obrigatório";
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNext = () => {
    if (validateStep()) setActiveStep(prev => prev + 1);
  };

  const handleBack = () => {
    setActiveStep(prev => prev - 1);
  };

  const handleOpenConfirmDialog = () => {
    if (validateStep()) setOpenConfirmDialog(true);
  };

  const handleCancel = () => {
    setOpenCancelDialog(false);
    setActiveStep(0);
    setFormData({
      nome: "",
      cpf: "",
      email: "",
      telefone: "",
      cep: "",
      endereco: "",
      bairro: "",
      municipio: "",
      tipo: "iluminacao",
      comentarioUsuario: "",
    });
    setArquivosImagem([]);
    setPreviews([]);
    setErrors({});
    setMensagem({ type: "info", text: "Solicitação cancelada. O formulário foi limpo." });
    setTimeout(() => setMensagem({ type: "", text: "" }), 5000);
    navigation.navigate('Home');
  };

const handleSubmit = async () => {
  setOpenConfirmDialog(false);
  setLoading(true);
  setMensagem({ type: "", text: "" });

  try {
    // Usando o apiService que você já tem configurado
    const response = await apiService.enviarSolicitacao(formData, arquivosImagem);

    const protocolo = response.data.protocolo || "Gerado";
    setCustomAlertProtocolo(protocolo);
    setCustomAlertMessage("✅ Solicitação enviada com sucesso!");
    setShowCustomAlert(true);
    setLoading(false);
    
  } catch (error) {
    console.error("Erro ao enviar:", error);
    
    let errorMsg = "❌ Erro ao enviar solicitação. Tente novamente.";
    if (error.response && error.response.data) {
      errorMsg = `❌ ${error.response.data}`;
    } else if (error.code === "ECONNABORTED") {
      errorMsg = "❌ Tempo limite excedido. Tente novamente.";
    } else if (error.message === "Network Error") {
      errorMsg = "❌ Erro de conexão. Verifique se o backend está rodando.";
    }
    
    setCustomAlertMessage(errorMsg);
    setCustomAlertProtocolo("");
    setShowCustomAlert(true);
    setMensagem({ type: "error", text: errorMsg });
    setLoading(false);
  }
};

  const handleCloseCustomAlert = () => {
    setShowCustomAlert(false);
    if (customAlertMessage.includes("✅")) {
      setShowSuccess(true);
      setMensagem({
        type: "success",
        text: `${customAlertMessage}\nProtocolo: ${customAlertProtocolo}`,
      });
      // Limpa o formulário após 10 segundos
      setTimeout(() => {
        setShowSuccess(false);
        setActiveStep(0);
        setFormData({
          nome: "",
          cpf: "",
          email: "",
          telefone: "",
          cep: "",
          endereco: "",
          bairro: "",
          municipio: "",
          tipo: "iluminacao",
          comentarioUsuario: "",
        });
        setArquivosImagem([]);
        setPreviews([]);
        setMensagem({ type: "", text: "" });
        setErrors({});
        navigation.navigate('Home');
      }, 5000);
    }
    setCustomAlertMessage("");
    setCustomAlertProtocolo("");
  };

  const renderStep = () => {
    switch (activeStep) {
      case 0:
        return (
          <View style={styles.stepContainer}>
            <View style={styles.inputGroup}>
              <Icon name="person" size={20} color="#1976D2" style={styles.inputIcon} />
              <TextInput
                style={[styles.input, errors.nome && styles.inputError]}
                placeholder="Nome completo"
                value={formData.nome}
                onChangeText={(text) => handleChange("nome", text)}
                placeholderTextColor="#999"
              />
            </View>
            {errors.nome && <Text style={styles.errorText}>{errors.nome}</Text>}

            <View style={styles.inputGroup}>
              <Icon name="badge" size={20} color="#1976D2" style={styles.inputIcon} />
              <TextInput
                style={[styles.input, errors.cpf && styles.inputError]}
                placeholder="CPF"
                value={formData.cpf}
                onChangeText={(text) => handleChange("cpf", text)}
                keyboardType="numeric"
                placeholderTextColor="#999"
              />
            </View>
            {errors.cpf && <Text style={styles.errorText}>{errors.cpf}</Text>}

            <View style={styles.inputGroup}>
              <Icon name="email" size={20} color="#1976D2" style={styles.inputIcon} />
              <TextInput
                style={[styles.input, errors.email && styles.inputError]}
                placeholder="E-mail"
                value={formData.email}
                onChangeText={(text) => handleChange("email", text)}
                keyboardType="email-address"
                autoCapitalize="none"
                placeholderTextColor="#999"
              />
            </View>
            {errors.email && <Text style={styles.errorText}>{errors.email}</Text>}

            <View style={styles.inputGroup}>
              <Icon name="phone" size={20} color="#1976D2" style={styles.inputIcon} />
              <TextInput
                style={[styles.input, errors.telefone && styles.inputError]}
                placeholder="Telefone"
                value={formData.telefone}
                onChangeText={(text) => handleChange("telefone", text)}
                keyboardType="phone-pad"
                placeholderTextColor="#999"
              />
            </View>
            {errors.telefone && <Text style={styles.errorText}>{errors.telefone}</Text>}
          </View>
        );

      case 1:
        return (
          <View style={styles.stepContainer}>
            <View style={styles.inputGroup}>
              <Icon name="search" size={20} color="#1976D2" style={styles.inputIcon} />
              <TextInput
                style={[styles.input, errors.cep && styles.inputError]}
                placeholder="CEP"
                value={formData.cep}
                onChangeText={(text) => handleChange("cep", text)}
                keyboardType="numeric"
                placeholderTextColor="#999"
              />
              {buscandoCep && <ActivityIndicator size="small" color="#1976D2" />}
            </View>
            {errors.cep && <Text style={styles.errorText}>{errors.cep}</Text>}

            <View style={styles.inputGroup}>
              <Icon name="home" size={20} color="#1976D2" style={styles.inputIcon} />
              <TextInput
                style={[styles.input, errors.endereco && styles.inputError]}
                placeholder="Endereço"
                value={formData.endereco}
                onChangeText={(text) => handleChange("endereco", text)}
                placeholderTextColor="#999"
              />
            </View>
            {errors.endereco && <Text style={styles.errorText}>{errors.endereco}</Text>}

            <View style={styles.inputGroup}>
              <TextInput
                style={[styles.input, errors.bairro && styles.inputError]}
                placeholder="Bairro"
                value={formData.bairro}
                onChangeText={(text) => handleChange("bairro", text)}
                placeholderTextColor="#999"
              />
            </View>
            {errors.bairro && <Text style={styles.errorText}>{errors.bairro}</Text>}

            <View style={styles.inputGroup}>
              <Icon name="business" size={20} color="#1976D2" style={styles.inputIcon} />
              <TextInput
                style={[styles.input, errors.municipio && styles.inputError]}
                placeholder="Município"
                value={formData.municipio}
                onChangeText={(text) => handleChange("municipio", text)}
                placeholderTextColor="#999"
              />
            </View>
            {errors.municipio && <Text style={styles.errorText}>{errors.municipio}</Text>}
          </View>
        );

      case 2:
        return (
          <View style={styles.stepContainer}>
            <Text style={styles.sectionTitle}>Tipo de solicitação</Text>
            <View style={styles.tipoContainer}>
              {tiposSolicitacao.map((tipo) => (
                <TouchableOpacity
                  key={tipo.value}
                  style={[
                    styles.tipoCard,
                    formData.tipo === tipo.value && styles.tipoCardActive
                  ]}
                  onPress={() => handleChange("tipo", tipo.value)}
                >
                  <Text style={styles.tipoCardEmoji}>{tipo.label.split(" ")[0]}</Text>
                  <Text style={styles.tipoCardLabel}>{tipo.label.replace(/^(\S+)\s/, "")}</Text>
                </TouchableOpacity>
              ))}
            </View>
            {errors.tipo && <Text style={styles.errorText}>{errors.tipo}</Text>}

            <View style={styles.inputGroup}>
              <Icon name="message" size={20} color="#1976D2" style={styles.inputIcon} />
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Comentário (opcional)"
                value={formData.comentarioUsuario}
                onChangeText={(text) => handleChange("comentarioUsuario", text)}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
                placeholderTextColor="#999"
              />
            </View>
            <Text style={styles.charCount}>
              {formData.comentarioUsuario.length}/200 caracteres
            </Text>

            {/* Área de upload de imagens */}
            <View style={styles.uploadArea}>
              <Text style={styles.uploadTitle}>
                <Icon name="image" size={16} color="#1976D2" /> Anexar imagens (máximo 3)
              </Text>
              <Text style={styles.uploadSubtitle}>
                Formatos: JPEG, PNG, HEIC. Máx 10MB por arquivo.
              </Text>

              <TouchableOpacity
                style={[styles.uploadButton, arquivosImagem.length >= 3 && styles.uploadButtonDisabled]}
                onPress={selecionarImagens}
                disabled={arquivosImagem.length >= 3}
              >
                <Icon name="attach-file" size={20} color="#1976D2" />
                <Text style={styles.uploadButtonText}>
                  {arquivosImagem.length >= 3 ? "Limite de 3 arquivos atingido" : "Selecionar imagens"}
                </Text>
              </TouchableOpacity>

              {previews.length > 0 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.imageList}>
                  {previews.map((preview, index) => (
                    <View key={index} style={styles.imageItem}>
                      <Image source={{ uri: preview }} style={styles.previewImage} />
                      <TouchableOpacity
                        style={styles.removeImageButton}
                        onPress={() => removerArquivo(index)}
                      >
                        <Icon name="delete" size={16} color="#FFF" />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.viewImageButton}
                        onPress={() => {
                          setPreviewUrl(preview);
                          setPreviewOpen(true);
                        }}
                      >
                        <Icon name="visibility" size={16} color="#FFF" />
                      </TouchableOpacity>
                    </View>
                  ))}
                </ScrollView>
              )}
            </View>

            <View style={styles.summaryCard}>
              <Text style={styles.summaryTitle}>Resumo da solicitação</Text>
              <Text style={styles.summaryText}>
                <Text style={styles.summaryLabel}>Tipo:</Text>{" "}
                {tiposSolicitacao.find((t) => t.value === formData.tipo)?.label}
              </Text>
              <Text style={styles.summaryText}>
                <Text style={styles.summaryLabel}>Solicitante:</Text> {formData.nome}
              </Text>
              <Text style={styles.summaryText}>
                <Text style={styles.summaryLabel}>E-mail:</Text> {formData.email}
              </Text>
              <Text style={styles.summaryText}>
                <Text style={styles.summaryLabel}>Telefone:</Text> {formData.telefone}
              </Text>
              <Text style={styles.summaryText}>
                <Text style={styles.summaryLabel}>Endereço:</Text> {formData.endereco}, {formData.bairro} - {formData.municipio}
              </Text>
              {previews.length > 0 && (
                <Text style={styles.summaryText}>
                  <Text style={styles.summaryLabel}>📎 Anexos:</Text> {previews.length} imagem(ns)
                </Text>
              )}
              {formData.comentarioUsuario && (
                <Text style={styles.summaryText}>
                  <Text style={styles.summaryLabel}>📝 Comentário:</Text>{"\n"}
                  {formData.comentarioUsuario}
                </Text>
              )}
            </View>
          </View>
        );

      default:
        return null;
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#1976D2" />
        <Text style={styles.loadingText}>Enviando sua solicitação...</Text>
      </View>
    );
  }

  if (showSuccess) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.successContainer}>
          <View style={styles.successIcon}>
            <Icon name="check-circle" size={48} color="#fff" />
          </View>
          <Text style={styles.successTitle}>Solicitação Enviada!</Text>
          <Text style={styles.successMessageText}>{mensagem.text}</Text>
          <Text style={styles.successSubtext}>Redirecionando para o início em 5 segundos...</Text>
          <ActivityIndicator size="large" color="#1976D2" style={styles.successLoader} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor="#E3F2FD" />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.container}>
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <View style={styles.header}>
            <Image source={logoImg} style={styles.headerLogo} resizeMode="contain" />
            <Text style={styles.title}>Portal do Cidadão</Text>
            <Text style={styles.subtitle}>Solicitação de Serviços Públicos</Text>
            <Text style={styles.description}>Preencha o formulário para abrir sua solicitação</Text>
          </View>

          <View style={styles.stepperContainer}>
            {steps.map((label, index) => (
              <View key={label} style={styles.stepItem}>
                <View
                  style={[
                    styles.stepCircle,
                    activeStep === index && styles.stepCircleActive,
                    activeStep > index && styles.stepCircleCompleted,
                  ]}
                >
                  {activeStep > index ? (
                    <Icon name="check" size={16} color="#FFF" />
                  ) : (
                    <Text style={styles.stepNumber}>{index + 1}</Text>
                  )}
                </View>
                <Text
                  style={[
                    styles.stepLabel,
                    activeStep === index && styles.stepLabelActive,
                  ]}
                >
                  {label}
                </Text>
                {index < steps.length - 1 && <View style={styles.stepLine} />}
              </View>
            ))}
          </View>

          {mensagem.text && !showCustomAlert && (
            <View
              style={[
                styles.messageContainer,
                mensagem.type === "error" && styles.messageError,
                mensagem.type === "success" && styles.messageSuccess,
                mensagem.type === "info" && styles.messageInfo,
              ]}
            >
              <Text style={styles.messageText}>{mensagem.text}</Text>
            </View>
          )}

          {renderStep()}

          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={[styles.button, styles.buttonCancel]}
              onPress={() => setOpenCancelDialog(true)}
            >
              <Icon name="cancel" size={20} color="#f44336" />
              <Text style={[styles.buttonText, styles.buttonCancelText]}>Encerrar</Text>
            </TouchableOpacity>

            {activeStep > 0 && (
              <TouchableOpacity style={[styles.button, styles.buttonBack]} onPress={handleBack}>
                <Icon name="arrow-back" size={20} color="#1976D2" />
                <Text style={[styles.buttonText, styles.buttonBackText]}>Voltar</Text>
              </TouchableOpacity>
            )}

            {activeStep === steps.length - 1 ? (
              <TouchableOpacity
                style={[styles.button, styles.buttonNext, styles.buttonSubmit]}
                onPress={handleOpenConfirmDialog}
              >
                <Text style={[styles.buttonText, styles.buttonNextText]}>Enviar</Text>
                <Icon name="send" size={20} color="#FFF" />
              </TouchableOpacity>
            ) : (
              <TouchableOpacity style={[styles.button, styles.buttonNext]} onPress={handleNext}>
                <Text style={[styles.buttonText, styles.buttonNextText]}>Próximo</Text>
                <Icon name="arrow-forward" size={20} color="#FFF" />
              </TouchableOpacity>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Modal de Confirmação de Envio */}
      <Modal visible={openConfirmDialog} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Icon name="warning" size={24} color="#ff9800" />
              <Text style={styles.modalTitle}>Confirmar envio</Text>
            </View>
            <Text style={styles.modalText}>Tem certeza que deseja enviar esta solicitação?</Text>
            <View style={styles.modalSummary}>
              <Text style={styles.modalSummaryText}>
                <Text style={styles.summaryLabel}>Tipo:</Text>{" "}
                {tiposSolicitacao.find((t) => t.value === formData.tipo)?.label}
              </Text>
              <Text style={styles.modalSummaryText}>
                <Text style={styles.summaryLabel}>Solicitante:</Text> {formData.nome}
              </Text>
            </View>
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonCancel]}
                onPress={() => setOpenConfirmDialog(false)}
              >
                <Text style={styles.modalButtonText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonConfirm]}
                onPress={handleSubmit}
              >
                <Text style={[styles.modalButtonText, styles.modalButtonConfirmText]}>Confirmar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal de Cancelamento */}
      <Modal visible={openCancelDialog} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Icon name="cancel" size={24} color="#f44336" />
              <Text style={styles.modalTitle}>Encerrar solicitação</Text>
            </View>
            <Text style={styles.modalText}>Tem certeza que deseja encerrar esta solicitação?</Text>
            <Text style={styles.modalWarning}>Todos os dados preenchidos serão perdidos e o formulário será limpo.</Text>
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonCancel]}
                onPress={() => setOpenCancelDialog(false)}
              >
                <Text style={styles.modalButtonText}>Continuar preenchendo</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonDanger]}
                onPress={handleCancel}
              >
                <Text style={[styles.modalButtonText, styles.modalButtonDangerText]}>Sim, encerrar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal de Preview de Imagem */}
      <Modal visible={previewOpen} transparent animationType="fade">
        <View style={styles.previewOverlay}>
          <TouchableOpacity style={styles.previewClose} onPress={() => setPreviewOpen(false)}>
            <Icon name="close" size={30} color="#FFF" />
          </TouchableOpacity>
          <Image source={{ uri: previewUrl }} style={styles.previewImageFull} resizeMode="contain" />
        </View>
      </Modal>

      {/* Modal Customizado de Alerta */}
      <Modal 
        visible={showCustomAlert} 
        transparent 
        animationType="fade"
        onRequestClose={handleCloseCustomAlert}
      >
        <View style={styles.customAlertOverlay}>
          <View style={styles.customAlertContent}>
            <View style={styles.customAlertIcon}>
              <Icon 
                name={customAlertMessage.includes("✅") ? "check-circle" : "error"} 
                size={60} 
                color={customAlertMessage.includes("✅") ? "#4CAF50" : "#f44336"} 
              />
            </View>
            <Text style={styles.customAlertTitle}>
              {customAlertMessage.includes("✅") ? "Sucesso!" : "Erro"}
            </Text>
            <Text style={styles.customAlertMessage}>
              {customAlertMessage}
              {customAlertProtocolo ? `\nProtocolo: ${customAlertProtocolo}` : ""}
            </Text>
            <TouchableOpacity 
              style={[styles.customAlertButton, customAlertMessage.includes("✅") ? styles.customAlertButtonSuccess : styles.customAlertButtonError]}
              onPress={handleCloseCustomAlert}
            >
              <Text style={styles.customAlertButtonText}>OK</Text>
            </TouchableOpacity>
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
  container: {
    flex: 1,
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
  headerLogo: {
    width: 80,
    height: 80,
    marginBottom: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#0D47A1",
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 16,
    color: "#1565C0",
    fontWeight: "500",
    marginBottom: 4,
  },
  description: {
    fontSize: 12,
    color: "#666",
  },
  stepperContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 24,
    paddingHorizontal: 8,
  },
  stepItem: {
    flex: 1,
    alignItems: "center",
  },
  stepCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#BBDEFB",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  stepCircleActive: {
    backgroundColor: "#1976D2",
  },
  stepCircleCompleted: {
    backgroundColor: "#4CAF50",
  },
  stepNumber: {
    color: "#1976D2",
    fontWeight: "bold",
  },
  stepLabel: {
    fontSize: 10,
    color: "#666",
    textAlign: "center",
  },
  stepLabelActive: {
    color: "#1976D2",
    fontWeight: "bold",
  },
  stepLine: {
    position: "absolute",
    top: 15,
    left: "50%",
    width: "100%",
    height: 1,
    backgroundColor: "#BBDEFB",
  },
  stepContainer: {
    marginBottom: 16,
  },
  inputGroup: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FAFAFA",
    borderRadius: 8,
    marginBottom: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: "#E0E0E0",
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
  inputError: {
    borderColor: "#f44336",
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: "top",
  },
  errorText: {
    color: "#f44336",
    fontSize: 12,
    marginBottom: 8,
    marginLeft: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#0D47A1",
    marginBottom: 12,
  },
  tipoContainer: {
    display: "grid",
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  tipoCard: {
    width: "48%",
    backgroundColor: "#FAFAFA",
    borderWidth: 1,
    borderColor: "#E0E0E0",
    borderRadius: 8,
    padding: 16,
    marginBottom: 12,
    alignItems: "center",
  },
  tipoCardActive: {
    backgroundColor: "#E3F2FD",
    borderColor: "#1976D2",
    borderWidth: 2,
  },
  tipoCardEmoji: {
    fontSize: 28,
    marginBottom: 8,
  },
  tipoCardLabel: {
    fontSize: 13,
    color: "#333",
    textAlign: "center",
    fontWeight: "500",
  },
  charCount: {
    fontSize: 12,
    color: "#666",
    textAlign: "right",
    marginBottom: 16,
  },
  uploadArea: {
    backgroundColor: "#F5F5F5",
    borderRadius: 8,
    padding: 16,
    marginBottom: 16,
  },
  uploadTitle: {
    fontSize: 14,
    fontWeight: "500",
    color: "#0D47A1",
    marginBottom: 4,
  },
  uploadSubtitle: {
    fontSize: 12,
    color: "#666",
    marginBottom: 12,
  },
  uploadButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#1976D2",
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
  },
  uploadButtonDisabled: {
    opacity: 0.5,
  },
  uploadButtonText: {
    color: "#1976D2",
    marginLeft: 8,
    fontSize: 14,
  },
  imageList: {
    marginTop: 8,
    flexDirection: "row",
  },
  imageItem: {
    marginRight: 8,
    position: "relative",
  },
  previewImage: {
    width: 100,
    height: 100,
    borderRadius: 8,
  },
  removeImageButton: {
    position: "absolute",
    top: 4,
    right: 4,
    backgroundColor: "rgba(0,0,0,0.6)",
    borderRadius: 12,
    padding: 4,
  },
  viewImageButton: {
    position: "absolute",
    bottom: 4,
    right: 4,
    backgroundColor: "rgba(0,0,0,0.6)",
    borderRadius: 12,
    padding: 4,
  },
  summaryCard: {
    backgroundColor: "#F5F5F5",
    borderRadius: 8,
    padding: 16,
    marginTop: 8,
  },
  summaryTitle: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#1976D2",
    marginBottom: 8,
  },
  summaryText: {
    fontSize: 12,
    color: "#4A5568",
    marginBottom: 4,
  },
  summaryLabel: {
    fontWeight: "bold",
    color: "#0D47A1",
  },
  buttonContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 24,
    gap: 8,
  },
  button: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8,
  },
  buttonCancel: {
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#f44336",
  },
  buttonCancelText: {
    color: "#f44336",
  },
  buttonBack: {
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#1976D2",
  },
  buttonBackText: {
    color: "#1976D2",
  },
  buttonNext: {
    backgroundColor: "#1976D2",
  },
  buttonSubmit: {
    backgroundColor: "#1976D2",
  },
  buttonNextText: {
    color: "#FFF",
    fontWeight: "bold",
  },
  buttonText: {
    fontSize: 14,
    fontWeight: "500",
  },
  messageContainer: {
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  messageError: {
    backgroundColor: "#FFEBEE",
    borderWidth: 1,
    borderColor: "#f44336",
  },
  messageSuccess: {
    backgroundColor: "#E8F5E9",
    borderWidth: 1,
    borderColor: "#4CAF50",
  },
  messageInfo: {
    backgroundColor: "#E3F2FD",
    borderWidth: 1,
    borderColor: "#2196F3",
  },
  messageText: {
    fontSize: 14,
    color: "#333",
  },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#E3F2FD",
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: "#1565C0",
  },
  successContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#E3F2FD",
    padding: 24,
  },
  successIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#4CAF50",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  successTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: "#0D47A1",
    marginBottom: 8,
  },
  successMessageText: {
    fontSize: 14,
    color: "#4A5568",
    textAlign: "center",
    marginBottom: 8,
  },
  successSubtext: {
    fontSize: 12,
    color: "#999",
    marginTop: 16,
  },
  successLoader: {
    marginTop: 20,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
  },
  modalContent: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 20,
    width: "100%",
    maxWidth: 400,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
    gap: 8,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#333",
  },
  modalText: {
    fontSize: 14,
    color: "#666",
    marginBottom: 12,
  },
  modalWarning: {
    fontSize: 12,
    color: "#ff9800",
    marginBottom: 16,
    padding: 8,
    backgroundColor: "#FFF3E0",
    borderRadius: 6,
  },
  modalSummary: {
    backgroundColor: "#F5F5F5",
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  modalSummaryText: {
    fontSize: 12,
    color: "#4A5568",
    marginBottom: 4,
  },
  modalButtons: {
    flexDirection: "row",
    gap: 8,
  },
  modalButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 6,
    alignItems: "center",
  },
  modalButtonCancel: {
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#1976D2",
  },
  modalButtonConfirm: {
    backgroundColor: "#1976D2",
  },
  modalButtonDanger: {
    backgroundColor: "#f44336",
  },
  modalButtonText: {
    fontSize: 14,
    color: "#1976D2",
  },
  modalButtonConfirmText: {
    color: "#FFF",
  },
  modalButtonDangerText: {
    color: "#FFF",
  },
  previewOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.9)",
    alignItems: "center",
    justifyContent: "center",
  },
  previewClose: {
    position: "absolute",
    top: 40,
    right: 20,
    zIndex: 1,
  },
  previewImageFull: {
    width: width,
    height: height * 0.8,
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
  },
  customAlertButtonSuccess: {
    backgroundColor: "#4CAF50",
  },
  customAlertButtonError: {
    backgroundColor: "#f44336",
  },
  customAlertButtonText: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "bold",
  },
});

export default FormularioScreen;