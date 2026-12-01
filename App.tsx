import React from 'react';
import {dependencies} from './package.json';
import {
  Alert,
  Button,
  NativeModules,
  PermissionsAndroid,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  addFaceByImage,
  addFaceBySDKCamera,
  deleteFaceFeature,
  faceVerify,
  getFaceFeature,
  insertFaceFeature,
  isFaceAIModuleAvailable,
  livenessVerify,
  type FaceResult,
} from '@faceaisdk/react-native-face-sdk';

// Reuse this ID for enrollment, verification, lookup, and deletion.
const DEMO_FACE_ID = 'demo-user';
// Shared settings for face verification and standalone liveness detection.
const LIVENESS_OPTIONS = {
  livenessType: 1 as const,
  motionTypes: '1,2,3,4,5',
  timeout: 7,
  steps: 2,
  allowMultiFaces: true,
};

const labels = {
  en: {
    title: 'Face Recognition API Demo',
    subtitle: 'Face enrollment, verification, and liveness detection',
    disconnected: 'SDK unavailable',
    permissionError: 'Camera permission required',
    cameraDenied: 'Camera permission is required for this feature.',
    failed: 'failed',
    unknownError: 'Unknown error',
    featureHint:
      'Paste a 1024-character SDK feature. Import replaces the demo-user record.',
    imageHint:
      'Paste a Base64 face image without a data URL prefix. Import replaces the demo-user record.',
    import: 'Import',
    useEnrollment: 'Import last camera enrollment',
    cancel: 'Cancel',
    enrollmentRequired:
      'First tap "Enroll face with camera" and confirm saving the face, then try verification again. Standalone liveness detection does not require enrollment.',
    enroll: 'Enroll face with camera',
    verify: 'Face verification + liveness',
    liveness: 'Liveness detection',
    query: 'Query face feature',
    sync: 'Insert custom face feature',
    imageEnroll: 'Enroll face from Base64 image',
    remove: 'Delete face feature',
    email: 'Email: FaceAISDK.Service@gmail.com',
  },
  zh: {
    title: '人脸识别 API 示例',
    subtitle: '体验人脸录入、比对与活体检测',
    disconnected: 'SDK 不可用',
    permissionError: '需要相机权限',
    cameraDenied: '需要相机权限才能使用此功能',
    failed: '失败',
    unknownError: '未知错误',
    featureHint: '粘贴 SDK 生成的 1024 字符特征。导入会覆盖 demo-user 的记录。',
    imageHint: '粘贴人脸图片的纯 Base64 字符串。导入会覆盖 demo-user 的记录。',
    import: '导入',
    useEnrollment: '使用本次相机录入的数据导入',
    cancel: '取消',
    enrollmentRequired:
      '请先点击“相机录入人脸”并确认保存，再进行人脸比对。独立“活体检测”无需录入人脸。',
    enroll: '相机录入人脸',
    verify: '人脸比对 + 活体检测',
    liveness: '活体检测',
    query: '查询人脸特征',
    sync: '传入自定义人脸特征',
    imageEnroll: 'Base64图片录入人脸',
    remove: '删除人脸特征',
    email: '邮箱：FaceAISDK.Service@gmail.com',
  },
} as const;

type Language = keyof typeof labels;
type LabelKey = keyof (typeof labels)['en'];

type DemoAction = {
  labelKey: LabelKey;
  needsCamera?: boolean;
  needsEnrolledFace?: boolean;
  input?: 'faceFeature' | 'faceBase64';
  run: (value: string) => Promise<FaceResult>;
};

function readSystemLocale() {
  const settings = NativeModules.SettingsManager?.settings;
  const iosLocale =
    settings?.AppleLocale ??
    (Array.isArray(settings?.AppleLanguages) ? settings.AppleLanguages[0] : '');
  const androidLocale = NativeModules.I18nManager?.localeIdentifier;
  const intlLocale = Intl.DateTimeFormat().resolvedOptions().locale;

  return [iosLocale, androidLocale, intlLocale].find(
    locale => typeof locale === 'string' && locale.length > 0,
  );
}

