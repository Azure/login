import * as exec from '@actions/exec';
import { LoginConfig } from "../common/LoginConfig";
import { ExecOptions } from '@actions/exec/lib/interfaces';
import * as core from '@actions/core';
import * as io from '@actions/io';

export class AzureCliLogin {
    static readonly NO_STDIN_VALUE_ERROR = "Please specify both username and password in non-interactive mode";

    loginConfig: LoginConfig;
    azPath: string;
    loginOptions: ExecOptions;
    azVersion: string;

    constructor(loginConfig: LoginConfig) {
        this.loginConfig = loginConfig;
        this.loginOptions = defaultExecOptions();
    }

    async login() {
        core.info(`Running Azure CLI Login.`);
        this.azPath = await io.which("az", true);
        core.debug(`Azure CLI path: ${this.azPath}`);

        let output: string = "";
        const execOptions: any = {
            listeners: {
                stdout: (data: Buffer) => {
                    output += data.toString();
                }
            }
        };

        // Force JSON even when AZURE_CORE_OUTPUT=none so version parsing still works.
        await this.executeAzCliCommand(["version", "-o", "json"], true, execOptions);
        core.debug(`Azure CLI version used:\n${output}`);
        try {
            this.azVersion = JSON.parse(output)["azure-cli"];
        }
        catch (error) {
            core.warning("Failed to parse Azure CLI version.");
        }
        await this.registerAzurestackEnvIfNecessary();

        await this.executeAzCliCommand(["cloud", "set", "-n", this.loginConfig.environment], false);
        core.info(`Done setting cloud: "${this.loginConfig.environment}"`);

        if (this.loginConfig.authType === LoginConfig.AUTH_TYPE_SERVICE_PRINCIPAL) {
            let args = ["--service-principal",
                "--username", this.loginConfig.servicePrincipalId,
                "--tenant", this.loginConfig.tenantId
            ];
            if (this.loginConfig.servicePrincipalSecret) {
                await this.loginWithSecret(args);
            }
            else {
                await this.loginWithOIDC(args);
            }
        }
        else {
            let args = ["--identity"];
            if (this.loginConfig.servicePrincipalId) {
                await this.loginWithUserAssignedIdentity(args);
            }
            else {
                await this.loginWithSystemAssignedIdentity(args);
            }
        }
    }

    async registerAzurestackEnvIfNecessary() {
        if (this.loginConfig.environment != "azurestack") {
            return;
        }
        if (!this.loginConfig.resourceManagerEndpointUrl) {
            throw new Error("resourceManagerEndpointUrl is a required parameter when environment is defined.");
        }

        core.info(`Unregistering cloud: "${this.loginConfig.environment}" first if it exists`);
        try {
            await this.executeAzCliCommand(["cloud", "set", "-n", "AzureCloud"], true);
            await this.executeAzCliCommand(["cloud", "unregister", "-n", this.loginConfig.environment], false);
        }
        catch (error) {
            core.info(`Ignore cloud not registered error: "${error}"`);
        }

        core.info(`Registering cloud: "${this.loginConfig.environment}" with ARM endpoint: "${this.loginConfig.resourceManagerEndpointUrl}"`);
        try {
            let baseUri = this.loginConfig.resourceManagerEndpointUrl;
            if (baseUri.endsWith('/')) {
                baseUri = baseUri.substring(0, baseUri.length - 1); // need to remove trailing / from resourceManagerEndpointUrl to correctly derive suffixes below
            }
            let suffixKeyvault = ".vault" + baseUri.substring(baseUri.indexOf('.')); // keyvault suffix starts with .
            let suffixStorage = baseUri.substring(baseUri.indexOf('.') + 1); // storage suffix starts without .
            let profileVersion = "2019-03-01-hybrid";
            await this.executeAzCliCommand(["cloud", "register", "-n", this.loginConfig.environment, "--endpoint-resource-manager", this.loginConfig.resourceManagerEndpointUrl, "--suffix-keyvault-dns", suffixKeyvault, "--suffix-storage-endpoint", suffixStorage, "--profile", profileVersion], false);
        }
        catch (error) {
            core.error(`Error while trying to register cloud "${this.loginConfig.environment}"`);
            throw error;
        }

        core.info(`Done registering cloud: "${this.loginConfig.environment}"`)
    }

