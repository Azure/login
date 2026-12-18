import * as exec from '@actions/exec';
import * as io from '@actions/io';

import { AzureCliLogin } from '../../src/Cli/AzureCliLogin';
import { LoginConfig } from '../../src/common/LoginConfig';

jest.mock('@actions/exec', () => ({ exec: jest.fn() }));
jest.mock('@actions/io', () => ({ which: jest.fn() }));

const SECRET = 'test-client-secret~value.with_special-chars';
const FEDERATED_TOKEN = 'test-federated-token-value';

type ExecCall = { args: string[]; options: any };
let calls: ExecCall[];

function createConfig(overrides: Partial<LoginConfig> = {}): LoginConfig {
    const config = new LoginConfig();
    config.authType = LoginConfig.AUTH_TYPE_SERVICE_PRINCIPAL;
    config.environment = 'azurecloud';
    config.servicePrincipalId = 'client-id';
    config.tenantId = 'tenant-id';
    config.subscriptionId = 'subscription-id';
    config.servicePrincipalSecret = null;
    config.allowNoSubscriptionsLogin = false;
    return Object.assign(config, overrides);
}

function loginCall(): ExecCall {
    const call = calls.find(c => c.args[0] === 'login');
    expect(call).toBeDefined();
    return call;
}

function expectNotInAnyArgs(value: string) {
    for (const call of calls) {
        for (const arg of call.args) {
            expect(arg).not.toContain(value);
        }
    }
}

async function defaultExec(_tool: string, args: string[], options: any) {
    calls.push({ args: [...args], options });
    if (args[0] === 'version') {
        options?.listeners?.stdout?.(Buffer.from('{"azure-cli": "2.92.0"}'));
    }
    return 0;
}

function failOn(predicate: (args: string[]) => boolean, stderr?: string) {
    (exec.exec as jest.Mock).mockImplementation(async (tool: string, args: string[], options: any) => {
        if (predicate(args)) {
            calls.push({ args: [...args], options });
            if (stderr) {
                options?.listeners?.stderr?.(Buffer.from(stderr));
            }
            throw new Error("The process '/usr/bin/az' failed with exit code 1");
        }
        return defaultExec(tool, args, options);
    });
}

beforeEach(() => {
    calls = [];
    (io.which as jest.Mock).mockResolvedValue('/usr/bin/az');
    (exec.exec as jest.Mock).mockImplementation(defaultExec);
});

afterEach(() => {
    jest.restoreAllMocks();
});

