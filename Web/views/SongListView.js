import React, { useState, useCallback, useRef, useLayoutEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import { useSongs } from '../hooks/useSongs';
import { logout } from '../services/authService';

const COLORS = {
  primary: '#5B4FE9',
  background: '#F5F6FA',
  card: '#FFFFFF',
  text: '#2D3436',
  textSecondary: '#636E72',
  border: '#DFE6E9',
  error: '#E17055',
};

const PAGE_SIZE = 8;

export default function SongListView({ navigation }) {
  const { songs, loading, error, loadSongs } = useSongs();
  const [search, setSearch] = useState('');
  const searchRef = useRef('');
  const [userId, setUserId] = useState(null);
  const [userName, setUserName] = useState('');
  const [page, setPage] = useState(0);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <TouchableOpacity onPress={handleLogout} style={{ marginRight: 16 }}>
          <Text style={{ color: '#fff', fontWeight: '600' }}>Salir</Text>
        </TouchableOpacity>
      ),
    });
  }, [navigation]);

  useFocusEffect(
    useCallback(() => {
      loadUser();
      loadSongs(searchRef.current);
      setPage(0);
    }, [])
  );

  const loadUser = async () => {
    const raw = await AsyncStorage.getItem('user');
    if (raw) {
      const user = JSON.parse(raw);
      setUserId(user.id);
      setUserName(user.name);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
  };

  const handleSearch = (text) => {
    setSearch(text);
    searchRef.current = text;
    setPage(0);
    loadSongs(text);
  };

  const totalPages = Math.ceil(songs.length / PAGE_SIZE);
  const pageSongs = songs.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  return (
    <View style={styles.container}>
      {userName ? (
        <View style={styles.userBanner}>
          <Text style={styles.userBannerText}>Hola, {userName}</Text>
        </View>
      ) : null}

      <TextInput
        style={styles.searchInput}
        placeholder="Buscar canciones..."
        placeholderTextColor={COLORS.textSecondary}
        value={search}
        onChangeText={handleSearch}
      />

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      {loading ? (
        <ActivityIndicator size="large" color={COLORS.primary} style={styles.loader} />
      ) : (
        <View style={styles.songList}>
          {pageSongs.length === 0 ? (
            <Text style={styles.emptyText}>No se encontraron canciones</Text>
          ) : (
            pageSongs.map((item) => (
              <View key={String(item.id)} style={styles.card}>
                <View style={styles.cardContent}>
                  <Text style={styles.songName}>{item.name}</Text>
                  <Text style={styles.songTone}>Tonalidad: {item.tone}</Text>
                  {item.authors.length > 0 && (
                    <Text style={styles.songAuthors}>
                      {item.authors.map((a) => a.name).join(', ')}
                    </Text>
                  )}
                </View>
                {userId === item.id_user && (
                  <TouchableOpacity
                    style={styles.editButton}
                    onPress={() =>
                      navigation.navigate('SongEdit', { songId: item.id })
                    }
                  >
                    <Text style={styles.editButtonText}>Editar</Text>
                  </TouchableOpacity>
                )}
              </View>
            ))
          )}
        </View>
      )}

      {/* Pagination controls */}
      {!loading && totalPages > 1 && (
        <View style={styles.pagination}>
          <TouchableOpacity
            style={[styles.pageBtn, page === 0 && styles.pageBtnDisabled]}
            onPress={() => setPage((p) => p - 1)}
            disabled={page === 0}
          >
            <Text style={[styles.pageBtnText, page === 0 && styles.pageBtnTextDisabled]}>
              ‹ Anterior
            </Text>
          </TouchableOpacity>

          <Text style={styles.pageIndicator}>
            {page + 1} / {totalPages}
          </Text>

          <TouchableOpacity
            style={[styles.pageBtn, page === totalPages - 1 && styles.pageBtnDisabled]}
            onPress={() => setPage((p) => p + 1)}
            disabled={page === totalPages - 1}
          >
            <Text
              style={[
                styles.pageBtnText,
                page === totalPages - 1 && styles.pageBtnTextDisabled,
              ]}
            >
              Siguiente ›
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* FAB */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => navigation.navigate('SongCreate', { userId })}
      >
        <Text style={styles.fabText}>+</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  userBanner: {
    backgroundColor: '#EDE9FD',
    paddingVertical: 7,
    paddingHorizontal: 16,
  },
  userBannerText: { color: COLORS.primary, fontSize: 13, fontWeight: '600' },
  searchInput: {
    margin: 12,
    backgroundColor: COLORS.card,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    color: COLORS.text,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  errorText: { color: COLORS.error, textAlign: 'center', marginBottom: 8 },
  loader: { marginTop: 40 },
  songList: { flex: 1, paddingHorizontal: 12, paddingTop: 4 },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    boxShadow: '0 2px 6px rgba(0,0,0,0.06)',
  },
  cardContent: { flex: 1 },
  songName: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  songTone: { fontSize: 13, color: COLORS.primary, marginTop: 2 },
  songAuthors: { fontSize: 12, color: COLORS.textSecondary, marginTop: 3 },
  editButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  editButtonText: { color: '#fff', fontWeight: '600', fontSize: 13 },
  emptyText: {
    textAlign: 'center',
    color: COLORS.textSecondary,
    marginTop: 40,
    fontSize: 15,
  },
  pagination: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    gap: 16,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.card,
  },
  pageBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: COLORS.primary,
  },
  pageBtnDisabled: { backgroundColor: COLORS.border },
  pageBtnText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  pageBtnTextDisabled: { color: COLORS.textSecondary },
  pageIndicator: {
    fontSize: 14,
    color: COLORS.text,
    fontWeight: '500',
    minWidth: 60,
    textAlign: 'center',
  },
  fab: {
    position: 'absolute',
    bottom: 72,
    right: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 4px 12px rgba(91,79,233,0.4)',
    zIndex: 10,
  },
  fabText: { color: '#fff', fontSize: 30, fontWeight: '300', lineHeight: 34 },
});
