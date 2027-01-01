import { afterEach, describe, expect, it, vi } from 'vitest'
import { copyToClipboard } from '../copy-to-clipboard'

afterEach(() => {
  vi.unstubAllGlobals()
})

/** A page stand-in with just what the helper touches. */
function stubPage({ secure, refuse = false }: { secure: boolean; refuse?: boolean }) {
  const writeText = vi.fn().mockResolvedValue(undefined)
  const area = {
    value: '',
    style: { cssText: '' },
    setAttribute: vi.fn(),
    select: vi.fn(),
    remove: vi.fn(),
  }
  const host = { appendChild: vi.fn() }
  class FakeElement {
    closest = vi.fn(() => host)
    focus = vi.fn()
  }
  const active = new FakeElement()
  vi.stubGlobal('HTMLElement', FakeElement)
  vi.stubGlobal('window', { isSecureContext: secure })
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  vi.stubGlobal('document', {
    activeElement: active,
    body: { appendChild: vi.fn() },
    createElement: vi.fn(() => area),
    execCommand: vi.fn(() => !refuse),
  })
  return { writeText, area, host, active }
}

describe('copyToClipboard', () => {
  it('uses the clipboard API on a secure origin', async () => {
    const { writeText, area } = stubPage({ secure: true })
    await copyToClipboard('https://knyh.test/signup/abc')
    expect(writeText).toHaveBeenCalledWith('https://knyh.test/signup/abc')
    expect(area.select).not.toHaveBeenCalled()
  })

  it('falls back to a textarea inside the open dialog on plain http', async () => {
    const { writeText, area, host, active } = stubPage({ secure: false })
    await copyToClipboard('http://192.168.1.5/signup/abc')
    expect(writeText).not.toHaveBeenCalled()
    expect(area.value).toBe('http://192.168.1.5/signup/abc')
    expect(host.appendChild).toHaveBeenCalledWith(area)
    expect(area.remove).toHaveBeenCalled()
    expect(active.focus).toHaveBeenCalled()
  })

  it('rejects when the browser refuses, and still cleans up', async () => {
    const { area } = stubPage({ secure: false, refuse: true })
    await expect(copyToClipboard('x')).rejects.toThrow()
    expect(area.remove).toHaveBeenCalled()
  })
})
