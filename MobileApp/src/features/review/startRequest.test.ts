import { readStartParams, toStartParams } from './startRequest';

describe('start request route params', () => {
  it('round-trips quantity and group requests', () => {
    expect(readStartParams(toStartParams({ mode: 'random', quantity: 10 }))).toEqual({
      mode: 'random',
      quantity: 10,
    });
    expect(readStartParams(toStartParams({ mode: 'group', groupIndex: 3 }))).toEqual({
      mode: 'group',
      groupIndex: 3,
    });
  });

  it.each([
    [{}],
    [{ mode: 'random' }],
    [{ mode: 'random', quantity: '0' }],
    [{ mode: 'random', quantity: '201' }],
    [{ mode: 'random', quantity: '2.5' }],
    [{ mode: 'group', groupIndex: 'x' }],
    [{ mode: 'unknown', quantity: '5' }],
  ])('rejects invalid params %j', (params) => {
    expect(readStartParams(params)).toBeUndefined();
  });
});
