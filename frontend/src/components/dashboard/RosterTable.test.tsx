import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RosterTable } from './RosterTable';
import type { RecordRow } from '../../types/api';

function buildRow(overrides: Partial<RecordRow> = {}): RecordRow {
  return {
    id: 'r1',
    architect_name: 'Arquitecta de prueba',
    macrodomain: 'Business Line',
    initiative_name: 'Iniciativa X',
    initiative_status: null,
    gaps: [],
    csat_score: null,
    isComplete: false,
    isOwner: true,
    ...overrides,
  };
}

function renderTable(records: RecordRow[]) {
  const onOpen = vi.fn<(id: string) => void>();
  const onDelete = vi.fn<(id: string) => void>();
  const utils = render(<RosterTable records={records} onOpen={onOpen} onDelete={onDelete} />);
  return { ...utils, onOpen, onDelete };
}

describe('RosterTable — columna Estado de la iniciativa', () => {
  it('renders the new column header', () => {
    renderTable([buildRow()]);
    expect(screen.getByText('Estado de la iniciativa')).toBeInTheDocument();
  });

  it('shows the initiative_status value when present', () => {
    renderTable([buildRow({ initiative_status: 'En evaluación con negocio' })]);
    expect(screen.getByText('En evaluación con negocio')).toBeInTheDocument();
  });

  it('falls back to an em dash when initiative_status is null', () => {
    renderTable([buildRow({ initiative_status: null })]);
    const row = screen.getByText('Arquitecta de prueba').closest('tr')!;
    expect(row.textContent).toContain('—');
  });
});

describe('RosterTable — roster compartido (isOwner)', () => {
  it('shows "Abrir" on the caller\'s own rows and calls onOpen with that row\'s id', () => {
    const { onOpen } = renderTable([buildRow({ id: 'mine', isOwner: true })]);
    fireEvent.click(screen.getByText('Abrir'));
    expect(onOpen).toHaveBeenCalledWith('mine');
  });

  it('does NOT render any button (not a disabled one either) on rows owned by other users', () => {
    renderTable([buildRow({ id: 'theirs', architect_name: 'De otro usuario', isOwner: false })]);
    expect(screen.queryByText('Abrir')).not.toBeInTheDocument();
    expect(screen.queryByText('Eliminar')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('sorts rows so the caller\'s own (with the button) come before everyone else\'s', () => {
    renderTable([
      buildRow({ id: 'theirs-1', architect_name: 'Otro 1', isOwner: false }),
      buildRow({ id: 'mine-1', architect_name: 'Mío 1', isOwner: true }),
      buildRow({ id: 'theirs-2', architect_name: 'Otro 2', isOwner: false }),
      buildRow({ id: 'mine-2', architect_name: 'Mío 2', isOwner: true }),
    ]);

    const names = screen.getAllByRole('row').slice(1).map((row) => row.textContent);
    // Both owned rows ("Mío") appear before both non-owned rows ("Otro"),
    // and the relative order within each group is preserved (stable sort).
    const mineIndexes = names
      .map((text, i) => (text?.includes('Mío') ? i : -1))
      .filter((i) => i >= 0);
    const theirsIndexes = names
      .map((text, i) => (text?.includes('Otro') ? i : -1))
      .filter((i) => i >= 0);

    expect(Math.max(...mineIndexes)).toBeLessThan(Math.min(...theirsIndexes));
    expect(names[mineIndexes[0]]).toContain('Mío 1');
    expect(names[mineIndexes[1]]).toContain('Mío 2');
    expect(names[theirsIndexes[0]]).toContain('Otro 1');
    expect(names[theirsIndexes[1]]).toContain('Otro 2');
  });
});

describe('RosterTable — eliminar registro', () => {
  let confirmSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    confirmSpy = vi.spyOn(window, 'confirm');
  });

  afterEach(() => {
    confirmSpy.mockRestore();
  });

  it('shows "Eliminar" only on the caller\'s own rows, same as "Abrir"', () => {
    renderTable([buildRow({ id: 'mine', isOwner: true })]);
    expect(screen.getByText('Eliminar')).toBeInTheDocument();
  });

  it('asks for confirmation naming the architect before deleting', () => {
    confirmSpy.mockReturnValue(true);
    const { onDelete } = renderTable([buildRow({ id: 'r1', architect_name: 'Ana Pérez', isOwner: true })]);

    fireEvent.click(screen.getByText('Eliminar'));

    expect(confirmSpy).toHaveBeenCalledWith(
      '¿Eliminar el registro de Ana Pérez? Esta acción no se puede deshacer.',
    );
    expect(onDelete).toHaveBeenCalledWith('r1');
  });

  it('does not call onDelete when the confirmation is cancelled', () => {
    confirmSpy.mockReturnValue(false);
    const { onDelete } = renderTable([buildRow({ id: 'r1', isOwner: true })]);

    fireEvent.click(screen.getByText('Eliminar'));

    expect(onDelete).not.toHaveBeenCalled();
  });
});
