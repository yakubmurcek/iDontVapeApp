import { describe, expect, it } from 'vitest'

import appConfig from '../app.config'

const config = appConfig({ config: {} } as Parameters<typeof appConfig>[0])

describe('Info.plist', () => {
  it('explains photo access: iOS kills the app on "Save Image" in the share sheet without it', () => {
    expect(config.ios?.infoPlist?.NSPhotoLibraryAddUsageDescription).toMatch(/progress/i)
  })
})
