import type { RecordRow } from '../../types/api';

interface RosterTableProps {
  records: RecordRow[];
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
}

export function RosterTable({ records, onOpen, onDelete }: RosterTableProps) {
  if (records.length === 0) {
    return (
      <div className="text-center py-[30px] text-[var(--mut)]">
        Aún no hay arquitectos registrados. Crea el primer ciclo.
      </div>
    );
  }

  // Shared roster: everyone's records show up here now, but only the
  // current user's own rows get an "Abrir" button — surface those first so
  // the person doesn't have to scroll past the whole team's roster to find
  // their own architects. Stable sort (Array#sort is stable in all
  // supported engines), so within each group the backend's own
  // created_at-desc order is preserved.
  const sortedRecords = [...records].sort(
    (a, b) => Number(b.isOwner) - Number(a.isOwner),
  );

  return (
    <div className="overflow-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr>
            {['Arquitecto', 'Macrodominio', 'Iniciativa', 'Estado de la iniciativa', 'Baseline', 'Brechas', ''].map((h) => (
              <th
                key={h}
                className="p-[9px] border-b border-[var(--line)] text-left text-[11px] text-[var(--mut)] whitespace-nowrap"
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sortedRecords.map((r) => {
            const gapsCount = (r.gaps ?? []).filter((g) => (g.text ?? '').trim().length > 0).length;
            return (
              <tr key={r.id}>
                <td className="p-[9px] border-b border-[var(--line)] whitespace-nowrap">
                  <b>{r.architect_name || 'Sin nombre'}</b>
                </td>
                <td className="p-[9px] border-b border-[var(--line)] whitespace-nowrap">
                  {r.macrodomain || '—'}
                </td>
                <td className="p-[9px] border-b border-[var(--line)] whitespace-nowrap">
                  {r.initiative_name || '—'}
                </td>
                <td className="p-[9px] border-b border-[var(--line)] whitespace-nowrap">
                  {r.initiative_status || '—'}
                </td>
                <td className="p-[9px] border-b border-[var(--line)] whitespace-nowrap">
                  <span
                    className="inline-block rounded-full px-[9px] py-[3px] text-[11px] font-extrabold"
                    style={
                      r.isComplete
                        ? { background: '#e8f7f1', color: 'var(--green)' }
                        : { background: '#fff4dc', color: 'var(--amber)' }
                    }
                  >
                    {r.isComplete ? 'Completo' : 'En curso'}
                  </span>
                </td>
                <td className="p-[9px] border-b border-[var(--line)] whitespace-nowrap">{gapsCount}</td>
                <td className="p-[9px] border-b border-[var(--line)] whitespace-nowrap">
                  {r.isOwner && (
                    <div className="flex gap-[6px]">
                      <button
                        className="print:hidden border border-[var(--line)] rounded-lg px-3 min-h-11 bg-white"
                        onClick={() => onOpen(r.id)}
                      >
                        Abrir
                      </button>
                      <button
                        className="print:hidden border border-[var(--line)] rounded-lg px-3 min-h-11 bg-white text-[var(--red)]"
                        onClick={() => {
                          if (
                            window.confirm(
                              `¿Eliminar el registro de ${r.architect_name || 'este arquitecto'}? Esta acción no se puede deshacer.`,
                            )
                          ) {
                            onDelete(r.id);
                          }
                        }}
                      >
                        Eliminar
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
