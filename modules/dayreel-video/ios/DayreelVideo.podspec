Pod::Spec.new do |s|
  s.name           = 'DayreelVideo'
  s.version        = '1.0.0'
  s.summary        = 'Native video trimming and montage export for DayReel'
  s.description    = 'Native video trimming and montage export for DayReel'
  s.license        = 'MIT'
  s.author         = 'DayReel'
  s.homepage       = 'https://example.com/dayreel'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = "**/*.{h,m,swift}"
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
