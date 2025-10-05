// src/types.ts

// Estados que puede tener un reporte
export type ReportStatus =
  | 'NUEVO'
  | 'VISTO'
  | 'EN_PROCESO'
  | 'FINALIZADO'
  | 'FALSO'; // añadimos 'FALSO' para el super admin

// Roles disponibles en la app
export type UserRole = 'ciudadano' | 'autoridad' | 'superadmin';

// Datos de usuario autenticado
export interface UserAuth {
  id: string;                 // identificador único del usuario
  name: string;               // nombre del usuario (usa siempre "name", no "nombre")
  email: string;
  role: UserRole;
  authorityAreas?: string[];  // p.ej.: ['Infraestructura', 'Seguridad']
}

// Utilidad para mapear categoría -> área de autoridad
// (ajústalo a tu lógica real más adelante)
export const categoryToArea = (category: string): string =>
  (category || '').trim();
