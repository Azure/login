// Matches the major.minor.patch at the start of an Azure CLI version such as "2.95.0", "2.95.0b1" or "2.95.0rc1".
const VERSION_PATTERN = /^(\d+)\.(\d+)\.(\d+)/;
// Pre-release suffixes, as in Python package versions. A pre-release comes before the release it leads up to.
const PRE_RELEASE_PATTERN = /^[.-]?(a|alpha|b|beta|c|rc|pre|preview|dev)/i;

// Returns [major, minor, patch], or null if the version can't be read.
export function parseAzureCliVersion(version: string): number[] | null {
    const match = VERSION_PATTERN.exec((version || "").trim());
    return match ? match.slice(1, 4).map(Number) : null;
}

function isPreRelease(version: string): boolean {
    const trimmed = (version || "").trim();
    const match = VERSION_PATTERN.exec(trimmed);
    return !!match && PRE_RELEASE_PATTERN.test(trimmed.slice(match[0].length));
}

// A version that can't be read counts as older than the minimum, and so does a pre-release of the minimum version,
// such as 2.95.0b1 for 2.95.0, because it may not include everything in the release.
export function isAzureCliVersionAtLeast(version: string, minimum: string): boolean {
    const actual = parseAzureCliVersion(version);
    const required = parseAzureCliVersion(minimum);
    if (!actual || !required) {
        return false;
    }
    for (let i = 0; i < 3; i++) {
        if (actual[i] !== required[i]) {
            return actual[i] > required[i];
        }
    }
    return !isPreRelease(version) || isPreRelease(minimum);
}
