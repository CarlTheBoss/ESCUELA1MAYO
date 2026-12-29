import { getAllPersonas, getProgramaMensual } from '@/app/actions';
import ProgramaMensualClient from '@/components/ProgramaMensualClient';
import { Persona, ProgramaMensualData } from '@/types';

export const dynamic = 'force-dynamic';

export default async function ProgramaPage() {
  const now = new Date();
  const initialYear = now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear();
  const initialMonth = now.getMonth() === 11 ? 0 : now.getMonth();

  let personas: Persona[] = [];
  let initialPrograma: ProgramaMensualData | null = null;

  try {
    [personas, initialPrograma] = await Promise.all([
      getAllPersonas(),
      getProgramaMensual(initialYear, initialMonth),
    ]);
  } catch (error) {
    console.error('Error cargando datos de /programa desde Neon:', error);
  }

  return (
    <ProgramaMensualClient
      initialPersonas={personas}
      initialYear={initialYear}
      initialMonth={initialMonth}
      initialPrograma={initialPrograma}
    />
  );
}
