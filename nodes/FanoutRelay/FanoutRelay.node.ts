import type {
	IDataObject,
	IExecuteFunctions,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';
import { fanoutRelayApiRequest, fanoutRelayApiRequestBinary } from './shared/transport';

function parseJson(value: unknown, fallback: IDataObject = {}): IDataObject {
	if (value && typeof value === 'object') return value as IDataObject;
	if (typeof value === 'string' && value.trim()) {
		return JSON.parse(value) as IDataObject;
	}
	return fallback;
}

export class FanoutRelay implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'FanoutRelay',
		name: 'fanoutRelay',
		icon: { light: 'file:../../icons/fanoutrelay.svg', dark: 'file:../../icons/fanoutrelay.dark.svg' },
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'Send events, manage endpoints, write audit logs, and render PDFs with FanoutRelay',
		defaults: {
			name: 'FanoutRelay',
		},
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [
			{
				name: 'fanoutRelayApi',
				required: true,
			},
		],
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{ name: 'Audit Log', value: 'audit' },
					{ name: 'Endpoint', value: 'endpoint' },
					{ name: 'Event', value: 'event' },
					{ name: 'PDF', value: 'pdf' },
					{ name: 'Source', value: 'source' },
				],
				default: 'event',
			},
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['event'] } },
				options: [
					{ name: 'Get Attempts', value: 'attempts', action: 'Get delivery attempts' },
					{ name: 'Ingest', value: 'ingest', action: 'Ingest an event into a source' },
					{ name: 'List', value: 'list', action: 'List events' },
					{ name: 'Replay', value: 'replay', action: 'Replay an event' },
					{ name: 'Send', value: 'send', action: 'Send an event' },
				],
				default: 'send',
			},
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['endpoint'] } },
				options: [
					{ name: 'Create', value: 'create', action: 'Create an endpoint' },
					{ name: 'Delete', value: 'delete', action: 'Delete an endpoint' },
					{ name: 'List', value: 'list', action: 'List endpoints' },
					{ name: 'Ping', value: 'ping', action: 'Ping an endpoint' },
				],
				default: 'create',
			},
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['source'] } },
				options: [
					{ name: 'Create', value: 'create', action: 'Create a source' },
					{ name: 'Delete', value: 'delete', action: 'Delete a source' },
					{ name: 'List', value: 'list', action: 'List sources' },
				],
				default: 'create',
			},
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['audit'] } },
				options: [
					{ name: 'Append', value: 'append', action: 'Append an audit event' },
					{ name: 'List', value: 'list', action: 'List audit events' },
					{ name: 'Verify', value: 'verify', action: 'Verify an audit chain' },
				],
				default: 'append',
			},
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['pdf'] } },
				options: [
					{ name: 'Create', value: 'create', action: 'Create a PDF job' },
					{ name: 'Download', value: 'download', action: 'Download a PDF' },
					{ name: 'Get', value: 'get', action: 'Get a PDF job' },
					{ name: 'List', value: 'list', action: 'List PDF jobs' },
				],
				default: 'create',
			},
			{
				displayName: 'Payload',
				name: 'payload',
				type: 'json',
				default: '{ "type": "invoice.paid" }',
				displayOptions: { show: { resource: ['event'], operation: ['send', 'ingest'] } },
				required: true,
				description: 'JSON payload to deliver'
			},
			{
				displayName: 'Source Public ID',
				name: 'sourcePublicId',
				type: 'string',
				default: '',
				required: true,
				displayOptions: { show: { resource: ['event'], operation: ['ingest'] } },
				description: 'Source public_id used by POST /v1/ingest/{source_id}'
			},
			{
				displayName: 'Event ID',
				name: 'eventId',
				type: 'string',
				default: '',
				required: true,
				displayOptions: { show: { resource: ['event'], operation: ['attempts', 'replay'] } },
			},
			{
				displayName: 'Status',
				name: 'status',
				type: 'options',
				displayOptions: { show: { resource: ['event'], operation: ['list'] } },
				options: [
					{ name: 'Any', value: '' },
					{ name: 'Delivered', value: 'delivered' },
					{ name: 'DLQ', value: 'dlq' },
					{ name: 'Failed', value: 'failed' },
					{ name: 'Queued', value: 'queued' },
					{ name: 'Retrying', value: 'retrying' },
				],
				default: '',
				required: true,
			},
			{
				displayName: 'Use Test Inbox',
				name: 'testInbox',
				type: 'boolean',
				default: true,
				required: true,
				displayOptions: { show: { resource: ['endpoint'], operation: ['create'] } },
				description: 'Whether to create the built-in test inbox instead of a custom URL'
			},
			{
				displayName: 'URL',
				name: 'url',
				type: 'string',
				default: '',
				displayOptions: { show: { resource: ['endpoint'], operation: ['create'], testInbox: [false] } },
				required: true,
				description: 'HTTPS destination URL'
			},
			{
				displayName: 'Endpoint ID',
				name: 'endpointId',
				type: 'string',
				default: '',
				required: true,
				displayOptions: { show: { resource: ['endpoint'], operation: ['delete', 'ping'] } },
			},
			{
				displayName: 'Name',
				name: 'sourceName',
				type: 'string',
				default: 'n8n',
				required: true,
				displayOptions: { show: { resource: ['source'], operation: ['create'] } },
			},
			{
				displayName: 'Provider',
				name: 'provider',
				type: 'options',
				displayOptions: { show: { resource: ['source'], operation: ['create'] } },
				options: [
					{ name: 'Generic', value: 'generic' },
					{ name: 'Shopify', value: 'shopify' },
					{ name: 'Stripe', value: 'stripe' },
				],
				default: 'generic',
				required: true,
			},
			{
				displayName: 'Source ID',
				name: 'sourceId',
				type: 'string',
				default: '',
				required: true,
				displayOptions: { show: { resource: ['source'], operation: ['delete'] } },
			},
			{
				displayName: 'Tenant ID',
				name: 'tenantId',
				type: 'string',
				default: '',
				required: true,
				displayOptions: { show: { resource: ['audit'], operation: ['append', 'list', 'verify'] } },
			},
			{
				displayName: 'Action',
				name: 'auditAction',
				type: 'string',
				default: '',
				required: true,
				displayOptions: { show: { resource: ['audit'], operation: ['append'] } },
			},
			{
				displayName: 'Actor ID',
				name: 'actorId',
				type: 'string',
				default: '',
				required: true,
				displayOptions: { show: { resource: ['audit'], operation: ['append'] } },
			},
			{
				displayName: 'HTML',
				name: 'html',
				type: 'string',
				typeOptions: { rows: 6 },
				default: '<h1>Invoice</h1>',
				required: true,
				displayOptions: { show: { resource: ['pdf'], operation: ['create'] } },
			},
			{
				displayName: 'PDF Job ID',
				name: 'pdfId',
				type: 'string',
				default: '',
				required: true,
				displayOptions: { show: { resource: ['pdf'], operation: ['get', 'download'] } },
			},
		],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];

		for (let i = 0; i < items.length; i++) {
			try {
				const resource = this.getNodeParameter('resource', i) as string;
				const operation = this.getNodeParameter('operation', i) as string;
				let response: unknown;

				if (resource === 'event' && operation === 'send') {
					response = await fanoutRelayApiRequest.call(this, 'POST', '/v1/events', {
						payload: parseJson(this.getNodeParameter('payload', i)),
					});
				} else if (resource === 'event' && operation === 'ingest') {
					const sourcePublicId = this.getNodeParameter('sourcePublicId', i) as string;
					response = await fanoutRelayApiRequest.call(
						this,
						'POST',
						`/v1/ingest/${encodeURIComponent(sourcePublicId)}`,
						parseJson(this.getNodeParameter('payload', i)),
					);
				} else if (resource === 'event' && operation === 'list') {
					const status = this.getNodeParameter('status', i) as string;
					response = await fanoutRelayApiRequest.call(this, 'GET', '/v1/events', undefined, status ? { status } : {});
				} else if (resource === 'event' && operation === 'attempts') {
					const eventId = this.getNodeParameter('eventId', i) as string;
					response = await fanoutRelayApiRequest.call(this, 'GET', `/v1/events/${encodeURIComponent(eventId)}/attempts`);
				} else if (resource === 'event' && operation === 'replay') {
					const eventId = this.getNodeParameter('eventId', i) as string;
					response = await fanoutRelayApiRequest.call(this, 'POST', `/v1/events/${encodeURIComponent(eventId)}/replay`);
				} else if (resource === 'endpoint' && operation === 'create') {
					const testInbox = this.getNodeParameter('testInbox', i) as boolean;
					const body: IDataObject = testInbox
						? { test_inbox: true }
						: { url: this.getNodeParameter('url', i) as string };
					response = await fanoutRelayApiRequest.call(this, 'POST', '/v1/endpoints', body);
				} else if (resource === 'endpoint' && operation === 'list') {
					response = await fanoutRelayApiRequest.call(this, 'GET', '/v1/endpoints');
				} else if (resource === 'endpoint' && operation === 'delete') {
					const endpointId = this.getNodeParameter('endpointId', i) as string;
					response = await fanoutRelayApiRequest.call(this, 'DELETE', `/v1/endpoints/${encodeURIComponent(endpointId)}`);
				} else if (resource === 'endpoint' && operation === 'ping') {
					const endpointId = this.getNodeParameter('endpointId', i) as string;
					response = await fanoutRelayApiRequest.call(this, 'POST', `/v1/endpoints/${encodeURIComponent(endpointId)}/ping`);
				} else if (resource === 'source' && operation === 'create') {
					response = await fanoutRelayApiRequest.call(this, 'POST', '/v1/sources', {
						name: this.getNodeParameter('sourceName', i) as string,
						provider: this.getNodeParameter('provider', i) as string,
					});
				} else if (resource === 'source' && operation === 'list') {
					response = await fanoutRelayApiRequest.call(this, 'GET', '/v1/sources');
				} else if (resource === 'source' && operation === 'delete') {
					const sourceId = this.getNodeParameter('sourceId', i) as string;
					response = await fanoutRelayApiRequest.call(this, 'DELETE', `/v1/sources/${encodeURIComponent(sourceId)}`);
				} else if (resource === 'audit' && operation === 'append') {
					response = await fanoutRelayApiRequest.call(this, 'POST', '/v1/audit/events', {
						tenant_id: this.getNodeParameter('tenantId', i) as string,
						action: this.getNodeParameter('auditAction', i) as string,
						actor_id: this.getNodeParameter('actorId', i) as string,
					});
				} else if (resource === 'audit' && operation === 'list') {
					response = await fanoutRelayApiRequest.call(this, 'GET', '/v1/audit/events', undefined, {
						tenant_id: this.getNodeParameter('tenantId', i) as string,
					});
				} else if (resource === 'audit' && operation === 'verify') {
					response = await fanoutRelayApiRequest.call(this, 'GET', '/v1/audit/verify', undefined, {
						tenant_id: this.getNodeParameter('tenantId', i) as string,
					});
				} else if (resource === 'pdf' && operation === 'create') {
					response = await fanoutRelayApiRequest.call(this, 'POST', '/v1/pdf', {
						html: this.getNodeParameter('html', i) as string,
					});
				} else if (resource === 'pdf' && operation === 'list') {
					response = await fanoutRelayApiRequest.call(this, 'GET', '/v1/pdf');
				} else if (resource === 'pdf' && operation === 'get') {
					const pdfId = this.getNodeParameter('pdfId', i) as string;
					response = await fanoutRelayApiRequest.call(this, 'GET', `/v1/pdf/${encodeURIComponent(pdfId)}`);
				} else if (resource === 'pdf' && operation === 'download') {
					const pdfId = this.getNodeParameter('pdfId', i) as string;
					const binary = await fanoutRelayApiRequestBinary.call(this, `/v1/pdf/${encodeURIComponent(pdfId)}/file`);
					returnData.push({
						json: { id: pdfId },
						binary: {
							data: await this.helpers.prepareBinaryData(binary, `${pdfId}.pdf`, 'application/pdf'),
						},
						pairedItem: { item: i },
					});
					continue;
				} else {
					throw new NodeOperationError(this.getNode(), `Unsupported operation ${resource}.${operation}`, { itemIndex: i });
				}

				const json = (response ?? {}) as IDataObject;
				if (Array.isArray((json as { data?: unknown }).data) && operation === 'list') {
					for (const entry of (json as { data: IDataObject[] }).data) {
						returnData.push({ json: entry, pairedItem: { item: i } });
					}
				} else {
					returnData.push({ json, pairedItem: { item: i } });
				}
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({ json: { error: (error as Error).message }, pairedItem: { item: i } });
					continue;
				}
				throw new NodeApiError(this.getNode(), error as never, { itemIndex: i });
			}
		}

		return [returnData];
	}
}
