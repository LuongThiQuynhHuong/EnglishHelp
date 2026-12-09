/**
 * The last of several matches, e.g. a dialog's confirm button that repeats the label of the
 * button that opened the dialog (dialogs render after the screen content).
 */
export function lastOf<T>(items: readonly T[]): T {
  const last = items.at(-1);
  if (last === undefined) throw new Error('Expected at least one match');
  return last;
}
