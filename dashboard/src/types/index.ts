export type Sala = 'A' | 'B';
export type RolMujer = 'Acompañante' | 'Publicadora';
export type RolHombre = 'Acompañante' | 'Publicador' | 'Discurso' | 'Lectura Bíblica';

export interface Persona {
  id: string;
  tipo?: 'MUJER' | 'HOMBRE';
  nombre: string;
  apellido: string;
  fechaUltimaAsignacion: string; // ISO Date string
  sala: Sala;
  rol: RolMujer | RolHombre;
  frecuencia: string;
  observacion: string;
  ultimoDiscurso5Min?: string; // ISO Date string
  salaUltimoDiscurso?: Sala; // Sala del último discurso de 5 min
}

export interface MaestrosPart {
  id: string;
  hora: string;
  titulo: string;
  tipo?: string;
  minutos?: string;
  salaB: string;
  salaA: string;
}

export interface VidaPart {
  id: string;
  hora: string;
  titulo: string;
  asignado: string;
}

export interface WeekProgram {
  id: string;
  fecha: string;
  esEspecial?: boolean;
  textoEspecial?: string;
  notaEspecial?: string;
  lecturaBiblica: string;
  presidente: string;
  horaCancionInicio: string;
  cancionInicio: string;
  oracionInicio: string;
  horaIntroduccion: string;
  introduccion: string;
  // Tesoros de la Biblia
  tesoro1Hora: string;
  tesoro1Titulo: string;
  tesoro1SalaA: string;
  tesoro2Hora: string;
  tesoro2Titulo: string;
  tesoro2SalaA: string;
  lecturaHora: string;
  lecturaTitulo: string;
  lecturaSalaB: string;
  lecturaSalaA: string;
  // Seamos Mejores Maestros (dinámico: 3 o 4 partes)
  maestros: MaestrosPart[];
  // Nuestra Vida Cristiana
  horaCancionMedio: string;
  cancionMedio: string;
  vidaPartes: VidaPart[];
  estudioHora: string;
  estudioTitulo: string;
  estudioCondLector: string;
  conclusionHora: string;
  conclusionTitulo: string;
  conclusionAsignado: string;
  horaCancionFin: string;
  cancionFin: string;
  oracionFin: string;
}

export interface ProgramaMensualData {
  id?: string;
  year: number;
  month: number;
  documentTitle: string;
  weeks: WeekProgram[];
  updatedAt?: string;
}
