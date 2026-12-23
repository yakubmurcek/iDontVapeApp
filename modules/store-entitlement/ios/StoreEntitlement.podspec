Pod::Spec.new do |s|
  s.name           = 'StoreEntitlement'
  s.version        = '1.0.0'
  s.summary        = "Reads StoreKit 2's current entitlements for the app's own subscription gate."
  s.description    = s.summary
  s.author         = ''
  s.homepage       = 'https://github.com/yakubmurcek/iDontVapeApp'
  s.license        = { :type => 'MIT' }
  s.platforms      = { :ios => '15.1' }
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files   = '**/*.swift'
  s.swift_version  = '5.9'
end
