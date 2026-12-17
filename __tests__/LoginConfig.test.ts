import { LoginConfig } from "../src/common/LoginConfig";
import * as core from "@actions/core";

describe("LoginConfig Test", () => {

    function setEnv(name: string, value: string) {
        process.env[`INPUT_${name.replace(/ /g, '_').toUpperCase()}`] = value;
    }

    function cleanEnv() {
        for (const envKey in process.env) {
            if (envKey.startsWith('INPUT_')) {
                delete process.env[envKey]
            }
        }
    }

    async function testCreds(creds:any){
        setEnv('environment', 'azurecloud');
        setEnv('enable-AzPSSession', 'true');
        setEnv('allow-no-subscriptions', 'false');
        setEnv('auth-type', 'SERVICE_PRINCIPAL');
        setEnv('creds', JSON.stringify(creds));
        let loginConfig = new LoginConfig();
        try{
            await loginConfig.initialize();
            throw new Error("The last step should fail.");
        }catch(error){
            expect(error.message.includes("Not all parameters are provided in 'creds'.")).toBeTruthy();
        }
    }

    function testValidateWithErrorMessage(loginConfig:LoginConfig, errorMessage:string){
        try{
            loginConfig.validate();
            throw new Error("The last step should fail.");
        }catch(error){
            expect(error.message.includes(errorMessage)).toBeTruthy();
        }
    }

    beforeEach(() => {
        cleanEnv();
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    test('initialize with creds, lack of clientId', async () => {
        let creds1 = {
            // 'clientId': 'client-id',
            'clientSecret': 'client-secret',
            'tenantId': 'tenant-id',
            'subscriptionId': 'subscription-id'
        }
        await testCreds(creds1);

    });

    test('initialize with creds, lack of clientSecret', async () => {
        let creds1 = {
            'clientId': 'client-id',
            // 'clientSecret': 'client-secret',
            'tenantId': 'tenant-id',
            'subscriptionId': 'subscription-id'
        }
        await testCreds(creds1);

    });

    test('initialize with creds, lack of tenantId', async () => {
        let creds1 = {
            'clientId': 'client-id',
            'clientSecret': 'client-secret',
            // 'tenantId': 'tenant-id',
            'subscriptionId': 'subscription-id'
        }
        await testCreds(creds1);

    });
   
    test('initialize with creds, lack of subscriptionId, but allowNoSubscriptionsLogin=true', async () => {
        let creds1 = {
            'clientId': 'client-id',
            'clientSecret': 'client-secret',
            'tenantId': 'tenant-id',
            // 'subscriptionId': 'subscription-id'
        }
        setEnv('environment', 'azurecloud');
        setEnv('enable-AzPSSession', 'true');
        setEnv('allow-no-subscriptions', 'true');
        setEnv('auth-type', 'SERVICE_PRINCIPAL');
        setEnv('creds', JSON.stringify(creds1));
        let loginConfig = new LoginConfig();
        await loginConfig.initialize();
        expect(loginConfig.environment).toBe("azurecloud");
        expect(loginConfig.enableAzPSSession).toBeTruthy();
        expect(loginConfig.allowNoSubscriptionsLogin).toBeTruthy();
        expect(loginConfig.authType).toBe("SERVICE_PRINCIPAL");
        expect(loginConfig.servicePrincipalId).toBe("client-id");
        expect(loginConfig.servicePrincipalSecret).toBe("client-secret");
        expect(loginConfig.tenantId).toBe("tenant-id");
        expect(loginConfig.subscriptionId).toBe(undefined);
    });

    test('initialize with creds', async () => {
        let creds = {
            'clientId': 'client-id',
            'clientSecret': 'client-secret',
            'tenantId': 'tenant-id',
            'subscriptionId': 'subscription-id'
        }

        setEnv('environment', 'azurecloud');
        setEnv('enable-AzPSSession', 'true');
        setEnv('allow-no-subscriptions', 'false');
        setEnv('auth-type', 'SERVICE_PRINCIPAL');
        setEnv('creds', JSON.stringify(creds));

        let loginConfig = new LoginConfig();
        await loginConfig.initialize();
        expect(loginConfig.environment).toBe("azurecloud");
        expect(loginConfig.enableAzPSSession).toBeTruthy();
        expect(loginConfig.allowNoSubscriptionsLogin).toBeFalsy();
        expect(loginConfig.authType).toBe("SERVICE_PRINCIPAL");
        expect(loginConfig.servicePrincipalId).toBe("client-id");
        expect(loginConfig.servicePrincipalSecret).toBe("client-secret");
        expect(loginConfig.tenantId).toBe("tenant-id");
        expect(loginConfig.subscriptionId).toBe("subscription-id");
    });

    test('initialize with individual parameters', async () => {
        setEnv('environment', 'azureusgovernment');
        setEnv('enable-AzPSSession', 'false');
        setEnv('allow-no-subscriptions', 'true');
        setEnv('auth-type', 'SERVICE_PRINCIPAL');
        setEnv('tenant-id', 'tenant-id');
        setEnv('subscription-id', 'subscription-id');
        setEnv('client-id', 'client-id');

        let loginConfig = new LoginConfig();
        await loginConfig.initialize();
        expect(loginConfig.environment).toBe("azureusgovernment");
        expect(loginConfig.enableAzPSSession).toBeFalsy();
        expect(loginConfig.allowNoSubscriptionsLogin).toBeTruthy();
        expect(loginConfig.authType).toBe("SERVICE_PRINCIPAL");
        expect(loginConfig.servicePrincipalId).toBe("client-id");
        expect(loginConfig.tenantId).toBe("tenant-id");
        expect(loginConfig.subscriptionId).toBe("subscription-id");
    });

    test('initialize with both creds and individual parameters', async () => {
        setEnv('environment', 'azureusgovernment');
        setEnv('enable-AzPSSession', 'false');
        setEnv('allow-no-subscriptions', 'true');
        setEnv('auth-type', 'SERVICE_PRINCIPAL');

        setEnv('tenant-id', 'tenant-id-aa');
        setEnv('subscription-id', 'subscription-id-aa');
        setEnv('client-id', 'client-id-aa');

        let creds = {
            'clientId': 'client-id-bb',
            'clientSecret': 'client-secret-bb',
            'tenantId': 'tenant-id-bb',
            'subscriptionId': 'subscription-id-bb'
        }
        setEnv('creds', JSON.stringify(creds));

        let loginConfig = new LoginConfig();
        await loginConfig.initialize();
        expect(loginConfig.environment).toBe("azureusgovernment");
        expect(loginConfig.enableAzPSSession).toBeFalsy();
        expect(loginConfig.allowNoSubscriptionsLogin).toBeTruthy();
        expect(loginConfig.authType).toBe("SERVICE_PRINCIPAL");
        expect(loginConfig.servicePrincipalId).toBe("client-id-aa");
        expect(loginConfig.servicePrincipalSecret).toBeNull();
        expect(loginConfig.tenantId).toBe("tenant-id-aa");
        expect(loginConfig.subscriptionId).toBe("subscription-id-aa");
    });

    test('initialize with mask-client-id=true', async () => {
        const setSecretSpy = jest.spyOn(core, 'setSecret').mockImplementation(() => {});

        setEnv('environment', 'azureusgovernment');
        setEnv('enable-AzPSSession', 'false');
        setEnv('allow-no-subscriptions', 'true');
        setEnv('auth-type', 'SERVICE_PRINCIPAL');
        setEnv('tenant-id', 'tenant-id');
        setEnv('subscription-id', 'subscription-id');
        setEnv('client-id', 'client-id');
        setEnv('mask-client-id', 'true');

        let loginConfig = new LoginConfig();
        await loginConfig.initialize();
        expect(loginConfig.maskClientId).toBeTruthy();
        expect(loginConfig.servicePrincipalId).toBe("client-id");
        expect(setSecretSpy).toHaveBeenCalledWith("client-id");
    });


    test('initialize with creds and mask-client-id=true', async () => {
        const setSecretSpy = jest.spyOn(core, 'setSecret').mockImplementation(() => {});

        setEnv('environment', 'azureusgovernment');
        setEnv('enable-AzPSSession', 'false');
        setEnv('allow-no-subscriptions', 'true');
        setEnv('auth-type', 'SERVICE_PRINCIPAL');
        setEnv('mask-client-id', 'true');

        let creds = {
            'clientId': 'client-id',
            'clientSecret': 'client-secret',
            'tenantId': 'tenant-id',
            'subscriptionId': 'subscription-id'
        }
        setEnv('creds', JSON.stringify(creds));

        let loginConfig = new LoginConfig();
        await loginConfig.initialize();
        expect(loginConfig.maskClientId).toBeTruthy();
        expect(loginConfig.servicePrincipalId).toBe("client-id");
        expect(setSecretSpy).toHaveBeenCalledWith("client-id");
        expect(setSecretSpy).toHaveBeenCalledWith("client-secret");
    });

    test('initialize with mask-client-id=false', async () => {
        const setSecretSpy = jest.spyOn(core, 'setSecret').mockImplementation(() => {});

        setEnv('environment', 'azureusgovernment');
        setEnv('enable-AzPSSession', 'false');
        setEnv('allow-no-subscriptions', 'true');
        setEnv('auth-type', 'SERVICE_PRINCIPAL');
        setEnv('tenant-id', 'tenant-id');
        setEnv('subscription-id', 'subscription-id');
        setEnv('client-id', 'client-id');
        setEnv('mask-client-id', 'false');

        let loginConfig = new LoginConfig();
        await loginConfig.initialize();
        expect(loginConfig.maskClientId).toBeFalsy();
        expect(loginConfig.servicePrincipalId).toBe("client-id");
        expect(setSecretSpy).not.toHaveBeenCalledWith("client-id");
    });

    test('initialize with creds and mask-client-id=false', async () => {
        const setSecretSpy = jest.spyOn(core, 'setSecret').mockImplementation(() => {});

        setEnv('environment', 'azureusgovernment');
        setEnv('enable-AzPSSession', 'false');
        setEnv('allow-no-subscriptions', 'true');
        setEnv('auth-type', 'SERVICE_PRINCIPAL');
        setEnv('mask-client-id', 'false');

        let creds = {
            'clientId': 'client-id',
            'clientSecret': 'client-secret',
            'tenantId': 'tenant-id',
            'subscriptionId': 'subscription-id'
        }
        setEnv('creds', JSON.stringify(creds));

        let loginConfig = new LoginConfig();
        await loginConfig.initialize();
        expect(loginConfig.maskClientId).toBeFalsy();
        expect(loginConfig.servicePrincipalId).toBe("client-id");
        expect(setSecretSpy).not.toHaveBeenCalledWith("client-id");
        expect(setSecretSpy).toHaveBeenCalledWith("client-secret");
    });

    test('initialize without mask-client-id', async () => {
        const setSecretSpy = jest.spyOn(core, 'setSecret').mockImplementation(() => {});

        setEnv('environment', 'azureusgovernment');
        setEnv('enable-AzPSSession', 'false');
        setEnv('allow-no-subscriptions', 'true');
        setEnv('auth-type', 'SERVICE_PRINCIPAL');
        setEnv('tenant-id', 'tenant-id');
        setEnv('subscription-id', 'subscription-id');
        setEnv('client-id', 'client-id');

        let loginConfig = new LoginConfig();
        await loginConfig.initialize();
        expect(loginConfig.maskClientId).toBeTruthy();
        expect(loginConfig.servicePrincipalId).toBe("client-id");
        expect(setSecretSpy).toHaveBeenCalledWith("client-id");
    });

    test('initialize with creds and without mask-client-id', async () => {
        const setSecretSpy = jest.spyOn(core, 'setSecret').mockImplementation(() => {});

        setEnv('environment', 'azureusgovernment');
        setEnv('enable-AzPSSession', 'false');
        setEnv('allow-no-subscriptions', 'true');
        setEnv('auth-type', 'SERVICE_PRINCIPAL');

        let creds = {
            'clientId': 'client-id',
            'clientSecret': 'client-secret',
            'tenantId': 'tenant-id',
            'subscriptionId': 'subscription-id'
        }
        setEnv('creds', JSON.stringify(creds));

        let loginConfig = new LoginConfig();
        await loginConfig.initialize();
        expect(loginConfig.maskClientId).toBeTruthy();
        expect(loginConfig.servicePrincipalId).toBe("client-id");
        expect(setSecretSpy).toHaveBeenCalledWith("client-id");
        expect(setSecretSpy).toHaveBeenCalledWith("client-secret");
    });

    test('validate with wrong environment', async () => {
        setEnv('environment', 'aWrongCloud');
        setEnv('enable-AzPSSession', 'false');
        setEnv('allow-no-subscriptions', 'true');
        setEnv('auth-type', 'SERVICE_PRINCIPAL');

        setEnv('tenant-id', 'tenant-id');
        setEnv('subscription-id', 'subscription-id');
        setEnv('client-id', 'client-id');

        let loginConfig = new LoginConfig();
        await loginConfig.initialize();
        testValidateWithErrorMessage(loginConfig, "Unsupported value 'awrongcloud' for environment is passed.");
    });

    test('validate with wrong authType', async () => {
        setEnv('environment', 'azurestack');
        setEnv('enable-AzPSSession', 'false');
        setEnv('allow-no-subscriptions', 'true');
        setEnv('auth-type', 'SERVICE-PRINCIPAL');

        setEnv('tenant-id', 'tenant-id');
        setEnv('subscription-id', 'subscription-id');
        setEnv('client-id', 'client-id');

        let loginConfig = new LoginConfig();
        await loginConfig.initialize();
        testValidateWithErrorMessage(loginConfig, "Unsupported value 'SERVICE-PRINCIPAL' for authentication type is passed.");
    });

    test('validate with SERVICE_PRINCIPAL, lack of tenant id', async () => {
        setEnv('environment', 'azurestack');
        setEnv('enable-AzPSSession', 'false');
        setEnv('allow-no-subscriptions', 'true');
        setEnv('auth-type', 'SERVICE_PRINCIPAL');

        // setEnv('tenant-id', 'tenant-id');
        setEnv('subscription-id', 'subscription-id');
        setEnv('client-id', 'client-id');

        let loginConfig = new LoginConfig();
        await loginConfig.initialize();
        testValidateWithErrorMessage(loginConfig, "Using auth-type: SERVICE_PRINCIPAL. Not all values are present. Ensure 'client-id' and 'tenant-id' are supplied.");
    });

    test('validate with SERVICE_PRINCIPAL, lack of client id', async () => {
        setEnv('environment', 'azurestack');
        setEnv('enable-AzPSSession', 'false');
        setEnv('allow-no-subscriptions', 'true');
        setEnv('auth-type', 'SERVICE_PRINCIPAL');

        setEnv('tenant-id', 'tenant-id');
        setEnv('subscription-id', 'subscription-id');
        // setEnv('client-id', 'client-id');

        let loginConfig = new LoginConfig();
        await loginConfig.initialize();
        testValidateWithErrorMessage(loginConfig, "Using auth-type: SERVICE_PRINCIPAL. Not all values are present. Ensure 'client-id' and 'tenant-id' are supplied.");
    });

    test('validate without subscriptionId and allowNoSubscriptionsLogin=false', async () => {
        setEnv('environment', 'azurestack');
        setEnv('enable-AzPSSession', 'false');
        setEnv('allow-no-subscriptions', 'false');
        setEnv('auth-type', 'IDENTITY');

        // setEnv('subscription-id', 'subscription-id');

        let loginConfig = new LoginConfig();
        await loginConfig.initialize();
        testValidateWithErrorMessage(loginConfig, "Ensure 'subscription-id' is supplied or 'allow-no-subscriptions' is 'true'.");
    });

    test('validate without subscriptionId and allowNoSubscriptionsLogin=true', async () => {
        setEnv('environment', 'azurestack');
        setEnv('enable-AzPSSession', 'true');
        setEnv('allow-no-subscriptions', 'true');
        setEnv('auth-type', 'IDENTITY');

        // setEnv('subscription-id', 'subscription-id');

        let loginConfig = new LoginConfig();
        await loginConfig.initialize();
        loginConfig.validate();
        expect(loginConfig.environment).toBe("azurestack");
        expect(loginConfig.enableAzPSSession).toBeTruthy();
        expect(loginConfig.allowNoSubscriptionsLogin).toBeTruthy();
        expect(loginConfig.authType).toBe("IDENTITY");
        expect(loginConfig.servicePrincipalId).toBe("");
        expect(loginConfig.servicePrincipalSecret).toBeNull();
        expect(loginConfig.tenantId).toBe("");
        expect(loginConfig.subscriptionId).toBe("");
    });

    async function initWithMaxContextPopulation(value: string): Promise<LoginConfig> {
        setEnv('environment', 'azurecloud');
        setEnv('enable-AzPSSession', 'true');
        setEnv('allow-no-subscriptions', 'true');
        setEnv('auth-type', 'SERVICE_PRINCIPAL');
        setEnv('tenant-id', 'tenant-id');
        setEnv('subscription-id', 'subscription-id');
        setEnv('client-id', 'client-id');
        setEnv('max-context-population', value);
        const loginConfig = new LoginConfig();
        await loginConfig.initialize();
        return loginConfig;
    }

    test.each(['-1', '1', '25', '2147483647'])('validate accepts max-context-population=%s', async (value) => {
        const loginConfig = await initWithMaxContextPopulation(value);
        loginConfig.validate();
        expect(loginConfig.maxContextPopulation).toBe(value);
    });

    test.each(['0', '-2', '1e3', '0x10', '5.0', '2147483648', 'abc'])('validate rejects invalid max-context-population=%s', async (value) => {
        const loginConfig = await initWithMaxContextPopulation(value);
        testValidateWithErrorMessage(loginConfig, "for 'max-context-population'. It must be -1");
    });

    test('whitespace-only max-context-population is treated as unset', async () => {
        const loginConfig = await initWithMaxContextPopulation('   ');
        loginConfig.validate();
        expect(loginConfig.maxContextPopulation).toBe('');
    });

    async function initWithRefreshFederatedToken(overrides: { [name: string]: string } = {}) {
        const inputs: { [name: string]: string } = {
            'environment': 'azurecloud',
            'enable-AzPSSession': 'false',
            'allow-no-subscriptions': 'true',
            'auth-type': 'SERVICE_PRINCIPAL',
            'tenant-id': 'tenant-id',
            'client-id': 'client-id',
            'refresh-federated-token': 'true',
            ...overrides
        };
        for (const name in inputs) {
            setEnv(name, inputs[name]);
        }
        const loginConfig = new LoginConfig();
        await loginConfig.initialize();
        return loginConfig;
    }

    test('refresh-federated-token is off by default', async () => {
        const loginConfig = await initWithRefreshFederatedToken({ 'refresh-federated-token': '' });
        loginConfig.validate();
        expect(loginConfig.refreshFederatedToken).toBeFalsy();
    });

    test.each(['TRUE', ' true ', 'False'])('refresh-federated-token accepts %p, ignoring case and spaces', async (value) => {
        const loginConfig = await initWithRefreshFederatedToken({ 'refresh-federated-token': value });
        loginConfig.validate();
        expect(loginConfig.refreshFederatedToken).toBe(value.trim().toLowerCase() === 'true');
    });

    test.each(['ture', 'yes', '1'])('validate rejects refresh-federated-token=%p', async (value) => {
        const loginConfig = await initWithRefreshFederatedToken({ 'refresh-federated-token': value });
        testValidateWithErrorMessage(loginConfig, `'refresh-federated-token' must be 'true' or 'false', not '${value}'.`);
    });

    test.each(['', 'api://AzureADTokenExchange'])('validate accepts refresh-federated-token with OIDC in azurecloud and audience=%s', async (audience) => {
        const loginConfig = await initWithRefreshFederatedToken({ 'audience': audience });
        loginConfig.validate();
        expect(loginConfig.refreshFederatedToken).toBeTruthy();
    });

    test.each(['azureusgovernment', 'azurechinacloud', 'azurestack'])('validate rejects refresh-federated-token with environment=%s', async (environment) => {
        const loginConfig = await initWithRefreshFederatedToken({ 'environment': environment });
        testValidateWithErrorMessage(loginConfig, `'refresh-federated-token' is only supported when 'environment' is 'azurecloud', not '${environment}'.`);
    });

    test('validate rejects refresh-federated-token with a custom audience', async () => {
        const loginConfig = await initWithRefreshFederatedToken({ 'audience': 'api://custom-audience' });
        testValidateWithErrorMessage(loginConfig, "'refresh-federated-token' only supports the default 'audience' 'api://AzureADTokenExchange'.");
    });

    test('validate rejects refresh-federated-token with a client secret', async () => {
        const loginConfig = await initWithRefreshFederatedToken({
            'tenant-id': '',
            'client-id': '',
            'creds': JSON.stringify({ clientId: 'client-id', clientSecret: 'client-secret', tenantId: 'tenant-id' })
        });
        testValidateWithErrorMessage(loginConfig, "'refresh-federated-token' is only supported for OIDC login");
    });

    test('validate rejects refresh-federated-token with managed identity', async () => {
        const loginConfig = await initWithRefreshFederatedToken({ 'auth-type': 'IDENTITY', 'client-id': '' });
        testValidateWithErrorMessage(loginConfig, "'refresh-federated-token' is only supported for OIDC login");
    });

    test('validate warns that refresh-federated-token does not apply to Azure PowerShell', async () => {
        const warning = jest.spyOn(core, 'warning').mockImplementation(() => {});
        const loginConfig = await initWithRefreshFederatedToken({ 'enable-AzPSSession': 'true' });
        loginConfig.validate();
        expect(warning).toHaveBeenCalledTimes(1);
        expect(warning.mock.calls[0][0]).toContain("'refresh-federated-token' only applies to Azure CLI.");
        warning.mockRestore();
    });

    test.each([
        { 'enable-AzPSSession': 'false' },
        { 'enable-AzPSSession': 'true', 'refresh-federated-token': 'false' },
    ])('validate does not warn about Azure PowerShell for %p', async (overrides) => {
        const warning = jest.spyOn(core, 'warning').mockImplementation(() => {});
        const loginConfig = await initWithRefreshFederatedToken(overrides);
        loginConfig.validate();
        expect(warning).not.toHaveBeenCalled();
        warning.mockRestore();
    });

});