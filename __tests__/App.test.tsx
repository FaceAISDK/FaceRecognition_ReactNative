import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {Alert, Button, TextInput} from 'react-native';
import {afterEach, beforeEach, expect, it, jest} from '@jest/globals';
import {
  addFaceByImage,
  addFaceBySDKCamera,
  deleteFaceFeature,
  faceVerify,
  getFaceFeature,
  insertFaceFeature,
  isFaceAIModuleAvailable,
} from '@faceaisdk/react-native-face-sdk';

import App, {resolveLanguage} from '../App';

jest.mock('@faceaisdk/react-native-face-sdk');

beforeEach(() => {
  jest.mocked(isFaceAIModuleAvailable).mockReturnValue(true);
});

afterEach(() => {
  jest.clearAllMocks();
  jest.restoreAllMocks();
});

async function renderDemo() {
  let tree: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(<App />);
  });
  return tree!;
}

function menuButtons(tree: renderer.ReactTestRenderer) {
  return tree.root.findAll(
    node =>
      node.props.accessibilityRole === 'button' &&
      typeof node.props.onPress === 'function',
  );
}

it('renders the Base64 face enrollment menu', async () => {
  const tree = await renderDemo();
  expect(JSON.stringify(tree.toJSON())).toMatch(
    /"Base64图片录入人脸"|"Enroll face from Base64 image"/,
  );
});

const success = {
  code: 1,
  message: 'Success',
  faceID: 'demo-user',
  similarity: 0,
  liveness: 0,
  faceFeature: '',
  faceBase64: '',
};

it.each([
  {kind: 'feature', index: 4, value: 'x'.repeat(1024)},
  {kind: 'image', index: 5, value: 'aW1hZ2U='},
])('accepts $kind data from the screen', async ({index, value}) => {
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const api = index === 4 ? insertFaceFeature : addFaceByImage;
  jest.mocked(api).mockResolvedValue(success);
  const tree = await renderDemo();
  await act(async () => {
    await menuButtons(tree)[index].props.onPress();
  });
  const submit = () => tree.root.findAllByType(Button)[0];
  expect(submit().props.disabled).toBe(true);
  await act(async () =>
    tree.root.findByType(TextInput).props.onChangeText(value),
  );
  expect(submit().props.disabled).toBe(false);
  await act(async () => {
    await submit().props.onPress();
  });
  expect(api).toHaveBeenCalledWith('demo-user', value);
});

it('reuses camera enrollment data and clears it after deletion', async () => {
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  jest
    .mocked(addFaceBySDKCamera)
    .mockResolvedValue({
      ...success,
      faceFeature: 'x'.repeat(1024),
      faceBase64: 'aW1hZ2U=',
    });
  jest.mocked(addFaceByImage).mockResolvedValue(success);
  jest.mocked(deleteFaceFeature).mockResolvedValue(success);
  const tree = await renderDemo();
  const tap = (index: number) =>
    act(async () => {
      await menuButtons(tree)[index].props.onPress();
    });
  await tap(0);
  await tap(5);
  const buttons = () => tree.root.findAllByType(Button);
  expect(buttons()).toHaveLength(3);
  await act(async () => {
    await buttons()[1].props.onPress();
  });
  expect(addFaceByImage).toHaveBeenCalledWith('demo-user', 'aW1hZ2U=');
  await tap(6);
  await tap(5);
  expect(buttons()).toHaveLength(2);
});

it('waits for the current SDK call before accepting a second tap', async () => {
  let finish!: (result: typeof success) => void;
  jest.mocked(getFaceFeature).mockReturnValueOnce(
    new Promise(resolve => {
      finish = resolve;
    }),
  );
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const tree = await renderDemo();
  const pressQuery = menuButtons(tree)[3].props.onPress;
  await act(async () => {
    const pending = pressQuery();
    await pressQuery();
    expect(getFaceFeature).toHaveBeenCalledTimes(1);
    finish(success);
    await pending;
  });
  expect(menuButtons(tree)[3].props.disabled).toBe(false);
});

it('still queries the enrolled face', async () => {
  jest.mocked(getFaceFeature).mockResolvedValue({
    code: 1,
    message: 'Face feature exists',
    faceID: 'demo-user',
    similarity: 0,
    liveness: 0,
    faceFeature: 'feature',
    faceBase64: '',
  });
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const tree = await renderDemo();
  await act(async () => {
    await menuButtons(tree)[3].props.onPress();
  });

  expect(getFaceFeature).toHaveBeenCalledWith('demo-user');
  expect(alert).toHaveBeenCalledWith(
    expect.any(String),
    expect.stringContaining('code: 1'),
  );
});

it('requires enrollment before face verification', async () => {
  jest.mocked(getFaceFeature).mockResolvedValue({
    code: 0,
    message: 'Feature length=0',
    faceID: 'demo-user',
    similarity: 0,
    liveness: 0,
    faceFeature: '',
    faceBase64: '',
  });
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const tree = await renderDemo();
  await act(async () => {
    await menuButtons(tree)[1].props.onPress();
  });

  expect(getFaceFeature).toHaveBeenCalledWith('demo-user');
  expect(faceVerify).not.toHaveBeenCalled();
  expect(alert).toHaveBeenCalledWith(
    expect.any(String),
    expect.stringMatching(
      /请先点击“相机录入人脸”|First tap "Enroll face with camera"/,
    ),
  );
});

it('verifies a face after enrollment', async () => {
  const result = {
    code: 1,
    message: 'Success',
    faceID: 'demo-user',
    similarity: 0.9,
    liveness: 0.99,
    faceFeature: 'feature',
    faceBase64: '',
  };
  jest.mocked(getFaceFeature).mockResolvedValue(result);
  jest.mocked(faceVerify).mockResolvedValue(result);
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const tree = await renderDemo();
  await act(async () => {
    await menuButtons(tree)[1].props.onPress();
  });

  expect(faceVerify).toHaveBeenCalledWith(
    'demo-user',
    expect.objectContaining({livenessType: 1, timeout: 7, steps: 2}),
  );
  expect(alert).toHaveBeenCalledWith(
    expect.any(String),
    expect.stringContaining('similarity: 0.9'),
  );
});

it('uses Chinese for simplified and traditional Chinese locales', () => {
  expect(resolveLanguage('zh-Hans-CN')).toBe('zh');
  expect(resolveLanguage('zh-Hant-TW')).toBe('zh');
  expect(resolveLanguage('zh_HK')).toBe('zh');
  expect(resolveLanguage('en-US')).toBe('en');
  expect(resolveLanguage(undefined)).toBe('en');
});
