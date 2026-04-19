import { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  Alert, KeyboardAvoidingView, Platform, ActivityIndicator
} from 'react-native';
import { useRouter } from 'expo-router';
import { forgotPassword } from '../../services/auth';

export default function ForgotPassword() {
  const [email, setEmail]   = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent]     = useState(false);
  const router = useRouter();

  const handleSend = async () => {
    if (!email) {
      Alert.alert('Error', 'Por favor ingresa tu correo');
      return;
    }
    setLoading(true);
    try {
      await forgotPassword(email);
      setSent(true);
    } catch (error) {
      Alert.alert('Error', error.response?.data?.message || 'Error al enviar el correo');
    } finally {
      setLoading(false);
    }
  };

  if (sent) {
    return (
      <View className="flex-1 bg-white items-center justify-center px-6">
        <View className="w-16 h-16 rounded-full bg-primary-light items-center justify-center mb-4">
          <Text className="text-primary text-2xl">✓</Text>
        </View>
        <Text className="text-xl font-semibold text-gray-900 mb-2">Correo enviado</Text>
        <Text className="text-sm text-gray-500 text-center mb-8">
          Revisa tu bandeja de entrada y sigue las instrucciones para restablecer tu contraseña.
        </Text>
        <TouchableOpacity
          className="bg-primary rounded-full py-3 px-8"
          onPress={() => router.replace('/(auth)/login')}
        >
          <Text className="text-white font-medium text-sm">Volver al login</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-white"
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View className="flex-1 justify-center px-6">
        <TouchableOpacity className="mb-8" onPress={() => router.back()}>
          <Text className="text-primary text-sm">← Volver</Text>
        </TouchableOpacity>

        <Text className="text-2xl font-semibold text-gray-900 mb-1">Recuperar contraseña</Text>
        <Text className="text-sm text-gray-500 mb-8">
          Ingresa tu correo y te enviaremos las instrucciones.
        </Text>

        <View className="gap-4">
          <View>
            <Text className="text-sm font-medium text-gray-600 mb-1">Correo electrónico</Text>
            <TextInput
              className="border border-gray-300 rounded-lg px-4 py-3 text-sm text-gray-900"
              placeholder="correo@ejemplo.com"
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={setEmail}
            />
          </View>

          <TouchableOpacity
            className="bg-primary rounded-full py-3 items-center mt-2"
            onPress={handleSend}
            disabled={loading}
          >
            {loading
              ? <ActivityIndicator color="#fff" />
              : <Text className="text-white font-medium text-sm">Enviar instrucciones</Text>
            }
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}