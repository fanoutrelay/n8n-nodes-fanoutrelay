import type {
	IDataObject,
	IExecuteFunctions,
	IHookFunctions,
	IHttpRequestMethods,
	IHttpRequestOptions,
	ILoadOptionsFunctions,
	IWebhookFunctions,
} from 'n8n-workflow';

export async function fanoutRelayApiRequest(
	this: IExecuteFunctions | IHookFunctions | ILoadOptionsFunctions | IWebhookFunctions,
	method: IHttpRequestMethods,
	path: string,
	body?: IDataObject,
	qs?: IDataObject,
): Promise<unknown> {
	const credentials = await this.getCredentials('fanoutRelayApi');
	const baseUrl = String(credentials.baseUrl || 'https://hooks.fanoutrelay.com').replace(/\/+$/, '');
	const options: IHttpRequestOptions = {
		method,
		url: `${baseUrl}${path}`,
		qs,
		body,
		json: true,
	};
	return this.helpers.httpRequestWithAuthentication.call(this, 'fanoutRelayApi', options);
}

export async function fanoutRelayApiRequestBinary(
	this: IExecuteFunctions,
	path: string,
): Promise<Buffer> {
	const credentials = await this.getCredentials('fanoutRelayApi');
	const baseUrl = String(credentials.baseUrl || 'https://hooks.fanoutrelay.com').replace(/\/+$/, '');
	const response = (await this.helpers.httpRequestWithAuthentication.call(this, 'fanoutRelayApi', {
		method: 'GET',
		url: `${baseUrl}${path}`,
		encoding: 'arraybuffer',
		json: false,
	})) as ArrayBuffer;
	return Buffer.from(response);
}