    async loginWithSecret(args: string[]) {
        core.info("Note: Azure/login action also supports OIDC login mechanism. Refer https://github.com/azure/login#configure-a-service-principal-with-a-federated-credential-to-use-oidc-based-authentication for more details.")
        await this.callCliLogin(args, 'service principal with secret',
            { flag: "--password", value: this.loginConfig.servicePrincipalSecret });
    }

    async loginWithOIDC(args: string[]) {
        await this.loginConfig.getFederatedToken();
        await this.callCliLogin(args, 'OIDC',
            { flag: "--federated-token", value: this.loginConfig.federatedToken });
    }

    async loginWithUserAssignedIdentity(args: string[]) {
        let azcliMinorVersion = 0;
        try {
            azcliMinorVersion = parseInt(this.azVersion.split('.')[1], 10);
        }
        catch (error) {
            core.warning("Failed to parse the minor version of Azure CLI. Assuming the version is less than 2.69.0");
        }
        //From Azure-cli v2.69.0, `--username` is replaced with `--client-id`, `--object-id` or `--resource-id`: https://github.com/Azure/azure-cli/pull/30525
        if (azcliMinorVersion < 69) {
            args.push("--username", this.loginConfig.servicePrincipalId);
        }
        else {
            args.push("--client-id", this.loginConfig.servicePrincipalId);
        }
        await this.callCliLogin(args, 'user-assigned managed identity');
    }

    async loginWithSystemAssignedIdentity(args: string[]) {
        await this.callCliLogin(args, 'system-assigned managed identity');
    }

    // A credential is passed as "<flag>=@-" and written to the login command's stdin, so it never
    // appears in the process arguments. The placeholder and the input are always set together:
    // "@-" without input would leave Azure CLI waiting on stdin.
    async callCliLogin(args: string[], methodName: string, stdinCredential?: { flag: string; value: string }) {
        core.info(`Attempting Azure CLI login by using ${methodName}...`);
        args.unshift("login");
        let stderr = "";
        const loginOptions: ExecOptions = {
            ...this.loginOptions,
            listeners: {
                ...this.loginOptions.listeners,
                stderr: (data: Buffer) => {
                    stderr += data.toString();
                    this.loginOptions.listeners?.stderr?.(data);
                }
            }
        };
        if (stdinCredential) {
            args.push(`${stdinCredential.flag}=@-`);
            loginOptions.input = Buffer.from(stdinCredential.value ?? "");
        }
        if (this.loginConfig.allowNoSubscriptionsLogin) {
            args.push("--allow-no-subscriptions");
        }
        try {
            await this.executeAzCliCommand(args, true, loginOptions);
        }
        catch (error) {
            // Azure CLI reports this when it receives an empty value, which here means stdin didn't reach it.
            if (stdinCredential && stderr.includes(AzureCliLogin.NO_STDIN_VALUE_ERROR)) {
                throw new Error("Azure CLI did not receive the login value. This action passes it to Azure CLI through standard input. If 'az' on this runner is a wrapper script (for example, one that runs Azure CLI in a Docker container), make sure it forwards standard input to Azure CLI.");
            }
            throw error;
        }
        if (this.loginConfig.subscriptionId) {
            await this.setSubscription();
        }
        core.info(`Azure CLI login succeeds by using ${methodName}.`);
    }

    async setSubscription() {
        let args = ["account", "set", "--subscription", this.loginConfig.subscriptionId];
        await this.executeAzCliCommand(args, true, this.loginOptions);
        core.info("Subscription is set successfully.");
    }

    async executeAzCliCommand(
        args: string[],
        silent?: boolean,
        execOptions: any = {}) {
        execOptions.silent = !!silent;
        await exec.exec(`"${this.azPath}"`, args, execOptions);
    }
}

function defaultExecOptions(): exec.ExecOptions {
    return {
        silent: true,
        listeners: {
            stderr: (data: Buffer) => {
                let error = data.toString();
                let startsWithWarning = error.toLowerCase().startsWith('warning');
                let startsWithError = error.toLowerCase().startsWith('error');
                // printing ERROR
                if (error && error.trim().length !== 0 && !startsWithWarning) {
                    if (startsWithError) {
                        //removing the keyword 'ERROR' to avoid duplicates while throwing error
                        error = error.slice(7);
                    }
                    core.error(error);
                }
            }
        }
    };
}

