import * as fs from 'fs';
import * as path from 'path';

import { findPluginEntry, isOurPlugin } from '../config';
import { PACKAGE_NAME } from '../rules';
import { makeProject, removeDir, tmpDir } from './fixtures';

const dirs: string[] = [];
afterAll(() => dirs.forEach(removeDir));

/** A throwaway project folder holding the given `package.json`, if any. */
function projectWithPkg(name: string | null): string {
  const dir = tmpDir();
  dirs.push(dir);
  if (name !== null) {
    fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name, version: '1.0.0' }));
  }
  return dir;
}

describe('isOurPlugin', () => {
  const project = projectWithPkg('fixture-app');

  it('accepts the package name and its short name', () => {
    expect(isOurPlugin(PACKAGE_NAME, project)).toBe(true);
    expect(isOurPlugin('expo-dynamic-app-icon', project)).toBe(true);
  });

  it('accepts a sub-path of either name', () => {
    expect(isOurPlugin(`${PACKAGE_NAME}/app.plugin.js`, project)).toBe(true);
    expect(isOurPlugin('expo-dynamic-app-icon/plugin', project)).toBe(true);
  });

  it('rejects another plugin, a prefix of ours and the empty string', () => {
    expect(isOurPlugin('some-other-plugin', project)).toBe(false);
    expect(isOurPlugin('@howincodes/other-plugin', project)).toBe(false);
    expect(isOurPlugin('expo-dynamic-app-icon-extra', project)).toBe(false);
    expect(isOurPlugin('', project)).toBe(false);
  });

  it('rejects non-strings', () => {
    expect(isOurPlugin(undefined, project)).toBe(false);
    expect(isOurPlugin(null, project)).toBe(false);
    expect(isOurPlugin(42, project)).toBe(false);
    expect(isOurPlugin({ name: PACKAGE_NAME }, project)).toBe(false);
  });

  it('accepts a local path whose package.json is ours', () => {
    const app = makeProject({ pluginVersion: '4.0.1' });
    dirs.push(app);
    expect(isOurPlugin('./fake-plugin', app)).toBe(true);
    expect(isOurPlugin('./fake-plugin/app.plugin.js', app)).toBe(true);
  });

  it('rejects a local path whose package.json names something else', () => {
    const app = projectWithPkg('fixture-app');
    fs.mkdirSync(path.join(app, 'plugin-dir'));
    fs.writeFileSync(
      path.join(app, 'plugin-dir', 'package.json'),
      JSON.stringify({ name: 'some-other-plugin', version: '1.0.0' })
    );
    expect(isOurPlugin('./plugin-dir', app)).toBe(false);
  });

  it('rejects a local path that does not exist', () => {
    expect(isOurPlugin('./missing-plugin', project)).toBe(false);
  });

  it('rejects a local path whose folder has no package.json', () => {
    const app = projectWithPkg('fixture-app');
    fs.mkdirSync(path.join(app, 'empty-dir'));
    expect(isOurPlugin('./empty-dir', app)).toBe(false);
  });
});

describe('findPluginEntry', () => {
  const project = projectWithPkg('fixture-app');

  it('finds nothing when plugins is missing or not an array', () => {
    expect(findPluginEntry({}, project)).toEqual({ count: 0, index: -1, name: null, options: undefined });
    expect(findPluginEntry({ plugins: 'expo-dynamic-app-icon' }, project)).toEqual({
      count: 0,
      index: -1,
      name: null,
      options: undefined,
    });
  });

  it('finds the bare string form', () => {
    const exp = { plugins: [PACKAGE_NAME] };
    expect(findPluginEntry(exp, project)).toEqual({
      count: 1,
      index: 0,
      name: PACKAGE_NAME,
      options: undefined,
    });
  });

  it('finds the tuple form and returns its options', () => {
    const options = { ios: { icon: './img/ios.png' } };
    const exp = { plugins: ['expo-camera', [PACKAGE_NAME, options]] };
    expect(findPluginEntry(exp, project)).toEqual({
      count: 1,
      index: 1,
      name: PACKAGE_NAME,
      options,
    });
  });

  it('counts duplicates and keeps the first entry', () => {
    const first = { ios: { icon: './img/first.png' } };
    const second = { ios: { icon: './img/second.png' } };
    const exp = { plugins: [[PACKAGE_NAME, first], 'expo-camera', [PACKAGE_NAME, second]] };
    expect(findPluginEntry(exp, project)).toEqual({
      count: 2,
      index: 0,
      name: PACKAGE_NAME,
      options: first,
    });
  });

  it('leaves another plugin alone', () => {
    expect(findPluginEntry({ plugins: ['expo-camera', ['expo-av', {}]] }, project)).toEqual({
      count: 0,
      index: -1,
      name: null,
      options: undefined,
    });
  });
});
