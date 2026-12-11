// Returns [major, minor, patch] from an Azure CLI version such as "2.95.0" or "2.95.0b1", or null if it can't be read.
export function parseAzureCliVersion(version: string): number[] | null {
    const match = /^(\d+)\.(\d+)\.(\d+)/.exec((version || "").trim());
    return match ? match.slice(1, 4).map(Number) : null;
}

// A version that can't be read counts as older than the minimum.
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
    return true;
}
