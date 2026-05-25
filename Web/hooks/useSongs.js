import { useState, useCallback } from 'react';
import {
  fetchAllSongs,
  fetchSongById,
  createSong,
  updateSong,
} from '../services/songService';

export function useSongs() {
  const [songs, setSongs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const loadSongs = useCallback(async (search = '') => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await fetchAllSongs(search);
      setSongs(data);
    } catch {
      setError('No se pudieron cargar las canciones');
    } finally {
      setLoading(false);
    }
  }, []);

  const getSong = useCallback(async (id) => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await fetchSongById(id);
      return data;
    } catch {
      setError('No se pudo cargar la canción');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const addSong = useCallback(async (songData) => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await createSong(songData);
      return data;
    } catch (e) {
      const msg = e.response?.data?.errors
        ? Object.values(e.response.data.errors).join('\n')
        : 'No se pudo crear la canción';
      setError(msg);
      throw new Error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  const editSong = useCallback(async (id, songData) => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await updateSong(id, songData);
      return data;
    } catch (e) {
      const msg =
        e.response?.status === 403
          ? 'No tienes permiso para editar esta canción'
          : 'No se pudo actualizar la canción';
      setError(msg);
      throw new Error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  return { songs, loading, error, loadSongs, getSong, addSong, editSong };
}
