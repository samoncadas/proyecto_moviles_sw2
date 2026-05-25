import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

const GATEWAY_URL = 'http://192.168.1.13:8000/api';

const http = axios.create({
  baseURL: GATEWAY_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 10000,
});

// Inject JWT Bearer token on every request
http.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Unwrap gateway's { status, body } proxy format
http.interceptors.response.use(
  (response) => {
    if (
      response.data &&
      typeof response.data.body === 'string' &&
      response.data.status !== undefined
    ) {
      const httpStatus = response.data.status;
      try {
        response.data = JSON.parse(response.data.body);
      } catch {
        response.data = response.data.body;
      }
      if (httpStatus >= 400) {
        const err = new Error(response.data?.message || 'Error');
        err.response = { status: httpStatus, data: response.data };
        return Promise.reject(err);
      }
    }
    return response;
  },
  (error) => Promise.reject(error)
);

// Gateway routes (auth:api middleware — JWT required)
export const fetchAllSongs = (search = '') =>
  http.get('/songs', { params: search ? { search } : {} });

export const fetchSongById = (id) => http.get(`/song/${id}`);

// Gateway injects user_id from auth()->id(); client only sends song fields
export const createSong = (data) => http.post('/createSong', data);

export const updateSong = (id, data) => http.put(`/updateSong/${id}`, data);

export const deleteSong = (id) => http.delete(`/deleteSong/${id}`);

export const fetchAllAuthors = () => http.get('/authors');

export const createAuthor = (name) => http.post('/createAuthor', { name });
