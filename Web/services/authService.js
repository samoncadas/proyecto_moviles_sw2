import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

const AUTH_URL = 'http://192.168.1.13:8000/api';

const http = axios.create({
  baseURL: AUTH_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 10000,
});

export const register = async (name, email, password) => {
  const { data } = await http.post('/register', { name, email, password });
  await AsyncStorage.setItem('token', data.token);
  await AsyncStorage.setItem('user', JSON.stringify(data.user));
  return data;
};

export const login = async (email, password) => {
  const { data } = await http.post('/login', { email, password });
  await AsyncStorage.setItem('token', data.token);
  await AsyncStorage.setItem('user', JSON.stringify(data.user));
  return data;
};

export const logout = async () => {
  await AsyncStorage.multiRemove(['token', 'user']);
};

export const getStoredUser = async () => {
  const raw = await AsyncStorage.getItem('user');
  return raw ? JSON.parse(raw) : null;
};
