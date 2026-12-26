/**
 * Privacy and data: the analytics switch, the policy and "Reset all data" on
 * their own. The one screen besides the dashboard a locked user may open
 * (utils/paywallGate.ts), because turning collection off and deleting your data
 * must not need a subscription (App Review 5.1.1(ii)).
 */
import { PrivacyCard, ResetAllData } from '@/components/privacy/PrivacyControls'
import { SheetScreen } from '@/components/sheet/SheetScreen'
import React from 'react'

export default function PrivacyScreen() {
  return (
    <SheetScreen title="Privacy and data">
      <PrivacyCard />
      <ResetAllData />
    </SheetScreen>
  )
}
