import { useState } from 'react';
import { getChampion, type Comp, type CompDetails } from '../../../api/metatft';
import { Ico } from '../../../Ico';
import { normalizeTftIdWithoutNumbers as normalizeOptionKey } from '../../../shared/utils/tftIds';

type CompOptionUnit = { apiName: string; name: string; image?: string }
type CompOptionBoard = { id: string; level: number; units: CompOptionUnit[]; roundWinRate?: number; avgPlacement?: number; count?: number; score?: number }



function optionField(record: any, keys: string[]) {
  for (const key of keys) {
    if (record?.[key] != null) return record[key]
  }
  return undefined
}

function optionLevel(value: unknown, fallback?: number): number | undefined {
  const match = String(value ?? '').match(/(?:level|lvl|niveau)?[ _-]*(10|11|[4-9])(?:$|[^0-9])/i)
  const parsed = Number(match?.[1] ?? value)
  return parsed >= 4 && parsed <= 11 ? parsed : fallback
}

function optionUnits(raw: any, comp: Comp): CompOptionUnit[] {
  const entries = Array.isArray(raw)
    ? raw
    : typeof raw === 'string'
      ? raw.split(/[,&|]/).map(value => value.trim()).filter(Boolean)
      : raw && typeof raw === 'object'
        ? Object.values(raw)
        : []
  return entries.map((entry: any) => {
    const id = typeof entry === 'string'
      ? entry
      : optionField(entry, ['apiName', 'api_name', 'characterName', 'character_name', 'unit', 'champion', 'id', 'name'])
    const matched = comp.units.find(unit =>
      unit.apiName === String(id ?? '') ||
      normalizeOptionKey(unit.apiName) === normalizeOptionKey(id) ||
      normalizeOptionKey(unit.name) === normalizeOptionKey(id)
    ) ?? getChampion(String(id ?? ''))
    const name = typeof entry === 'object' && entry !== null
      ? optionField(entry, ['name', 'displayName', 'display_name', 'localizedName']) ?? matched?.name
      : matched?.name
    const image = typeof entry === 'object' && entry !== null
      ? optionField(entry, ['image', 'icon', 'squareIcon', 'square_icon', 'portrait']) ?? matched?.image
      : matched?.image
    const apiName = String(id ?? matched?.apiName ?? name ?? 'unknown')
    return {
      apiName,
      name: String(name ?? apiName.replace(/^DA_/i, '').replace(/^TFT(?:Set)?\d*_?/i, '').replace(/\d+$/, '').replace(/[_-]+/g, ' ')),
      ...(typeof image === 'string' && image ? { image } : {}),
    }
  }).filter((unit: CompOptionUnit) => unit.name && unit.name !== 'unknown')
}

function readBoardWinRate(entry: any): number | undefined {
  const raw = optionField(entry, [
    'round_win_rate', 'roundWinRate', 'round_winrate', 'roundWinrate',
    'win_rate_per_round', 'winRatePerRound', 'winrate_per_round',
    'win_rate_by_round', 'winRateByRound', 'winrate_by_round', 'win',
  ])
  if (raw == null) return undefined
  const value = typeof raw === 'string' ? Number.parseFloat(raw.replace('%', '')) : Number(raw)
  if (!Number.isFinite(value)) return undefined
  return value <= 1 ? value * 100 : value
}

