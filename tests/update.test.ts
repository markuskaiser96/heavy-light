import { describe, expect, it } from 'vitest'
import { isNewer, newerRelease, versionOf } from '../src/shared/update'

describe('looking for a new version', () => {
  it('reads the version from the tag of a release', () => {
    expect(versionOf('v1.4.0')).toBe('1.4.0')
    expect(versionOf('0.2.10')).toBe('0.2.10')
    expect(versionOf('nightly')).toBeNull()
    expect(versionOf('v1.4.0-beta.1')).toBeNull()
    expect(versionOf(undefined)).toBeNull()
  })

  it('compares versions by their numbers, not as text', () => {
    expect(isNewer('0.10.0', '0.9.3')).toBe(true)
    expect(isNewer('1.0.0', '0.99.99')).toBe(true)
    expect(isNewer('0.2.1', '0.2.1')).toBe(false)
    expect(isNewer('0.2.0', '0.2.1')).toBe(false)
  })

  it('names a release only when it is newer than what runs', () => {
    expect(newerRelease({ tag_name: 'v0.3.0' }, '0.2.0')).toBe('0.3.0')
    expect(newerRelease({ tag_name: 'v0.2.0' }, '0.2.0')).toBeNull()
    expect(newerRelease({ message: 'Not Found' }, '0.2.0')).toBeNull()
    expect(newerRelease(null, '0.2.0')).toBeNull()
  })
})