export function resolveLanguage(locale?: string): Language {
  return locale?.toLowerCase().replace('_', '-').startsWith('zh') ? 'zh' : 'en';
}

const language = resolveLanguage(readSystemLocale());
const t = (key: LabelKey) => labels[language][key];

const actions: DemoAction[] = [
  {
    labelKey: 'enroll',
    needsCamera: true,
    run: () => addFaceBySDKCamera(DEMO_FACE_ID, {mode: 1, showConfirm: true}),
  },
  {
    labelKey: 'verify',
    needsCamera: true,
    needsEnrolledFace: true,
    run: () => faceVerify(DEMO_FACE_ID, LIVENESS_OPTIONS),
  },
  {
    labelKey: 'liveness',
    needsCamera: true,
    run: () => livenessVerify(LIVENESS_OPTIONS),
  },
  {
    labelKey: 'query',
    run: () => getFaceFeature(DEMO_FACE_ID),
  },
  {
    labelKey: 'sync',
    input: 'faceFeature',
    run: value => insertFaceFeature(DEMO_FACE_ID, value),
  },
  {
    labelKey: 'imageEnroll',
    input: 'faceBase64',
    run: value => addFaceByImage(DEMO_FACE_ID, value),
  },
  {
    labelKey: 'remove',
    run: () => deleteFaceFeature(DEMO_FACE_ID),
  },
];

async function requestCameraPermission() {
  // The native SDK handles camera permission on iOS.
  if (Platform.OS !== 'android') {
    return true;
  }

  return (
    (await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.CAMERA,
    )) === PermissionsAndroid.RESULTS.GRANTED
  );
}

function formatResult(result: FaceResult) {
  // Show lengths only: feature strings and Base64 images can be large.
  return [
    `code: ${result.code}`,
    `message: ${result.message}`,
    `faceID: ${result.faceID}`,
    `similarity: ${result.similarity}`,
    `liveness: ${result.liveness}`,
    `faceFeature length: ${result.faceFeature.length}`,
    `faceBase64 length: ${result.faceBase64.length}`,
  ].join('\n');
}

