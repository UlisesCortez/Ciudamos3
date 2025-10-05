// src/context/MarkersContext.tsx
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useEffect, useState, useCallback, useMemo, useContext } from 'react';
import type { ReportStatus } from '../types/type'; // Asegúrate que este path exporte ReportStatus (incluye 'FALSO' si usarás esa etiqueta)

export type Marker = {
  id: string;

  // Ubicación
  latitude: number;
  longitude: number;

  // Contenido
  title: string;            // categoría o título corto
  description?: string;
  photoUri?: string;

  // UI
  color?: string;
  timestamp?: string;       // para compatibilidad con tu versión actual

  // Flujo de autoridad
  status?: ReportStatus;    // 'NUEVO' | 'VISTO' | 'EN_PROCESO' | 'FINALIZADO' | (opcionalmente) 'FALSO'
  area?: string;            // área de autoridad (ej. 'Infraestructura')
  evidenceUri?: string;     // foto de evidencia cuando finaliza la autoridad

  // Autor del reporte (necesario para bloqueo/depuración por usuario)
  reporterUserId?: string;
  reporterName?: string;
};

type Ctx = {
  markers: Marker[];
  addMarker: (m: Marker) => void;
  removeMarker: (id: string) => void;
  clearMarkers: () => void;
  updateMarker: (id: string, patch: Partial<Marker>) => void;

  // Utilidades extra para Súper Admin
  markAsFalse: (id: string) => void;
  removeMarkersByUser: (userId: string) => void;
};

const STORAGE_KEY = '@CiudamosMaps:markers';

export const MarkersContext = createContext<Ctx>({
  markers: [],
  addMarker: () => {},
  removeMarker: () => {},
  clearMarkers: () => {},
  updateMarker: () => {},
  markAsFalse: () => {},
  removeMarkersByUser: () => {},
});

export const MarkersProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [markers, setMarkers] = useState<Marker[]>([]);

  // Carga inicial desde AsyncStorage
  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed: Marker[] = JSON.parse(raw);
          setMarkers(Array.isArray(parsed) ? parsed : []);
        }
      } catch (e) {
        console.error('Error leyendo markers:', e);
      }
    })();
  }, []);

  // Persistencia segura
  const persist = useCallback(async (list: Marker[]) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch (e) {
      console.error('Error guardando markers:', e);
    }
  }, []);

  // Agregar
  const addMarker = useCallback((m: Marker) => {
    setMarkers(prev => {
      const next = [m, ...prev];
      // Persistimos en background (sin bloquear UI)
      persist(next);
      return next;
    });
  }, [persist]);

  // Eliminar por id
  const removeMarker = useCallback((id: string) => {
    setMarkers(prev => {
      const next = prev.filter(x => x.id !== id);
      persist(next);
      return next;
    });
  }, [persist]);

  // Limpiar todos
  const clearMarkers = useCallback(() => {
    setMarkers(() => {
      const empty: Marker[] = [];
      persist(empty);
      return empty;
    });
  }, [persist]);

  // Actualizar por id (patch parcial)
  const updateMarker = useCallback((id: string, patch: Partial<Marker>) => {
    setMarkers(prev => {
      const next = prev.map(m => (m.id === id ? { ...m, ...patch } : m));
      persist(next);
      return next;
    });
  }, [persist]);

  // === Utilidades para Súper Admin ===

  // Marcar un reporte como FALSO (si tu ReportStatus lo soporta)
  const markAsFalse = useCallback((id: string) => {
    setMarkers(prev => {
      const next = prev.map(m => (m.id === id ? { ...m, status: 'FALSO' as ReportStatus } : m));
      persist(next);
      return next;
    });
  }, [persist]);

  // Eliminar todos los reportes de un usuario específico
  const removeMarkersByUser = useCallback((userId: string) => {
    setMarkers(prev => {
      const next = prev.filter(m => m.reporterUserId !== userId);
      persist(next);
      return next;
    });
  }, [persist]);

  const value = useMemo<Ctx>(() => ({
    markers,
    addMarker,
    removeMarker,
    clearMarkers,
    updateMarker,
    markAsFalse,
    removeMarkersByUser,
  }), [markers, addMarker, removeMarker, clearMarkers, updateMarker, markAsFalse, removeMarkersByUser]);

  return (
    <MarkersContext.Provider value={value}>
      {children}
    </MarkersContext.Provider>
  );
};

// (Opcional) Hook de conveniencia
export const useMarkers = () => {
  const ctx = useContext(MarkersContext);
  if (!ctx) throw new Error('useMarkers debe usarse dentro de MarkersProvider');
  return ctx;
};
