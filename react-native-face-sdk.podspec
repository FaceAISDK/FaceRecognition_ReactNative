require 'json'
require_relative 'scripts/faceaisdk_post_install'

FaceAISDK::CocoaPodsIntegration.register!

package = JSON.parse(File.read(File.join(__dir__, 'package.json')))

Pod::Spec.new do |s|
  s.name         = 'react-native-face-sdk'
  s.version      = package['version']
  s.summary      = package['description']
  s.license      = package['license']
  s.homepage     = 'https://github.com/FaceAISDK/FaceRecognition_ReactNative'
  s.authors      = { 'FaceAISDK' => package['author'] }
  s.platforms    = { :ios => '15.5' }
  s.source       = { :git => 'https://github.com/FaceAISDK/FaceRecognition_ReactNative.git', :tag => "v#{s.version}" }
  s.source_files = 'ios/**/*.{h,m,mm,swift}'
  s.exclude_files = [
    'ios/Pods/**/*',
    'ios/build/**/*'
  ]
  s.resources    = [
    'ios/Resources/*.lproj'
  ]
  s.requires_arc = true
  s.swift_version = '5.9'
  s.module_name  = 'FaceAISDKReactNative'

  # Swift needs the TensorFlowLite modulemap when importing Core's binary interface.
  s.pod_target_xcconfig = {
    'SWIFT_INCLUDE_PATHS' => '$(inherited) "${PODS_ROOT}/Headers/Public"'
  }

  s.dependency 'React-Core'
  s.dependency 'FaceAISDK_Core', '2026.12.01'
end
