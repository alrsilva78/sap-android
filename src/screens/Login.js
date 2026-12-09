// src/screens/Login.js
import React, { useState, useRef } from "react";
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
import { useNavigation } from '@react-navigation/native';
import { useAuth } from "./AuthContext";

const { width, height } = Dimensions.get("window");

function Login({ onBack, onLoginSuccess }) {
  const navigation = useNavigation();
  const { login, loading } = useAuth();

  const [cpf, setCpf] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [cpfError, setCpfError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showAlert, setShowAlert] = useState(false);
  const [alertMessage, setAlertMessage] = useState("");

  const lock = useRef(false);

  // Função para validar CPF
  const validarCPF = (cpf) => {
    cpf = cpf.replace(/\D/g, "");
    
    if (cpf.length !== 11) return false;
    
    if (/^(\d)\1{10}$/.test(cpf)) return false;
    
    let soma = 0;
    for (let i = 0; i < 9; i++) {
      soma += parseInt(cpf.charAt(i)) * (10 - i);
    }
    let resto = 11 - (soma % 11);
    let digitoVerificador1 = resto >= 10 ? 0 : resto;
    
    if (digitoVerificador1 !== parseInt(cpf.charAt(9))) return false;
    
    soma = 0;
    for (let i = 0; i < 10; i++) {
      soma += parseInt(cpf.charAt(i)) * (11 - i);
    }
    resto = 11 - (soma % 11);
    let digitoVerificador2 = resto >= 10 ? 0 : resto;
    
    return digitoVerificador2 === parseInt(cpf.charAt(10));
  };

  const formatCpf = (value) => {
    const numbers = value.replace(/\D/g, "");
    
    if (numbers.length <= 3) return numbers;
    if (numbers.length <= 6) return `${numbers.slice(0, 3)}.${numbers.slice(3)}`;
    if (numbers.length <= 9) return `${numbers.slice(0, 3)}.${numbers.slice(3, 6)}.${numbers.slice(6)}`;
    
    return `${numbers.slice(0, 3)}.${numbers.slice(3, 6)}.${numbers.slice(6, 9)}-${numbers.slice(9, 11)}`;
  };

  const handleCpfChange = (text) => {
    const value = text.replace(/\D/g, "").slice(0, 11);
    setCpf(value);
    setCpfError("");
  };

  const handleForgotPassword = () => {
    navigation.navigate('EsqueciSenha');
  };

  const handleSubmit = async () => {
    setErro("");
    setCpfError("");

    if (cpf.length !== 11) {
      setCpfError("CPF deve conter 11 dígitos");
      return;
    }

    if (!validarCPF(cpf)) {
      setCpfError("CPF inválido");
      return;
    }

    if (senha.length === 0) {
      setErro("Por favor, digite a senha");
      return;
    }

    if (lock.current) return;
    lock.current = true;

    try {
      // Usa a função login do AuthContext
      const result = await login(cpf, senha);
      
      if (result.success) {
        console.log('✅ Login bem sucedido!');
        setErro("");
        navigation.replace('PainelControle');
        if (onLoginSuccess) onLoginSuccess();
      } else {
        const msg = result.message || "Credenciais inválidas";
        console.log('❌ Login falhou:', msg);
        setErro(msg);
        setAlertMessage(msg);
        setShowAlert(true);
      }
      
    } catch (err) {
      console.error("❌ Erro no login:", err);
      
      let errorMsg = "Erro ao fazer login";
      
      if (err.message === "Network Error") {
        errorMsg = "Erro de conexão. Verifique se o backend está rodando.";
      } else if (err.response?.data?.message) {
        errorMsg = err.response.data.message;
      } else if (err.message) {
        errorMsg = err.message;
      }
      
      setErro(errorMsg);
      setAlertMessage(errorMsg);
      setShowAlert(true);
    } finally {
      lock.current = false;
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={{ flex: 1 }}
    >
      <ScrollView
        contentContainerStyle={{ flexGrow: 1 }}
        keyboardShouldPersistTaps="handled"
      >
        <View
          style={{
            minHeight: "100%",
            flex: 1,
            justifyContent: "center",
            backgroundColor: "#E3F2FD",
            padding: 16,
          }}
        >
          <View style={{ maxWidth: 600, width: "100%", alignSelf: "center" }}>
            <View style={{ position: "relative", marginBottom: 60 }}>
              {/* Botão Voltar estilizado */}
              <TouchableOpacity
                onPress={onBack}
                style={{
                  position: "absolute",
                  top: -60,
                  left: 0,
                  zIndex: 1,
                  flexDirection: "row",
                  alignItems: "center",
                  paddingHorizontal: 16,
                  paddingVertical: 8,
                  backgroundColor: "rgba(255, 255, 255, 0.9)",
                  borderRadius: 8,
                }}
              >
                <Text style={{ fontSize: 20, marginRight: 8, color: "#1565C0" }}>←</Text>
                <Text style={{ color: "#1565C0", fontWeight: "500" }}>Voltar</Text>
              </TouchableOpacity>

              {/* Card Paper */}
              <View
                style={{
                  backgroundColor: "white",
                  borderRadius: 32,
                  padding: Platform.OS === "ios" ? 40 : 32,
                  shadowColor: "#000",
                  shadowOffset: { width: 0, height: 4 },
                  shadowOpacity: 0.1,
                  shadowRadius: 8,
                  elevation: 8,
                  borderWidth: 1,
                  borderColor: "rgba(21, 101, 192, 0.1)",
                  overflow: "hidden",
                }}
              >
                {/* Barra superior gradiente */}
                <View
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    right: 0,
                    height: 4,
                    backgroundColor: "#1976D2",
                  }}
                />

                {/* Header com ícone */}
                <View style={{ alignItems: "center", marginBottom: 32 }}>
                  <View
                    style={{
                      width: 70,
                      height: 70,
                      marginBottom: 16,
                      borderRadius: 35,
                      backgroundColor: "#1976D2",
                      justifyContent: "center",
                      alignItems: "center",
                      shadowColor: "#1976D2",
                      shadowOffset: { width: 0, height: 4 },
                      shadowOpacity: 0.3,
                      shadowRadius: 14,
                      elevation: 4,
                    }}
                  >
                    <Text style={{ fontSize: 36, color: "white" }}>🔒</Text>
                  </View>

                  <Text
                    style={{
                      fontSize: 28,
                      fontWeight: "700",
                      color: "#0D47A1",
                      marginBottom: 8,
                      textAlign: "center",
                    }}
                  >
                    Prefeitura Municipal
                  </Text>

                  <Text
                    style={{
                      fontSize: 16,
                      fontWeight: "500",
                      color: "#1565C0",
                      marginBottom: 4,
                      textAlign: "center",
                    }}
                  >
                    Área Administrativa
                  </Text>

                  <Text
                    style={{
                      fontSize: 12,
                      color: "#666",
                      textAlign: "center",
                    }}
                  >
                    Acesse o sistema com suas credenciais
                  </Text>
                </View>

                {/* Mensagem de erro */}
                {erro ? (
                  <View
                    style={{
                      marginBottom: 24,
                      padding: 12,
                      borderRadius: 16,
                      backgroundColor: "rgba(244, 67, 54, 0.08)",
                      borderWidth: 1,
                      borderColor: "rgba(244, 67, 54, 0.2)",
                    }}
                  >
                    <Text
                      style={{
                        color: "#d32f2f",
                        textAlign: "center",
                        fontWeight: "500",
                        fontSize: 12,
                      }}
                    >
                      {erro}
                    </Text>
                  </View>
                ) : null}

                {/* Formulário */}
                <View>
                  {/* Campo CPF */}
                  <View style={{ marginBottom: 16 }}>
                    <Text
                      style={{
                        fontSize: 14,
                        fontWeight: "500",
                        color: "#333",
                        marginBottom: 8,
                      }}
                    >
                      CPF
                    </Text>
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        borderRadius: 16,
                        backgroundColor: "#FAFAFA",
                        borderWidth: 1,
                        borderColor: cpfError ? "#f44336" : "#e0e0e0",
                        paddingHorizontal: 12,
                      }}
                    >
                      <Text style={{ fontSize: 20, marginRight: 8, color: "#1976D2" }}>👤</Text>
                      <TextInput
                        value={formatCpf(cpf)}
                        onChangeText={handleCpfChange}
                        placeholder="000.000.000-00"
                        keyboardType="numeric"
                        maxLength={14}
                        style={{
                          flex: 1,
                          paddingVertical: 12,
                          fontSize: 16,
                          color: "#333",
                        }}
                      />
                    </View>
                    {cpfError ? (
                      <Text style={{ color: "#f44336", fontSize: 12, marginTop: 4 }}>
                        {cpfError}
                      </Text>
                    ) : null}
                  </View>

                  {/* Campo Senha */}
                  <View style={{ marginBottom: 8 }}>
                    <Text
                      style={{
                        fontSize: 14,
                        fontWeight: "500",
                        color: "#333",
                        marginBottom: 8,
                      }}
                    >
                      Senha
                    </Text>
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        borderRadius: 16,
                        backgroundColor: "#FAFAFA",
                        borderWidth: 1,
                        borderColor: "#e0e0e0",
                        paddingHorizontal: 12,
                      }}
                    >
                      <Text style={{ fontSize: 20, marginRight: 8, color: "#1976D2" }}>🔒</Text>
                      <TextInput
                        value={senha}
                        onChangeText={setSenha}
                        placeholder="Digite sua senha"
                        secureTextEntry={!showPassword}
                        style={{
                          flex: 1,
                          paddingVertical: 12,
                          fontSize: 16,
                          color: "#333",
                        }}
                      />
                      <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
                        <Text style={{ fontSize: 20, color: "#666" }}>
                          {showPassword ? "👁️" : "👁️‍🗨️"}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  {/* Esqueci minha senha */}
                  <View style={{ alignItems: "flex-end", marginTop: 8, marginBottom: 24 }}>
                    <TouchableOpacity onPress={handleForgotPassword}>
                      <Text style={{ color: "#1976D2", fontWeight: "500", fontSize: 12 }}>
                        Esqueci minha senha?
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {/* Botão Entrar */}
                  <TouchableOpacity
                    onPress={handleSubmit}
                    disabled={loading}
                    activeOpacity={0.8}
                    style={{
                      backgroundColor: loading ? "rgba(25, 118, 210, 0.6)" : "#1976D2",
                      borderRadius: 16,
                      paddingVertical: 14,
                      alignItems: "center",
                      marginBottom: 16,
                      shadowColor: "#1976D2",
                      shadowOffset: { width: 0, height: 2 },
                      shadowOpacity: 0.3,
                      shadowRadius: 8,
                      elevation: 2,
                    }}
                  >
                    {loading ? (
                      <ActivityIndicator size="small" color="white" />
                    ) : (
                      <Text style={{ color: "white", fontSize: 16, fontWeight: "600" }}>
                        Entrar
                      </Text>
                    )}
                  </TouchableOpacity>

                  {/* Rodapé institucional */}
                  <View style={{ marginTop: 24, alignItems: "center" }}>
                    <Text style={{ fontSize: 10, color: "#999" }}>
                      Sistema de Gestão Administrativa
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Modal de Alerta Customizado */}
      <Modal visible={showAlert} transparent animationType="fade">
        <View style={styles.customAlertOverlay}>
          <View style={styles.customAlertContent}>
            <View style={styles.customAlertIcon}>
              <Text style={{ fontSize: 60 }}>⚠️</Text>
            </View>
            <Text style={styles.customAlertTitle}>Atenção</Text>
            <Text style={styles.customAlertMessage}>{alertMessage}</Text>
            <TouchableOpacity 
              style={styles.customAlertButton}
              onPress={() => setShowAlert(false)}
            >
              <Text style={styles.customAlertButtonText}>OK</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = {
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
    backgroundColor: "#1976D2",
  },
  customAlertButtonText: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "bold",
  },
};

export default Login;