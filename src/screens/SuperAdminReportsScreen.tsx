// src/screens/SuperAdminPanelScreen.tsx
import React, { useMemo, useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Alert,
  TextInput,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import MI from 'react-native-vector-icons/MaterialIcons';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { useMarkers } from '../context/MarkersContext';
import { useUsers } from '../context/UsersContext';

type TabKey = 'reportes' | 'usuarios' | 'autoridades';

type Authority = {
  id: string;
  name: string;
  email: string;
  areas: string[];
};

const AUTH_STORAGE = '@Ciudamos:authorities';

const SuperAdminPanelScreen: React.FC = () => {
  const [tab, setTab] = useState<TabKey>('reportes');
  const insets = useSafeAreaInsets();

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      {/* Chips flotantes arriba */}
      <View style={[styles.topChips, { top: insets.top + 8 }]} pointerEvents="box-none">
        <Chip active={tab==='reportes'} onPress={() => setTab('reportes')} icon="assignment" label="Reportes" />
        <Chip active={tab==='usuarios'} onPress={() => setTab('usuarios')} icon="people-alt" label="Usuarios" />
        <Chip active={tab==='autoridades'} onPress={() => setTab('autoridades')} icon="admin-panel-settings" label="Autoridades" />
      </View>

      {/* Contenido (espacio para no tapar chips) */}
      <View style={[styles.content, { paddingTop: insets.top + 64 }]}>
        {tab === 'reportes' && <ReportsTab />}
        {tab === 'usuarios' && <UsersTab />}
        {tab === 'autoridades' && <AuthoritiesTab />}
      </View>
    </SafeAreaView>
  );
};

/* ============ Chip ============ */
const Chip: React.FC<{ active?: boolean; label: string; icon?: string; onPress: () => void; }> = ({ active, label, icon, onPress }) => (
  <TouchableOpacity onPress={onPress} style={[styles.chip, active && styles.chipActive]} activeOpacity={0.9}>
    {icon ? <MI name={icon} size={16} color="#0b1220" style={{ marginRight: 6, opacity: active ? 1 : 0.7 }} /> : null}
    <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
  </TouchableOpacity>
);

/* ============ TAB: Reportes (integrado) ============ */
const ReportsTab: React.FC = () => {
  const { markers, removeMarker, markAsFalse, removeMarkersByUser } = useMarkers();
  const { isBlocked, blockUser, unblockUser } = useUsers();

  // Orden por fecha (timestamp ISO)
  const toTime = (ts?: string) => {
    if (!ts) return 0;
    const n = Date.parse(ts);
    return Number.isNaN(n) ? 0 : n;
  };
  const data = useMemo(() => [...markers].sort((a, b) => toTime(b.timestamp) - toTime(a.timestamp)), [markers]);

  const setFalse = (id: string, title?: string) => {
    Alert.alert('Marcar como FALSO', `¿Marcar "${title ?? 'este reporte'}" como FALSO?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Marcar', style: 'destructive', onPress: () => markAsFalse(id) },
    ]);
  };

  const deleteReport = (id: string, title?: string) => {
    Alert.alert('Eliminar reporte', `¿Eliminar "${title ?? 'este reporte'}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: () => removeMarker(id) },
    ]);
  };

  const toggleBlockUser = (userId?: string, name?: string) => {
    if (!userId) {
      Alert.alert('Sin autor', 'Este reporte no tiene usuario asociado.');
      return;
    }
    const blocked = isBlocked(userId);
    Alert.alert(blocked ? 'Desbloquear usuario' : 'Bloquear usuario',
      `${blocked ? '¿Desbloquear' : '¿Bloquear'} a "${name ?? userId}"?`, [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: blocked ? 'Desbloquear' : 'Bloquear',
          style: 'destructive',
          onPress: async () => {
            if (blocked) {
              await unblockUser(userId);
              Alert.alert('Listo', 'Usuario desbloqueado.');
            } else {
              await blockUser(userId);
              removeMarkersByUser(userId); // opcional: retirar todos sus reportes
              Alert.alert('Listo', 'Usuario bloqueado y reportes retirados.');
            }
          }
        }
      ]);
  };

  const badgeStyle = (status?: string) => {
    switch (status) {
      case 'FINALIZADO': return { backgroundColor: '#16a34a' };
      case 'EN_PROCESO': return { backgroundColor: '#eab308' };
      case 'VISTO':      return { backgroundColor: '#38bdf8' };
      case 'FALSO':      return { backgroundColor: '#ef4444' };
      default:           return { backgroundColor: '#94a3b8' };
    }
  };

  const renderItem = ({ item }: any) => {
    const ts = item.timestamp ? new Date(item.timestamp).toLocaleString() : 'Fecha N/D';
    const blocked = isBlocked(item.reporterUserId);
    return (
      <View style={styles.card}>
        <View style={styles.row}>
          <Text style={styles.title}>{item.title}</Text>
          <Text style={[styles.badge, badgeStyle(item.status)]}>{item.status ?? 'NUEVO'}</Text>
        </View>
        {!!item.description && <Text style={styles.desc} numberOfLines={2}>{item.description}</Text>}
        <View style={styles.meta}>
          <Text style={styles.metaText}>{ts}</Text>
          <Text style={styles.metaText}>Autor: {item.reporterName ?? item.reporterUserId ?? 'N/D'} {blocked ? '(bloqueado)' : ''}</Text>
        </View>
        <View style={styles.actions}>
          <Btn icon="visibility-off" label="Falso" onPress={() => setFalse(item.id, item.title)} />
          <Btn icon="delete" label="Eliminar" onPress={() => deleteReport(item.id, item.title)} />
          <Btn
            icon={blocked ? 'lock-open' : 'block'}
            label={blocked ? 'Desbloquear' : 'Bloquear'}
            onPress={() => toggleBlockUser(item.reporterUserId, item.reporterName)}
          />
        </View>
      </View>
    );
  };

  return (
    <View style={{ flex: 1 }}>
      <Text style={styles.sectionHeader}>Reportes ({markers.length})</Text>
      <FlatList
        data={data}
        keyExtractor={(m) => m.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={<Text style={styles.empty}>No hay reportes</Text>}
      />
    </View>
  );
};

