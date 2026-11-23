import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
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

describe('RosterTable — columna Estado de la iniciativa', () => {
  it('renders the new column header', () => {
    render(<RosterTable records={[buildRow()]} onOpen={vi.fn()} />);
    expect(screen.getByText('Estado de la iniciativa')).toBeInTheDocument();
  });

  it('shows the initiative_status value when present', () => {
    render(
      <RosterTable
        records={[buildRow({ initiative_status: 'En evaluación con negocio' })]}
        onOpen={vi.fn()}
      />,
    );
    expect(screen.getByText('En evaluación con negocio')).toBeInTheDocument();
  });

  it('falls back to an em dash when initiative_status is null', () => {
    render(<RosterTable records={[buildRow({ initiative_status: null })]} onOpen={vi.fn()} />);
    const row = screen.getByText('Arquitecta de prueba').closest('tr')!;
    expect(row.textContent).toContain('—');
  });
});

describe('RosterTable — roster compartido (isOwner)', () => {
  it('shows "Abrir" on the caller\'s own rows and calls onOpen with that row\'s id', () => {
    const onOpen = vi.fn();
    render(
      <RosterTable records={[buildRow({ id: 'mine', isOwner: true })]} onOpen={onOpen} />,
    );
    fireEvent.click(screen.getByText('Abrir'));
    expect(onOpen).toHaveBeenCalledWith('mine');
  });

  it('does NOT render any button (not a disabled one either) on rows owned by other users', () => {
    render(
      <RosterTable
        records={[buildRow({ id: 'theirs', architect_name: 'De otro usuario', isOwner: false })]}
        onOpen={vi.fn()}
      />,
    );
    expect(screen.queryByText('Abrir')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('sorts rows so the caller\'s own (with the button) come before everyone else\'s', () => {
    render(
      <RosterTable
        records={[
          buildRow({ id: 'theirs-1', architect_name: 'Otro 1', isOwner: false }),
          buildRow({ id: 'mine-1', architect_name: 'Mío 1', isOwner: true }),
          buildRow({ id: 'theirs-2', architect_name: 'Otro 2', isOwner: false }),
          buildRow({ id: 'mine-2', architect_name: 'Mío 2', isOwner: true }),
        ]}
        onOpen={vi.fn()}
      />,
    );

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
