import type {
	IAuthenticateGeneric,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
	Icon,
} from 'n8n-workflow';

export class FanoutRelayApi implements ICredentialType {
	name = 'fanoutRelayApi';

	displayName = 'FanoutRelay API';

	icon: Icon = { light: 'file:../icons/fanoutrelay.svg', dark: 'file:../icons/fanoutrelay.dark.svg' };

	documentationUrl = 'https://fanoutrelay.com/docs';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
			description: 'API key from the FanoutRelay dashboard. Keys start with rk_live_ or rk_test_'
		},
		{
			displayName: 'Base URL',
			name: 'baseUrl',
			type: 'string',
			default: 'https://hooks.fanoutrelay.com',
			description: 'FanoutRelay API base URL'
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.apiKey}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: '={{$credentials.baseUrl}}',
			url: '/v1/sources',
			method: 'GET',
		},
	};
}