function collectOptionBoards(source: any, comp: Comp, inheritedLevel?: number, depth = 0): CompOptionBoard[] {
  if (depth > 5 || source == null) return []
  if (Array.isArray(source)) {
    if (source.length && source.every(entry => typeof entry === 'string') && inheritedLevel != null) {
      const units = optionUnits(source, comp)
      return units.length ? [{
        id: inheritedLevel + '-' + units.map(unit => unit.apiName).join('-'),
        level: inheritedLevel,
        units,
      }] : []
    }
    return source.flatMap(entry => collectOptionBoards(entry, comp, inheritedLevel, depth + 1))
  }
  if (typeof source !== 'object') return []

  const level = optionLevel(optionField(source, ['level', 'lvl', 'niveau', 'unit_count', 'unitCount', 'board_level']), inheritedLevel)
  const rawUnits = optionField(source, ['units', 'champions', 'board', 'composition', 'comp_units', 'compUnits', 'units_string', 'units_list', 'unit_list'])
  if (rawUnits != null) {
    const units = optionUnits(rawUnits, comp)
    const inferredLevel = level ?? (units.length >= 4 && units.length <= 10 ? units.length : undefined)
    if (units.length && inferredLevel != null) {
      return [{
        id: String(optionField(source, ['id', 'key', 'board_id', 'boardId']) ?? inferredLevel + '-' + units.map(unit => unit.apiName).join('-')),
        level: inferredLevel,
        units,
        roundWinRate: readBoardWinRate(source),
        avgPlacement: Number.isFinite(Number(optionField(source, ['avg', 'avg_placement', 'avgPlacement', 'average_placement']))) ? Number(optionField(source, ['avg', 'avg_placement', 'avgPlacement', 'average_placement'])) : undefined,
        count: Number.isFinite(Number(optionField(source, ['count', 'games', 'matches']))) ? Number(optionField(source, ['count', 'games', 'matches'])) : undefined,
        score: Number.isFinite(Number(optionField(source, ['score']))) ? Number(optionField(source, ['score'])) : undefined,
      }]
    }
  }

  return Object.entries(source).flatMap(([key, value]) => {
    const keyedLevel = optionLevel(key, level)
    if (value && typeof value === 'object') return collectOptionBoards(value, comp, keyedLevel, depth + 1)
    return []
  })
}

export function getEarlyOptionBoards(details: CompDetails | undefined, comp: Comp) {
  const source = optionField(details, [
    'early_options', 'earlyOptions', 'early_options_by_level', 'earlyOptionsByLevel',
    'early_game_options', 'earlyGameOptions', 'early_level_options', 'earlyLevelOptions',
    'early_boards', 'earlyBoards', 'early_game', 'earlyGame',
    'early_comps', 'earlyComps', 'early_game_comps', 'earlyGameComps',
    'early_compositions', 'earlyCompositions', 'early_options',
  ])
  const unique = new Map<string, CompOptionBoard>()
  for (const board of collectOptionBoards(source, comp)) {
    if (board.level < 4 || board.level > 7) continue
    unique.set(board.id, board)
  }
  return [...unique.values()].sort((a, b) => a.level - b.level || (b.score ?? 0) - (a.score ?? 0) || (b.count ?? 0) - (a.count ?? 0))
}

function getLevelOptionBoards(details: CompDetails | undefined, comp: Comp, level: number) {
  const source = optionField(details, [
    'options_by_level', 'optionsByLevel', 'boards_by_level', 'boardsByLevel',
    'level_options', 'levelOptions', 'level_comps', 'levelComps',
    'comp_options', 'compOptions', 'options',
  ])
  const matching = source && typeof source === 'object'
    ? optionField(source, [String(level), 'level_' + level, 'level' + level, 'lvl' + level, 'lvl_' + level])
    : undefined
  const candidates = collectOptionBoards(matching ?? source, comp, level)
    .filter(board => board.level === level)
  const unique = new Map<string, CompOptionBoard>()
  for (const board of candidates) unique.set(board.id, board)
  return [...unique.values()].sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || (b.count ?? 0) - (a.count ?? 0)).slice(0, 3)
}

type PositioningEntry = { cell: string; count?: number }

function getChampionPositioning(details: CompDetails, comp: Comp) {
  const positionUnits = (details.positioning?.units ?? {}) as Record<string, { positions?: PositioningEntry[] }>
  return comp.units.flatMap(unit => {
    const data = positionUnits[unit.apiName]
      ?? Object.entries(positionUnits).find(([id]) => normalizeOptionKey(id) === normalizeOptionKey(unit.apiName))?.[1]
    const positions = Array.isArray(data?.positions) ? data.positions : []
    const best = [...positions]
      .filter(entry => /^cell_?\d+$/i.test(String(entry.cell ?? '')))
      .sort((left, right) => Number(right.count ?? 0) - Number(left.count ?? 0))[0]
    if (!best) return []
    const cell = Number(String(best.cell).match(/\d+/)?.[0])
    if (!Number.isInteger(cell) || cell < 0 || cell > 27) return []
    return [{ unit, cell, count: Number(best.count ?? 0) }]
  })
}

