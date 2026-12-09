import NATIVE_EN from '../../native-locales/en.json';
import NATIVE_VI from '../../native-locales/vi.json';

// Permission prompts shown by iOS (app.config.ts → locales). They are outside i18next, so their
// parity is checked here like resources.test.ts does for the app's own texts.
describe('native permission texts', () => {
  it('has the same non-empty keys in every language', () => {
    expect(Object.keys(NATIVE_VI).sort()).toEqual(Object.keys(NATIVE_EN).sort());
    for (const text of [...Object.values(NATIVE_EN), ...Object.values(NATIVE_VI)]) {
      expect(text.trim()).not.toBe('');
    }
  });
});