function App() {
  // Module availability checks native linking, not the outcome of an SDK call.
  const pluginReady = isFaceAIModuleAvailable();

  const running = React.useRef(false);
  const [busy, setBusy] = React.useState(false);
  const [editing, setEditing] = React.useState<DemoAction | null>(null);
  const [draft, setDraft] = React.useState('');
  const enrollment = React.useRef<Pick<
    FaceResult,
    'faceFeature' | 'faceBase64'
  > | null>(null);
  const sample = editing?.input ? enrollment.current?.[editing.input] : '';
  const canImport =
    editing?.input === 'faceFeature'
      ? draft.length === 1024
      : Boolean(draft.trim());

  const closeEditor = () => {
    setEditing(null);
    setDraft('');
  };

  const runDemo = async (action: DemoAction, value = '') => {
    if (running.current) {
      return;
    }
    running.current = true;
    setBusy(true);
    const title = t(action.labelKey);

    try {
      if (action.needsEnrolledFace) {
        const enrolledFace = await getFaceFeature(DEMO_FACE_ID);
        if (enrolledFace.code !== 1) {
          Alert.alert(title, t('enrollmentRequired'));
          return;
        }
      }

      if (action.needsCamera && !(await requestCameraPermission())) {
        Alert.alert(t('permissionError'), t('cameraDenied'));
        return;
      }

      // SDK business failures are returned in code/message, not necessarily thrown.
      const result = await action.run(value);
      if (result.code === 1) {
        if (action.labelKey === 'enroll') {
          enrollment.current = {
            faceFeature: result.faceFeature,
            faceBase64: result.faceBase64,
          };
        } else if (action.labelKey === 'remove') {
          enrollment.current = null;
        }
        if (action.input) {
          closeEditor();
        }
      }
      Alert.alert(title, formatResult(result));
    } catch (error) {
      Alert.alert(
        `${title} ${t('failed')}`,
        error instanceof Error ? error.message : t('unknownError'),
      );
    } finally {
      running.current = false;
      setBusy(false);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle="dark-content"
        backgroundColor={styles.container.backgroundColor}
      />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.brand}>
            FaceAISDK {dependencies['@faceaisdk/react-native-face-sdk']}
          </Text>
          <Text style={styles.title}>{t('title')}</Text>
          <Text style={styles.subtitle}>{t('subtitle')}</Text>
        </View>

        {!pluginReady && (
          <Text style={styles.disconnected}>{t('disconnected')}</Text>
        )}

        {editing ? (
          <View style={styles.editor}>
            <Text style={styles.buttonText}>{t(editing.labelKey)}</Text>
            <Text style={styles.subtitle}>
              {t(editing.input === 'faceFeature' ? 'featureHint' : 'imageHint')}
            </Text>
            <TextInput
              accessibilityLabel={t(editing.labelKey)}
              style={styles.input}
              multiline
              autoCapitalize="none"
              autoCorrect={false}
              value={draft}
              onChangeText={setDraft}
              editable={!busy}
            />
            <Button
              title={t('import')}
              disabled={busy || !canImport}
              onPress={() => runDemo(editing, draft)}
            />
            {sample ? (
              <Button
                title={t('useEnrollment')}
                disabled={busy}
                onPress={() => runDemo(editing, sample)}
              />
            ) : null}
            <Button title={t('cancel')} disabled={busy} onPress={closeEditor} />
          </View>
        ) : (
          actions.map((action, index) => (
            <Pressable
              key={action.labelKey}
              accessibilityRole="button"
              accessibilityLabel={t(action.labelKey)}
              accessibilityState={{disabled: !pluginReady || busy}}
              disabled={!pluginReady || busy}
              onPress={() =>
                action.input ? setEditing(action) : runDemo(action)
              }
              style={({pressed}) => [
                styles.button,
                pressed && styles.buttonPressed,
                (!pluginReady || busy) && styles.buttonDisabled,
              ]}>
              <Text style={styles.number}>
                {String(index + 1).padStart(2, '0')}
              </Text>
              <Text style={styles.buttonText}>{t(action.labelKey)}</Text>
              <Text style={styles.arrow}>›</Text>
            </Pressable>
          ))
        )}

        <Text style={styles.footer}>{t('email')}</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F4F6FA',
  },
  content: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'android' ? 28 : 20,
    paddingBottom: 32,
  },
  header: {
    marginBottom: 24,
  },
  brand: {
    color: '#2563EB',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 2,
    marginBottom: 10,
  },
  title: {
    color: '#17243B',
    fontSize: 22,
    fontWeight: '700',
    lineHeight: 30,
    marginBottom: 8,
  },
  subtitle: {
    color: '#64748B',
    fontSize: 14,
    lineHeight: 22,
  },
  editor: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    gap: 12,
    borderRadius: 16,
  },
  input: {
    borderColor: '#94A3B8',
    borderWidth: 1,
    borderRadius: 8,
    color: '#17243B',
    height: 100,
    padding: 10,
    textAlignVertical: 'top',
  },
  disconnected: {
    color: '#B42318',
    backgroundColor: '#FEECEB',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 60,
    backgroundColor: '#FFFFFF',
    borderColor: '#E3E9F2',
    borderWidth: 1,
    borderRadius: 16,
    marginBottom: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  buttonPressed: {
    opacity: 0.7,
  },
  buttonDisabled: {
    opacity: 0.45,
  },
  buttonText: {
    flex: 1,
    color: '#24344D',
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 22,
  },
  number: {
    color: '#2563EB',
    backgroundColor: '#EDF3FF',
    borderRadius: 10,
    overflow: 'hidden',
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 32,
    width: 32,
    marginRight: 14,
    textAlign: 'center',
  },
  arrow: {
    color: '#94A3B8',
    fontSize: 24,
    marginLeft: 12,
  },
  footer: {
    marginTop: 20,
    color: '#64748B',
    fontSize: 12,
    lineHeight: 20,
    textAlign: 'center',
  },
});

export default App;
