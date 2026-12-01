/** Where the builds are published. The page always shows the newest release. */
export const RELEASES_URL = 'https://github.com/markuskaiser96/heavy-light/releases/latest'
/** GitHub answers this with the newest release that is neither a draft nor a pre-release. */
export const LATEST_RELEASE_API = 'https://api.github.com/repos/markuskaiser96/heavy-light/releases/latest'

/** What the window knows about new versions. */
export interface UpdateState {
  /** The version that is running. */
  current: string
  /** A newer version that can be downloaded, or null when there is none or nobody looked. */
  latest: string | null
  /** HeavyLight looks for a new version when it starts. */
  enabled: boolean
  /** Whether somebody looked, and what came of it. */
  looked: 'no' | 'yes' | 'failed'
}

/** The version in the tag of a release: "v1.4.0" is "1.4.0". Null for a tag that is not a version. */
export function versionOf(tag: unknown): string | null {
  if (typeof tag !== 'string') return null
  const found = /^v?(\d+\.\d+\.\d+)$/.exec(tag.trim())
  return found ? found[1] : null
}

/** Whether version `a` is newer than version `b`. Both are three numbers with dots. */
export function isNewer(a: string, b: string): boolean {
  const x = a.split('.').map(Number)
  const y = b.split('.').map(Number)
  for (let i = 0; i < 3; i++) {
    if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0)
  }
  return false
}

/** The newer version in an answer of GitHub, or null when the running one is up to date. */
export function newerRelease(answer: unknown, current: string): string | null {
  const version = versionOf((answer as { tag_name?: unknown } | null)?.tag_name)
  return version && isNewer(version, current) ? version : null
}