/* ============ TAB: Usuarios ============ */
const UsersTab: React.FC = () => {
  const { markers, removeMarkersByUser } = useMarkers();
  const { isBlocked, blockUser, unblockUser } = useUsers();

  const users = useMemo(() => {
    const map = new Map<string, { id: string; name?: string; count: number }>();
    for (const m of markers) {
      if (!m.reporterUserId) continue;
      const u = map.get(m.reporterUserId) ?? { id: m.reporterUserId, name: m.reporterName, count: 0 };
      u.name = u.name ?? m.reporterName;
      u.count += 1;
      map.set(m.reporterUserId, u);
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [markers]);

  const toggleBlock = (userId: string, name?: string) => {
    const blocked = isBlocked(userId);
    Alert.alert(blocked ? 'Desbloquear usuario' : 'Bloquear usuario',
      `${blocked ? '¿Desbloquear' : '¿Bloquear'} a "${name ?? userId}"?`, [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: blocked ? 'Desbloquear' : 'Bloquear',
          style: 'destructive',
          onPress: async () => {
            if (blocked) {
              await unblockUser(userId);
              Alert.alert('Listo', 'Usuario desbloqueado.');
            } else {
              await blockUser(userId);
              removeMarkersByUser(userId);
              Alert.alert('Listo', 'Usuario bloqueado y reportes retirados.');
            }
          }
        }
      ]);
  };

  const renderItem = ({ item }: { item: { id: string; name?: string; count: number } }) => {
    const blocked = isBlocked(item.id);
    return (
      <View style={styles.card}>
        <View style={styles.row}>
          <Text style={styles.title}>{item.name ?? item.id}</Text>
          <View style={[styles.badgePill, { backgroundColor: blocked ? '#ef4444' : '#16a34a' }]}>
            <Text style={styles.badgeTxt}>{blocked ? 'BLOQUEADO' : 'ACTIVO'}</Text>
          </View>
        </View>
        <Text style={styles.metaText}>ID: {item.id}</Text>
        <Text style={styles.metaText}>Reportes: {item.count}</Text>
        <View style={styles.actions}>
          <Btn icon={blocked ? 'lock-open' : 'block'} label={blocked ? 'Desbloquear' : 'Bloquear'} onPress={() => toggleBlock(item.id, item.name)} />
          <Btn icon="delete-forever" label="Eliminar reportes" onPress={() => {
            Alert.alert('Eliminar reportes', `¿Eliminar TODOS los reportes de "${item.name ?? item.id}"?`, [
              { text: 'Cancelar', style: 'cancel' },
              { text: 'Eliminar', style: 'destructive', onPress: () => removeMarkersByUser(item.id) },
            ]);
          }} />
        </View>
      </View>
    );
  };

  return (
    <View style={{ flex: 1 }}>
      <Text style={styles.sectionHeader}>Usuarios</Text>
      <FlatList
        data={users}
        keyExtractor={(u) => u.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={<Text style={styles.empty}>No hay usuarios</Text>}
      />
    </View>
  );
};

/* ============ TAB: Autoridades ============ */
const AuthoritiesTab: React.FC = () => {
  const [list, setList] = useState<Authority[]>([]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [areas, setAreas] = useState('Infraestructura,Seguridad');

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(AUTH_STORAGE);
        if (raw) setList(JSON.parse(raw));
      } catch {}
    })();
  }, []);

  const persist = async (next: Authority[]) => {
    setList(next);
    await AsyncStorage.setItem(AUTH_STORAGE, JSON.stringify(next));
  };

  const addAuthority = async () => {
    if (!name.trim() || !email.trim()) {
      Alert.alert('Datos incompletos', 'Ingresa nombre y email.');
      return;
    }
    const item: Authority = {
      id: `auth-${Date.now()}`,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      areas: areas.split(',').map((s) => s.trim()).filter(Boolean),
    };
    await persist([item, ...list]);
    setName(''); setEmail('');
  };

  const removeAuthority = (id: string) => {
    Alert.alert('Eliminar autoridad', '¿Eliminar esta autoridad?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: async () => {
        await persist(list.filter((a) => a.id !== id));
      } }
    ]);
  };

  const renderItem = ({ item }: { item: Authority }) => (
    <View style={styles.card}>
      <View style={styles.row}>
        <Text style={styles.title}>{item.name}</Text>
        <Text style={styles.metaText}>{item.email}</Text>
      </View>
      <Text style={[styles.metaText, { marginTop: 6 }]}>Áreas: {item.areas.join(', ') || 'N/D'}</Text>
      <View style={styles.actions}>
        <Btn icon="delete" label="Eliminar" onPress={() => removeAuthority(item.id)} />
      </View>
    </View>
  );

  return (
    <View style={{ flex: 1 }}>
      <Text style={styles.sectionHeader}>Autoridades</Text>
      <View style={styles.form}>
        <TextInput placeholder="Nombre" placeholderTextColor="#94a3b8" value={name} onChangeText={setName} style={styles.input} />
        <TextInput placeholder="Email" placeholderTextColor="#94a3b8" value={email} onChangeText={setEmail} autoCapitalize="none" style={styles.input} />
        <TextInput placeholder="Áreas (coma separadas)" placeholderTextColor="#94a3b8" value={areas} onChangeText={setAreas} style={styles.input} />
        <TouchableOpacity style={styles.addBtn} onPress={addAuthority}>
          <MI name="add" size={18} color="white" />
          <Text style={{ color: 'white', marginLeft: 6, fontWeight: '700' }}>Agregar</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={list}
        keyExtractor={(a) => a.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={<Text style={styles.empty}>No hay autoridades registradas</Text>}
      />
    </View>
  );
};

