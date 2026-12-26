import { getAllPersonas } from '@/app/actions';
import ProgramaMensualClient from '@/components/ProgramaMensualClient';
import { Persona } from '@/types';

export const dynamic = 'force-dynamic';

export default async function ProgramaPage() {
  let personas: Persona[] = [];
  try {
    personas = await getAllPersonas();
  } catch (error) {
    console.error('Error cargando personas desde Neon:', error);
  }

  return <ProgramaMensualClient initialPersonas={personas} />;
}
