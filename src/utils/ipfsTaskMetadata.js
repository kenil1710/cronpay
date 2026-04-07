import { ethers } from 'ethers';
import { IPFS_GATEWAY, PINATA_JWT } from '../constant/constant';

const defaultGateway = 'https://gateway.pinata.cloud/ipfs';

const normalizeGateway = (value) => {
    const gateway = (value || defaultGateway).replace(/\/+$/, '');
    return gateway;
};

export const ipfsUriToHttp = (uri) => {
    if (!uri) return '';
    if (uri.startsWith('http://') || uri.startsWith('https://')) return uri;
    if (!uri.startsWith('ipfs://')) return uri;
    const gateway = normalizeGateway(IPFS_GATEWAY);
    return `${gateway}/${uri.replace('ipfs://', '')}`;
};

export const serializeTaskMetadata = (task) => JSON.stringify(task);

export const createTaskMetadataHash = (jsonText) => ethers.keccak256(ethers.toUtf8Bytes(jsonText));

export const uploadTaskMetadataToPinata = async (task) => {
    if (!PINATA_JWT) {
        throw new Error('Missing REACT_APP_PINATA_JWT in .env');
    }

    const jsonText = serializeTaskMetadata(task);

    const response = await fetch('https://api.pinata.cloud/pinning/pinJSONToIPFS', {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${PINATA_JWT}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            pinataContent: task,
            pinataMetadata: {
                name: `cronpay-task-${task.title || 'metadata'}`
            }
        })
    });

    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || 'Pinata upload failed');
    }

    const data = await response.json();
    return {
        ipfsHash: data.IpfsHash,
        metadataURI: `ipfs://${data.IpfsHash}`,
        metadataHash: createTaskMetadataHash(jsonText),
        jsonText
    };
};

export const fetchTaskMetadataFromIpfs = async (metadataURI, expectedHash) => {
    const url = ipfsUriToHttp(metadataURI);
    if (!url) return null;

    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`Unable to fetch task metadata: ${response.status}`);
    }

    const text = await response.text();
    const actualHash = createTaskMetadataHash(text);
    const parsed = JSON.parse(text);

    return {
        ...parsed,
        _metadataHashValid: !expectedHash || actualHash.toLowerCase() === expectedHash.toLowerCase(),
        _metadataHashActual: actualHash,
        _metadataText: text
    };
};
