import { isAzureCliVersionAtLeast, parseAzureCliVersion } from '../../src/Cli/AzureCliVersion';

describe('parseAzureCliVersion', () => {
    test.each([
        ['2.95.0', [2, 95, 0]],
        ['2.95.0b1', [2, 95, 0]],
        [' 2.100.3 ', [2, 100, 3]],
        ['2.95', null],
        ['not-a-version', null],
        ['', null],
        [undefined, null],
        [null, null],
    ])('parses %s as %p', (version, expected) => {
        expect(parseAzureCliVersion(version as string)).toEqual(expected);
    });
});

describe('isAzureCliVersionAtLeast', () => {
    test.each([
        ['2.95.0', '2.95.0', true],
        ['2.95.1', '2.95.0', true],
        ['2.100.0', '2.95.0', true],
        ['3.0.0', '2.95.0', true],
        ['2.95.0.post1', '2.95.0', true],
        ['2.96.0b1', '2.95.0', true],
        ['2.95.0b1', '2.95.0', false],
        ['2.95.0rc1', '2.95.0', false],
        ['2.95.0.dev20261210', '2.95.0', false],
        ['2.95.0b2', '2.95.0b1', true],
        ['2.94.9', '2.95.0', false],
        ['1.99.99', '2.95.0', false],
        ['', '2.95.0', false],
        [undefined, '2.95.0', false],
        ['2.95', '2.95.0', false],
    ])('%s >= %s is %s', (version, minimum, expected) => {
        expect(isAzureCliVersionAtLeast(version as string, minimum)).toBe(expected);
    });
});
