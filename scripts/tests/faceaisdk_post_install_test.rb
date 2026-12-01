require 'minitest/autorun'
require 'cocoapods'
require 'tmpdir'
require 'fileutils'

SDK_ROOT = File.expand_path('../..', __dir__)
PODSPEC = File.join(SDK_ROOT, 'react-native-face-sdk.podspec')
Pod::Specification.from_file(PODSPEC)

class FaceAISDKPostInstallTest < Minitest::Test
  def setup
    @root = Dir.mktmpdir('faceaisdk-pods-')
  end

  def teardown
    FileUtils.remove_entry(@root)
  end

  def test_podspec_registers_once
    Pod::Specification.from_file(PODSPEC)
    assert_equal 1, Pod::Podfile.ancestors.count(FaceAISDK::CocoaPodsIntegration::PostInstall)
  end

  def test_only_projects_with_the_sdk_get_a_modulemap
    headers = File.join(@root, 'Headers', 'Public', 'TensorFlowLite')
    FileUtils.mkdir_p(headers)
    File.write(File.join(headers, 'TensorFlowLiteSwift.modulemap'), 'module TensorFlowLite {}')
    target = Struct.new(:pod_name).new('UnrelatedPod')
    installer = Struct.new(:pod_targets, :pods_project, :sandbox).new([target], true, Pod::Sandbox.new(@root))
    podfile = Pod::Podfile.new
    modulemap = File.join(headers, 'module.modulemap')

    podfile.post_install!(installer)
    refute File.exist?(modulemap)
    target.pod_name = 'react-native-face-sdk'
    installer.pods_project = nil
    podfile.post_install!(installer)
    refute File.exist?(modulemap)
    installer.pods_project = true
    podfile.post_install!(installer)
    assert File.exist?(modulemap)
  end

  def test_host_callback_errors_are_propagated
    podfile = Pod::Podfile.new do
      post_install { |_installer| raise 'Host callback failed' }
    end
    error = assert_raises(RuntimeError) { podfile.post_install!(nil) }
    assert_equal 'Host callback failed', error.message
  end

  def test_legacy_hook_preserves_existing_modulemap
    require_relative '../faceaisdk_post_install'
    headers = File.join(@root, 'Headers', 'Public', 'TensorFlowLite')
    FileUtils.mkdir_p(headers)
    File.write(File.join(headers, 'TensorFlowLiteSwift.modulemap'), 'module TensorFlowLite {}')
    installer = Struct.new(:pods_project, :sandbox).new(true, Pod::Sandbox.new(@root))
    2.times { faceaisdk_post_install(installer) }
    modulemap = File.join(headers, 'module.modulemap')
    assert_equal 'TensorFlowLiteSwift.modulemap', File.readlink(modulemap)

    File.unlink(modulemap)
    File.write(modulemap, 'custom modulemap')
    faceaisdk_post_install(installer)
    assert_equal 'custom modulemap', File.read(modulemap)
  end

  def test_local_install_preserves_host_build_settings
    # Use local dependency stubs to exercise CocoaPods generation without downloads.
    config = Pod::Config.instance
    previous_root = config.installation_root
    previous_silent = config.silent
    config.installation_root = Pathname.new(@root)
    config.silent = true
    {
      'React-Core' => ['0.84.0', nil],
      'FaceAISDK_Core' => ['2026.12.01', "s.dependency 'TensorFlowLiteSwift', '2.17.0'"],
      'TensorFlowLiteSwift' => ['2.17.0', "s.module_name = 'TensorFlowLite'"]
    }.each do |name, (version, extra)|
      path = File.join(@root, name)
      FileUtils.mkdir_p(path)
      File.write(File.join(path, 'Stub.swift'), 'public struct Stub {}')
      File.write(File.join(path, "#{name}.podspec"), <<~RUBY)
        Pod::Spec.new do |s|
          s.name = '#{name}'
          s.version = '#{version}'
          s.summary = 'Local installation fixture'
          s.homepage = 'https://example.com'
          s.license = 'MIT'
          s.author = 'Fixture'
          s.source = { :git => 'https://example.com/fixture.git' }
          s.platform = :ios, '15.5'
          s.swift_version = '5.9'
          s.source_files = '*.swift'
          #{extra}
        end
      RUBY
    end
    File.write(File.join(@root, 'Podfile'), <<~RUBY)
      install! 'cocoapods', :integrate_targets => false
      platform :ios, '15.5'
      target 'Fixture' do
        pod 'react-native-face-sdk', :path => #{SDK_ROOT.inspect}
        pod 'React-Core', :path => './React-Core'
        pod 'FaceAISDK_Core', :path => './FaceAISDK_Core'
        pod 'TensorFlowLiteSwift', :path => './TensorFlowLiteSwift'
      end
      post_install do |installer|
        installer.pods_project.targets.each do |target|
          target.build_configurations.each do |config|
            config.build_settings['OTHER_SWIFT_FLAGS'] = '$(inherited) -DHOST_FLAG'
          end
        end
      end
    RUBY
    sandbox = Pod::Sandbox.new(File.join(@root, 'Pods'))
    podfile = Pod::Podfile.from_file(File.join(@root, 'Podfile'))
    installer = Pod::Installer.new(sandbox, podfile)
    installer.install!

    saved = Xcodeproj::Project.open(File.join(@root, 'Pods', 'Pods.xcodeproj'))
    assert File.exist?(sandbox.root + 'Headers/Public/TensorFlowLite/module.modulemap')
    assert_includes saved.targets.map(&:name), 'TensorFlowLiteSwift'
    saved.targets.each do |target|
      target.build_configurations.each do |configuration|
        settings = configuration.build_settings
        assert_equal '$(inherited) -DHOST_FLAG', settings['OTHER_SWIFT_FLAGS']
        assert_nil settings['BUILD_LIBRARY_FOR_DISTRIBUTION']
      end
    end
  ensure
    config.installation_root = previous_root
    config.silent = previous_silent
  end
end
