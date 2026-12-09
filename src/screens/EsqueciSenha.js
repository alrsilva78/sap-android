// src/screens/EsqueciSenha.js
import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Modal,
  Dimensions,
} from "react-native";
import LinearGradient from 'react-native-linear-gradient';
import Icon from "react-native-vector-icons/MaterialIcons";
import { useNavigation } from '@react-navigation/native';
import api from "../services/api"; // IMPORTANDO A INSTÂNCIA DO AXIOS

const { width, height } = Dimensions.get("window");

// Componente de Alert customizado
const CustomAlert = ({ type, message, visible, onClose }) => {
  if (!visible) return null;

  const getColors = () => {
    if (type === "success") {
      return { bg: "#e8f5e9", border: "#4caf50", text: "#2e7d32", icon: "check-circle" };
    }
    return { bg: "#ffebee", border: "#f44336", text: "#c62828", icon: "error" };
  };

  const colors = getColors();

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={onClose}
    >
      <TouchableOpacity
        style={styles.modalOverlay}
        activeOpacity={1}
        onPress={onClose}
      >
        <View
          style={[
            styles.alertContainer,
            { backgroundColor: colors.bg, borderColor: colors.border }
          ]}
        >
          <Icon name={colors.icon} size={24} color={colors.text} style={styles.alertIcon} />
          <Text style={[styles.alertTitle, { color: colors.text }]}>
            {type === "success" ? "Sucesso!" : "Erro!"}
          </Text>
          <Text style={[styles.alertMessage, { color: colors.text }]}>
            {message}
          </Text>
          <TouchableOpacity
            onPress={onClose}
            style={[styles.alertButton, { backgroundColor: colors.border }]}
          >
            <Text style={styles.alertButtonText}>Fechar</Text>
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    </Modal>
  );
};

