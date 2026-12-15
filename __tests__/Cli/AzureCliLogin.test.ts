import * as core from '@actions/core';
import { AzureCliLogin } from '../../src/Cli/AzureCliLogin';
import { LoginConfig } from '../../src/common/LoginConfig';

describe('AzureCliLogin OIDC login', () => {
    const baseArgs = () => ['--service-principal', '--username', 'client-id', '--tenant', 'tenant-id'];
    const providerHelp = '--federated-credential-provider --fed-cred-provider : Request GitHub Actions ID tokens on demand.';

    function createCliLogin(refreshFederatedToken: boolean, azVersion = '2.95.0', helpOutput = '') {
        const loginConfig = new LoginConfig();
        loginConfig.refreshFederatedToken = refreshFederatedToken;
        loginConfig.getFederatedToken = jest.fn().mockImplementation(async () => {
            loginConfig.federatedToken = 'github-id-token';
        });

        const cliLogin = new AzureCliLogin(loginConfig);
        cliLogin.azVersion = azVersion;
        const callCliLogin = jest.spyOn(cliLogin, 'callCliLogin').mockResolvedValue();
        const executeAzCliCommand = jest.spyOn(cliLogin, 'executeAzCliCommand')
            .mockImplementation(async (_args: string[], _silent?: boolean, execOptions: any = {}) => {
                execOptions.listeners?.stdout?.(Buffer.from(helpOutput));
            });
        return { loginConfig, cliLogin, callCliLogin, executeAzCliCommand };
    }

    afterEach(() => {
        jest.restoreAllMocks();
    });

    test('logs in with --federated-token by default', async () => {
        const { loginConfig, cliLogin, callCliLogin, executeAzCliCommand } = createCliLogin(false);

        await cliLogin.loginWithOIDC(baseArgs());

        expect(loginConfig.getFederatedToken).toHaveBeenCalledTimes(1);
        expect(executeAzCliCommand).not.toHaveBeenCalled();
        expect(callCliLogin).toHaveBeenCalledWith([...baseArgs(), '--federated-token', 'github-id-token'], 'OIDC');
    });

    test('logs in with --federated-credential-provider github without another az call on a supported version', async () => {
        const { loginConfig, cliLogin, callCliLogin, executeAzCliCommand } = createCliLogin(true, '2.95.0');

        await cliLogin.loginWithOIDC(baseArgs());

        expect(executeAzCliCommand).not.toHaveBeenCalled();
        // A token is fetched once to log its details, but it isn't passed to Azure CLI.
        expect(loginConfig.getFederatedToken).toHaveBeenCalledTimes(1);
        expect(callCliLogin).toHaveBeenCalledWith(
            [...baseArgs(), '--federated-credential-provider', 'github'],
            'OIDC with --federated-credential-provider github');
        expect(callCliLogin.mock.calls[0][0]).not.toContain('github-id-token');
    });

    test.each(['2.94.0', '2.95.0b1', 'not-a-version', null])(
        'checks az login --help when the version is %s, so development builds with the option still work', async (version) => {
        const { cliLogin, callCliLogin, executeAzCliCommand } = createCliLogin(true, version, providerHelp);

        await cliLogin.loginWithOIDC(baseArgs());

        expect(executeAzCliCommand).toHaveBeenCalledTimes(1);
        expect(executeAzCliCommand).toHaveBeenCalledWith(['login', '--help'], true, expect.anything());
        expect(callCliLogin).toHaveBeenCalledWith(
            [...baseArgs(), '--federated-credential-provider', 'github'],
            'OIDC with --federated-credential-provider github');
    });

    test('fails instead of falling back when Azure CLI does not support --federated-credential-provider', async () => {
        const { loginConfig, cliLogin, callCliLogin } = createCliLogin(true, '2.94.0', '--federated-token : Federated token.');

        await expect(cliLogin.loginWithOIDC(baseArgs())).rejects.toThrow(
            "'refresh-federated-token' requires Azure CLI 2.95.0 or later, which supports '--federated-credential-provider'. The installed version is '2.94.0'.");
        expect(loginConfig.getFederatedToken).not.toHaveBeenCalled();
        expect(callCliLogin).not.toHaveBeenCalled();
    });
});

describe('AzureCliLogin user-assigned managed identity login', () => {
    function createIdentityLogin(azVersion: string) {
        const loginConfig = new LoginConfig();
        loginConfig.servicePrincipalId = 'identity-client-id';
        const cliLogin = new AzureCliLogin(loginConfig);
        cliLogin.azVersion = azVersion;
        const callCliLogin = jest.spyOn(cliLogin, 'callCliLogin').mockResolvedValue();
        const warning = jest.spyOn(core, 'warning').mockImplementation(() => {});
        return { cliLogin, callCliLogin, warning };
    }

    afterEach(() => {
        jest.restoreAllMocks();
    });

    test.each(['2.69.0', '2.95.0', '3.0.0'])('uses --client-id on Azure CLI %s', async (version) => {
        const { cliLogin, callCliLogin, warning } = createIdentityLogin(version);

        await cliLogin.loginWithUserAssignedIdentity(['--identity']);

        expect(callCliLogin).toHaveBeenCalledWith(['--identity', '--client-id', 'identity-client-id'], 'user-assigned managed identity');
        expect(warning).not.toHaveBeenCalled();
    });

    test('uses --username before Azure CLI 2.69.0', async () => {
        const { cliLogin, callCliLogin, warning } = createIdentityLogin('2.68.0');

        await cliLogin.loginWithUserAssignedIdentity(['--identity']);

        expect(callCliLogin).toHaveBeenCalledWith(['--identity', '--username', 'identity-client-id'], 'user-assigned managed identity');
        expect(warning).not.toHaveBeenCalled();
    });

    test('warns and uses --username when the version cannot be read', async () => {
        const { cliLogin, callCliLogin, warning } = createIdentityLogin(undefined);

        await cliLogin.loginWithUserAssignedIdentity(['--identity']);

        expect(callCliLogin).toHaveBeenCalledWith(['--identity', '--username', 'identity-client-id'], 'user-assigned managed identity');
        expect(warning).toHaveBeenCalledWith('Failed to parse the Azure CLI version. Assuming the version is less than 2.69.0');
    });
});