/* ============ Utilitarios UI ============ */
const Btn: React.FC<{ icon: string; label: string; onPress: () => void }> = ({ icon, label, onPress }) => (
  <TouchableOpacity style={styles.btn} onPress={onPress}>
    <MI name={icon} size={18} />
    <Text style={styles.btnText}>{label}</Text>
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0b1220' },

  // Chips (pestañas)
  topChips: {
    position: 'absolute',
    left: 12,
    right: 12,
    zIndex: 10,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'space-between',
  },
  chip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 22,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  chipActive: { backgroundColor: '#c9f3f3', borderColor: '#0AC5C5' },
  chipText: { color: '#0b1220', fontWeight: '700' },
  chipTextActive: { color: '#0b1220' },

  // Contenido
  content: { flex: 1 },

  sectionHeader: { color: 'white', fontSize: 16, fontWeight: '700', paddingHorizontal: 12, paddingTop: 8, paddingBottom: 4 },

  listContent: { padding: 12, paddingBottom: 28 },
  empty: { color: '#94a3b8', textAlign: 'center', marginTop: 24 },

  card: { backgroundColor: '#0f172a', borderRadius: 14, padding: 12, marginBottom: 12, borderWidth: 1, borderColor: '#1f2937' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: 'white', fontSize: 16, fontWeight: '700' },
  desc: { color: '#cbd5e1', marginTop: 6 },
  meta: { marginTop: 8 },
  metaText: { color: '#94a3b8', fontSize: 12 },

  badge: { color: 'white', fontSize: 12, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, overflow: 'hidden' },
  badgePill: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2 },
  badgeTxt: { color: 'white', fontSize: 11 },

  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  btn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#111827', paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: '#1f2937' },
  btnText: { color: 'white', fontSize: 12, fontWeight: '600' },

  form: { paddingHorizontal: 12, paddingBottom: 8, marginTop: 8 },
  input: { backgroundColor: '#0f172a', borderWidth: 1, borderColor: '#1f2937', borderRadius: 10, color: 'white', paddingHorizontal: 12, paddingVertical: 10, marginTop: 8 },
  addBtn: { marginTop: 10, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', backgroundColor: '#0AC5C5', paddingHorizontal: 12, paddingVertical: 10, borderRadius: 10 },
});

export default SuperAdminPanelScreen;