function EsqueciSenha({ onBack }) {
  const navigation = useNavigation();
  const [cpf, setCpf] = useState("");
  const [mensagem, setMensagem] = useState("");
  const [erro, setErro] = useState("");
  const [loading, setLoading] = useState(false);
  const [showSuccessAlert, setShowSuccessAlert] = useState(false);
  const [showErrorAlert, setShowErrorAlert] = useState(false);

  // Função para validar CPF
  const validarCPF = (cpf) => {
    const cpfLimpo = cpf.replace(/\D/g, "");
    if (cpfLimpo.length !== 11) return false;
    if (/^(\d)\1{10}$/.test(cpfLimpo)) return false;
    
    let soma = 0;
    for (let i = 0; i < 9; i++) {
      soma += parseInt(cpfLimpo.charAt(i)) * (10 - i);
    }
    let resto = 11 - (soma % 11);
    let digitoVerificador1 = resto >= 10 ? 0 : resto;
    if (digitoVerificador1 !== parseInt(cpfLimpo.charAt(9))) return false;
    
    soma = 0;
    for (let i = 0; i < 10; i++) {
      soma += parseInt(cpfLimpo.charAt(i)) * (11 - i);
    }
    resto = 11 - (soma % 11);
    let digitoVerificador2 = resto >= 10 ? 0 : resto;
    return digitoVerificador2 === parseInt(cpfLimpo.charAt(10));
  };

  const formatCpf = (value) => {
    const numbers = value.replace(/\D/g, "");
    if (numbers.length <= 3) return numbers;
    if (numbers.length <= 6)
      return `${numbers.slice(0, 3)}.${numbers.slice(3)}`;
    if (numbers.length <= 9)
      return `${numbers.slice(0, 3)}.${numbers.slice(3, 6)}.${numbers.slice(6)}`;
    return `${numbers.slice(0, 3)}.${numbers.slice(3, 6)}.${numbers.slice(6, 9)}-${numbers.slice(9, 11)}`;
  };

  const handleCpfChange = (text) => {
    const numbers = text.replace(/\D/g, "").slice(0, 11);
    setCpf(numbers);
  };

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else {
      navigation.goBack();
    }
  };

  const handleSubmit = async () => {
    setLoading(true);
    setMensagem("");
    setErro("");

    // Validação do CPF
    if (cpf.length !== 11) {
      setErro("CPF inválido");
      setShowErrorAlert(true);
      setLoading(false);
      return;
    }

    if (!validarCPF(cpf)) {
      setErro("CPF inválido");
      setShowErrorAlert(true);
      setLoading(false);
      return;
    }

    try {
      console.log(`🔐 Solicitando recuperação de senha para CPF: ${cpf}`);
      
      // USANDO A MESMA CONFIGURAÇÃO DO CONSULTA.JS
      const response = await api.post('/api/administradores/recuperar-senha', {
        cpf: cpf
      });
      
      console.log('✅ Resposta recebida:', response.status, response.data);
      
      // Verifica se foi bem sucedido
      if (response.data && response.data.message) {
        setMensagem(response.data.message);
        setShowSuccessAlert(true);
        setCpf(""); // Limpa o CPF após sucesso
      } else {
        setMensagem("Email enviado com sucesso!");
        setShowSuccessAlert(true);
        setCpf("");
      }
      
    } catch (err) {
      console.error("❌ Erro na recuperação de senha:", err);
      console.error("Detalhes:", err.response?.data, err.response?.status);
      
      let errorMsg = "Erro ao tentar recuperar senha. Tente novamente.";
      
      if (err.response?.status === 400) {
        errorMsg = err.response.data?.message || "CPF sem email cadastrado ou usuário inativo";
      } else if (err.response?.status === 404) {
        errorMsg = "CPF não encontrado no sistema";
      } else if (err.response?.status === 500) {
        errorMsg = "Erro interno do servidor. Tente novamente mais tarde.";
      } else if (err.message === "Network Error") {
        errorMsg = "Erro de conexão. Verifique sua internet.";
      } else if (err.response?.data?.message) {
        errorMsg = err.response.data.message;
      }
      
      setErro(errorMsg);
      setShowErrorAlert(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <LinearGradient
        colors={["#E3F2FD", "#BBDEFB"]}
        style={styles.gradient}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.container}>
            {/* Botão Voltar estilizado */}
            <TouchableOpacity
              onPress={handleBack}
              style={styles.backButton}
            >
              <Icon name="arrow-back" size={20} color="#1565C0" />
              <Text style={styles.backText}>
                Voltar para o Login
              </Text>
            </TouchableOpacity>

            {/* Card Principal */}
            <View style={styles.card}>
              {/* Barra superior gradiente */}
              <View style={styles.cardBar}>
                <LinearGradient
                  colors={["#1976D2", "#42A5F5"]}
                  style={{ flex: 1 }}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                />
              </View>

              {/* Header com ícone */}
              <View style={styles.header}>
                <View style={styles.iconContainer}>
                  <LinearGradient
                    colors={["#1976D2", "#42A5F5"]}
                    style={styles.iconGradient}
                  >
                    <Icon name="help-outline" size={36} color="white" />
                  </LinearGradient>
                </View>

                <Text style={styles.title}>
                  Recuperar Senha
                </Text>

                <Text style={styles.subtitle}>
                  Esqueceu sua senha?
                </Text>

                <Text style={styles.description}>
                  Informe seu CPF para receber as instruções
                </Text>
              </View>

              {/* Box de instrução */}
              <View style={styles.infoBox}>
                <Icon name="email-outlined" size={20} color="#1976D2" />
                <Text style={styles.infoText}>
                  Enviaremos um link de recuperação para o email cadastrado
                </Text>
              </View>

              {/* Campo CPF */}
              <View style={styles.fieldContainer}>
                <Text style={styles.fieldLabel}>
                  CPF
                </Text>
                <View style={styles.inputContainer}>
                  <Icon name="person-outline" size={20} color="#1976D2" style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    value={formatCpf(cpf)}
                    onChangeText={handleCpfChange}
                    placeholder="000.000.000-00"
                    keyboardType="numeric"
                    maxLength={14}
                    editable={!loading}
                    placeholderTextColor="#999"
                  />
                </View>
              </View>

              {/* Botão Enviar */}
              <TouchableOpacity
                onPress={handleSubmit}
                disabled={loading}
                style={styles.submitButton}
              >
                <LinearGradient
                  colors={loading ? ["rgba(25,118,210,0.6)", "rgba(66,165,245,0.6)"] : ["#1976D2", "#42A5F5"]}
                  style={styles.submitGradient}
                >
                  {loading ? (
                    <ActivityIndicator size="small" color="white" />
                  ) : (
                    <Text style={styles.submitText}>
                      Enviar Link de Recuperação
                    </Text>
                  )}
                </LinearGradient>
              </TouchableOpacity>

              {/* Botão de voltar alternativo (mobile) */}
              <TouchableOpacity
                onPress={handleBack}
                style={styles.backAlternativeButton}
              >
                <Text style={styles.backAlternativeText}>
                  Voltar para o Login
                </Text>
              </TouchableOpacity>

              {/* Rodapé institucional */}
              <View style={styles.footer}>
                <Text style={styles.footerText}>
                  Sistema de Gestão Administrativa
                </Text>
              </View>
            </View>
          </View>
        </ScrollView>

        {/* Alerts customizados */}
        <CustomAlert
          type="success"
          message={mensagem}
          visible={showSuccessAlert}
          onClose={() => setShowSuccessAlert(false)}
        />

        <CustomAlert
          type="error"
          message={erro}
          visible={showErrorAlert}
          onClose={() => setShowErrorAlert(false)}
        />
      </LinearGradient>
    </KeyboardAvoidingView>
  );
}