export function CompPositioningBoard({ comp, details }: { comp: Comp; details: CompDetails }) {
  const placements = getChampionPositioning(details, comp)
  const byCell = new Map<number, typeof placements>()
  for (const placement of placements) byCell.set(placement.cell, [...(byCell.get(placement.cell) ?? []), placement])
  return (
    <section className="tft-detail-section tft-positioning-section">
      <div className="tft-section-heading">
        <h3>Positionnement</h3>
        <span>{placements.length}/{comp.units.length} champions</span>
      </div>
      {placements.length > 0 ? (
        <div className="tft-positioning-scroll">
          <div className="tft-positioning-board" role="img" aria-label="Plateau hexagonal avec les positions les plus jouées de chaque champion">
            {[0, 1, 2, 3].map(row => (
              <div className="tft-positioning-row" key={row}>
                {Array.from({ length: 7 }, (_, column) => {
                  const cell = row * 7 + column
                  const units = byCell.get(cell) ?? []
                  return (
                    <div className={units.length ? 'tft-positioning-hex is-occupied' + (units.length > 1 ? ' is-multi' : '') : 'tft-positioning-hex'} key={cell} title={units.map(entry => entry.unit.name + ' · ' + entry.count.toLocaleString('fr-FR') + ' parties').join('\n') || 'Case ' + (cell + 1)}>
                      {units.map(entry => (
                        <span className="tft-positioning-unit" key={entry.unit.apiName}>
                          {entry.unit.image && <img src={entry.unit.image} alt="" loading="lazy" />}
                          <small>{entry.unit.name}</small>
                        </span>
                      ))}
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
          <div className="tft-positioning-legend">Position la plus fréquente observée pour chaque champion</div>
        </div>
      ) : (
        <div className="tft-positioning-empty">Aucune donnée de positionnement disponible pour cette composition.</div>
      )}
    </section>
  )
}

type CompOptionsPanelProps = { comp: Comp; details: CompDetails | undefined }

export function CompOptionsPanel({ comp, details, onPlay }: CompOptionsPanelProps & { onPlay: () => void }) {
  const [active, setActive] = useState<'early' | '7' | '8' | '9' | '10' | '11' | 'custom'>('early')
  const [focusedEarlyLevel, setFocusedEarlyLevel] = useState(4)
  const earlyBoards = getEarlyOptionBoards(details, comp)
  const levelBoards = active === '7' || active === '8' || active === '9' || active === '10' || active === '11'
    ? getLevelOptionBoards(details, comp, Number(active))
    : []
  const proComps = Array.isArray(details?.proComps) ? details.proComps : []
  const tabs = [
    { id: 'early' as const, label: 'Début de partie' },
    { id: '7' as const, label: 'Niveau 7' },
    { id: '8' as const, label: 'Niveau 8' },
    { id: '9' as const, label: 'Niveau 9' },
    { id: '10' as const, label: 'Niveau 10' },
    { id: '11' as const, label: 'Niveau 11' },
    { id: 'custom' as const, label: 'Personnalisé' },
  ]

  const renderBoard = (board: CompOptionBoard, label?: string) => (
    <div className={board.level === focusedEarlyLevel && active === 'early' ? 'tft-option-row is-focused' : 'tft-option-row'} key={board.id}>
      <div className="tft-option-board-main">
        <div className="tft-option-level">{label ?? 'Niveau ' + board.level}</div>
        <div className="tft-option-units">
          {board.units.map(unit => (
            <div className="tft-option-unit" key={unit.apiName}>
              <div className="tft-option-unit-portrait">
                <span>{unit.name.slice(0, 1)}</span>
                {unit.image && <img src={unit.image} alt={unit.name} loading="lazy" onError={event => { event.currentTarget.style.display = 'none' }} />}
              </div>
              <span>{unit.name}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="tft-option-rate">
        {board.roundWinRate != null && <span><strong>{board.roundWinRate.toFixed(1)} %</strong><small>Victoire du round</small></span>}
        {board.avgPlacement != null && <span><strong>{board.avgPlacement.toFixed(2)}</strong><small>Placement moyen final</small></span>}
        {board.count != null && <span><strong>{board.count.toLocaleString('fr-FR')}</strong><small>Parties</small></span>}
      </div>
      <button className="tft-option-play" type="button" onClick={event => { event.stopPropagation(); onPlay() }}>
        Jouer
      </button>
    </div>
  )

  return (
    <div className="tft-comp-options">
      <nav className="tft-comp-option-tabs" role="tablist" aria-label="Options de composition">
        {tabs.map(tab => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active === tab.id}
            className={active === tab.id ? 'tft-comp-option-tab is-active' : 'tft-comp-option-tab'}
            onClick={() => setActive(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {active === 'early' && (
        <div className="tft-comp-option-content">
          <div className="tft-early-levels" role="group" aria-label="Niveaux de début de partie">
            {[4, 5, 6, 7].map(level => (
              <button
                key={level}
                type="button"
                className={focusedEarlyLevel === level ? 'tft-early-level is-active' : 'tft-early-level'}
                aria-pressed={focusedEarlyLevel === level}
                onClick={() => {
                  setFocusedEarlyLevel(level)
                  document.getElementById(comp.id + '-early-level-' + level)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
                }}
              >
                Niveau {level}
              </button>
            ))}
          </div>
          <div className="tft-early-board-list">
            {[4, 5, 6, 7].map(level => {
              const boards = earlyBoards.filter(entry => entry.level === level).slice(0, 1)
              const optionLabel = level === 4 ? 'Option pour niveau 4' : 'Option 1 pour niveau ' + level
              return (
                <div id={comp.id + '-early-level-' + level} key={level}>
                  {boards.length > 0 ? boards.map(board => renderBoard(board, optionLabel)) : (
                    <div className={focusedEarlyLevel === level ? 'tft-option-row tft-option-row-missing is-focused' : 'tft-option-row tft-option-row-missing'}>
                      <div className="tft-option-board-main">
                        <div className="tft-option-level">Niveau {level}</div>
                        <span className="tft-option-missing-label">Aucune option retournée par MetaTFT pour ce niveau.</span>
                      </div>
                      <div className="tft-option-rate"><span>—<small>Pas de données</small></span></div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {(active === '7' || active === '8' || active === '9' || active === '10' || active === '11') && (
        <div className="tft-comp-option-content">
          <div className="tft-option-content-heading">
            <strong>Les 3 meilleures options · Niveau {active}</strong>
            <span>Compositions classées par MetaTFT</span>
          </div>
          {levelBoards.length > 0 ? (
            <div className="tft-early-board-list">{levelBoards.map((board, index) => renderBoard(board, 'Option ' + (index + 1)))}</div>
          ) : (
            <div className="tft-option-empty">
              <span>MetaTFT n’a retourné aucun board pour ce niveau avec les filtres actuels.</span>
            </div>
          )}
        </div>
      )}

      {active === 'custom' && (
        <div className="tft-comp-option-content">
          <div className="tft-option-content-heading">
            <strong>Boards recommandés par des joueurs</strong>
            <span>{proComps.length} propositions associées</span>
          </div>
          {proComps.length > 0 ? (
            <div className="tft-pro-comp-list">
              {proComps.map((entry: any, index: number) => {
                const content = entry?.content
                const team = content?.content
                const units = Object.values(team?.unit_positions ?? {}) as any[]
                const variations = Array.isArray(team?.variations) ? team.variations : []
                return (
                  <article className="tft-pro-comp-card" key={content?.content_id ?? index}>
                    <header>
                      <strong>{content?.metadata?.title ?? 'Board communautaire'}</strong>
                      <span>{content?.author?.riotid ?? 'Joueur MetaTFT'}</span>
                    </header>
                    <div className="tft-option-units">
                      {units.map((unit: any, unitIndex: number) => {
                        const champion = getChampion(String(unit?.apiName ?? ''))
                        const name = champion?.name ?? String(unit?.apiName ?? '').replace(/^DA_/, '')
                        return (
                          <div className="tft-option-unit" key={String(unit?.apiName ?? unitIndex)}>
                            <div className="tft-option-unit-portrait">
                              <span>{name.slice(0, 1)}</span>
                              {champion?.image && <img src={champion.image} alt={name} loading="lazy" onError={event => { event.currentTarget.style.display = 'none' }} />}
                            </div>
                            <span>{name}</span>
                          </div>
                        )
                      })}
                    </div>
                    {team?.notes && <p className="tft-pro-comp-notes">{team.notes}</p>}
                    {variations.length > 0 && <div className="tft-pro-comp-variations"><span>Variantes</span>{variations.slice(0, 4).map((variation: any) => <small key={variation.id}>{variation.title}</small>)}</div>}
                    <small className="tft-pro-comp-date">Mis à jour {team?.updated_at ? new Date(team.updated_at).toLocaleDateString('fr-FR') : '—'}</small>
                  </article>
                )
              })}
            </div>
          ) : (
            <div className="tft-option-empty"><span>Aucun board communautaire public n'est associé à cette composition dans les données reçues.</span></div>
          )}
        </div>
      )}
    </div>
  )
}
