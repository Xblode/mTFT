import type { FormEvent } from 'react';
import { type PublicProfile, getAugment, getChampion, getItem } from '../../../api/metatft';
import { Ico } from '../../../Ico';
import { displayTftId } from '../../../shared/utils/tftFormatting';

export function MatchHistoryPage({
  profile, loading, error, riotId, onRiotIdChange, region, onRegionChange, onSubmit,
}: {
  profile: PublicProfile | null
  loading: boolean
  error: string
  riotId: string
  onRiotIdChange: (value: string) => void
  region: string
  onRegionChange: (value: string) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}) {
  const matches = [...(profile?.matches ?? [])].sort((a, b) => b.match_timestamp - a.match_timestamp)
  return (
    <section className="tft-catalog-page">
      <form className="tft-profile-search" onSubmit={onSubmit}>
        <label><span>Riot ID</span><input value={riotId} onChange={event => onRiotIdChange(event.target.value)} placeholder="Nom#TAG" required /></label>
        <label><span>Région</span><select value={region} onChange={event => onRegionChange(event.target.value)}><option value="euw1">Europe West</option><option value="eun1">Europe Nordic & East</option><option value="na1">North America</option><option value="kr">Korea</option><option value="br1">Brazil</option><option value="jp1">Japan</option><option value="la1">Latin America North</option><option value="la2">Latin America South</option><option value="oc1">Oceania</option><option value="tr1">Turkey</option><option value="ru">Russia</option></select></label>
        <button type="submit" disabled={loading}>{loading ? 'Recherche…' : 'Rechercher le profil'}</button>
      </form>
      {error && <div className="tft-detail-error">{error}</div>}
      {loading && <div className="tft-state"><Ico name="refresh" /><h2>Recherche du profil</h2><p>Lecture des parties publiques associées au Riot ID.</p></div>}
      {profile && !loading && (
        <>
          <div className="tft-profile-summary">
            <div><span>Profil</span><strong>{profile.summoner?.riot_id ?? riotId}</strong></div>
            <div><span>Rang actuel</span><strong>{profile.ranked?.rating_text ?? 'Non classé'}</strong></div>
            <div><span>Parties classées</span><strong>{Number(profile.ranked?.num_games ?? matches.length).toLocaleString('fr-FR')}</strong></div>
            <div><span>Meilleur rang</span><strong>{profile.ranked?.peak_rating ?? '—'}</strong></div>
          </div>
          <div className="tft-match-list">
            {matches.map(match => (
              <article className="tft-match-card" key={match.riot_match_id}>
                <div className="tft-match-result">
                  <strong className={match.placement <= 4 ? 'is-top-four' : 'is-bottom-four'}>#{match.placement}</strong>
                  <span>{new Date(match.match_timestamp).toLocaleString('fr-FR')}</span>
                  <small>{match.patch ?? 'Patch inconnu'} · {Math.floor(match.game_duration / 60)} min</small>
                </div>
                <div className="tft-match-board">
                  {(match.summary?.units ?? []).map(unit => {
                    const champion = getChampion(unit.character_id)
                    return (
                      <div className="tft-match-unit" key={unit.character_id}>
                        <span>{(champion?.name ?? displayTftId(unit.character_id)).slice(0, 1)}</span>
                        {champion?.image && <img src={champion.image} alt={champion.name} loading="lazy" />}
                        <small>{unit.tier}★</small>
                        <div>{(unit.itemNames ?? []).slice(0, 3).map(itemId => {
                          const item = getItem(itemId)
                          return item.image ? <img key={itemId} src={item.image} alt={item.name} title={item.name} loading="lazy" /> : null
                        })}</div>
                      </div>
                    )
                  })}
                </div>
                <div className="tft-match-meta">
                  <span>Niveau {match.summary?.level ?? '—'}</span>
                  <span>{match.summary?.player_rating ?? 'Rang non fourni'}</span>
                  <span>{match.riot_match_id}</span>
                </div>
                {(match.summary?.augments?.length ?? 0) > 0 && (
                  <div className="tft-match-augments">
                    {(match.summary?.augments ?? []).map(id => <span key={id}>{getAugment(id).name}</span>)}
                  </div>
                )}
              </article>
            ))}
          </div>
          <p className="tft-catalog-footnote">Historique public via MetaTFT. Il ne s'agit pas d'une connexion Riot OAuth ; les détails dépendent des données publiques et de la disponibilité du profil.</p>
        </>
      )}
      {!profile && !loading && <div className="tft-state"><Ico name="user" /><h2>Consulter un historique</h2><p>Entre un Riot ID pour rechercher les parties publiques du profil.</p></div>}
    </section>
  )
}
