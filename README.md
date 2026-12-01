# @faceaisdk/react-native-face-sdk

[English](#english) | [中文](#中文)

---

## English

React Native offline face enrollment, verification, and liveness detection SDK. Supports iOS and Android. All functions run offline without the need for backend API services.

Version `1.9.0` updates the Android SDK to `2026.11.30` and iOS Core to `2026.12.02`.
Android exposes the native SDK dependency through `api`. On iOS, CocoaPods builds
the Core inference adapter against the app's TensorFlowLiteSwift dependency.

> ⚠️ **Important**: This SDK involves low-level hardware and native algorithms. **It must be tested on a physical device**; it will not function on an emulator.

### Installation

```bash
npm install @faceaisdk/react-native-face-sdk
```

#### iOS Configuration

1. Set the app's iOS deployment target and the `platform :ios` in `ios/Podfile` to **15.5** or later.
2. Install the Pod dependencies (TensorFlowLiteSwift may take a while depending on the network):
   ```bash
   cd ios && pod install
   ```
   Keep the standard React Native `react_native_post_install` callback. For static
   libraries, the plugin exposes the TensorFlowLite modulemap to Swift automatically.
3. Add the camera permission to your `Info.plist`:
   ```xml
   <key>NSCameraUsageDescription</key>
   <string>We need access to your camera for face recognition and liveness detection.</string>
   ```

When upgrading, remove any FaceAISDK-specific overrides for `BUILD_LIBRARY_FOR_DISTRIBUTION` and TensorFlowLiteSwift flags copied from older examples. You can also remove the legacy `require_relative` and `faceaisdk_post_install(installer)` lines, then run `pod install`.

#### Android Configuration

1. Ensure your project's `minSdkVersion` is at least **24**.
2. Ensure your project's `compileSdkVersion` is at least **34**.
3. Add the camera permission to your `AndroidManifest.xml`:
   ```xml
   <uses-permission android:name="android.permission.CAMERA" />
   ```

### API Usage

```ts
import {
  addFaceBySDKCamera,
  faceVerify,
  livenessVerify,
  getFaceFeature,
  insertFaceFeature,
  addFaceByImage,
  deleteFaceFeature,
} from '@faceaisdk/react-native-face-sdk';
```

#### 1. Enroll Face by SDK Camera

```ts
addFaceBySDKCamera(faceID: string, options?: { mode?: number; showConfirm?: boolean }) => Promise<FaceResult>
```

#### 2. Face Verification (1:1 + Liveness)

```ts
faceVerify(faceID: string, options?: FaceVerifyOptions) => Promise<FaceResult>
```

#### 3. Liveness Detection

```ts
livenessVerify(options?: LivenessVerifyOptions) => Promise<FaceResult>
```

### Data Structures (`FaceResult`)

| Property      | Type     | Description                                   |
| :------------ | :------- | :-------------------------------------------- |
| `code`        | `number` | Status code                                   |
| `message`     | `string` | Message                                       |
| `faceID`      | `string` | User identifier                               |
| `similarity`  | `number` | Similarity score                              |
| `liveness`    | `number` | Liveness score                                |
| `faceFeature` | `string` | Base64-encoded face feature (1024 characters) |
| `faceBase64`  | `string` | Base64 face image                             |

Check `code` for the business result and use `message` for user-facing text.
An SDK business failure does not necessarily reject the promise. Enroll and save
the face before calling `faceVerify`; standalone `livenessVerify` needs no enrollment.

---

## 中文

FaceAISDK 人脸识别、活体检测 React Native 原生插件，支持 iOS 和 Android 双端；所有功能无需后台 API 服务即可离线运行。

`1.9.0` 将 Android SDK 升级为 `2026.11.30`，iOS Core 升级为 `2026.12.02`。
Android 通过 `api` 导出原生 SDK 依赖。iOS 由 CocoaPods 使用宿主 App 的
TensorFlowLiteSwift 依赖编译 Core 的推理适配层。

> ⚠️ **重要提示**：本 SDK 涉及底层硬件与原生算法，**必须使用真机测试**，模拟器无法运行。

### 安装

```bash
npm install @faceaisdk/react-native-face-sdk
```

#### iOS 配置

1. 将 App 的 iOS 部署版本及 `ios/Podfile` 中的 `platform :ios` 设为 **15.5** 或更高。
2. 进入 `ios` 目录并安装 Pod 依赖（TensorFlowLiteSwift 根据网络状态可能耗时较长）：
   ```bash
   cd ios && pod install
   ```
   保留 React Native 标准的 `react_native_post_install` 回调。使用静态库时，插件会自动让 Swift 找到 TensorFlowLite 的 modulemap。
3. 在 `Info.plist` 中添加相机权限描述：
   ```xml
   <key>NSCameraUsageDescription</key>
   <string>我们需要访问您的相机进行人脸识别与活体检测</string>
   ```

从旧版升级时，可移除专为 FaceAISDK 添加的 `BUILD_LIBRARY_FOR_DISTRIBUTION` 设置和从旧示例复制的 TensorFlowLiteSwift 编译参数。旧 Podfile 中引入 FaceAISDK 脚本的 `require_relative` 和 `faceaisdk_post_install(installer)` 也可一并删除，然后运行 `pod install`。

#### Android 配置

1. 确保项目的 `minSdkVersion` 至少为 **24**。
2. 确保项目的 `compileSdkVersion` 至少为 **34**。
3. 在 `AndroidManifest.xml` 中声明相机权限：
   ```xml
   <uses-permission android:name="android.permission.CAMERA" />
   ```

### 核心方法

#### 1. SDK 相机录入人脸

```ts
addFaceBySDKCamera(faceID: string, options?: { mode?: number; showConfirm?: boolean }) => Promise<FaceResult>
```

#### 2. 人脸比对 + 活体检测

```ts
faceVerify(faceID: string, options?: FaceVerifyOptions) => Promise<FaceResult>
```

#### 3. 纯活体检测

```ts
livenessVerify(options?: LivenessVerifyOptions) => Promise<FaceResult>
```

### 统一返回结构 (`FaceResult`)

| 属性          | 类型     | 说明                                 |
| :------------ | :------- | :----------------------------------- |
| `code`        | `number` | 状态码                               |
| `message`     | `string` | 提示文本                             |
| `faceID`      | `string` | 用户标识                             |
| `similarity`  | `number` | 比对相似度                           |
| `liveness`    | `number` | 活体检测分值                         |
| `faceFeature` | `string` | Base64 编码的人脸特征（1024 个字符） |
| `faceBase64`  | `string` | 人脸图片 Base64 字符串               |

根据 `code` 判断业务结果，使用 `message` 展示提示；SDK 业务失败不一定抛出异常。
调用 `faceVerify` 前需录入并保存人脸，独立 `livenessVerify` 无需录入。

---

## Support & Feedback

Issues: [GitHub Issues](https://github.com/FaceAISDK/FaceRecognition_ReactNative/issues)  
Email: FaceAISDK.Service@gmail.com