const styles = {
  gradient: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    width: "100%",
  },
  container: {
    position: "relative",
    width: "100%",
    maxWidth: 600,
  },
  backButton: {
    position: "absolute",
    top: -60,
    left: 0,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: "rgba(255, 255, 255, 0.9)",
    borderRadius: 8,
    zIndex: 1,
  },
  backText: {
    color: "#1565C0",
    fontWeight: "500",
    fontSize: 14,
    marginLeft: 8,
  },
  card: {
    backgroundColor: "white",
    borderRadius: 32,
    padding: Platform.OS === "ios" ? 32 : 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 8,
    borderWidth: 1,
    borderColor: "rgba(21, 101, 192, 0.1)",
    overflow: "hidden",
  },
  cardBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 4,
  },
  header: {
    alignItems: "center",
    marginBottom: 32,
  },
  iconContainer: {
    width: 70,
    height: 70,
    marginBottom: 16,
    borderRadius: 35,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#1976D2",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 14,
    elevation: 5,
  },
  iconGradient: {
    width: "100%",
    height: "100%",
    borderRadius: 35,
    justifyContent: "center",
    alignItems: "center",
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: "#0D47A1",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    fontWeight: "500",
    color: "#1565C0",
    marginBottom: 4,
  },
  description: {
    fontSize: 14,
    color: "#666",
    textAlign: "center",
  },
  infoBox: {
    padding: 16,
    marginBottom: 24,
    borderRadius: 16,
    backgroundColor: "rgba(25, 118, 210, 0.04)",
    borderWidth: 1,
    borderColor: "rgba(25, 118, 210, 0.1)",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  infoText: {
    fontSize: 14,
    color: "#666",
    flex: 1,
  },
  fieldContainer: {
    marginBottom: 16,
  },
  fieldLabel: {
    fontSize: 14,
    color: "#666",
    marginBottom: 8,
    fontWeight: "500",
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 16,
    backgroundColor: "#FAFAFA",
    paddingHorizontal: 12,
    height: 56,
  },
  inputIcon: {
    marginRight: 8,
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: "#333",
  },
  submitButton: {
    marginTop: 16,
    marginBottom: 16,
    borderRadius: 16,
    overflow: "hidden",
    shadowColor: "#1976D2",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 3,
  },
  submitGradient: {
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  submitText: {
    color: "white",
    fontSize: 16,
    fontWeight: "600",
  },
  backAlternativeButton: {
    paddingVertical: 12,
    alignItems: "center",
    borderRadius: 8,
  },
  backAlternativeText: {
    fontSize: 14,
    color: "#666",
    fontWeight: "500",
  },
  footer: {
    marginTop: 24,
    alignItems: "center",
  },
  footerText: {
    fontSize: 12,
    color: "#999",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    alignItems: "center",
    justifyContent: "center",
  },
  alertContainer: {
    padding: 20,
    borderRadius: 12,
    borderWidth: 1,
    marginHorizontal: 20,
    minWidth: 280,
  },
  alertIcon: {
    marginBottom: 8,
  },
  alertTitle: {
    fontSize: 18,
    fontWeight: "600",
    marginBottom: 8,
  },
  alertMessage: {
    fontSize: 14,
    marginBottom: 16,
  },
  alertButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignSelf: "flex-end",
  },
  alertButtonText: {
    color: "white",
    fontWeight: "600",
  },
};

export default EsqueciSenha;