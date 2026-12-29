'use server';

import { prisma } from '@/lib/db';
import { Persona, ProgramaMensualData, WeekProgram } from '@/types';
import { Prisma } from '@prisma/client';
import { revalidatePath } from 'next/cache';

export async function getPersonas(tipo: 'MUJER' | 'HOMBRE') {
  const personas = await prisma.persona.findMany({
    where: { tipo },
    orderBy: { createdAt: 'desc' },
  });

  return personas.map((p: any) => ({
    ...p,
    fechaUltimaAsignacion: p.fechaUltimaAsignacion.toISOString().split('T')[0],
    sala: p.sala as any,
    rol: p.rol as any,
    ultimoDiscurso5Min: p.ultimoDiscurso5Min ? p.ultimoDiscurso5Min.toISOString().split('T')[0] : undefined,
    salaUltimoDiscurso: p.salaUltimoDiscurso as any,
  }));
}

export async function getAllPersonas() {
  const personas = await prisma.persona.findMany({
    orderBy: [
      { nombre: 'asc' },
      { apellido: 'asc' }
    ]
  });

  return personas.map((p: any) => ({
    ...p,
    fechaUltimaAsignacion: p.fechaUltimaAsignacion.toISOString().split('T')[0],
    sala: p.sala as any,
    rol: p.rol as any,
    ultimoDiscurso5Min: p.ultimoDiscurso5Min ? p.ultimoDiscurso5Min.toISOString().split('T')[0] : undefined,
    salaUltimoDiscurso: p.salaUltimoDiscurso as any,
  }));
}

export async function createPersona(data: Persona, tipo: 'MUJER' | 'HOMBRE') {
  await prisma.persona.create({
    data: {
      tipo,
      nombre: data.nombre,
      apellido: data.apellido,
      fechaUltimaAsignacion: new Date(data.fechaUltimaAsignacion),
      sala: data.sala,
      rol: data.rol,
      frecuencia: data.frecuencia,
      observacion: data.observacion,
      ultimoDiscurso5Min: data.ultimoDiscurso5Min ? new Date(data.ultimoDiscurso5Min) : null,
      salaUltimoDiscurso: data.salaUltimoDiscurso || null,
    },
  });
  revalidatePath(tipo === 'MUJER' ? '/mujeres' : '/hombres');
}

export async function updatePersona(data: Persona) {
  await prisma.persona.update({
    where: { id: data.id },
    data: {
      nombre: data.nombre,
      apellido: data.apellido,
      fechaUltimaAsignacion: new Date(data.fechaUltimaAsignacion),
      sala: data.sala,
      rol: data.rol,
      frecuencia: data.frecuencia,
      observacion: data.observacion,
      ultimoDiscurso5Min: data.ultimoDiscurso5Min ? new Date(data.ultimoDiscurso5Min) : null,
      salaUltimoDiscurso: data.salaUltimoDiscurso || null,
    },
  });
  revalidatePath('/mujeres');
  revalidatePath('/hombres');
}

export async function updateSala(id: string, sala: 'A' | 'B') {
  await prisma.persona.update({
    where: { id },
    data: { sala },
  });
  revalidatePath('/mujeres');
  revalidatePath('/hombres');
}

export async function deletePersona(id: string) {
  await prisma.persona.delete({
    where: { id },
  });
  revalidatePath('/mujeres');
  revalidatePath('/hombres');
}

export async function getStats() {
  const totalMujeres = await prisma.persona.count({ where: { tipo: 'MUJER' } });
  const totalHombres = await prisma.persona.count({ where: { tipo: 'HOMBRE' } });
  
  const oneWeekAgo = new Date();
  oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
  
  const recentAssignments = await prisma.persona.count({
    where: {
      fechaUltimaAsignacion: {
        gte: oneWeekAgo
      }
    }
  });

  return {
    totalMujeres,
    totalHombres,
    recentAssignments
  };
}

export async function getProgramaMensual(
  year: number,
  month: number
): Promise<ProgramaMensualData | null> {
  const record = await prisma.programaMensual.findUnique({
    where: {
      year_month: {
        year,
        month,
      },
    },
  });

  if (!record) return null;

  return {
    id: record.id,
    year: record.year,
    month: record.month,
    documentTitle: record.documentTitle,
    weeks: Array.isArray(record.weeks) ? (record.weeks as unknown as WeekProgram[]) : [],
    updatedAt: record.updatedAt.toISOString(),
  };
}

export async function saveProgramaMensual(data: {
  year: number;
  month: number;
  documentTitle: string;
  weeks: WeekProgram[];
}): Promise<{ updatedAt: string }> {
  const saved = await prisma.programaMensual.upsert({
    where: {
      year_month: {
        year: data.year,
        month: data.month,
      },
    },
    update: {
      documentTitle: data.documentTitle,
      weeks: data.weeks as unknown as Prisma.InputJsonValue,
    },
    create: {
      year: data.year,
      month: data.month,
      documentTitle: data.documentTitle,
      weeks: data.weeks as unknown as Prisma.InputJsonValue,
    },
  });

  revalidatePath('/programa');
  return { updatedAt: saved.updatedAt.toISOString() };
}
