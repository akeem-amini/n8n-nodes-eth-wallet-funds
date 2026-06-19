import type {
	IExecuteFunctions,
	INodeExecutionData,
	IHttpRequestOptions,
	INodeType,
	INodeTypeDescription,
	INodeProperties,
} from 'n8n-workflow';
import { ApplicationError, NodeConnectionTypes } from 'n8n-workflow';

export class EthWallet implements INodeType {
	description: INodeTypeDescription = {
		subtitle: 'Eth',
		displayName: 'EthWallet',
		name: 'ethWallet',
		icon: 'file:example.dark.svg',
		group: ['transform'],
		version: 1,
		description:
			'Retrieve wallet funds from an Ethereum wallet given a public key on Ethereum network.',
		defaults: {
			name: 'EthWallet',
		},
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		usableAsTool: true,
		// Basic node details will go here (parameters etc.)
		properties: [
			{
				displayName: 'Wallet Address',
				name: 'walletAddress',
				type: 'string',
				default: '',
				placeholder: '0x...',
				description: 'Ethereum wallet address to retrieve the balance for',
			} as INodeProperties,
			{
				displayName: 'Ethereum RPC URL',
				name: 'rpcUrl',
				type: 'string',
				default: 'https://ethereum-rpc.publicnode.com',
				description: 'Ethereum JSON-RPC endpoint URL',
			} as INodeProperties,
		],
	};
	// The execute method will go here
	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const WEI_PER_ETH = BigInt(10 ** 18); // 1 ETH = 10^18 Wei

		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];

		const formatEth = (wei: bigint): string => {
			const whole = wei / WEI_PER_ETH;
			const fraction = wei % WEI_PER_ETH;

			return `${whole}.${fraction.toString().padStart(18, '0').replace(/0+$/, '')}`;
		};

		for (let i = 0; i < items.length; i++) {
			try {
				const walletAddress = this.getNodeParameter('walletAddress', i) as string;

				const rpcUrl = this.getNodeParameter('rpcUrl', i) as string;

				const requestOptions: IHttpRequestOptions = {
					method: 'POST',
					url: rpcUrl,
					body: {
						jsonrpc: '2.0',
						method: 'eth_getBalance',
						params: [walletAddress, 'latest'],
						id: 1,
					},
					json: true,
				};

				const response = await this.helpers.httpRequest(requestOptions);

				if (!response.result) {
					throw new ApplicationError('No balance returned from Ethereum RPC');
				}

				const balanceWei = BigInt(response.result);

				returnData.push({
					json: {
						address: walletAddress,
						balanceWei: balanceWei.toString(),
						balanceHex: response.result,
						balanceEth: formatEth(balanceWei),
					},
					pairedItem: { item: i },
				});
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({ json: { error: error.message }, pairedItem: { item: i } });
					continue;
				}
			}
		}
		return [returnData];
	}
}
