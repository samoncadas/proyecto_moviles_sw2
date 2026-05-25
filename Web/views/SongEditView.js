import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSongs } from '../hooks/useSongs';
import { fetchAllAuthors, createAuthor } from '../services/songService';

export default function SongEditView({ navigation, route }) {
  const { songId } = route.params || {};
  const { getSong, editSong, loading, error } = useSongs();

  const [userId, setUserId] = useState(null);
  const [name, setName] = useState('');
  const [tone, setTone] = useState('');
  const [lyric, setLyric] = useState('');
  const [selectedAuthors, setSelectedAuthors] = useState([]);
  const [authorSearch, setAuthorSearch] = useState('');
  const [authorResults, setAuthorResults] = useState([]);
  const [newAuthorName, setNewAuthorName] = useState('');
  const [authorLoading, setAuthorLoading] = useState(false);
  const [initializing, setInitializing] = useState(true);

  useEffect(() => {
    init();
  }, [songId]);

  useEffect(() => {
    if (authorSearch.length > 0) {
      searchAuthors(authorSearch);
    } else {
      setAuthorResults([]);
    }
  }, [authorSearch]);

  const init = async () => {
    const raw = await AsyncStorage.getItem('user');
    const uid = raw ? JSON.parse(raw).id : null;
    setUserId(uid);

    const song = await getSong(songId);
    if (!song) {
      Alert.alert('Error', 'No se pudo cargar la canción');
      navigation.goBack();
      return;
    }

    if (song.id_user !== uid) {
      Alert.alert('Sin permiso', 'Solo el creador puede editar esta canción');
      navigation.goBack();
      return;
    }

    setName(song.name);
    setTone(song.tone);
    setLyric(song.lyric);
    setSelectedAuthors(song.authors || []);
    setInitializing(false);
  };

  const searchAuthors = async (text) => {
    setAuthorLoading(true);
    try {
      const { data } = await fetchAllAuthors(text);
      setAuthorResults(
        data.filter((a) => !selectedAuthors.find((s) => s.id === a.id))
      );
    } catch {
      setAuthorResults([]);
    } finally {
      setAuthorLoading(false);
    }
  };

  const selectAuthor = (author) => {
    setSelectedAuthors((prev) => [...prev, author]);
    setAuthorSearch('');
    setAuthorResults([]);
  };

  const removeAuthor = (authorId) => {
    setSelectedAuthors((prev) => prev.filter((a) => a.id !== authorId));
  };

  const handleCreateAuthor = async () => {
    if (!newAuthorName.trim()) return;
    setAuthorLoading(true);
    try {
      const { data } = await createAuthor(newAuthorName.trim());
      selectAuthor(data.author);
      setNewAuthorName('');
    } catch (e) {
      Alert.alert('Error', e.response?.data?.message || 'No se pudo crear el autor');
    } finally {
      setAuthorLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (!name.trim() || !tone.trim() || !lyric.trim()) {
      Alert.alert('Campos requeridos', 'Nombre, tonalidad y letra son obligatorios');
      return;
    }
    try {
      await editSong(songId, {
        name: name.trim(),
        tone: tone.trim(),
        lyric: lyric.trim(),
        author_ids: selectedAuthors.map((a) => a.id),
      });
      navigation.goBack();
    } catch (e) {
      Alert.alert('Error', e.message);
    }
  };

  if (initializing) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#5B4FE9" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} keyboardShouldPersistTaps="handled">
      <View style={styles.form}>
        <Text style={styles.label}>Nombre *</Text>
        <TextInput
          style={styles.input}
          placeholder="Nombre de la canción"
          placeholderTextColor="#636E72"
          value={name}
          onChangeText={setName}
        />

        <Text style={styles.label}>Tonalidad *</Text>
        <TextInput
          style={styles.input}
          placeholder="Ej. Am, C, G"
          placeholderTextColor="#636E72"
          value={tone}
          onChangeText={setTone}
          autoCapitalize="characters"
          maxLength={10}
        />

        <Text style={styles.label}>Letra *</Text>
        <TextInput
          style={[styles.input, styles.lyricInput]}
          placeholder="Escribe la letra aquí..."
          placeholderTextColor="#636E72"
          value={lyric}
          onChangeText={setLyric}
          multiline
          textAlignVertical="top"
        />

        <Text style={styles.label}>Autores</Text>

        {selectedAuthors.length > 0 && (
          <View style={styles.chipsRow}>
            {selectedAuthors.map((a) => (
              <TouchableOpacity
                key={a.id}
                style={styles.chip}
                onPress={() => removeAuthor(a.id)}
              >
                <Text style={styles.chipText}>{a.name}  ✕</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        <TextInput
          style={styles.input}
          placeholder="Buscar autor existente..."
          placeholderTextColor="#636E72"
          value={authorSearch}
          onChangeText={setAuthorSearch}
        />
        {authorLoading && (
          <ActivityIndicator size="small" color="#5B4FE9" style={{ marginBottom: 6 }} />
        )}
        {authorResults.map((a) => (
          <TouchableOpacity
            key={a.id}
            style={styles.suggestionItem}
            onPress={() => selectAuthor(a)}
          >
            <Text style={styles.suggestionText}>{a.name}</Text>
          </TouchableOpacity>
        ))}

        <View style={styles.newAuthorRow}>
          <TextInput
            style={[styles.input, styles.newAuthorInput]}
            placeholder="Crear nuevo autor..."
            placeholderTextColor="#636E72"
            value={newAuthorName}
            onChangeText={setNewAuthorName}
          />
          <TouchableOpacity style={styles.addAuthorBtn} onPress={handleCreateAuthor}>
            <Text style={styles.addAuthorBtnText}>+ Crear</Text>
          </TouchableOpacity>
        </View>

        {error && <Text style={styles.errorText}>{error}</Text>}

        <TouchableOpacity
          style={[styles.submitBtn, loading && styles.submitBtnDisabled]}
          onPress={handleSubmit}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.submitBtnText}>Guardar cambios</Text>
          )}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  centerContainer: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  container: { flex: 1, backgroundColor: '#F5F6FA' },
  form: { padding: 16, paddingBottom: 40 },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#636E72',
    marginBottom: 5,
    marginTop: 14,
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#DFE6E9',
    paddingHorizontal: 13,
    paddingVertical: 11,
    fontSize: 15,
    color: '#2D3436',
    marginBottom: 4,
  },
  lyricInput: { height: 180, paddingTop: 11 },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 },
  chip: {
    backgroundColor: '#EDE9FD',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  chipText: { color: '#5B4FE9', fontSize: 13, fontWeight: '500' },
  suggestionItem: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DFE6E9',
    borderRadius: 8,
    paddingHorizontal: 13,
    paddingVertical: 10,
    marginBottom: 3,
  },
  suggestionText: { color: '#2D3436', fontSize: 14 },
  newAuthorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  newAuthorInput: { flex: 1, marginBottom: 0 },
  addAuthorBtn: {
    backgroundColor: '#5B4FE9',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  addAuthorBtnText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  errorText: { color: '#E17055', textAlign: 'center', marginTop: 10 },
  submitBtn: {
    backgroundColor: '#5B4FE9',
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 24,
  },
  submitBtnDisabled: { opacity: 0.6 },
  submitBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