describe('Azure CLI login credential transport', () => {
    test('service principal secret is passed through stdin, not arguments', async () => {
        await new AzureCliLogin(createConfig({ servicePrincipalSecret: SECRET })).login();

        const login = loginCall();
        expect(login.args).toContain('--password=@-');
        expect(login.options.input).toEqual(Buffer.from(SECRET));
        expectNotInAnyArgs(SECRET);
    });

    test('OIDC federated token is passed through stdin, not arguments', async () => {
        const config = createConfig();
        jest.spyOn(config, 'getFederatedToken').mockImplementation(async () => {
            config.federatedToken = FEDERATED_TOKEN;
        });

        await new AzureCliLogin(config).login();

        const login = loginCall();
        expect(login.args).toContain('--federated-token=@-');
        expect(login.args).not.toContain('--federated-token');
        expect(login.options.input).toEqual(Buffer.from(FEDERATED_TOKEN));
        expectNotInAnyArgs(FEDERATED_TOKEN);
    });

    test('credential is only written to the login command', async () => {
        await new AzureCliLogin(createConfig({ servicePrincipalSecret: SECRET })).login();

        const otherCalls = calls.filter(c => c.args[0] !== 'login');
        expect(otherCalls.length).toBeGreaterThan(0);
        for (const call of otherCalls) {
            expect(call.options?.input).toBeUndefined();
        }
        expect(calls.some(c => c.args.join(' ') === 'account set --subscription subscription-id')).toBe(true);
    });

    test('managed identity login does not write to stdin', async () => {
        await new AzureCliLogin(createConfig({ authType: LoginConfig.AUTH_TYPE_IDENTITY, servicePrincipalId: '' })).login();

        const login = loginCall();
        expect(login.args).toContain('--identity');
        expect(login.options.input).toBeUndefined();
    });

    test('login arguments are otherwise unchanged', async () => {
        await new AzureCliLogin(createConfig({ servicePrincipalSecret: SECRET, allowNoSubscriptionsLogin: true })).login();

        expect(loginCall().args).toEqual([
            'login',
            '--service-principal',
            '--username', 'client-id',
            '--tenant', 'tenant-id',
            '--password=@-',
            '--allow-no-subscriptions'
        ]);
    });

    test.each([
        ['secret', () => createConfig({ servicePrincipalSecret: SECRET })],
        ['OIDC', () => {
            const config = createConfig();
            jest.spyOn(config, 'getFederatedToken').mockImplementation(async () => {
                config.federatedToken = FEDERATED_TOKEN;
            });
            return config;
        }]
    ])('every "@-" argument has stdin input (%s)', async (_name, makeConfig) => {
        await new AzureCliLogin(makeConfig()).login();

        for (const call of calls) {
            if (call.args.some(arg => arg.endsWith('@-'))) {
                expect(call.options?.input).toBeInstanceOf(Buffer);
            }
        }
    });

    test('OIDC credential is not passed to account set', async () => {
        const config = createConfig();
        jest.spyOn(config, 'getFederatedToken').mockImplementation(async () => {
            config.federatedToken = FEDERATED_TOKEN;
        });

        await new AzureCliLogin(config).login();

        const accountSet = calls.find(c => c.args[0] === 'account');
        expect(accountSet).toBeDefined();
        expect(accountSet.options?.input).toBeUndefined();
    });

    test('login failure does not expose the credential in the error', async () => {
        failOn(args => args[0] === 'login');

        const error = await new AzureCliLogin(createConfig({ servicePrincipalSecret: SECRET })).login().catch(e => e);

        expect(error).toBeInstanceOf(Error);
        expect(String(error.message)).not.toContain(SECRET);
        expectNotInAnyArgs(SECRET);
    });
});

describe('Azure CLI login when stdin does not reach Azure CLI', () => {
    const NO_STDIN_STDERR = 'ERROR: Please specify both username and password in non-interactive mode.\n';

    test.each([
        ['secret', () => createConfig({ servicePrincipalSecret: SECRET })],
        ['OIDC', () => {
            const config = createConfig();
            jest.spyOn(config, 'getFederatedToken').mockImplementation(async () => {
                config.federatedToken = FEDERATED_TOKEN;
            });
            return config;
        }]
    ])('explains the stdin requirement (%s)', async (_name, makeConfig) => {
        failOn(args => args[0] === 'login', NO_STDIN_STDERR);

        const error = await new AzureCliLogin(makeConfig()).login().catch(e => e);

        expect(error.message).toContain('forwards standard input');
        expect(error.message).not.toContain(SECRET);
        expect(error.message).not.toContain(FEDERATED_TOKEN);
    });

    test('other login failures are reported unchanged', async () => {
        failOn(args => args[0] === 'login', 'ERROR: AADSTS7000215: Invalid client secret provided.\n');

        const error = await new AzureCliLogin(createConfig({ servicePrincipalSecret: SECRET })).login().catch(e => e);

        expect(error.message).toBe("The process '/usr/bin/az' failed with exit code 1");
    });

    test('managed identity login failures are reported unchanged', async () => {
        failOn(args => args[0] === 'login', NO_STDIN_STDERR);

        const error = await new AzureCliLogin(createConfig({ authType: LoginConfig.AUTH_TYPE_IDENTITY, servicePrincipalId: '' })).login().catch(e => e);

        expect(error.message).toBe("The process '/usr/bin/az' failed with exit code 1");
    });

    test('cloud selection does not use stdin', async () => {
        await new AzureCliLogin(createConfig({ servicePrincipalSecret: SECRET })).login();

        const cloudSet = calls.find(c => c.args[0] === 'cloud' && c.args[1] === 'set');
        expect(cloudSet.args).toEqual(['cloud', 'set', '-n', 'azurecloud']);
        expect(cloudSet.options?.input).toBeUndefined();
    });
});
