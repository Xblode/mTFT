import type { CSSProperties, ReactNode } from 'react'
import { Ico } from '../../Ico'
import { Button } from '../ui/atoms/Button'
import { TooltipLayer } from '../ui/molecules/Tooltip'

export function LayoutShell({ children, onRefresh, loading }: {
  children: ReactNode
  onRefresh: () => void
  loading: boolean
}) {
  return (
    <div className="shell-root" style={{ '--sb': '240px' } as CSSProperties}>
      <aside className="side">
        <div className="side-tools">
          <button className="tb" type="button" aria-label="Menu"><Ico name="menu" /></button>
          <div className="hact">
            <button className="tb" type="button" aria-label="Recherche"><Ico name="search" /></button>
            <button className="tb" type="button" aria-label="Navigation"><Ico name="layers" /></button>
          </div>
        </div>
        <div className="side-body">
          <div className="side-body-scroll">
            <div className="sec">
              <div className="sec-h"><div className="sec-t"><span className="side-row-label">Teamfight Tactics</span></div></div>
              <div className="sec-b">
                <button className="side-row current" type="button"><Ico name="layers" /><span className="side-row-label">Compositions</span></button>
                <button className="side-row" type="button" disabled><Ico name="box" /><span className="side-row-label">Champions</span><span className="side-row-meta">Bientôt</span></button>
                <button className="side-row" type="button" disabled><Ico name="disc" /><span className="side-row-label">Objets</span><span className="side-row-meta">Bientôt</span></button>
              </div>
            </div>
            <div className="sec">
              <div className="sec-h"><div className="sec-t"><span className="side-row-label">Sources</span></div></div>
              <div className="sec-b">
                <a className="side-row" href="https://www.metatft.com/comps" target="_blank" rel="noreferrer"><Ico name="globe" /><span className="side-row-label">MetaTFT</span><Ico name="open" /></a>
                <a className="side-row" href="https://raw.communitydragon.org/latest/cdragon/tft/en_us.json" target="_blank" rel="noreferrer"><Ico name="db" /><span className="side-row-label">CommunityDragon</span><Ico name="open" /></a>
              </div>
            </div>
          </div>
        </div>
        <div className="side-profile">
          <div className="profile-avatar"><Ico name="disc" /></div>
          <div className="profile-text"><span className="profile-name">mTFT</span><span className="profile-sub">Set actif · données live</span></div>
          <span className="status-dot ok" />
        </div>
      </aside>

      <div className="shell-col">
        <header className="titlebar">
          <div className="tabs">
            <div className="tabs-l">
              <button className="tab" aria-selected="true" type="button"><Ico name="layers" />Compositions</button>
            </div>
          </div>
          <div className="tb-drag" />
          <div className="tb-actions">
            <a className="tb" href="https://www.metatft.com/comps" target="_blank" rel="noreferrer" data-tip="Ouvrir MetaTFT" aria-label="Ouvrir MetaTFT"><Ico name="globe" /></a>
            <Button variant="ghost" title="Actualiser les données" onClick={onRefresh} disabled={loading}><Ico name="refresh" /></Button>
          </div>
        </header>
        <div className="shell-row">
          <div className="main-stack">
            <div className="app">
              <div className="main">
                <div className="sheet">
                  <main className="tft-page">{children}</main>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <TooltipLayer />
    </div>
  )
}
