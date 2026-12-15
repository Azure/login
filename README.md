# Azure Login Action

- [Azure Login Action](#azure-login-action)
  - [Supported Versions](#supported-versions)
  - [Version Selection](#version-selection)
    - [Major-version tag](#major-version-tag)
    - [Exact version tag](#exact-version-tag)
    - [Branch reference](#branch-reference)
    - [Commit SHA](#commit-sha)
  - [Security Updates](#security-updates)
  - [Release integrity](#release-integrity)
  - [Input Parameters](#input-parameters)
    - [`client-id`](#client-id)
    - [`mask-client-id`](#mask-client-id)
    - [`subscription-id`](#subscription-id)
    - [`tenant-id`](#tenant-id)
    - [`creds`](#creds)
    - [`enable-AzPSSession`](#enable-azpssession)
    - [`environment`](#environment)
    - [`allow-no-subscriptions`](#allow-no-subscriptions)
    - [`audience`](#audience)
    - [`refresh-federated-token`](#refresh-federated-token)
    - [`auth-type`](#auth-type)
    - [`max-context-population`](#max-context-population)
  - [Workflow Examples](#workflow-examples)
    - [Login With OpenID Connect (OIDC) \[Recommended\]](#login-with-openid-connect-oidc-recommended)
      - [Immutable subject claims](#immutable-subject-claims)
    - [Login With a Service Principal Secret](#login-with-a-service-principal-secret)
    - [Login With System-assigned Managed Identity](#login-with-system-assigned-managed-identity)
    - [Login With User-assigned Managed Identity](#login-with-user-assigned-managed-identity)
    - [Login to Azure US Government cloud](#login-to-azure-us-government-cloud)
    - [Login to Azure Stack Hub](#login-to-azure-stack-hub)
    - [Login without subscription](#login-without-subscription)
    - [Enable/Disable the cleanup steps](#enabledisable-the-cleanup-steps)
  - [Troubleshooting](#troubleshooting)
    - [OIDC login fails with `AADSTS700213` / `AADSTS7002138` (no matching federated identity record)](#oidc-login-fails-with-aadsts700213--aadsts7002138-no-matching-federated-identity-record)
    - [`AADSTS700024` in long-running jobs](#aadsts700024-in-long-running-jobs)
    - [`AADSTS7000216` after enabling `refresh-federated-token`](#aadsts7000216-after-enabling-refresh-federated-token)
    - [`--federated-credential-provider github` can't find `ACTIONS_ID_TOKEN_REQUEST_URL`](#--federated-credential-provider-github-cant-find-actions_id_token_request_url)
  - [Security hardening](#security-hardening)
    - [Don't share self-hosted runner hosts](#dont-share-self-hosted-runner-hosts)
    - [If you must share a host](#if-you-must-share-a-host)
    - [Limit the impact of an exposed credential](#limit-the-impact-of-an-exposed-credential)
  - [Azure CLI dependency](#azure-cli-dependency)
  - [Reference](#reference)
    - [GitHub Action](#github-action)
    - [GitHub Actions for deploying to Azure](#github-actions-for-deploying-to-azure)
    - [Azure CLI Action](#azure-cli-action)
    - [Azure PowerShell Action](#azure-powershell-action)
  - [Contributing](#contributing)

With the [Azure Login Action](https://github.com/Azure/login), you can login to Azure and run [Azure CLI](https://learn.microsoft.com/cli/azure/) and [Azure PowerShell](https://learn.microsoft.com/powershell/azure) scripts.

Azure Login Action supports different ways of authentication with Azure.

- Login with OpenID Connect (OIDC)
- Login with a Service Principal Secret
- Login with System-assigned Managed Identity
- Login with User-assigned Managed Identity

**We recommend using OIDC based authentication for increased security.**

> [!WARNING]
> By default, the output of Azure CLI commands is printed to the stdout stream. Without redirecting the stdout stream, contents in it will be stored in the build log of the action. Configure Azure CLI to _not_ show output in the console screen or print in the log by setting the environment variable `AZURE_CORE_OUTPUT` to `none`. If you need the output of a specific command, override the default setting using the argument `--output` with your format of choice. For more information on output options with the Azure CLI, see [Format output](https://learn.microsoft.com/cli/azure/format-output-azure-cli).

** **

> [!WARNING]
> Avoid using managed identity login on self-hosted runners in public repositories. Managed identities enable secure authentication with Azure resources and obtain Microsoft Entra ID tokens without the need for explicit credential management. Any user can open pull requests against your repository and access your self-hosted runners without credentials. See more details in [self-hosted runner security](https://docs.github.com/en/actions/reference/security/secure-use#hardening-for-self-hosted-runners).

** **

> [!WARNING]
> Only pass values from `${{ secrets.* }}` into `client-id`, `tenant-id`, `subscription-id`, and `creds`. Do not pipe values from `${{ github.event.* }}` (pull request titles, issue comments, `workflow_dispatch` inputs, branch names, etc.) into these inputs. Untrusted values in these fields can allow attackers to influence the Azure identity the action logs in as.

** **

> [!WARNING]
> Only set `enable-AzPSSession: true` if your workflow runs Azure PowerShell (`Az.*`) cmdlets. If your workflow only uses the Azure CLI (`az ...`), leave `enable-AzPSSession` unset (the default is `false`). Enabling it launches an additional PowerShell login step that is unnecessary for CLI-only workflows.

## Supported Versions

Azure Login follows a major-version support model.

| Version | Status |
| --- | --- |
| v3 | Supported |
| v2 | Maintenance mode (security fixes only) |
| v1 | End of Life (EOL) |

New features are released only to supported versions. Security fixes are released to supported versions and versions in maintenance mode.

Customers are strongly encouraged to use the latest v3 release.

## Version Selection

GitHub Actions users can reference Azure Login using several forms.

### Major-version tag

```yaml
uses: azure/login@v3
```

Receives compatible updates, including security fixes, released to the referenced major version.

### Exact version tag

```yaml
uses: azure/login@v2.4.0
```

Remains pinned to that specific release and does not automatically receive future fixes or updates.

### Branch reference

> [!WARNING]
> Branch references such as `uses: azure/login@master` are **not** supported for consumption. The action's compiled output (`lib/`) is not committed to `master`; it is built and published only to release tags and `releases/*` branches, so referencing a branch will fail to run. Use a major-version tag, an exact version tag, or a full-length commit SHA instead.

### Commit SHA

```yaml
uses: azure/login@<full-length-commit-sha>
```

Remains pinned to that commit and does not automatically receive future fixes or updates.

## Security Updates

Security fixes are released to supported versions and versions in maintenance mode. Customers using exact version tags or commit SHA references must explicitly upgrade to a patched release to receive security fixes.

```yaml
# Automatically receives future v3 security updates
uses: azure/login@v3

# Does not automatically receive future updates
uses: azure/login@v2.4.0
```

Customers using v1 should migrate to v3. End-of-life releases no longer receive updates or security fixes.

## Release integrity

Azure Login publishes **immutable releases**. Once a release is published, its tag-to-commit binding and built artifacts are frozen and cannot be changed after the fact.

- **Exact version tags are frozen.** A version tag such as `v3.0.2` always points at the same commit and the same compiled output. It is never moved, retargeted, or deleted.
- **Built artifacts live on release refs, not `master`.** The compiled action (`lib/`) is committed to each release's `releases/*` branch and version tag. `master` holds source only and is not runnable as an action (see [Branch reference](#branch-reference)).
- **The major-version tag floats forward.** `v3` is the one deliberately movable pointer: each new v3 release advances `v3` to the latest v3 patch, so `uses: azure/login@v3` receives compatible updates. `v3` only ever advances to a published, immutable release commit.

Because published releases are immutable, referencing an exact version tag or a full-length commit SHA gives a reproducible, tamper-evident dependency. Pinning to a full-length commit SHA is recommended for supply-chain hardening:

```yaml
uses: azure/login@<full-length-commit-sha> # v3.0.2
```

## Input Parameters

|Parameter Name|Required?|Type|Default Value|Description|
|---|---|---|---|---|
|client-id|false|UUID||the client id of a service principal or a user-assigned managed identity|
|subscription-id|false|UUID||the login subscription id|
|tenant-id|false|UUID||the login tenant id|
|creds|false|string||a json string for login with an Azure service principal|
|enable-AzPSSession|false|boolean|false|if Azure PowerShell login is enabled|
|environment|false|string|azurecloud|the Azure Cloud environment. For cloud environments other than the public cloud, the `audience` will also need to be updated.|
|allow-no-subscriptions|false|boolean|false|if login without subscription is allowed|
|audience|false|string|api://AzureADTokenExchange|the audience to get the JWT ID token from GitHub OIDC provider|
|refresh-federated-token|false|boolean|false|if Azure CLI requests a new GitHub OIDC ID token whenever it needs one, instead of reusing the one from login|
|auth-type|false|string|SERVICE_PRINCIPAL|the auth type|
|max-context-population|false|integer||only used when `enable-AzPSSession` is `true`; overrides the Azure PowerShell `MaxContextPopulation`. Defaults to the Azure PowerShell default of 25 when unset.|
|mask-client-id|false|boolean|true|if the `client-id` value is masked in workflow logs|

### `client-id`

The input parameter `client-id` specifies the login client id. It could be the client id of a service principal or a user-assigned managed identity.

It's used in login with OpenID Connect (OIDC) and user-assigned managed identity.

It's better to create a GitHub Action secret for this parameter when using it. Refer to [Using secrets in GitHub Actions](https://docs.github.com/actions/security-guides/using-secrets-in-github-actions).

Refer to [Login With OpenID Connect (OIDC)](#login-with-openid-connect-oidc-recommended) and [Login With User-assigned Managed Identity](#login-with-user-assigned-managed-identity) for its usage.

> [!NOTE]
> By default the action registers the `client-id` value as a secret (via `core.setSecret`) so it is masked in workflow logs. Some enterprises treat the client ID as sensitive, and masking also prevents it from being printed accidentally, which matters in public repositories. `tenant-id` and `subscription-id` are not masked. Set [`mask-client-id`](#mask-client-id) to `false` to opt out of the masking.

### `mask-client-id`

_Available in `azure/login@v3`._

The input parameter `mask-client-id` controls whether the login client id is registered as a secret and masked in the workflow logs. It defaults to `true`.

Set it to `false` when the client id is not treated as sensitive and masking gets in the way, for example when the same value appears in log output or command results that you need to read.

The client-id is effectively a username: it is low sensitivity on its own, and only useful to an attacker who already holds the client secret or certificate. Disabling masking is therefore reasonable when the value is treated as configuration rather than as a secret.

```yaml
  - name: Azure login
    uses: azure/login@v3
    with:
      tenant-id: ${{ vars.AZURE_TENANT_ID }}
      subscription-id: ${{ vars.AZURE_SUBSCRIPTION_ID }}
      client-id: ${{ vars.AZURE_CLIENT_ID }}
      mask-client-id: false
```

> [!NOTE]
> The value is only unmasked when it is not a GitHub Action secret. A value passed from `${{ secrets.* }}` is still masked by GitHub itself, regardless of this input.

### `subscription-id`

The input parameter `subscription-id` specifies the login subscription id.

It's used in login with OpenID Connect (OIDC) and managed identity.

It's better to create a GitHub Action secret for this parameter when using it. Refer to [Using secrets in GitHub Actions](https://docs.github.com/actions/security-guides/using-secrets-in-github-actions).

Refer to [Login With OpenID Connect (OIDC)](#login-with-openid-connect-oidc-recommended), [Login With System-assigned Managed Identity](#login-with-system-assigned-managed-identity) and [Login With User-assigned Managed Identity](#login-with-user-assigned-managed-identity) for its usage.

### `tenant-id`

The input parameter `tenant-id` specifies the login tenant id.

It's used in login with OpenID Connect (OIDC) and managed identity.

It's better to create a GitHub Action secret for this parameter when using it. Refer to [Using secrets in GitHub Actions](https://docs.github.com/actions/security-guides/using-secrets-in-github-actions).

Refer to [Login With OpenID Connect (OIDC)](#login-with-openid-connect-oidc-recommended), [Login With System-assigned Managed Identity](#login-with-system-assigned-managed-identity) and [Login With User-assigned Managed Identity](#login-with-user-assigned-managed-identity) for its usage.

### `creds`

> [!NOTE]
>
> If one of `client-id` and `subscription-id` and `tenant-id` is set, `creds` will be ignored.

The value of input parameter `creds` is a string in json format, including the following values:

```json
{
    "clientSecret":  "******",
    "subscriptionId":  "******",
    "tenantId":  "******",
    "clientId":  "******"
}
```

It's used in login with an Azure service principal.

It's better to create a GitHub Action secret for this parameter when using it. Refer to [Using secrets in GitHub Actions](https://docs.github.com/actions/security-guides/using-secrets-in-github-actions).

Refer to [Login With a Service Principal Secret](#login-with-a-service-principal-secret) for its usage.

### `enable-AzPSSession`

By default, Azure Login Action only logs in with the Azure CLI. To log in with the Azure PowerShell module, set `enable-AzPSSession` to true.

Refer to [Login With OpenID Connect (OIDC)](#login-with-openid-connect-oidc-recommended) for its usage.

### `environment`

By default, Azure Login Action connects to the Azure Public Cloud (`AzureCloud`).

To login to one of the Azure Government clouds or Azure Stack, set `environment` to one of the supported values `AzureUSGovernment` or `AzureChinaCloud` or `AzureGermanCloud` or `AzureStack`.

The default [`audience`](#audience) for each of these clouds is different and will also need to be set if using anything other than the public environment.

Refer to [Login to Azure US Government cloud](#login-to-azure-us-government-cloud) for its usage.

### `allow-no-subscriptions`

By default, Azure Login Action requires a `subscription-id`. To login to Azure tenants without any subscriptions, set `allow-no-subscriptions` to true.

Refer to [Login without subscription](#login-without-subscription) for its usage.

### `audience`

Azure Login Action gets the JWT ID token from GitHub OIDC provider when login with OIDC. The default `audience` is `api://AzureADTokenExchange`. Users can specify a custom `audience`.

### `refresh-federated-token`

Use this for jobs that run Azure CLI for longer than about an hour.

By default, the action logs in to Azure CLI with a single GitHub OIDC ID token, which expires after a few minutes. Azure CLI's Microsoft Entra access token lasts about an hour. After that, Azure CLI can't get a new one, and commands fail with `AADSTS700024: Client assertion is not within its valid time range`.

With `refresh-federated-token: true`, the action runs `az login --federated-credential-provider github`. Azure CLI then requests a new GitHub OIDC ID token whenever it needs one, for the rest of the job. No GitHub OIDC ID token is saved to disk.

```yaml
permissions:
  id-token: write
  contents: read

steps:
  - name: Azure login
    uses: azure/login@v3
    with:
      client-id: ${{ vars.AZURE_CLIENT_ID }}
      tenant-id: ${{ vars.AZURE_TENANT_ID }}
      subscription-id: ${{ vars.AZURE_SUBSCRIPTION_ID }}
      refresh-federated-token: true
```

**Requirements**

- OIDC login with `client-id` and `tenant-id`. Not `creds`, a client secret or a managed identity.
- `environment: azurecloud` and the default `audience`.
- The `id-token: write` permission.
- Azure CLI 2.95.0 or later **in every step that uses Azure CLI**:
  - If the runner's version is older, the login step fails.
  - The action can't check later steps. An older version there fails with [`AADSTS7000216`](#aadsts7000216-after-enabling-refresh-federated-token).

**Containers.** [Azure CLI Action](https://github.com/Azure/cli) shares the login with its container automatically. If you set its `azcliversion`, use 2.95.0 or later. For your own containers, mount the Azure CLI config folder and pass two environment variables:

```bash
docker run -v "$HOME/.azure:/root/.azure" -e ACTIONS_ID_TOKEN_REQUEST_URL -e ACTIONS_ID_TOKEN_REQUEST_TOKEN <image> az ...
```

**Azure PowerShell** isn't covered. With `enable-AzPSSession: true`, Azure PowerShell can still fail with `AADSTS700024` in long jobs.

**Self-hosted runners that keep state between jobs.** The saved login doesn't expire. If you turn off the [cleanup step](#enabledisable-the-cleanup-steps) with `AZURE_LOGIN_POST_CLEANUP: false`, later jobs on the runner that have the `id-token: write` permission can keep using it, as long as the app's federated credential trusts them, for example later runs of the same workflow. Leave cleanup on.

### `auth-type`

The input parameter `auth-type` specifies the type of authentication. The default value is `SERVICE_PRINCIPAL`. Users can specify it as `IDENTITY` for login with Managed Identity.

Refer to [Login With System-assigned Managed Identity](#login-with-system-assigned-managed-identity) and [Login With User-assigned Managed Identity](#login-with-user-assigned-managed-identity) for its usage.

### `max-context-population`

_Available in `azure/login@v3`._

The input parameter `max-context-population` is only used when [`enable-AzPSSession`](#enable-azpssession) is `true`. It overrides the Azure PowerShell `MaxContextPopulation` value that `Connect-AzAccount` uses, which controls how many subscription contexts are loaded into the session.

Azure PowerShell loads a maximum of 25 subscription contexts by default. When the identity has access to more than 25 subscriptions, only a subset is loaded, so commands that enumerate or target subscriptions outside that subset may behave inconsistently. Set `max-context-population` to `-1` to load all subscriptions, or to a positive integer (1 to 2147483647) to load a specific number. When it is unset, the Azure PowerShell default of 25 applies and behavior is unchanged.

```yaml
  - name: Azure login
    uses: azure/login@v3
    with:
      client-id: ${{ vars.AZURE_CLIENT_ID }}
      tenant-id: ${{ vars.AZURE_TENANT_ID }}
      subscription-id: ${{ vars.AZURE_SUBSCRIPTION_ID }}
      enable-AzPSSession: true
      max-context-population: -1
```

> [!NOTE]
> Loading all subscription contexts with `-1` makes `Connect-AzAccount` slower when the identity can access a large number of subscriptions, because every subscription is enumerated during login. Set it only when your workflow needs contexts beyond the default 25.

## Workflow Examples

### Login With OpenID Connect (OIDC) [Recommended]

> [!NOTE]
>
> - Ensure the CLI version is 2.30 or above to support login with OIDC.
> - By default, Azure access tokens issued during OIDC based login could have limited validity. Azure access token issued by Service Principal is expected to have an expiration of 1 hour by default. And with Managed Identities, it would be 24 hours. This expiration time is further configurable in Azure. Refer to [access-token lifetime](https://learn.microsoft.com/azure/active-directory/develop/access-tokens#access-token-lifetime) for more details.

Before you use Azure Login Action with OIDC, you need to configure a federated identity credential on a service principal or a managed identity.

- Prepare a service principal for Login with OIDC
  - [Create a service principal and assign a role to it](https://learn.microsoft.com/entra/identity-platform/howto-create-service-principal-portal)
  - [Configure a federated identity credential on an service principal](https://learn.microsoft.com/entra/workload-id/workload-identity-federation-create-trust?pivots=identity-wif-apps-methods-azp#github-actions)
- Prepare a user-assigned managed identity for Login with OIDC
  - [Create a user-assigned managed identity and assign a role to it](https://learn.microsoft.com/entra/identity/managed-identities-azure-resources/how-manage-user-assigned-managed-identities?pivots=identity-mi-methods-azp#create-a-user-assigned-managed-identity)
  - [Configure a federated identity credential on a user-assigned managed identity](https://learn.microsoft.com/entra/workload-id/workload-identity-federation-create-trust-user-assigned-managed-identity?pivots=identity-wif-mi-methods-azp#github-actions-deploying-azure-resources)

After it, create GitHub Action secrets for following values: (Refer to [Using secrets in GitHub Actions](https://docs.github.com/actions/security-guides/using-secrets-in-github-actions).)

- AZURE_CLIENT_ID: the service principal client ID or user-assigned managed identity client ID
- AZURE_SUBSCRIPTION_ID: the subscription ID
- AZURE_TENANT_ID: the tenant ID

Now you can try the workflow to login with OIDC.

> [!NOTE]
>
> In GitHub workflow, you should set `permissions:` with `id-token: write` at workflow level or job level based on whether the OIDC token is allowed be generated for all Jobs or a specific Job.

- **The workflow sample to only run Azure CLI**

```yaml
# File: .github/workflows/workflow.yml

name: Run Azure Login with OIDC
on: [push]

permissions:
  id-token: write
  contents: read
jobs:
  build-and-deploy:
    runs-on: ubuntu-latest
    steps:
      - name: Azure login
        uses: azure/login@v3
        with:
          client-id: ${{ secrets.AZURE_CLIENT_ID }}
          tenant-id: ${{ secrets.AZURE_TENANT_ID }}
          subscription-id: ${{ secrets.AZURE_SUBSCRIPTION_ID }}

      - name: Azure CLI script
        uses: azure/cli@v2
        with:
          azcliversion: latest
          inlineScript: |
            az account show
```

- **The workflow sample to run both Azure CLI and Azure PowerShell**

```yaml
# File: .github/workflows/workflow.yml

name: Run Azure Login with OIDC
on: [push]

permissions:
  id-token: write
  contents: read
jobs:
  build-and-deploy:
    runs-on: ubuntu-latest
    steps:
      - name: Azure login
        uses: azure/login@v3
        with:
          client-id: ${{ secrets.AZURE_CLIENT_ID }}
          tenant-id: ${{ secrets.AZURE_TENANT_ID }}
          subscription-id: ${{ secrets.AZURE_SUBSCRIPTION_ID }}
          enable-AzPSSession: true

      - name: Azure CLI script
        uses: azure/cli@v2
        with:
          azcliversion: latest
          inlineScript: |
            az account show

      - name: Azure PowerShell script
        uses: azure/powershell@v3
        with:
          azPSVersion: "latest"
          inlineScript: |
            Get-AzContext
```

#### Immutable subject claims

GitHub's [immutable OIDC subject claims](https://github.blog/changelog/2026-04-23-immutable-subject-claims-for-github-actions-oidc-tokens/) append the numeric owner and repository IDs to their names in the subject (`sub`), helping prevent another repository from gaining access if those names are reused. For example, `repo:octo-org/octo-repo:ref:refs/heads/main` becomes `repo:octo-org@123456/octo-repo@456789:ref:refs/heads/main`.

Both sides must use the same subject format:

1. **Azure:** Create a federated identity credential on your app registration or user-assigned managed identity with the immutable subject, including the correct owner/repository IDs and branch, tag, or environment. Keep the existing credential during migration.
2. **GitHub:** Enable immutable subject claims in the repository or organization OIDC settings (UI or REST API). Repositories created, renamed, or transferred after July 15, 2026 use this format automatically; other existing repositories must opt in. This feature is not available on GitHub Enterprise Server.

Run the workflow to verify login succeeds, then remove the old name-based credential. No additional Azure Login Action input is required. See [GitHub's immutable subject claims reference](https://docs.github.com/actions/reference/security/oidc#immutable-subject-claims) and [Microsoft Entra's migration guide](https://learn.microsoft.com/entra/workload-id/workload-identities-github-immutable-subjects) for detailed setup and migration steps.

### Login With a Service Principal Secret

> [!WARNING]
> We recommend [OIDC](#login-with-openid-connect-oidc-recommended) instead of a client secret. If you use a client secret on a self-hosted Linux runner shared with other users or runners, read [Security hardening](#security-hardening) first.

Before you login a service principal secret, you need to prepare a service principal with a secret.

- [Create a service principal and assign a role to it](https://learn.microsoft.com/entra/identity-platform/howto-create-service-principal-portal)
- [Create a new service principal client secret](https://learn.microsoft.com/entra/identity-platform/howto-create-service-principal-portal#option-3-create-a-new-client-secret)

After it, create a GitHub Action secret `AZURE_CREDENTIALS` with the value like below: (Refer to [Using secrets in GitHub Actions](https://docs.github.com/actions/security-guides/using-secrets-in-github-actions).)

```json
{
    "clientSecret":  "******",
    "subscriptionId":  "******",
    "tenantId":  "******",
    "clientId":  "******"
}
```

- clientSecret: the service principal client secret
- subscriptionId: the subscription ID
- tenantId: the tenant ID
- clientId: the service principal client ID

Now you can try the workflow to login with a service principal secret.

- **The workflow sample to only run Azure CLI**

```yaml
# File: .github/workflows/workflow.yml

on: [push]

name: Run Azure Login With a Service Principal Secret

jobs:

  build-and-deploy:
    runs-on: ubuntu-latest
    steps:

    - uses: azure/login@v3
      with:
        creds: ${{ secrets.AZURE_CREDENTIALS }}

    - name: Azure CLI script
      uses: azure/cli@v2
      with:
        azcliversion: latest
        inlineScript: |
          az account show
```

- **The workflow sample to run both Azure CLI and Azure PowerShell**

```yaml
# File: .github/workflows/workflow.yml

on: [push]

name: Run Azure Login With a Service Principal Secret

jobs:

  build-and-deploy:
    runs-on: ubuntu-latest
    steps:

    - uses: azure/login@v3
      with:
        creds: ${{ secrets.AZURE_CREDENTIALS }}
        enable-AzPSSession: true

    - name: Azure CLI script
      uses: azure/cli@v2
      with:
        azcliversion: latest
        inlineScript: |
          az account show

    - name: Azure PowerShell script
      uses: azure/powershell@v3
      with:
        azPSVersion: "latest"
        inlineScript: |
          Get-AzWebApp
```

If you want to pass subscription ID, tenant ID, client ID, and client secret as individual parameters instead of bundling them in a single JSON object to address the [security concerns](https://docs.github.com/actions/security-guides/encrypted-secrets), below snippet can help with the same.

```yaml
  - uses: azure/login@v3
    with:
      creds: '{"clientId":"${{ secrets.AZURE_CLIENT_ID }}","clientSecret":"${{ secrets.AZURE_CLIENT_SECRET }}","subscriptionId":"${{ secrets.AZURE_SUBSCRIPTION_ID }}","tenantId":"${{ secrets.AZURE_TENANT_ID }}"}'
```

### Login With System-assigned Managed Identity

> [!NOTE]
>
> "Login With System-assigned Managed Identity" is only supported on GitHub self-hosted runners and the self-hosted runners need to be hosted by Azure virtual machines.

Before you login with system-assigned managed identity, you need to create an Azure virtual machine to host the GitHub self-hosted runner.

- Create an Azure virtual machine
  - [Create a Windows virtual machine](https://learn.microsoft.com/azure/virtual-machines/windows/quick-create-portal)
  - [Create a Linux virtual machine](https://learn.microsoft.com/azure/virtual-machines/linux/quick-create-portal?tabs=ubuntu)
- [Configure system-assigned managed identity on the Azure virtual machine](https://learn.microsoft.com/entra/identity/managed-identities-azure-resources/qs-configure-portal-windows-vm#system-assigned-managed-identity)
- Install required softwares on the Azure virtual machine
  - [Install PowerShell](https://learn.microsoft.com/powershell/scripting/install/installing-powershell)
  - [Install Azure CLI](https://learn.microsoft.com/cli/azure/install-azure-cli)
    - If you want to run Azure CLI Action, [Install Docker](https://docs.docker.com/engine/install/).
  - [Install Azure PowerShell](https://learn.microsoft.com/powershell/azure/install-azure-powershell)
- [Configure the Azure virtual machine as a GitHub self-hosted runner](https://docs.github.com/actions/hosting-your-own-runners/managing-self-hosted-runners/adding-self-hosted-runners)

After it, create GitHub Action secrets for following values: (Refer to [Using secrets in GitHub Actions](https://docs.github.com/actions/security-guides/using-secrets-in-github-actions).)

- AZURE_SUBSCRIPTION_ID: the Subscription ID
- AZURE_TENANT_ID: the Tenant ID

Now you can try the workflow to login with system-assigned managed identity.

- **The workflow sample to run both Azure CLI and Azure PowerShell**

```yaml
# File: .github/workflows/workflow.yml

name: Run Azure Login with System-assigned Managed Identity
on: [push]

jobs:
  build-and-deploy:
    runs-on: self-hosted
    steps:
      - name: Azure login
        uses: azure/login@v3
        with:
          auth-type: IDENTITY
          tenant-id: ${{ secrets.AZURE_TENANT_ID }}
          subscription-id: ${{ secrets.AZURE_SUBSCRIPTION_ID }}
          enable-AzPSSession: true

      # Azure CLI Action only supports linux self-hosted runners for now.
      # If you want to execute the Azure CLI script on a windows self-hosted runner, you can execute it directly in `run`.
      - name: Azure CLI script
        uses: azure/cli@v2
        with:
          azcliversion: latest
          inlineScript: |
            az account show

      - name: Azure PowerShell script
        uses: azure/powershell@v3
        with:
          azPSVersion: "latest"
          inlineScript: |
            Get-AzContext
            Get-AzResourceGroup
```

### Login With User-assigned Managed Identity

> [!NOTE]
>
> "Login With User-assigned Managed Identity" is only supported on GitHub self-hosted runners and the self-hosted runners need to be hosted by Azure virtual machines.

Before you login with User-assigned managed identity, you need to create an Azure virtual machine to host the GitHub self-hosted runner.

- Create an Azure virtual machine
  - [Create a Windows virtual machine](https://learn.microsoft.com/azure/virtual-machines/windows/quick-create-portal)
  - [Create a Linux virtual machine](https://learn.microsoft.com/azure/virtual-machines/linux/quick-create-portal?tabs=ubuntu)
- [Create a user-assigned managed identity and assign a role to it](https://learn.microsoft.com/entra/identity/managed-identities-azure-resources/how-manage-user-assigned-managed-identities?pivots=identity-mi-methods-azp#create-a-user-assigned-managed-identity)
- [Configure user-assigned managed identity on the Azure virtual machine](https://learn.microsoft.com/entra/identity/managed-identities-azure-resources/qs-configure-portal-windows-vm#user-assigned-managed-identity)
- Install required softwares on the Azure virtual machine
  - [Install PowerShell](https://learn.microsoft.com/powershell/scripting/install/installing-powershell)
  - [Install Azure CLI](https://learn.microsoft.com/cli/azure/install-azure-cli)
    - If you want to run Azure CLI Action, [Install Docker](https://docs.docker.com/engine/install/).
  - [Install Azure PowerShell](https://learn.microsoft.com/powershell/azure/install-azure-powershell)
- [Configure the Azure virtual machine as a GitHub self-hosted runner](https://docs.github.com/actions/hosting-your-own-runners/managing-self-hosted-runners/adding-self-hosted-runners)

After it, create GitHub Action secrets for following values: (Refer to [Using secrets in GitHub Actions](https://docs.github.com/actions/security-guides/using-secrets-in-github-actions).)

- AZURE_CLIENT_ID: the user-assigned managed identity client ID
- AZURE_SUBSCRIPTION_ID: the subscription ID
- AZURE_TENANT_ID: the tenant ID

Now you can try the workflow to login with user-assigned managed identity.

- **The workflow sample to run both Azure CLI and Azure PowerShell**

```yaml
# File: .github/workflows/workflow.yml

name: Run Azure Login with User-assigned Managed Identity
on: [push]

jobs:
  build-and-deploy:
    runs-on: self-hosted
    steps:
      - name: Azure login
        uses: azure/login@v3
        with:
          auth-type: IDENTITY
          client-id: ${{ secrets.AZURE_CLIENT_ID }}
          tenant-id: ${{ secrets.AZURE_TENANT_ID }}
          subscription-id: ${{ secrets.AZURE_SUBSCRIPTION_ID }}
          enable-AzPSSession: true

      # Azure CLI Action only supports linux self-hosted runners for now.
      # If you want to execute the Azure CLI script on a windows self-hosted runner, you can execute it directly in `run`.
      - name: Azure CLI script
        uses: azure/cli@v2
        with:
          azcliversion: latest
          inlineScript: |
            az account show

      - name: Azure PowerShell script
        uses: azure/powershell@v3
        with:
          azPSVersion: "latest"
          inlineScript: |
            Get-AzContext
```

### Login to Azure US Government cloud

```yaml
# File: .github/workflows/workflow.yml

on: [push]

name: Login to Azure US Government cloud

jobs:

  build-and-deploy:
    runs-on: ubuntu-latest
    steps:

    - uses: azure/login@v3
      with:
        creds: ${{ secrets.AZURE_CREDENTIALS }}
        environment: 'AzureUSGovernment'
        enable-AzPSSession: true
```

### Login to Azure Stack Hub

> [!NOTE]
> Azure CLI versions newer than 2.66.x no longer support Azure Stack Hub. To use `environment: 'AzureStack'`, pin Azure CLI to 2.66.x (LTS), for example via the [Azure CLI action](https://github.com/Azure/cli) with `azcliversion: 2.66.0`. See the [Azure CLI notice for Azure Stack Hub customers](https://learn.microsoft.com/cli/azure/whats-new-overview?view=azure-cli-latest#important-notice-for-azure-stack-hub-customers).

```yaml
# File: .github/workflows/workflow.yml

on: [push]

name: Login to Azure Stack Hub cloud

jobs:

  build-and-deploy:
    runs-on: ubuntu-latest
    steps:

    - uses: azure/login@v3
      with:
        creds: ${{ secrets.AZURE_CREDENTIALS }}
        environment: 'AzureStack'
        enable-AzPSSession: true
```

Refer to the [Azure Stack Hub Login Action Tutorial](https://learn.microsoft.com/azure-stack/user/ci-cd-github-action-login-cli) for more detailed instructions.

### Login without subscription

Capability has been added to support access to tenants without subscriptions for both OIDC and non-OIDC. This can be useful to run tenant level commands, such as `az ad`. The action accepts an optional parameter `allow-no-subscriptions` which is `false` by default.

```yaml
# File: .github/workflows/workflow.yml

on: [push]

name: Run Azure Login without subscription

jobs:

  build-and-deploy:
    runs-on: ubuntu-latest
    steps:

    - name: Azure Login
      uses: azure/login@v3
      with:
        client-id: ${{ secrets.AZURE_CLIENT_ID }}
        tenant-id: ${{ secrets.AZURE_TENANT_ID }}
        allow-no-subscriptions: true
        enable-AzPSSession: true

    - name: Azure CLI script
      uses: azure/cli@v2
      with:
        azcliversion: latest
        inlineScript: |
          az account show

    - name: Run Azure PowerShell
      uses: azure/powershell@v3
      with:
        azPSVersion: "latest"
        inlineScript: |
          Get-AzContext
```

### Enable/Disable the cleanup steps

In Azure Login Action, "cleanup" means cleaning up the login context. For security reasons, we recommend users run cleanup every time. But in some scenarios, users need flexible control over cleanup.

Referring to [`runs` for JavaScript actions](https://docs.github.com/actions/sharing-automations/creating-actions/metadata-syntax-for-github-actions#runs-for-javascript-actions), there are 3 steps in an action: `pre:`, `main:` and `post:`. Azure Login Action only implement 2 steps: `main:` and `post:`.

There are 2 "cleanup" steps in Azure Login Action:

- cleanup in `main:`
  - It's **disabled** by default.
  - Users can enable it by setting an env variable `AZURE_LOGIN_PRE_CLEANUP` to `true`.
- cleanup in `post:`
  - It's **enabled** by default.
  - Users can disable it by setting an env variable `AZURE_LOGIN_POST_CLEANUP` to `false`.

Azure Login Action use env variables to enable or disable cleanup steps. In GitHub Actions, there are three valid scopes for env variables.

- [env](https://docs.github.com/actions/writing-workflows/workflow-syntax-for-github-actions#env)
  - valid for all jobs in this workflow.
- [jobs.<job_id>.env](https://docs.github.com/en/actions/writing-workflows/workflow-syntax-for-github-actions#jobsjob_idenv)
  - valid for all the steps in the job.
- [jobs.<job_id>.steps[*].env](https://docs.github.com/en/actions/writing-workflows/workflow-syntax-for-github-actions#jobsjob_idstepsenv)
  - only valid for the step in a job.

We set `jobs.<job_id>.steps[*].env` for example. Users can set `env` or `jobs.<job_id>.env` for a wider scope.

```yaml
# File: .github/workflows/workflow.yml

on: [push]

name: Cleanup examples for Multiple Azure Login

jobs:

  deploy:
    runs-on: ubuntu-latest
    steps:

    # enable cleanup for the 1st Azure Login
    - name: Azure Login
      uses: azure/login@v3
      env:
        AZURE_LOGIN_PRE_CLEANUP: true
        AZURE_LOGIN_POST_CLEANUP: true
      with:
        client-id: ${{ secrets.AZURE_CLIENT_ID }}
        tenant-id: ${{ secrets.AZURE_TENANT_ID }}
        subscription-id: ${{ secrets.AZURE_SUBSCRIPTION_ID }}
        enable-AzPSSession: true    

    # run some actions

    # disable cleanup for all other Azure Login
    - name: Azure Login 2
      uses: azure/login@v3
      env:
        AZURE_LOGIN_PRE_CLEANUP: false
        AZURE_LOGIN_POST_CLEANUP: false
      with:
        client-id: ${{ secrets.AZURE_CLIENT_ID_2 }}
        tenant-id: ${{ secrets.AZURE_TENANT_ID_2 }}
        subscription-id: ${{ secrets.AZURE_SUBSCRIPTION_ID_2 }}
        enable-AzPSSession: true   

    # run other actions

    # disable cleanup for all other Azure Login
    - name: Azure Login 3
      uses: azure/login@v3
      env:
        AZURE_LOGIN_PRE_CLEANUP: false
        AZURE_LOGIN_POST_CLEANUP: false
      with:
        client-id: ${{ secrets.AZURE_CLIENT_ID_3 }}
        tenant-id: ${{ secrets.AZURE_TENANT_ID_3 }}
        subscription-id: ${{ secrets.AZURE_SUBSCRIPTION_ID_3 }}
        enable-AzPSSession: true   

    # run other actions
```

```yaml
# File: .github/workflows/workflow.yml

on: [push]

name: Disable cleanup for GitHub Hosted Runners

jobs:

  deploy:
    runs-on: [ubuntu-latest, self-hosted]
    steps:

    - name: Azure Login
      uses: azure/login@v3
      env:
        AZURE_LOGIN_PRE_CLEANUP: ${{ startsWith(runner.name, 'GitHub Actions') }}
        AZURE_LOGIN_POST_CLEANUP: ${{ startsWith(runner.name, 'GitHub Actions') }}
      with:
        client-id: ${{ secrets.AZURE_CLIENT_ID }}
        tenant-id: ${{ secrets.AZURE_TENANT_ID }}
        subscription-id: ${{ secrets.AZURE_SUBSCRIPTION_ID }}
        enable-AzPSSession: true    

    # run some actions

```

## Troubleshooting

### OIDC login fails with `AADSTS700213` / `AADSTS7002138` (no matching federated identity record)

When logging in with OIDC, the login may fail with an error similar to:

```text
Error: AADSTS700213: No matching federated identity record found for presented assertion subject 'repo:<org>/<repo>:environment:production'.
```

or:

```text
Error: AADSTS7002138: No matching federated identity record found for presented assertion subject 'repo:<org>/<repo>:ref:refs/heads/main'. The subject matches with case-insensitive comparison, but not with case-sensitive comparison.
```

This means Microsoft Entra ID could not find a federated identity credential whose **Subject** exactly matches the subject in the OIDC token that GitHub presented. The token's subject is shown in the run log under `Federated token details` as `subject claim`. Two common causes:

- **Case mismatch.** Federated credential subjects are matched **case-sensitively**. If your organization, repository, branch, or environment name uses uppercase characters (for example `repo:My-Org/My-Repo`), the federated credential Subject must use the exact same casing as the `subject claim` in the run log.
- **Immutable subject claims enabled on Azure but not GitHub.** An Azure federated identity credential whose Subject includes GitHub owner/repository IDs uses the form `repo:<org>@<org-id>/<repo>@<repo-id>:<entity>:<value>`. If GitHub still uses the name-based subject `repo:<org>/<repo>:<entity>:<value>`, the subjects will not match. Choose one of these solutions:
  1. **Recommended:** Enable immutable subject claims on GitHub and configure the matching Azure credential as described in [Immutable subject claims](#immutable-subject-claims).
  2. To keep GitHub's name-based format, edit the Azure federated identity credential's Subject to **remove** the owner/repository IDs so it matches the token exactly.

In both cases, set the federated credential Subject to exactly match the `subject claim` shown in your run's `Federated token details`. See [Configure a federated identity credential](https://learn.microsoft.com/entra/workload-id/workload-identity-federation-create-trust?pivots=identity-wif-apps-methods-azp#github-actions) for details.

### `AADSTS700024` in long-running jobs

The error is `AADSTS700024: Client assertion is not within its valid time range`. An Azure CLI command ran after the Microsoft Entra access token from login expired, and the GitHub OIDC ID token from login had expired too. Set [`refresh-federated-token`](#refresh-federated-token) to `true`.

### `AADSTS7000216` after enabling `refresh-federated-token`

The error is `AADSTS7000216: 'client_assertion', 'client_secret' or 'request' is required for the 'client_credentials' grant type`. A later step runs Azure CLI older than 2.95.0, for example [Azure CLI Action](https://github.com/Azure/cli) with an older `azcliversion`, or a pinned container image. Older versions don't understand the saved provider login. Use Azure CLI 2.95.0 or later in every step, or remove `refresh-federated-token`. Ignore the error's suggestion to run `az login` interactively.

### `--federated-credential-provider github` can't find `ACTIONS_ID_TOKEN_REQUEST_URL`

The error starts with `'--federated-credential-provider github' requires environment variable(s): ACTIONS_ID_TOKEN_REQUEST_URL`. Azure CLI can't request a new GitHub OIDC ID token. Either the job doesn't have the `id-token: write` permission, or the step runs Azure CLI in a container that doesn't receive the variables. See **Containers** under [`refresh-federated-token`](#refresh-federated-token).

## Security hardening

### Don't share self-hosted runner hosts

We recommend running jobs that use this action on hosts that aren't shared with untrusted users or other runners, such as GitHub-hosted runners, a dedicated VM, or [ephemeral runners](https://docs.github.com/en/actions/reference/security/secure-use#hardening-for-self-hosted-runners) that each run on a fresh, isolated VM. An ephemeral runner on its own isn't enough: a single-job runner can still share a host with other runners, and GitHub notes that re-using hardware for ephemeral runners can expose information from the environment. On a shared host, other users can get access to your Azure identity whichever login method you use:

- **Client secret or OIDC:** this action passes the credential to `az login` as a command-line argument. By default, Linux lets any local user read another process's command line through `/proc/<pid>/cmdline`. A client secret read this way can be used to sign in as your service principal until it's rotated. OIDC tokens are short-lived, which limits the risk.
- **Managed identity:** any user or process on the VM can request a token for the VM's managed identity. See [managed identity security boundary](https://learn.microsoft.com/entra/identity/managed-identities-azure-resources/how-to-use-vm-token).

GitHub-hosted runners run each job on a fresh VM, so they aren't affected.

### If you must share a host

At a minimum, do the following (step 2 is for Linux runners only):

1. **Run each runner as its own OS user.** Runners that share a user share the same Azure CLI login, and can read or change each other's credentials. If you start the runner as a service, use the [optional user argument](https://docs.github.com/en/actions/how-tos/manage-runners/self-hosted-runners/configure-the-application#installing-the-service).
2. **On Linux, mount `/proc` with `hidepid=2`** so users can't see other users' processes. This step applies only to Linux runners; `/proc` and `hidepid` don't exist on Windows or macOS. To check the current setting, run `findmnt -no OPTIONS /proc`. If the output has no `hidepid` option, or shows `hidepid=0` or `hidepid=off`, the host is exposed.

   ```bash
   # Apply now (lost on reboot)
   sudo mount -o remount,hidepid=2 /proc
   ```

   To keep the setting after a reboot, add this line to `/etc/fstab`. If there's already a `proc` line, add `hidepid=2` to its options instead. On systemd-based systems, run `sudo systemctl daemon-reload` after editing `/etc/fstab`.

   ```text
   proc /proc proc defaults,hidepid=2 0 0
   ```

   Some system services need to see other users' processes and can stop working with `hidepid=2`. Use the `gid=` mount option to give a trusted group full visibility, and test the change before rolling it out. See the [`proc(5)` man page](https://man7.org/linux/man-pages/man5/proc.5.html).

### Limit the impact of an exposed credential

These apply to every runner, shared or not:

- **Prefer [OIDC](#login-with-openid-connect-oidc-recommended) over client secrets.**
- **Grant only the access the identity needs.** Limit the service principal's roles and scopes to what the workflow uses.
- **Rotate client secrets regularly.** If you think a secret was exposed, rotate it straight away and review the service principal's sign-in logs.

## Azure CLI dependency

Internally in this action, we use azure CLI and execute `az login` with the credentials provided through secrets. In order to validate the new azure CLI releases for this action, [canary test workflow](.github/workflows/azure-login-canary.yml) is written which will execute the action on [azure CLI's edge build](https://github.com/Azure/azure-cli#edge-builds) which will fail incase of any breaking change is being introduced in the new upcoming release. The test results can be posted on a slack or teams channel using the corresponding integrations. Incase of a failure, the concern will be raised to [azure-cli](https://github.com/Azure/azure-cli) for taking a necessary action and also the latest CLI installation will be postponed in [Runner VMs](https://github.com/actions/virtual-environments) as well for hosted runner to prevent the workflows failing due to the new CLI changes.

## Reference

### GitHub Action

[GitHub Actions](https://docs.github.com/actions) gives you the flexibility to build an automated software development lifecycle workflow.

### GitHub Actions for deploying to Azure

With [GitHub Actions for Azure](https://github.com/Azure/actions/), you can create workflows that you can set up in your repository to build, test, package, release and **deploy** to Azure.

### Azure CLI Action

Refer to the [Azure CLI](https://github.com/azure/cli) GitHub Action to run your Azure CLI scripts.

### Azure PowerShell Action

Refer to the [Azure PowerShell](https://github.com/azure/powershell) GitHub Action to run your Azure PowerShell scripts.

## Contributing

This project welcomes contributions and suggestions.  Most contributions require you to agree to a
Contributor License Agreement (CLA) declaring that you have the right to, and actually do, grant us
the rights to use your contribution. For details, visit <https://cla.opensource.microsoft.com>.

When you submit a pull request, a CLA bot will automatically determine whether you need to provide
a CLA and decorate the PR appropriately (e.g., status check, comment). Simply follow the instructions
provided by the bot. You will only need to do this once across all repos using our CLA.

This project has adopted the [Microsoft Open Source Code of Conduct](https://opensource.microsoft.com/codeofconduct/).
For more information see the [Code of Conduct FAQ](https://opensource.microsoft.com/codeofconduct/faq/) or
contact [opencode@microsoft.com](mailto:opencode@microsoft.com) with any additional questions or comments.
