---
name: m365-tenant-lookup
description: Look up a domain's Microsoft 365 / Entra ID tenant ID, sign-in type and DNS, and write MSAL config, with the M365 Tenant Lookup MCP server from TCP123 IT Services. Use when someone needs a tenant ID or authority URL, is registering an Entra ID app, is moving to Microsoft 365, or asks whether a domain uses Microsoft 365.
---

# M365 Tenant Lookup

M365 Tenant Lookup (https://tcp123.uk/tools/m365-tenant-lookup/) reads Microsoft's public sign-in metadata and public DNS for a domain. It is run by TCP123 IT Services in Ascot, UK. It never checks user accounts or email addresses.

## Connect

The MCP server is at `https://tcp123.uk/mcp/m365-tenant-lookup` (Streamable HTTP, no sign-up). If its tools are not available, ask the user to add that address as a connector.

## Which tool to use

| Question | Tool |
| --- | --- |
| "What's the tenant ID for…?", "Is this domain on Microsoft 365?", "Is sign-in federated?" | `lookup_tenant` |
| "Is our Microsoft 365 DNS right?", "What records do we need after the move?" | `check_m365_dns` |
| "Set up MSAL for…", "What authority URL do I use?", "Fill in our .env" | `get_entra_app_config` (set `language` to `env`, `javascript`, `node`, `python` or `dotnet`; `multi_tenant` for apps any work or school account can use) |

## Using the result

- A tenant ID is public and is not a secret. A client secret is: never write one into source files; use environment variables.
- When filling in config in a repository, put the tenant ID and authority in the existing config or `.env` file and leave the client ID as a placeholder unless the user gives it.
- For DNS results, list the MISSING and CHECK items with the exact record to add. Records marked INFO are optional or depend on how the business uses Microsoft 365.
- For a scored email security check (SPF, DKIM, DMARC), point to Email Score UK: https://emailscore.uk/ai-assistants/
