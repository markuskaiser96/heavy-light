import { ArrowUpCircle, Check, ExternalLink, RefreshCw, TriangleAlert, X } from 'lucide-react'
import { useState } from 'react'
import type { UpdateState } from '@shared/update'
import { useStore } from '../store'
import { Toggle } from './ui'

/** How a downloaded version replaces the installed one, in the words of each system. */
const HOW_TO: Record<string, string> = {
  darwin:
    'Download the disk image, quit HeavyLight and drag the new one into Applications over the old one. macOS asks once more whether it may open: System Settings, "Privacy & Security", "Open Anyway". Your shows stay where they are.',
  win32:
    'Download the setup file, quit HeavyLight and run it; it replaces the old version. Windows may warn about an unknown app: choose "More info", then "Run anyway". Your shows stay where they are.',
  other: 'Download the new version, quit HeavyLight and install it over the old one. Your shows stay where they are.'
}

/**
 * The version that runs, and whether a newer one is out. HeavyLight never installs anything by itself, so a
 * show cannot be interrupted by an update: it only says that there is one and opens the download page.
 */
export function AboutDialog({ onClose }: { onClose: () => void }) {
  const update = useStore((s) => s.update)
  const [looking, setLooking] = useState(false)
  const set = (next: UpdateState) => useStore.setState({ update: next })

  const look = () => {
    setLooking(true)
    void window.heavy
      .checkUpdate(true)
      .then(set)
      .finally(() => setLooking(false))
  }
  const enable = (on: boolean) => {
    if (update) set({ ...update, enabled: on })
    void window.heavy.enableUpdates(on)
  }

  return (
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog about-dialog" role="dialog" aria-label="About HeavyLight" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
        <header>
          <h2>HeavyLight</h2>
          <button className="icon" onClick={onClose} title="Close" autoFocus>
            <X size={16} />
          </button>
        </header>
        <p className="summary">{update ? `Version ${update.current}` : 'Version …'}</p>

        {update?.latest ? (
          <div className="about-update">
            <p className="result-title">
              <ArrowUpCircle size={14} /> Version {update.latest} is available.
            </p>
            <p>{HOW_TO[window.heavy.platform] ?? HOW_TO.other}</p>
            <div className="assistant-row">
              <button className="button primary" onClick={() => void window.heavy.openReleases()}>
                <ExternalLink size={14} /> Open the download page
              </button>
            </div>
          </div>
        ) : (
          <div className="assistant-row">
            <button className="button" disabled={looking || !update} onClick={look}>
              <RefreshCw size={14} /> {looking ? 'Looking…' : 'Look for a new version'}
            </button>
            {!looking && update?.looked === 'yes' && (
              <span className="muted about-status">
                <Check size={13} /> You have the newest version.
              </span>
            )}
            {!looking && update?.looked === 'failed' && (
              <span className="muted about-status">
                <TriangleAlert size={13} /> GitHub could not be reached. Is this computer online?
              </span>
            )}
          </div>
        )}

        <div className="about-setting">
          <Toggle value={update?.enabled ?? true} onChange={enable} label="Look for a new version when HeavyLight starts" />
          <p className="muted">
            This asks github.com for the number of the newest version. Nothing about you or your shows is sent, and nothing is installed by itself. Without internet, as on stage, nothing happens.
          </p>
        </div>

        <footer>
          <button className="button ghost" onClick={onClose}>
            Close
          </button>
        </footer>
      </div>
    </div>
  )
}
