import { describe, expect, it } from 'vitest';
import type { Comp, CompDetails } from '../../../api/metatft';
import { getEarlyOptionBoards } from './CompOptionsPanel';

const roster = ['TFT_Ahri', 'TFT_Garen', 'TFT_Blitzcrank', 'TFT_Jinx', 'TFT_Seraphine']
  .map(apiName => ({
    apiName,
    name: apiName.replace(/^TFT_/, ''),
    traits: [],
  }));

const comp: Comp = {
  id: 'comp-1',
  clusterId: 'cluster-1',
  name: 'Test composition',
  units: roster,
  traits: [],
  traitItems: [],
  avgPlacement: 4.1,
  games: 120,
  pickRate: 0.1,
  itemNames: [],
};

describe('getEarlyOptionBoards', () => {
  it('extracts boards by level, deduplicates ids and ignores levels outside 4–7', () => {
    const details: CompDetails = {
      unit_stats: [],
      itemNames: [],
      early_options: {
        '4': [
          { id: 'board-4', units: ['TFT_Ahri', 'TFT_Garen', 'TFT_Blitzcrank', 'TFT_Jinx'] },
          { id: 'board-4', units: ['TFT_Ahri', 'TFT_Garen', 'TFT_Blitzcrank', 'TFT_Jinx', 'TFT_Seraphine'] },
        ],
        '5': [
          { id: 'board-5', units: ['TFT_Ahri', 'TFT_Garen', 'TFT_Blitzcrank', 'TFT_Jinx', 'TFT_Seraphine'], count: 80 },
        ],
        '8': [
          { id: 'board-8', units: ['TFT_Ahri', 'TFT_Garen', 'TFT_Blitzcrank', 'TFT_Jinx', 'TFT_Seraphine'] },
        ],
      },
    };

    const boards = getEarlyOptionBoards(details, comp);

    expect(boards.map(board => board.id)).toEqual(['board-4', 'board-5']);
    expect(boards.map(board => board.level)).toEqual([4, 5]);
    expect(boards[0].units).toHaveLength(5);
    expect(boards[1].count).toBe(80);
  });

  it('returns an empty list when MetaTFT does not provide early-game boards', () => {
    expect(getEarlyOptionBoards({ unit_stats: [], itemNames: [] }, comp)).toEqual([]);
  });
});
