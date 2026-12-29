import type {
	IDataObject,
	IHookFunctions,
	INodeType,
	INodeTypeDescription,
	IWebhookFunctions,
	IWebhookResponseData,
} from 'n8n-workflow';
import { NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';
import { verifyRelaySignature } from './shared/signature';
import { fanoutRelayApiRequest } from './shared/transport';

export class FanoutRelayTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'FanoutRelay Trigger',
		name: 'fanoutRelayTrigger',
		icon: { light: 'file:../../icons/fanoutrelay.svg', dark: 'file:../../icons/fanoutrelay.dark.svg' },
		group: ['trigger'],
		version: 1,
		description: 'Starts the workflow when FanoutRelay delivers a webhook',
		subtitle: 'FanoutRelay webhook',
		defaults: {
			name: 'FanoutRelay Trigger',
		},
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [
			{
				name: 'fanoutRelayApi',
				required: true,
			},
		],
		webhooks: [
			{
				name: 'default',
				httpMethod: 'POST',
				responseMode: 'onReceived',
				path: 'webhook',
			},
		],
		properties: [
			{
				displayName: 'Verify Signature',
				name: 'verifySignature',
				type: 'boolean',
				default: true,
				required: true,
				description: 'Whether to verify the X-Relay-Signature HMAC header'
			},
		],
	};

	webhookMethods = {
		default: {
			async checkExists(this: IHookFunctions): Promise<boolean> {
				const webhookData = this.getWorkflowStaticData('node');
				const endpointId = webhookData.endpointId as string | undefined;
				if (!endpointId) return false;
				const response = (await fanoutRelayApiRequest.call(this, 'GET', '/v1/endpoints')) as {
					data?: Array<{ id: string }>;
				};
				return Boolean(response.data?.some((endpoint) => endpoint.id === endpointId));
			},
			async create(this: IHookFunctions): Promise<boolean> {
				const webhookUrl = this.getNodeWebhookUrl('default');
				if (!webhookUrl) {
					throw new NodeOperationError(this.getNode(), 'The webhook URL is not available.');
				}
				const created = (await fanoutRelayApiRequest.call(this, 'POST', '/v1/endpoints', {
					url: webhookUrl,
					description: 'n8n FanoutRelay Trigger',
				})) as { id?: string; signing_secret?: string };
				if (!created.id || !created.signing_secret) {
					throw new NodeOperationError(this.getNode(), 'FanoutRelay did not return an endpoint ID and signing secret.');
				}
				const webhookData = this.getWorkflowStaticData('node');
				webhookData.endpointId = created.id;
				webhookData.signingSecret = created.signing_secret;
				return true;
			},
			async delete(this: IHookFunctions): Promise<boolean> {
				const webhookData = this.getWorkflowStaticData('node');
				const endpointId = webhookData.endpointId as string | undefined;
				if (endpointId) {
					try {
						await fanoutRelayApiRequest.call(this, 'DELETE', `/v1/endpoints/${encodeURIComponent(endpointId)}`);
					} catch (error) {
						throw new NodeOperationError(
							this.getNode(),
							`Could not delete FanoutRelay endpoint: ${(error as Error).message}`,
						);
					}
				}
				delete webhookData.endpointId;
				delete webhookData.signingSecret;
				return true;
			},
		},
	};

	async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
		const req = this.getRequestObject();
		const headers = this.getHeaderData() as IDataObject;
		const body = this.getBodyData();
		const verify = this.getNodeParameter('verifySignature') as boolean;
		if (verify) {
			const webhookData = this.getWorkflowStaticData('node');
			const secret = String(webhookData.signingSecret || '');
			const header = String(headers['x-relay-signature'] || '');
			const rawBody = typeof req.body === 'string' ? req.body : JSON.stringify(body ?? {});
			if (!secret || !verifyRelaySignature(secret, header, rawBody)) {
				return {
					webhookResponse: { status: 401, body: { error: 'invalid_signature' } },
					noWebhookResponse: false,
				};
			}
		}
		return {
			workflowData: [this.helpers.returnJsonArray(body as IDataObject)],
		};
	}
}
